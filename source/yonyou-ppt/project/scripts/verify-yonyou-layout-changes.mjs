#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const SKILL_ROOT = path.resolve(PROJECT_ROOT, '..');
const DEFAULT_CHANGE_LIST = path.join(SKILL_ROOT, 'references', 'layout-change-list.json');
const args = parseArgs(process.argv.slice(2));
const theme = String(args.theme || 'theme10');
const changeListPath = resolvePath(args.changes || DEFAULT_CHANGE_LIST);
const requestedLayouts = splitList(args.layouts || args.layout);
const selectedLayouts = requestedLayouts.length ? requestedLayouts : pendingLayouts(changeListPath);
const outputRoot = resolvePath(args.out || path.join('output', `yonyou-layout-verify-${timestamp()}`));
const auditPath = resolvePath(args.audit || path.join(outputRoot, 'layout-audit.json'));
const goalPath = resolvePath(args.goal || path.join(outputRoot, 'goal.json'));
const htmlPath = resolvePath(args.html || path.join(outputRoot, 'ppt', 'index.html'));
const visualPath = resolvePath(args.visual || path.join(outputRoot, 'visual-audit.json'));

if (!selectedLayouts.length) {
  console.log('No pending active layout changes. Add one with npm run changes:yonyou -- change ...');
  process.exit(0);
}

assertActiveLayouts(changeListPath, selectedLayouts);

let failure = null;
try {
  if (!args.html) {
    runNode('Create live layout audit', 'audit-yonyou-layouts.mjs', ['--theme', theme, '--out', auditPath]);
    runNode('Build targeted audit deck', 'build-yonyou-visual-audit-deck.mjs', [
      '--theme', theme,
      '--audit', auditPath,
      '--out', goalPath,
      '--layouts', selectedLayouts.join(','),
    ]);
    runNode('Validate targeted goal', 'validate-goal-spec.mjs', [goalPath]);
    runTsx('Render targeted audit deck', 'render-goal-deck.jsx', [goalPath, htmlPath]);
    runNode('Validate targeted HTML', 'validate-swiss-deck.mjs', [htmlPath]);
    runNode('Validate targeted copy', 'validate-goal-copy.mjs', [goalPath, htmlPath]);
  } else if (!fs.existsSync(htmlPath)) {
    throw new Error(`Existing HTML not found: ${htmlPath}`);
  }

  runNode('Run targeted visual DOM audit', 'audit-yonyou-visual-dom.mjs', [
    htmlPath,
    '--audit', auditPath,
    '--layouts', selectedLayouts.join(','),
    '--out', visualPath,
    '--screenshotTimeout', String(args.screenshotTimeout || 90000),
  ]);
} catch (error) {
  failure = error;
}

const visual = fs.existsSync(visualPath) ? readJson(visualPath) : null;
const errorCount = failure ? Math.max(1, Number(visual?.summary?.errorCount || 0)) : Number(visual?.summary?.errorCount || 0);
const warningCount = Number(visual?.summary?.warningCount || 0);
const status = failure || errorCount > 0 ? 'failed' : 'passed';

if (args['no-write-status'] !== true) {
  const verifyArgs = [
    'verify',
    '--changes', changeListPath,
    '--layouts', selectedLayouts.join(','),
    '--status', status,
    '--scope', 'targeted',
    '--report', visualPath,
    '--errors', String(errorCount),
    '--warnings', String(warningCount),
  ];
  runProcess('Update change list', process.execPath, [path.join(__dirname, 'yonyou-layout-change-list.mjs'), ...verifyArgs]);
}

if (failure) {
  console.error(`Targeted verification failed. Report: ${visualPath}`);
  console.error(failure.message || String(failure));
  process.exit(1);
}

console.log(`Targeted verification passed for ${selectedLayouts.length} layout(s).`);
console.log(`Report: ${visualPath}`);
console.log(`Preview: ${htmlPath}`);

function pendingLayouts(file) {
  if (!fs.existsSync(file)) {
    console.error(`Change list not found: ${file}`);
    process.exit(2);
  }
  const list = readJson(file);
  return (list.layouts || [])
    .filter(entry => entry.availability === 'active')
    .filter(entry => latestChange(entry)?.verification?.status === 'pending')
    .map(entry => entry.layout);
}

function assertActiveLayouts(file, layouts) {
  if (!fs.existsSync(file)) return;
  const entries = new Map((readJson(file).layouts || []).map(entry => [entry.layout, entry]));
  const removed = layouts.filter(layout => entries.get(layout)?.availability === 'removed');
  if (removed.length) {
    console.error(`Removed layouts cannot enter the targeted renderer: ${removed.join(', ')}`);
    process.exit(2);
  }
}

function latestChange(entry) {
  return Array.isArray(entry?.changes) && entry.changes.length ? entry.changes[entry.changes.length - 1] : null;
}

function runNode(label, script, scriptArgs) {
  runProcess(label, process.execPath, [path.join(__dirname, script), ...scriptArgs]);
}

function runTsx(label, script, scriptArgs) {
  runProcess(label, process.execPath, [
    path.join(PROJECT_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
    path.join(__dirname, script),
    ...scriptArgs,
  ]);
}

function runProcess(label, command, commandArgs) {
  console.log(`${label}...`);
  const result = spawnSync(command, commandArgs, {
    cwd: PROJECT_ROOT,
    env: process.env,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${label} exited with status ${result.status}.`);
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function resolvePath(value) {
  return value ? path.resolve(process.cwd(), String(value)) : '';
}

function splitList(value) {
  return [...new Set(String(value || '').split(',').map(item => item.trim()).filter(Boolean))];
}

function timestamp() {
  return new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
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
