#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  THEME_PAGES,
  getDisabledLayoutsForTheme,
  getThemePackMetadata,
  inspectLayout,
} from './skill-workflow-utils.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const args = parseArgs(process.argv.slice(2));
const theme = String(args.theme || 'theme10');
const manifestPath = path.join(PROJECT_ROOT, 'layout-manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const disabledLayouts = getDisabledLayoutsForTheme(theme);
const layouts = THEME_PAGES
  .filter(layout => (layout.themeKey || layout.themePack) === theme)
  .filter(layout => !disabledLayouts.has(layout.key))
  .sort((a, b) => Number(a.pageNumber || 0) - Number(b.pageNumber || 0));

if (!layouts.length) {
  console.error(`No layouts found for theme "${theme}".`);
  process.exit(1);
}

const rows = layouts.map(layout => {
  const inspection = inspectLayout(layout.key, { compact: true }) || {};
  return analyzeLayout(layout, inspection);
});

const summary = summarize(rows);
const report = {
  generatedAt: new Date().toISOString(),
  theme,
  themeDisplayName: themeDisplayName(getThemePackMetadata(theme), theme),
  manifestVersion: manifest.version || null,
  disabledLayouts: [...disabledLayouts],
  summary,
  rows,
};

const out = args.out ? path.resolve(process.cwd(), String(args.out)) : null;
if (out) fs.mkdirSync(path.dirname(out), { recursive: true });

if (args.csv || String(out || '').endsWith('.csv')) {
  const csv = toCsv(rows);
  if (out) fs.writeFileSync(out, csv);
  else process.stdout.write(csv);
} else {
  const json = JSON.stringify(report, null, 2);
  if (out) fs.writeFileSync(out, `${json}\n`);
  else process.stdout.write(`${json}\n`);
}

if (out && args.quiet !== true) {
  console.error(`Wrote ${rows.length} layout audit row(s) to ${out}`);
  console.error(`Groups: ${Object.entries(summary.byGroup).map(([key, value]) => `${key}=${value}`).join(', ')}`);
}

function analyzeLayout(layout, inspection) {
  const copyKeys = asArray(inspection.copyKeys);
  const roles = asArray(inspection.roles);
  const controls = asArray(inspection.controls);
  const mediaSlots = asArray(inspection.mediaSlots);
  const titleKeys = copyKeys.filter(isTitleLikeKey);
  const secondaryTitleKeys = copyKeys.filter(isSecondaryTitleLikeKey);
  const nestedSecondaryTitleKeys = secondaryTitleKeys.filter(key => String(key).includes('[]'));
  const titleControlKeys = controls.map(control => control.key).filter(isTitleControlKey);
  const slot = String(layout.slot || inspection.slot || '');
  const label = String(layout.label || inspection.label || '');
  const pageNumber = Number(layout.pageNumber || inspection.pageNumber || 0);
  const specialReason = specialPageReason({ pageNumber, slot, label, roles });
  const hasMainTitle = titleKeys.length > 0 || Object.values(inspection.copyRoles || {}).includes('title');
  const hasSpecialTitleStructure = titleKeys.length > 1
    || nestedSecondaryTitleKeys.length > 0
    || titleControlKeys.length > 0;
  const group = classify({ specialReason, hasMainTitle, hasSpecialTitleStructure, controls, mediaSlots });
  const priority = priorityFor(group, pageNumber);

  return {
    layout: layout.key,
    pageNumber,
    label,
    slot,
    roles,
    group,
    priority,
    reason: specialReason || reasonFor(group, { hasMainTitle, hasSpecialTitleStructure }),
    titleKeys,
    secondaryTitleKeys,
    titleControlKeys,
    controlCount: controls.length,
    mediaSlotCount: mediaSlots.length,
    arrayKeys: asArray(inspection.arrayKeys),
    copyKeyCount: copyKeys.length,
    estimatedControlVariants: estimateControlVariants(controls),
  };
}

function classify({ specialReason, hasMainTitle, hasSpecialTitleStructure, controls, mediaSlots }) {
  if (specialReason) return 'D-special-page';
  if (hasSpecialTitleStructure) return 'C-special-title-structure';
  if (hasMainTitle) return 'B-standard-title-adapter';
  if (controls.length >= 8 || mediaSlots.length >= 3) return 'C-special-title-structure';
  return 'A-likely-stable';
}

function priorityFor(group, pageNumber) {
  if (group.startsWith('B')) return pageNumber <= 40 ? 'P1' : 'P2';
  if (group.startsWith('C')) return pageNumber <= 60 ? 'P1' : 'P2';
  if (group.startsWith('D')) return pageNumber <= 5 ? 'P1-cover' : 'P3-role-specific';
  return 'P3';
}

function reasonFor(group, facts) {
  if (group.startsWith('A')) return 'no title-like field detected in static contract';
  if (group.startsWith('B')) return 'single standard title-like field';
  if (group.startsWith('C')) {
    return facts.hasSpecialTitleStructure ? 'multiple or secondary title-like fields' : 'complex controls/media';
  }
  return 'special role';
}

function specialPageReason({ pageNumber, slot, label, roles }) {
  const text = `${slot} ${label} ${roles.join(' ')}`;
  if (pageNumber >= 1 && pageNumber <= 5) return 'cover candidate';
  if (pageNumber === 51 && /coverdawn/i.test(slot)) return 'role-specific visual page';
  if (/cover|封面/i.test(text)) return 'cover';
  if (/chapter|section|transition|agenda|目录|章节|过渡/i.test(text)) return 'chapter or transition';
  if (/closing|ending|thanks|appendix|结尾|附录|致谢/i.test(text)) return 'closing or appendix';
  if (/\b(metrics|versus|megafigure)\b|核心数据|抉择双栏|巨幅数字/i.test(text)) return 'role-specific metric or comparison page';
  if (/statement|bigstat|声明|金句|大字指标/i.test(text)) return 'role-specific statement or big metric page';
  if (/poster|quote|testimonial|ambient|dashboard|full|hero|strata|海报|引言|引述|仪表盘|全图|影像带/i.test(text)) return 'role-specific visual page';
  return '';
}

function isTitleLikeKey(key) {
  return /(^|[.[\]_-])(title|headline|heading|subject|topic|kicker)(\b|[.[\]_-])/i.test(String(key));
}

function isSecondaryTitleLikeKey(key) {
  return /subtitle|subTitle|lead|overline|eyebrow|caption|tagline|kicker/i.test(String(key));
}

function isTitleControlKey(key) {
  return /show.*(title|kicker|subtitle)|title.*(mode|align|size)|kicker|subtitle/i.test(String(key));
}

function estimateControlVariants(controls) {
  let total = 1;
  for (const control of controls) {
    let count = 1;
    if (Array.isArray(control.options)) count = Math.max(1, control.options.length);
    else if (control.type === 'toggle') count = 2;
    else if (control.type === 'range') {
      const min = Number(control.min);
      const max = Number(control.max);
      const step = Number(control.step || 1);
      if (Number.isFinite(min) && Number.isFinite(max) && step > 0) {
        count = Math.max(1, Math.floor((max - min) / step) + 1);
      }
    }
    total *= count;
    if (total > 1000000) return 1000000;
  }
  return total;
}

function summarize(rows) {
  const byGroup = {};
  const byPriority = {};
  const byRole = {};
  let estimatedControlVariants = 0;
  for (const row of rows) {
    byGroup[row.group] = (byGroup[row.group] || 0) + 1;
    byPriority[row.priority] = (byPriority[row.priority] || 0) + 1;
    estimatedControlVariants += row.estimatedControlVariants;
    for (const role of row.roles) byRole[role] = (byRole[role] || 0) + 1;
  }
  return {
    layoutCount: rows.length,
    estimatedControlVariants,
    byGroup,
    byPriority,
    byRole,
  };
}

function toCsv(rows) {
  const headers = [
    'layout',
    'pageNumber',
    'label',
    'slot',
    'roles',
    'group',
    'priority',
    'reason',
    'titleKeys',
    'secondaryTitleKeys',
    'titleControlKeys',
    'controlCount',
    'mediaSlotCount',
    'copyKeyCount',
    'estimatedControlVariants',
  ];
  return [
    headers.join(','),
    ...rows.map(row => headers.map(header => csvCell(Array.isArray(row[header]) ? row[header].join('|') : row[header])).join(',')),
  ].join('\n') + '\n';
}

function csvCell(value) {
  const text = value == null ? '' : String(value);
  if (!/[",\n]/.test(text)) return text;
  return `"${text.replaceAll('"', '""')}"`;
}

function parseArgs(argv) {
  const result = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (item === '--csv') {
      result.csv = true;
      continue;
    }
    if (item === '--quiet') {
      result.quiet = true;
      continue;
    }
    if (item.startsWith('--')) {
      const key = item.slice(2);
      const next = argv[index + 1];
      if (!next || next.startsWith('--')) {
        result[key] = true;
        continue;
      }
      result[key] = next;
      index += 1;
    }
  }
  return result;
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function themeDisplayName(theme, fallback) {
  return theme?.displayName || theme?.label || theme?.name || fallback;
}
