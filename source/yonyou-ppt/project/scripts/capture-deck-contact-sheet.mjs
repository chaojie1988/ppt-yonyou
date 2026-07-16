#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { PNG } from 'pngjs';
import { chromium } from 'playwright-core';
import { getChromeExecutablePath } from './chrome-path.mjs';

const args = parseArgs(process.argv.slice(2));
const cwd = process.cwd();
const htmlPath = path.resolve(cwd, String(args._[0] || args.html || ''));
const outDir = path.resolve(cwd, String(args.out || 'output/deck-contact-sheet'));
const columns = Math.max(1, Number(args.columns || 5));
const thumbWidth = Math.max(160, Number(args.thumbWidth || 384));
const thumbHeight = Math.round(thumbWidth * 9 / 16);
const gap = Math.max(0, Number(args.gap || 16));
const padding = Math.max(0, Number(args.padding || 16));
const viewport = parseViewport(String(args.viewport || '1440x900'));

if (!htmlPath || !fs.existsSync(htmlPath)) {
  console.error('Usage: node scripts/capture-deck-contact-sheet.mjs <deck/ppt/index.html> [--out output/slides]');
  process.exit(2);
}

fs.mkdirSync(outDir, { recursive: true });
const deckUrl = pathToFileURL(htmlPath).href;
const browser = await chromium.launch({ headless: true, executablePath: getChromeExecutablePath() });
const page = await browser.newPage({ viewport });
const slideCount = await getSlideCount(page, `${deckUrl}?page=1`);
const slides = [];

for (let pageNumber = 1; pageNumber <= slideCount; pageNumber += 1) {
  await page.goto(`${deckUrl}?page=${pageNumber}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => {
    const active = document.querySelector('#deck > .slide.active');
    const root = active?.querySelector?.('.imported-theme-root');
    return !!root && root.children.length > 0 && !active.dataset.runtimeRenderError;
  }, null, { timeout: 12000 });
  await page.waitForTimeout(Number(args.settleMs || 250));

  const root = page.locator('#deck > .slide.active .imported-theme-root');
  const buffer = await root.screenshot({ timeout: Number(args.screenshotTimeout || 60000) });
  const png = PNG.sync.read(buffer);
  assertNonBlank(png, pageNumber);
  const fileName = `slide-${String(pageNumber).padStart(2, '0')}.png`;
  fs.writeFileSync(path.join(outDir, fileName), buffer);
  slides.push(png);
}

await browser.close();

const rows = Math.ceil(slides.length / columns);
const sheet = new PNG({
  width: padding * 2 + columns * thumbWidth + (columns - 1) * gap,
  height: padding * 2 + rows * thumbHeight + (rows - 1) * gap,
  colorType: 6,
});
fill(sheet, 242, 242, 242, 255);

slides.forEach((slide, index) => {
  const col = index % columns;
  const row = Math.floor(index / columns);
  drawScaled(slide, sheet, padding + col * (thumbWidth + gap), padding + row * (thumbHeight + gap), thumbWidth, thumbHeight);
});

const contactSheetPath = path.join(outDir, 'contact-sheet.png');
fs.writeFileSync(contactSheetPath, PNG.sync.write(sheet));
console.log(`Captured ${slides.length} slide(s): ${path.relative(cwd, contactSheetPath) || contactSheetPath}`);

async function getSlideCount(pageHandle, url) {
  await pageHandle.goto(url, { waitUntil: 'networkidle' });
  return pageHandle.evaluate(() => document.querySelectorAll('#deck > .slide').length);
}

function assertNonBlank(png, pageNumber) {
  let nonWhite = 0;
  let opaque = 0;
  for (let index = 0; index < png.data.length; index += 4) {
    const alpha = png.data[index + 3];
    if (alpha < 16) continue;
    opaque += 1;
    if (png.data[index] < 245 || png.data[index + 1] < 245 || png.data[index + 2] < 245) nonWhite += 1;
  }
  if (!opaque || nonWhite / opaque < 0.01) throw new Error(`Slide ${pageNumber} appears blank.`);
}

function fill(png, red, green, blue, alpha) {
  for (let index = 0; index < png.data.length; index += 4) {
    png.data[index] = red;
    png.data[index + 1] = green;
    png.data[index + 2] = blue;
    png.data[index + 3] = alpha;
  }
}

function drawScaled(source, target, offsetX, offsetY, width, height) {
  for (let y = 0; y < height; y += 1) {
    const sourceY = Math.min(source.height - 1, Math.floor(y * source.height / height));
    for (let x = 0; x < width; x += 1) {
      const sourceX = Math.min(source.width - 1, Math.floor(x * source.width / width));
      const sourceIndex = (sourceY * source.width + sourceX) * 4;
      const targetIndex = ((offsetY + y) * target.width + offsetX + x) * 4;
      source.data.copy(target.data, targetIndex, sourceIndex, sourceIndex + 4);
    }
  }
}

function parseViewport(value) {
  const match = value.match(/^(\d+)x(\d+)$/i);
  if (!match) return { width: 1440, height: 900 };
  return { width: Number(match[1]), height: Number(match[2]) };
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
