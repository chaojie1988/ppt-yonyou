#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const SKILL_ROOT = path.resolve(PROJECT_ROOT, '..');
const DEFAULT_LIST_PATH = path.join(SKILL_ROOT, 'references', 'layout-change-list.json');
const REMOVED_LAYOUTS = [
  'theme10_page002',
  'theme10_page003',
  'theme10_page004',
  'theme10_page005',
  'theme10_page051',
  'theme10_page052',
  'theme10_page068',
];
const REMOVAL_FILES = [
  'src/components/themes/yonyou-native-layouts.js',
  'src/components/themes/index.jsx',
  'scripts/workflow/theme-registry.mjs',
];

const args = parseArgs(process.argv.slice(2));
const command = String(args._[0] || 'list').toLowerCase();
const listPath = resolvePath(args.changes || DEFAULT_LIST_PATH);

if (command === 'init') initializeList();
else if (command === 'change' || command === 'add') addChange();
else if (command === 'verify' || command === 'mark') markVerification();
else if (command === 'render') renderList();
else if (command === 'list' || command === 'status') listChanges();
else usage(`Unknown command: ${command}`);

function initializeList() {
  const auditPath = resolvePath(args.audit);
  const visualPath = resolvePath(args.visual);
  if (!auditPath || !fs.existsSync(auditPath)) usage('init requires an existing --audit layout-audit.json file.');
  if (!visualPath || !fs.existsSync(visualPath)) usage('init requires an existing --visual visual-audit.json file.');
  if (fs.existsSync(listPath) && args.force !== true) {
    usage(`Change list already exists: ${listPath}. Use --force only when deliberately rebuilding the 1.0 baseline.`);
  }

  const audit = readJson(auditPath);
  const visual = readJson(visualPath);
  const visualRows = new Map((visual.rows || []).map(row => [row.layout, row]));
  const checkedAt = visual.generatedAt || new Date().toISOString();
  const baselineReport = path.resolve(visualPath);
  const layouts = (audit.rows || []).map(row => createBaselineEntry(row, visualRows.get(row.layout), checkedAt, baselineReport));

  for (const layout of REMOVED_LAYOUTS) {
    layouts.push({
      layout,
      label: 'Removed from 1.0',
      availability: 'removed',
      updatedAt: checkedAt,
      changes: [{
        id: 'release-1.0-removal',
        changedAt: checkedAt,
        changeType: 'removed',
        affectedFiles: REMOVAL_FILES,
        note: 'Removed from the 1.0 released layout registry.',
        verification: {
          status: 'passed',
          scope: 'full-release',
          checkedAt,
          report: baselineReport,
          errorCount: 0,
          warningCount: 0,
        },
      }],
    });
  }

  const list = {
    schemaVersion: 1,
    release: {
      version: '1.0.0',
      theme: String(audit.theme || 'theme10'),
      initializedAt: new Date().toISOString(),
      baseline: {
        layoutCount: layouts.filter(item => item.availability === 'active').length,
        auditReport: baselineReport,
        passedSlides: Number(visual.summary?.passedSlides || 0),
        failedSlides: Number(visual.summary?.failedSlides || 0),
        warningCount: Number(visual.summary?.warningCount || 0),
        checkedAt,
      },
    },
    layouts,
  };

  writeList(list);
  console.log(`Initialized ${layouts.length} layout record(s): ${displayPath(listPath)}`);
}

function createBaselineEntry(row, visualRow, checkedAt, baselineReport) {
  const isExtension = String(row.layout || '').startsWith('yonyou_ext_');
  const errors = Array.isArray(visualRow?.errors) ? visualRow.errors.length : 0;
  const warnings = Array.isArray(visualRow?.warnings) ? visualRow.warnings.length : 0;
  return {
    layout: row.layout,
    label: row.label || row.layout,
    availability: 'active',
    updatedAt: checkedAt,
    changes: [{
      id: 'release-1.0-baseline',
      changedAt: checkedAt,
      changeType: isExtension ? 'migrated-layout' : 'release-baseline',
      affectedFiles: isExtension
        ? ['src/components/themes/yonyou-extended-layouts.js', 'src/components/themes/client-runtime.jsx']
        : ['src/components/themes/yonyou-native-layouts.js', 'src/components/themes/client-runtime.jsx'],
      note: 'Included in the 1.0 release baseline.',
      verification: {
        status: visualRow?.ok === false ? 'failed' : 'passed',
        scope: 'full-release',
        checkedAt,
        report: baselineReport,
        errorCount: errors,
        warningCount: warnings,
      },
    }],
  };
}

function addChange() {
  const layout = String(args.layout || '').trim();
  const changeType = String(args.type || '').trim();
  const affectedFiles = splitList(args.files);
  if (!layout) usage('change requires --layout <layout-id>.');
  if (!changeType) usage('change requires --type <change-type>.');
  if (!affectedFiles.length) usage('change requires --files <file-a,file-b>.');

  const list = loadList();
  let entry = list.layouts.find(item => item.layout === layout);
  if (!entry) {
    entry = {
      layout,
      label: String(args.label || layout),
      availability: String(args.availability || 'active'),
      updatedAt: new Date().toISOString(),
      changes: [],
    };
    list.layouts.push(entry);
  }

  const changedAt = new Date().toISOString();
  const change = {
    id: String(args.id || createChangeId(changeType, entry.changes.length + 1)),
    changedAt,
    changeType,
    affectedFiles,
    note: String(args.note || '').trim(),
    verification: {
      status: 'pending',
      scope: null,
      checkedAt: null,
      report: null,
      errorCount: null,
      warningCount: null,
    },
  };
  entry.changes.push(change);
  entry.updatedAt = changedAt;
  writeList(list);
  console.log(`Added pending change ${change.id} for ${layout}.`);
}

function markVerification() {
  const layouts = splitList(args.layouts || args.layout);
  const status = String(args.status || '').trim().toLowerCase();
  if (!layouts.length) usage('verify requires --layout <layout-id> or --layouts <id-a,id-b>.');
  if (!['passed', 'failed'].includes(status)) usage('verify requires --status passed or --status failed.');

  const list = loadList();
  const checkedAt = String(args.checkedAt || new Date().toISOString());
  const updated = [];
  const skipped = [];
  for (const layout of layouts) {
    const entry = list.layouts.find(item => item.layout === layout);
    const change = entry && findChange(entry, args.change, true);
    if (!entry || !change) {
      skipped.push(layout);
      continue;
    }
    change.verification = {
      status,
      scope: String(args.scope || 'targeted'),
      checkedAt,
      report: args.report ? resolvePath(args.report) : null,
      errorCount: numberOrNull(args.errors),
      warningCount: numberOrNull(args.warnings),
    };
    entry.updatedAt = checkedAt;
    updated.push(layout);
  }
  if (updated.length) writeList(list);
  if (updated.length) console.log(`Marked ${status}: ${updated.join(', ')}`);
  if (skipped.length) console.log(`No pending change to update: ${skipped.join(', ')}`);
}

function renderList() {
  const list = loadList();
  writeList(list);
  console.log(`Rendered change list: ${displayPath(markdownPath())}`);
}

function listChanges() {
  const list = loadList();
  const pendingOnly = args.pending === true || String(args.status || '').toLowerCase() === 'pending';
  const entries = list.layouts.filter(entry => !pendingOnly || latestChange(entry)?.verification?.status === 'pending');
  const summary = summarize(list.layouts);
  if (args.json === true) {
    process.stdout.write(`${JSON.stringify({ summary, layouts: entries }, null, 2)}\n`);
    return;
  }
  console.log(`Yonyou PPT ${list.release?.version || ''}: ${summary.active} active, ${summary.removed} removed, ${summary.pending} pending, ${summary.failed} failed.`);
  if (!entries.length) {
    console.log(pendingOnly ? 'No pending layout changes.' : 'No layout records.');
    return;
  }
  for (const entry of entries) {
    const change = latestChange(entry) || {};
    console.log(`${entry.layout}\t${entry.availability}\t${change.changeType || '-'}\t${change.verification?.status || '-'}`);
  }
}

function loadList() {
  if (!fs.existsSync(listPath)) usage(`Change list not found: ${listPath}. Run the init command first.`);
  const list = readJson(listPath);
  if (!Array.isArray(list.layouts)) usage(`Invalid change list: ${listPath}`);
  return list;
}

function writeList(list) {
  list.updatedAt = new Date().toISOString();
  list.layouts.sort(compareLayouts);
  fs.mkdirSync(path.dirname(listPath), { recursive: true });
  fs.writeFileSync(listPath, `${JSON.stringify(list, null, 2)}\n`);
  fs.writeFileSync(markdownPath(), renderMarkdown(list));
}

function renderMarkdown(list) {
  const summary = summarize(list.layouts);
  const lines = [
    '# Yonyou PPT Layout Change List',
    '',
    `Updated: ${list.updatedAt || '-'}`,
    '',
    '## Release',
    '',
    `- Version: ${list.release?.version || '-'}`,
    `- Theme: ${list.release?.theme || '-'}`,
    `- Active layouts: ${summary.active}`,
    `- Removed layouts: ${summary.removed}`,
    `- Pending changes: ${summary.pending}`,
    `- Failed verifications: ${summary.failed}`,
  ];
  if (Array.isArray(list.sharedChanges) && list.sharedChanges.length) {
    lines.push(
      '',
      '## Shared Changes',
      '',
      '| Change | Type | Affected layouts | Affected files | Verification | Checked |',
      '| --- | --- | --- | --- | --- | --- |',
    );
    for (const change of list.sharedChanges) {
      const verification = change.verification || {};
      lines.push(`| ${change.id || '-'} | ${change.changeType || '-'} | ${change.affectedLayoutCount ?? '-'} | ${(change.affectedFiles || []).join('<br>') || '-'} | ${verification.status || '-'} | ${verification.checkedAt || '-'} |`);
    }
  }
  lines.push(
    '',
    '## Current Layout Status',
    '',
    '| Layout | Availability | Latest change | Affected files | Verification | Checked |',
    '| --- | --- | --- | --- | --- | --- |',
  );
  for (const entry of list.layouts) {
    const change = latestChange(entry) || {};
    const verification = change.verification || {};
    lines.push(`| ${entry.layout} | ${entry.availability} | ${change.changeType || '-'} | ${(change.affectedFiles || []).join('<br>') || '-'} | ${verification.status || '-'} | ${verification.checkedAt || '-'} |`);
  }
  lines.push('', '## Change Records', '');
  for (const entry of list.layouts) {
    for (const change of entry.changes || []) {
      const verification = change.verification || {};
      lines.push(`- ${entry.layout} / ${change.id}: ${change.changeType}; ${verification.status || '-'}; ${(change.affectedFiles || []).join(', ') || '-'}${change.note ? `; ${change.note}` : ''}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

function summarize(entries) {
  const summary = { active: 0, removed: 0, pending: 0, failed: 0, passed: 0 };
  for (const entry of entries) {
    if (entry.availability === 'removed') summary.removed += 1;
    else summary.active += 1;
    const status = latestChange(entry)?.verification?.status;
    if (status && Object.hasOwn(summary, status)) summary[status] += 1;
  }
  return summary;
}

function latestChange(entry) {
  return Array.isArray(entry.changes) && entry.changes.length ? entry.changes[entry.changes.length - 1] : null;
}

function findChange(entry, id, pendingOnly) {
  const changes = Array.isArray(entry.changes) ? [...entry.changes] : [];
  if (id) return changes.find(change => change.id === id) || null;
  return changes.reverse().find(change => !pendingOnly || change.verification?.status === 'pending') || null;
}

function compareLayouts(left, right) {
  const leftExtension = /^yonyou_ext_(\d+)$/.exec(left.layout || '');
  const rightExtension = /^yonyou_ext_(\d+)$/.exec(right.layout || '');
  if (leftExtension && rightExtension) return Number(leftExtension[1]) - Number(rightExtension[1]);
  if (leftExtension) return 1;
  if (rightExtension) return -1;
  return String(left.layout || '').localeCompare(String(right.layout || ''));
}

function createChangeId(type, ordinal) {
  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  const normalized = String(type).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'change';
  return `${stamp}-${normalized}-${ordinal}`;
}

function splitList(value) {
  return [...new Set(String(value || '').split(',').map(item => item.trim()).filter(Boolean))];
}

function numberOrNull(value) {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function resolvePath(value) {
  return value ? path.resolve(process.cwd(), String(value)) : '';
}

function markdownPath() {
  return listPath.replace(/\.json$/i, '.md');
}

function displayPath(file) {
  return path.relative(process.cwd(), file) || file;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function usage(message) {
  if (message) console.error(message);
  console.error('Usage: node scripts/yonyou-layout-change-list.mjs <init|list|change|verify|render> [options]');
  process.exit(2);
}

function parseArgs(argv) {
  const result = { _: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith('--')) {
      result._.push(item);
      continue;
    }
    const key = item.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith('--')) result[key] = true;
    else {
      result[key] = next;
      index += 1;
    }
  }
  return result;
}
