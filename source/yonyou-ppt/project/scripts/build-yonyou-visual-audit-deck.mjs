#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

import {
  getDisabledLayoutsForTheme,
  inspectLayout,
} from './skill-workflow-utils.mjs';

const args = parseArgs(process.argv.slice(2));
const cwd = process.cwd();
const auditPath = path.resolve(cwd, String(args.audit || 'output/yonyou-layout-audit.json'));
const outPath = path.resolve(cwd, String(args.out || 'output/yonyou-p1-visual-audit/goal.json'));
const theme = String(args.theme || 'theme10');
const priorities = new Set(String(args.priorities || 'P1').split(',').map(item => item.trim()).filter(Boolean));
const groups = new Set(String(args.groups || '').split(',').map(item => item.trim()).filter(Boolean));
const includedLayouts = new Set(String(args.layouts || '').split(',').map(item => item.trim()).filter(Boolean));
const excludedLayouts = new Set([
  ...getDisabledLayoutsForTheme(theme),
  ...String(args.exclude || '').split(',').map(item => item.trim()).filter(Boolean),
]);
const limit = Number(args.limit || 0);

if (!fs.existsSync(auditPath)) {
  console.error(`Audit report not found: ${auditPath}`);
  console.error(`Run: node <skill-root>/project/scripts/audit-yonyou-layouts.mjs --theme ${theme} --out ${path.relative(cwd, auditPath)}`);
  process.exit(1);
}

const audit = JSON.parse(fs.readFileSync(auditPath, 'utf8'));
let rows = (audit.rows || []).filter(row => row.layout
  && (includedLayouts.size ? includedLayouts.has(row.layout) : (!priorities.size || priorities.has(row.priority))));
if (groups.size) rows = rows.filter(row => groups.has(row.group));
if (excludedLayouts.size) rows = rows.filter(row => !excludedLayouts.has(row.layout));
rows.sort((a, b) => Number(a.pageNumber || 0) - Number(b.pageNumber || 0));
if (limit > 0) rows = rows.slice(0, limit);

if (!rows.length) {
  console.error('No layouts matched the requested priorities/groups.');
  process.exit(1);
}

const slides = rows.map(row => {
  const inspection = inspectLayout(row.layout, { compact: true }) || {};
  return {
    layout: row.layout,
    props: buildAuditProps(row, inspection),
  };
});

const goal = {
  title: '用友 PPT 1.0 布局目录',
  goal: '生成用友 PPT 1.0 全量布局样本,用于测量标题、灰线、logo、底部红条和内容区的位置一致性。',
  audience: '技能开发与视觉回归',
  owner: 'Codex',
  randomSeed: `yonyou-visual-audit-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}`,
  pageCount: slides.length,
  themePack: theme,
  preview: { layoutCatalog: true },
  slides,
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify(goal, null, 2)}\n`);
console.log(`Wrote ${slides.length} slide(s): ${path.relative(cwd, outPath) || outPath}`);

function buildAuditProps(row, inspection) {
  const props = {};
  const copyKeys = Array.isArray(inspection.copyKeys) ? inspection.copyKeys : [];
  const title = `P${String(row.pageNumber || '').padStart(3, '0')} ${row.label || row.layout}`;

  for (const key of copyKeys) {
    if (String(key).includes('[]')) continue;
    if (isPrimaryTitleKey(key)) setPath(props, key, fitText(title, inspection.copyBudgets?.[key]?.maxChars));
    else if (isSuppressedHeaderKey(key)) setPath(props, key, '');
    else if (key === 'idPrefix') setPath(props, key, 'AUDIT');
    else if (/wordmark/i.test(key)) setPath(props, key, 'YONYOU');
    else if (/footL/i.test(key)) setPath(props, key, 'Yonyou 1.0');
    else if (/footR/i.test(key)) setPath(props, key, '2026');
  }

  applySimpleCountDefaults(props, inspection);
  return props;
}

function applySimpleCountDefaults(props, inspection) {
  for (const item of inspection.arrayMeta || []) {
    if (!item?.countKey || props[item.countKey] != null) continue;
    const count = Number(item.defaultVisibleCount || item.defaultCount || item.min || 0);
    if (Number.isFinite(count) && count > 0) props[item.countKey] = count;
  }
}

function isPrimaryTitleKey(key) {
  const value = String(key);
  return /(^|\.)title$|(^|\.)headline$|(^|\.)heading$|(^|\.)topic$/.test(value)
    || /titleTop|titleBottom/.test(value);
}

function isSuppressedHeaderKey(key) {
  return /overline|kicker|subtitle|subTitle|eyebrow/.test(String(key));
}

function fitText(value, maxChars) {
  const max = Number(maxChars);
  if (!Number.isFinite(max) || max <= 0) return value;
  return value.length <= max ? value : value.slice(0, Math.max(1, max));
}

function setPath(target, dottedPath, value) {
  const parts = String(dottedPath).split('.').filter(Boolean);
  let current = target;
  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    if (part.includes('[]')) return;
    if (index === parts.length - 1) {
      current[part] = value;
      return;
    }
    if (!current[part] || typeof current[part] !== 'object' || Array.isArray(current[part])) current[part] = {};
    current = current[part];
  }
}

function parseArgs(argv) {
  const result = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith('--')) continue;
    const key = item.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith('--')) {
      result[key] = true;
      continue;
    }
    result[key] = next;
    index += 1;
  }
  return result;
}
