#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { scanTopLevelCssRules } from './lib/top-level-css-rules.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');
const runtimePath = path.join(projectRoot, 'src/components/themes/client-runtime.jsx');
const overridesPath = path.join(projectRoot, 'src/components/themes/yonyou-layout-overrides.css');
const runtimeSource = fs.readFileSync(runtimePath, 'utf8');
const overrideCss = fs.readFileSync(overridesPath, 'utf8');
const layoutSelectorPattern = /\[data-(?:page-key|yonyou-layout-key)(?:[\]=~|^$*])/;

test('top-level CSS scanner ignores braces in strings and comments', () => {
  const fixture = `
    /* { ignored } */
    .one[data-page-key="a"] { content: "}"; color: red; }
    .two { --payload: '{ok}'; color: black; }
  `;
  const { rules } = scanTopLevelCssRules(fixture);
  assert.equal(rules.length, 2);
  assert.match(rules[0].prelude, /data-page-key/);
  assert.equal(rules[1].prelude, '.two');
});

test('all layout-scoped selectors live in the independent override stylesheet', () => {
  const baseCss = extractThemeSkinCss(runtimeSource);
  const baseRules = scanTopLevelCssRules(baseCss).rules;
  const overrideRules = scanTopLevelCssRules(overrideCss).rules;

  assert.ok(overrideRules.length >= 269, 'expected the migrated layout override rules');
  assert.equal(baseRules.filter(rule => layoutSelectorPattern.test(rule.prelude)).length, 0);
  assert.equal(overrideRules.filter(rule => !layoutSelectorPattern.test(rule.prelude)).length, 0);
});

test('runtime installs the override layer after render and exposes two-state control', () => {
  assert.match(runtimeSource, /import yonyouLayoutOverridesCss from '\.\/yonyou-layout-overrides\.css';/);
  assert.match(runtimeSource, /flushSync\([\s\S]*?\n\s*if \(root\.dataset\.themeKey === 'theme10'\) ensureTheme10YonyouLayoutOverrides\(\);/);
  assert.match(runtimeSource, /document\.head\.lastElementChild !== style/);
  assert.match(runtimeSource, /new MutationObserver/);
  assert.match(runtimeSource, /window\.__yonyouLayoutOverrides = Object\.freeze/);
  assert.match(runtimeSource, /enable: \(\) => setYonyouLayoutOverridesEnabled\(true\)/);
  assert.match(runtimeSource, /disable: \(\) => setYonyouLayoutOverridesEnabled\(false\)/);
});

function extractThemeSkinCss(source) {
  const startMarker = 'style.textContent = `';
  const endMarker = '\n  `;\n  document.head.appendChild(style);';
  const markerIndex = source.indexOf(startMarker);
  const start = markerIndex + startMarker.length;
  const end = source.indexOf(endMarker, start);
  assert.ok(markerIndex >= 0 && end >= 0, 'theme skin CSS template should be present');
  return source.slice(start, end);
}
