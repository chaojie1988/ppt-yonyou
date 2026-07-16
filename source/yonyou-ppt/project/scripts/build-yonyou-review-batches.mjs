#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const args = parseArgs(process.argv.slice(2));
const cwd = process.cwd();
const auditPath = path.resolve(cwd, String(args.audit || 'output/yonyou-ppt-1.0-layout-catalog/layout-audit.json'));
const outRoot = path.resolve(cwd, String(args.out || 'output/yonyou-ppt-1.0-review-batches'));
const batchSize = Math.max(1, Number(args.batchSize || 20));
const preserveExisting = args['preserve-existing'] === true;

if (!fs.existsSync(auditPath)) {
  console.error(`Audit report not found: ${auditPath}`);
  process.exit(1);
}

const audit = JSON.parse(fs.readFileSync(auditPath, 'utf8'));
const rows = [...(audit.rows || [])]
  .filter(row => row?.layout)
  .sort((a, b) => Number(a.pageNumber || 0) - Number(b.pageNumber || 0));

if (!rows.length) {
  console.error('No layouts found in audit report.');
  process.exit(1);
}

const existingBatches = preserveExisting ? readExistingBatches(outRoot) : [];
const batchPlans = preserveExisting
  ? buildPreservedPlans(rows, existingBatches)
  : rows.reduce((plans, row, index) => {
    const batchIndex = Math.floor(index / batchSize);
    if (!plans[batchIndex]) plans[batchIndex] = [];
    plans[batchIndex].push(row);
    return plans;
  }, []);
const batchCount = batchPlans.length;
const batches = [];

for (let index = 0; index < batchCount; index += 1) {
  const batchRows = batchPlans[index];
  const existingPlan = existingBatches[index];
  const number = existingPlan?.batch || index + 1;
  const id = existingPlan?.id || `batch-${String(number).padStart(2, '0')}`;
  const batchDir = path.join(outRoot, id);
  fs.mkdirSync(batchDir, { recursive: true });

  const manifestPath = path.join(batchDir, 'manifest.json');
  const existingManifest = readJsonIfExists(manifestPath);

  const manifest = {
    ...existingManifest,
    batch: number,
    id,
    status: existingManifest?.status || (number === 1 ? 'in_progress' : 'pending'),
    catalogPositionStart: existingPlan?.catalogPositionStart || index * batchSize + 1,
    catalogPositionEnd: existingPlan?.catalogPositionEnd || index * batchSize + batchRows.length,
    layoutCount: batchRows.length,
    preview: './ppt/index.html',
    layouts: batchRows.map((row, offset) => ({
      catalogPosition: existingPlan?.layouts?.find(item => item.layout === row.layout)?.catalogPosition || index * batchSize + offset + 1,
      pageNumber: Number(row.pageNumber || 0),
      layout: row.layout,
      label: row.label || row.layout,
      group: row.group || null,
      priority: row.priority || null,
    })),
  };

  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  fs.writeFileSync(path.join(batchDir, 'layout-ids.txt'), `${batchRows.map(row => row.layout).join('\n')}\n`);
  fs.writeFileSync(path.join(batchDir, 'README.md'), renderBatchReadme(manifest));
  batches.push(manifest);
}

const catalog = {
  generatedAt: new Date().toISOString(),
  sourceAudit: path.relative(outRoot, auditPath),
  theme: audit.theme || 'theme10',
  layoutCount: rows.length,
  batchSize,
  batchCount,
  batches,
};

fs.mkdirSync(outRoot, { recursive: true });
fs.writeFileSync(path.join(outRoot, 'review-batches.json'), `${JSON.stringify(catalog, null, 2)}\n`);
fs.writeFileSync(path.join(outRoot, 'INDEX.md'), renderIndexMarkdown(catalog));
fs.writeFileSync(path.join(outRoot, 'index.html'), renderIndexHtml(catalog));

console.log(`Wrote ${batchCount} review batches for ${rows.length} layouts: ${outRoot}`);

function readExistingBatches(root) {
  return fs.readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && /^batch-\d+$/.test(entry.name))
    .map(entry => readJsonIfExists(path.join(root, entry.name, 'manifest.json')))
    .filter(Boolean)
    .sort((a, b) => Number(a.batch || 0) - Number(b.batch || 0));
}

function buildPreservedPlans(activeRows, existing) {
  if (!existing.length) throw new Error('--preserve-existing requires existing batch manifests.');
  const activeByLayout = new Map(activeRows.map(row => [row.layout, row]));
  const plans = existing.map(batch => (batch.layouts || [])
    .map(item => activeByLayout.get(item.layout))
    .filter(Boolean));
  const assigned = new Set(plans.flat().map(row => row.layout));
  const unassigned = activeRows.filter(row => !assigned.has(row.layout));
  if (unassigned.length) {
    throw new Error(`Active layouts missing from preserved batches: ${unassigned.map(row => row.layout).join(', ')}`);
  }
  return plans;
}

function renderBatchReadme(batch) {
  const lines = [
    `# Review Batch ${String(batch.batch).padStart(2, '0')}`,
    '',
    `Status: **${batch.status}**`,
    ...(batch.confirmedAt ? [`Confirmed: **${batch.confirmedAt}**${batch.confirmedBy ? ` by **${batch.confirmedBy}**` : ''}`] : []),
    `Catalog positions: ${batch.catalogPositionStart}-${batch.catalogPositionEnd}`,
    `Preview: [${batch.preview}](./ppt/index.html)`,
    '',
    '| Position | Page | Layout | Label | Group | Priority |',
    '|---:|---:|---|---|---|---|',
  ];
  for (const row of batch.layouts) {
    lines.push(`| ${row.catalogPosition} | ${row.pageNumber} | \`${row.layout}\` | ${row.label} | ${row.group || ''} | ${row.priority || ''} |`);
  }
  lines.push('');
  return `${lines.join('\n')}\n`;
}

function renderIndexMarkdown(catalog) {
  const lines = [
    '# 用友 PPT 1.0 布局审核批次',
    '',
    `冻结布局总数：**${catalog.layoutCount}**；批次：**${catalog.batchCount}**；每批最多 **${catalog.batchSize}** 个布局。`,
    '',
    '布局顺序沿用统一目录的 `pageNumber` 与 `layout`，不复制或新增布局源。',
    '',
    '| 批次 | 状态 | 数量 | 目录位置 | 预览 | 清单 |',
    '|---:|---|---:|---:|---|---|',
  ];
  for (const batch of catalog.batches) {
    const id = batch.id;
    lines.push(`| ${String(batch.batch).padStart(2, '0')} | ${batch.status} | ${batch.layoutCount} | ${batch.catalogPositionStart}-${batch.catalogPositionEnd} | [preview](./${id}/ppt/index.html) | [manifest](./${id}/manifest.json) |`);
  }
  lines.push('', renderReviewProgress(catalog));
  return `${lines.join('\n')}\n`;
}

function renderIndexHtml(catalog) {
  const rows = catalog.batches.map(batch => {
    const id = batch.id;
    return `<tr><td>${String(batch.batch).padStart(2, '0')}</td><td><span class="status ${batch.status}">${batch.status}</span></td><td>${batch.layoutCount}</td><td>${batch.catalogPositionStart}-${batch.catalogPositionEnd}</td><td><a href="./${id}/ppt/index.html">preview</a></td><td><a href="./${id}/manifest.json">manifest</a></td></tr>`;
  }).join('\n');
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>用友 PPT 1.0 布局审核批次</title>
  <style>
    :root { color-scheme: light; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    body { margin: 0; background: #f5f6f8; color: #20242a; }
    main { max-width: 980px; margin: 0 auto; padding: 44px 28px 64px; }
    h1 { margin: 0 0 8px; color: #d81518; font-size: 32px; }
    p { margin: 0 0 28px; color: #5f6670; }
    table { width: 100%; border-collapse: collapse; background: #fff; border-top: 3px solid #d81518; }
    th, td { padding: 12px 14px; border-bottom: 1px solid #e2e5e9; text-align: left; }
    th { font-size: 12px; color: #69717b; letter-spacing: .04em; text-transform: uppercase; }
    td { font-size: 14px; }
    a { color: #b20f13; }
    .status { display: inline-block; padding: 3px 8px; border-radius: 999px; font-size: 12px; }
    .in_progress { background: #fde5e5; color: #a50e12; }
    .confirmed, .user_confirmed { background: #e4f3e9; color: #21713c; }
    .pending { background: #eef0f2; color: #626a74; }
  </style>
</head>
<body>
  <main>
    <h1>用友 PPT 1.0 布局审核批次</h1>
    <p>${catalog.layoutCount} 个冻结布局，${catalog.batchCount} 个审核批次。布局 ID 与全局页码保持稳定。</p>
    <table>
      <thead><tr><th>Batch</th><th>Status</th><th>Layouts</th><th>Catalog positions</th><th>Preview</th><th>Manifest</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p style="margin-top: 20px">${renderReviewProgress(catalog)}</p>
  </main>
</body>
</html>
`;
}

function renderReviewProgress(catalog) {
  const confirmed = catalog.batches.filter(batch => ['confirmed', 'user_confirmed'].includes(batch.status));
  const active = catalog.batches.find(batch => batch.status === 'in_progress');
  const nextPending = catalog.batches.find(batch => batch.status === 'pending');
  const parts = [];

  if (confirmed.length) parts.push(`已确认 ${confirmed.length} 批（${confirmed.map(batch => `第 ${batch.batch} 批`).join('、')}）`);
  if (active) parts.push(`第 ${active.batch} 批正在审核`);
  else if (nextPending) parts.push(`第 ${nextPending.batch} 批为下一待审批次，尚未启动`);
  if (!active && !nextPending) parts.push('全部批次均已完成审核');

  return `${parts.join('；')}。`;
}

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    console.error(`Failed to read existing manifest: ${filePath}`);
    throw error;
  }
}

function parseArgs(argv) {
  const result = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith('--')) continue;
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
