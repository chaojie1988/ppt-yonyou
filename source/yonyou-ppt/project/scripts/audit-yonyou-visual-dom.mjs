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
const auditPath = args.audit ? path.resolve(cwd, String(args.audit)) : '';
const outPath = args.out ? path.resolve(cwd, String(args.out)) : '';
const startPage = Number(args.page || 1);
const limit = Number(args.limit || 0);
const requestedLayouts = parseLayoutList(args.layouts);
const viewport = parseViewport(String(args.viewport || '1440x900'));
const tolerance = {
  titleTopMin: Number(args.titleTopMin || 56),
  titleTopMax: Number(args.titleTopMax || 74),
  titleBottomMax: Number(args.titleBottomMax || 136),
  titleFontMin: Number(args.titleFontMin || 46),
  titleFontMax: Number(args.titleFontMax || 50),
  grayLineY: Number(args.grayLineY || 145),
  bottomBarY: Number(args.bottomBarY || 1064),
};

if (!htmlPath || !fs.existsSync(htmlPath)) {
  console.error('Usage: node scripts/audit-yonyou-visual-dom.mjs <deck/ppt/index.html> [--audit output/yonyou-layout-audit.json] [--layouts layout_a,layout_b] [--out report.json]');
  process.exit(2);
}

if (requestedLayouts.length && (args.page || args.limit)) {
  console.error('Use either --layouts or --page/--limit, not both.');
  process.exit(2);
}

const auditRowsByLayout = readAuditRows(auditPath);
const deckUrl = pathToFileURL(htmlPath).href;
const browser = await chromium.launch({ headless: true, executablePath: getChromeExecutablePath() });
const page = await browser.newPage({ viewport });
const deckIndex = await getDeckIndex(page, `${deckUrl}?page=1`);
const slideCount = deckIndex.slideCount;
let pageNumbers;
try {
  pageNumbers = resolvePageNumbers({
    requestedLayouts,
    startPage,
    limit,
    slideCount,
    layoutsByPage: deckIndex.layoutsByPage,
  });
} catch (error) {
  await browser.close();
  console.error(error.message || String(error));
  process.exit(2);
}

if (!pageNumbers.length) {
  await browser.close();
  console.error('No slides matched the requested audit selection.');
  process.exit(2);
}

const rows = [];

for (const pageNumber of pageNumbers) {
  const url = `${deckUrl}?page=${pageNumber}`;
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => {
    const active = document.querySelector('#deck > .slide.active');
    const root = active?.querySelector?.('.imported-theme-root');
    return !!root && root.children.length > 0 && !active.dataset.runtimeRenderError;
  }, null, { timeout: 12000 });
  await page.waitForTimeout(Number(args.settleMs || 250));
  const metrics = await page.evaluate(measureActiveSlide);
  const png = PNG.sync.read(await page.screenshot({
    fullPage: false,
    timeout: Number(args.screenshotTimeout || 60000),
  }));
  const samples = sampleThemePixels(png, metrics.rootRect, metrics.scale, tolerance);
  const auditRow = auditRowsByLayout.get(metrics.layout) || null;
  const checks = checkMetrics(metrics, samples, auditRow, tolerance);
  rows.push({
    page: pageNumber,
    layout: metrics.layout,
    dataLayout: metrics.dataLayout,
    label: metrics.label,
    group: auditRow?.group || null,
    priority: auditRow?.priority || null,
    bodyLike: checks.bodyLike,
    ok: checks.errors.length === 0,
    errors: checks.errors,
    warnings: checks.warnings,
    title: metrics.title,
    hiddenHeaderCount: metrics.hiddenHeaderCount,
    standardTitleCount: metrics.standardTitleCount,
    titleZoneTextIntrusions: metrics.titleZoneTextIntrusions || [],
    visibleAuditTitleResidues: metrics.visibleAuditTitleResidues || [],
    contentHeaderIntrusions: metrics.contentHeaderIntrusions || [],
    contrastIssues: metrics.contrastIssues || [],
    root: {
      x: round(metrics.rootRect.x),
      y: round(metrics.rootRect.y),
      w: round(metrics.rootRect.width),
      h: round(metrics.rootRect.height),
      scale: round(metrics.scale, 4),
    },
    samples,
  });
}

await browser.close();

const summary = summarize(rows);
const report = {
  generatedAt: new Date().toISOString(),
  html: htmlPath,
  viewport,
  selection: requestedLayouts.length
    ? { type: 'layouts', requestedLayouts, pageNumbers }
    : { type: 'pages', startPage, limit: limit || null, pageNumbers },
  summary,
  rows,
};

if (outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Wrote visual audit: ${path.relative(cwd, outPath) || outPath}`);
} else {
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

if (summary.errorCount) {
  console.error(`Visual audit found ${summary.errorCount} error(s) across ${summary.failedSlides} slide(s).`);
  process.exit(1);
}

function measureActiveSlide() {
  const normalizeTextInPage = value => String(value || '').replace(/\s+/g, ' ').trim();
  const firstStringInPage = values => {
    for (const value of values) {
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
    return '';
  };
  const roundInPage = (value, digits = 1) => {
    const factor = 10 ** digits;
    return Math.round(Number(value || 0) * factor) / factor;
  };
  const rectJsonInPage = rect => ({
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
    bottom: rect.bottom,
    right: rect.right,
  });
  const rectToInternalInPage = (rect, rootRect, scale) => ({
    x: roundInPage((rect.x - rootRect.x) / scale),
    y: roundInPage((rect.y - rootRect.y) / scale),
    width: roundInPage(rect.width / scale),
    height: roundInPage(rect.height / scale),
    bottom: roundInPage((rect.bottom - rootRect.y) / scale),
    right: roundInPage((rect.right - rootRect.x) / scale),
  });
  const isVisibleInPage = el => {
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return style.display !== 'none'
      && style.visibility !== 'hidden'
      && Number(style.opacity || 1) > 0.01
      && rect.width > 0
      && rect.height > 0;
  };
  const expectedTitleForSlideInPage = active => {
    const slideId = active?.dataset?.vmSlideId;
    const modelSlide = window.__deckViewModel?.model?.slides?.find(item => item.id === slideId) || {};
    const props = modelSlide.props || {};
    return firstStringInPage([
      props.title,
      props.headline,
      props.heading,
      props.topic,
      props.titleTop,
      props.titleBottom,
      props.copy?.title,
      props.copy?.headline,
    ]);
  };
  const findMainTitleInPage = (root, expectedTitle, rootRect, scale) => {
    const standardTitle = root.querySelector('[data-yonyou-standard-title="true"]');
    if (standardTitle && isVisibleInPage(standardTitle)) {
      const rect = rectToInternalInPage(standardTitle.getBoundingClientRect(), rootRect, scale);
      const style = getComputedStyle(standardTitle);
      return {
        element: standardTitle,
        metrics: {
          tag: standardTitle.tagName.toLowerCase(),
          className: String(standardTitle.className || ''),
          text: normalizeTextInPage(standardTitle.innerText || ''),
          rect,
          fontSize: Number.parseFloat(style.fontSize) || 0,
          color: style.color,
          display: style.display,
          score: 10000,
        },
      };
    }
    const candidates = [...root.querySelectorAll('h1,h2,h3,[class*="title"],[class*="Title"],[class*="headline"],[class*="Headline"],[class*="heading"],[class*="Heading"]')]
      .filter(el => isVisibleInPage(el))
      .map(el => {
        const rect = rectToInternalInPage(el.getBoundingClientRect(), rootRect, scale);
        const style = getComputedStyle(el);
        const text = normalizeTextInPage(el.textContent || '');
        const className = String(el.className || '');
        let score = 0;
        if (expectedTitle && text.includes(expectedTitle)) score += 1000;
        if (/title/i.test(className)) score += 160;
        if (/headline|heading/i.test(className)) score += 120;
        if (/overline|kicker|subtitle|caption|label/i.test(className)) score -= 260;
        if (/^H[123]$/.test(el.tagName)) score += 120;
        score += Math.max(0, 220 - Math.abs(rect.y - 66));
        score += Math.min(160, Number.parseFloat(style.fontSize) || 0);
        score -= Math.max(0, rect.y - 170) * 3;
        return {
          element: el,
          metrics: {
            tag: el.tagName.toLowerCase(),
            className,
            text,
            rect,
            fontSize: Number.parseFloat(style.fontSize) || 0,
            color: style.color,
            display: style.display,
            score,
          },
        };
      })
      .filter(item => item.metrics.rect.width > 4
        && item.metrics.rect.height > 4
        && item.metrics.rect.bottom > 0
        && item.metrics.rect.y < 220
        && item.metrics.text);
    candidates.sort((a, b) => b.metrics.score - a.metrics.score);
    return candidates[0] || null;
  };
  const isMainTitleNodeInPage = (el, mainTitleElement) => mainTitleElement
    && (el === mainTitleElement || mainTitleElement.contains(el) || el.contains(mainTitleElement));
  const visibleHeaderRemnantsInPage = (root, rootRect, scale, mainTitleElement) => [...root.querySelectorAll([
    '[class*="overline"]',
    '[class*="Overline"]',
    '[class*="kicker"]',
    '[class*="subtitle"]',
    '[class*="Subtitle"]',
    '[class*="mono"]',
    '[class*="Mono"]',
    '[class*="anim"]',
    '[class*="Anim"]',
    '[data-sw-unit]',
  ].join(','))]
    .filter(el => !isMainTitleNodeInPage(el, mainTitleElement))
    .filter(el => isVisibleInPage(el))
    .map(el => ({
      text: normalizeTextInPage(el.textContent || ''),
      className: String(el.className || ''),
      rect: rectToInternalInPage(el.getBoundingClientRect(), rootRect, scale),
    }))
    .filter(item => item.text
      && item.rect.y < 155
      && item.rect.bottom <= 220
      && item.rect.width > 3
      && item.rect.height > 3);
  const parseRgbInPage = value => {
    const source = String(value || '');
    const match = source.match(/rgba?\(([^)]+)\)/);
    if (match) {
      const parts = match[1].split(',').map(part => Number.parseFloat(part.trim()));
      if (parts.length >= 3 && parts.every((part, index) => index >= 3 || Number.isFinite(part))) {
        return [parts[0], parts[1], parts[2], Number.isFinite(parts[3]) ? parts[3] : 1];
      }
    }
    const srgbMatch = source.match(/color\(srgb\s+([\d.+-]+)\s+([\d.+-]+)\s+([\d.+-]+)(?:\s*\/\s*([\d.+-]+))?\)/i);
    if (!srgbMatch) return null;
    const channels = srgbMatch.slice(1, 4).map(part => Number.parseFloat(part) * 255);
    const alpha = Number.parseFloat(srgbMatch[4]);
    if (channels.some(channel => !Number.isFinite(channel))) return null;
    return [...channels, Number.isFinite(alpha) ? alpha : 1];
  };
  const parseRgbListInPage = value => {
    const matches = [...String(value || '').matchAll(/rgba?\(([^)]+)\)/g)];
    return matches
      .map(match => {
        const parts = match[1].split(',').map(part => Number.parseFloat(part.trim()));
        if (parts.length < 3 || parts.some((part, index) => index < 3 && !Number.isFinite(part))) return null;
        return [parts[0], parts[1], parts[2], Number.isFinite(parts[3]) ? parts[3] : 1];
      })
      .filter(Boolean);
  };
  const compositeInPage = (fg, bg) => {
    const alpha = Math.max(0, Math.min(1, fg?.[3] ?? 1));
    return [
      fg[0] * alpha + bg[0] * (1 - alpha),
      fg[1] * alpha + bg[1] * (1 - alpha),
      fg[2] * alpha + bg[2] * (1 - alpha),
      1,
    ];
  };
  const luminanceInPage = rgb => {
    const channel = value => {
      const normalized = Math.max(0, Math.min(255, value)) / 255;
      return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
  };
  const contrastInPage = (fg, bg) => {
    const l1 = luminanceInPage(fg);
    const l2 = luminanceInPage(bg);
    const light = Math.max(l1, l2);
    const dark = Math.min(l1, l2);
    return (light + 0.05) / (dark + 0.05);
  };
  const nearestBackgroundInPage = el => {
    let current = el;
    while (current && current !== document.documentElement) {
      const style = getComputedStyle(current);
      if (current.matches?.('.tri-cap')) {
        const scrim = current.previousElementSibling;
        if (scrim?.matches?.('.tri-scrim')) {
          const scrimColors = parseRgbListInPage(getComputedStyle(scrim).backgroundImage);
          const scrimBg = scrimColors.find(color => color[3] > 0.05);
          if (scrimBg) return compositeInPage(scrimBg, [255, 255, 255, 1]);
        }
      }
      if (current.matches?.('.crt-tile.is-focus')) {
        const focusedBg = parseRgbInPage(style.backgroundColor);
        return focusedBg && focusedBg[3] > 0.05 ? compositeInPage(focusedBg, [255, 255, 255, 1]) : [216, 21, 24, 1];
      }
      const bg = parseRgbInPage(style.backgroundColor);
      if (bg && bg[3] > 0.05) return compositeInPage(bg, [255, 255, 255, 1]);
      const imageColors = parseRgbListInPage(style.backgroundImage);
      const imageBg = imageColors.find(color => color[3] > 0.05);
      if (imageBg) return compositeInPage(imageBg, [255, 255, 255, 1]);
      current = current.parentElement;
    }
    return [255, 255, 255, 1];
  };
  const isLeafTextElementInPage = el => ![...el.children].some(child => isVisibleInPage(child) && normalizeTextInPage(child.textContent || ''));
  const textContrastIssuesInPage = (root, rootRect, scale) => [...root.querySelectorAll('p,li,span,div,h1,h2,h3,h4,h5,h6')]
    .filter(el => isVisibleInPage(el) && isLeafTextElementInPage(el))
    .map(el => {
      const text = normalizeTextInPage(el.textContent || '');
      const style = getComputedStyle(el);
      const fgRaw = parseRgbInPage(style.color);
      if (!text || !fgRaw) return null;
      const bg = nearestBackgroundInPage(el);
      const fg = compositeInPage(fgRaw, bg);
      const ratio = contrastInPage(fg, bg);
      const fontSize = Number.parseFloat(style.fontSize) || 0;
      const fontWeight = Number.parseFloat(style.fontWeight) || 400;
      const largeText = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      const required = largeText ? 3 : 4.5;
      const rect = rectToInternalInPage(el.getBoundingClientRect(), rootRect, scale);
      return {
        text: text.slice(0, 80),
        tag: el.tagName.toLowerCase(),
        className: String(el.className || ''),
        ratio: Math.round(ratio * 100) / 100,
        required,
        color: style.color,
        background: getComputedStyle(el).backgroundColor,
        nearestBackground: `rgb(${bg.slice(0, 3).map(value => Math.round(value)).join(', ')})`,
        fontSize,
        fontWeight,
        rect,
      };
    })
    .filter(Boolean)
    .filter(item => item.ratio < item.required && item.rect.width > 4 && item.rect.height > 4)
    .slice(0, 30);
  const legendHeaderIntrusionsInPage = (root, rootRect, scale) => [...root.querySelectorAll('[class*="legend"],[class*="Legend"]')]
    .filter(el => isVisibleInPage(el))
    .filter(el => !el.querySelector('h1,h2,h3,[class*="title"],[class*="Title"],[class*="headline"],[class*="Headline"]'))
    .map(el => ({
      text: normalizeTextInPage(el.textContent || '').slice(0, 80),
      className: String(el.className || ''),
      rect: rectToInternalInPage(el.getBoundingClientRect(), rootRect, scale),
    }))
    .filter(item => item.text && item.rect.width > 8 && item.rect.height > 4 && item.rect.y < 157)
    .slice(0, 10);
  const contentHeaderIntrusionsInPage = (root, rootRect, scale) => {
    const selector = [
      '.qd-plot',
      '.orb-stage',
      '.tri-grid',
      '.mag-panel',
      '.mag-imgwrap',
      '[class$="-plot"]',
      '[class$="-stage"]',
      '[class$="-grid"]',
      '[class$="-chart"]',
      '[class$="-table"]',
      '[class*="imgwrap"]',
    ].join(',');
    const seen = new Set();
    return [...root.querySelectorAll(selector)]
      .filter(el => isVisibleInPage(el))
      .map(el => {
        const className = String(el.className || '');
        const rect = rectToInternalInPage(el.getBoundingClientRect(), rootRect, scale);
        const key = `${className}:${rect.x}:${rect.y}:${rect.width}:${rect.height}`;
        if (seen.has(key)) return null;
        seen.add(key);
        return {
          text: normalizeTextInPage(el.textContent || '').slice(0, 80),
          className,
          rect,
        };
      })
      .filter(Boolean)
      .filter(item => !/(^|\s|-)root($|\s|-)|head|title|headline|legend|overline|kicker|caption|label/i.test(item.className))
      .filter(item => !(item.rect.x <= 2
        && item.rect.y <= 2
        && item.rect.width >= 1800
        && item.rect.height >= 1000))
      .filter(item => item.rect.width > 180
        && item.rect.height > 80
        && item.rect.y < 157
        && item.rect.bottom > 157)
      .slice(0, 12);
  };
  const visibleAuditTitleResiduesInPage = root => [...root.querySelectorAll('*')]
    .filter(el => isVisibleInPage(el) && isLeafTextElementInPage(el))
    .map(el => normalizeTextInPage(el.innerText || ''))
    .filter(text => /^P\d{4}\b/.test(text))
    .slice(0, 12);
  const titleZoneTextIntrusionsInPage = (root, rootRect, scale, mainTitleElement) => [...root.querySelectorAll('*')]
    .filter(el => !el.closest('[data-yonyou-standard-title="true"]'))
    .filter(el => !isMainTitleNodeInPage(el, mainTitleElement))
    .filter(el => isVisibleInPage(el) && isLeafTextElementInPage(el))
    .map(el => ({
      text: normalizeTextInPage(el.innerText || ''),
      tag: el.tagName.toLowerCase(),
      className: String(el.className || ''),
      rect: rectToInternalInPage(el.getBoundingClientRect(), rootRect, scale),
    }))
    .filter(item => item.text && item.rect.y < 145 && item.rect.bottom > 0)
    .slice(0, 20);

  const active = document.querySelector('#deck > .slide.active');
  const root = active?.querySelector?.('.imported-theme-root');
  const rootRect = root.getBoundingClientRect();
  const scale = rootRect.width / 1920;
  const layout = active?.dataset?.vmLayout || root?.dataset?.pageKey || '';
  const expectedTitle = expectedTitleForSlideInPage(active);
  const titleMatch = findMainTitleInPage(root, expectedTitle, rootRect, scale);
  const title = titleMatch?.metrics || null;
  const after = getComputedStyle(root, '::after');
  const before = getComputedStyle(root, '::before');
  return {
    layout,
    dataLayout: active?.dataset?.layout || '',
    label: active?.dataset?.label || '',
    pageKey: root?.dataset?.pageKey || '',
    rootRect: rectJsonInPage(rootRect),
    scale,
    expectedTitle,
    title,
    standardTitleCount: root.querySelectorAll('[data-yonyou-standard-title="true"]').length,
    hiddenHeaderCount: visibleHeaderRemnantsInPage(root, rootRect, scale, titleMatch?.element).length,
    titleZoneTextIntrusions: titleZoneTextIntrusionsInPage(root, rootRect, scale, titleMatch?.element),
    visibleAuditTitleResidues: visibleAuditTitleResiduesInPage(root),
    legendHeaderIntrusions: legendHeaderIntrusionsInPage(root, rootRect, scale),
    contentHeaderIntrusions: contentHeaderIntrusionsInPage(root, rootRect, scale),
    contrastIssues: textContrastIssuesInPage(root, rootRect, scale),
    pseudo: {
      before: {
        height: before.height,
        backgroundImage: before.backgroundImage,
        backgroundColor: before.backgroundColor,
      },
      after: {
        top: after.top,
        right: after.right,
        width: after.width,
        height: after.height,
        backgroundImage: after.backgroundImage,
      },
    },
  };
}

function sampleThemePixels(png, rootRect, scale, config) {
  const sample = (x, y) => sampleInternalPixel(png, rootRect, scale, x, y);
  return {
    grayLine: [sample(120, config.grayLineY), sample(960, config.grayLineY), sample(1800, config.grayLineY)],
    bottomRed: [sample(80, config.bottomBarY), sample(960, config.bottomBarY), sample(1840, config.bottomBarY)],
  };
}

function sampleInternalPixel(png, rootRect, scale, x, y) {
  const px = Math.round(rootRect.x + x * scale);
  const py = Math.round(rootRect.y + y * scale);
  if (px < 0 || py < 0 || px >= png.width || py >= png.height) return { x, y, visible: false, hex: null };
  const index = (png.width * py + px) << 2;
  const rgb = [png.data[index], png.data[index + 1], png.data[index + 2]];
  return { x, y, visible: true, rgb, hex: rgbToHex(rgb) };
}

function checkMetrics(metrics, samples, auditRow, config) {
  const layout = metrics.layout || '';
  const group = auditRow?.group || '';
  const specialBodyExclusions = new Set(['theme10_page001', 'theme10_page002', 'theme10_page003', 'theme10_page004', 'theme10_page005', 'theme10_page006', 'theme10_page095']);
  const isNativeTheme10Body = layout.startsWith('theme10_page') && !specialBodyExclusions.has(layout);
  const isYonyouExtendedBody = layout.startsWith('yonyou_ext_');
  const bodyLike = metrics.pageKey !== 'theme10'
    && (isNativeTheme10Body || isYonyouExtendedBody)
    && !group.startsWith('D-');
  const errors = [];
  const warnings = [];

  if (!metrics.rootRect?.width || !metrics.rootRect?.height) errors.push('slide root is not visible');
  if (isYonyouExtendedBody && metrics.standardTitleCount !== 1) errors.push(`standard title count is ${metrics.standardTitleCount}, expected 1`);
  if (!/url\(/.test(metrics.pseudo?.after?.backgroundImage || '')) errors.push('logo pseudo-element is missing');
  if (!samples.bottomRed.some(item => isNearColor(item.rgb, [216, 21, 24], 24))) errors.push('bottom red bar sample is not red');

  if (bodyLike) {
    if (!metrics.title) {
      errors.push('main title candidate not found');
    } else {
      if (metrics.title.rect.y < config.titleTopMin || metrics.title.rect.y > config.titleTopMax) {
        errors.push(`title y ${metrics.title.rect.y} outside ${config.titleTopMin}-${config.titleTopMax}`);
      }
      if (metrics.title.rect.bottom > config.titleBottomMax) {
        errors.push(`title bottom ${metrics.title.rect.bottom} exceeds ${config.titleBottomMax}`);
      }
      if (metrics.title.fontSize < config.titleFontMin || metrics.title.fontSize > config.titleFontMax) {
        errors.push(`title font ${round(metrics.title.fontSize)} outside ${config.titleFontMin}-${config.titleFontMax}`);
      }
      if (metrics.title.rect.bottom >= config.grayLineY - 4) {
        errors.push(`title bottom ${metrics.title.rect.bottom} is too close to gray line ${config.grayLineY}`);
      }
    }
    if (metrics.hiddenHeaderCount > 0) errors.push(`visible overline/kicker remnants: ${metrics.hiddenHeaderCount}`);
    if (metrics.titleZoneTextIntrusions?.length) {
      const first = metrics.titleZoneTextIntrusions[0];
      errors.push(`extra title-zone text at y ${first.rect.y}: ${first.text}`);
    }
    if (metrics.legendHeaderIntrusions?.length) {
      const first = metrics.legendHeaderIntrusions[0];
      errors.push(`legend enters title zone at y ${first.rect.y}: ${first.className}`);
    }
    if (metrics.contentHeaderIntrusions?.length) {
      const first = metrics.contentHeaderIntrusions[0];
      errors.push(`content enters title zone at y ${first.rect.y}: ${first.className}`);
    }
    if (!samples.grayLine.some(item => isNearColor(item.rgb, [214, 214, 214], 20))) errors.push('gray horizontal line sample is missing');
  } else if (!metrics.title) {
    warnings.push('main title candidate not found on special page');
  }
  if (metrics.contrastIssues?.length) {
    errors.push(`WCAG contrast failures: ${metrics.contrastIssues.length}`);
  }
  if (metrics.visibleAuditTitleResidues?.length) {
    errors.push(`visible audit-title residues: ${metrics.visibleAuditTitleResidues.join(' | ')}`);
  }

  return { bodyLike, errors, warnings };
}

async function getDeckIndex(page, url) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelectorAll('#deck > .slide').length > 0, null, { timeout: 12000 });
  const layoutsByPage = await page.evaluate(() => [...document.querySelectorAll('#deck > .slide')].map((slide, index) => ({
    page: index + 1,
    layout: slide.dataset.vmLayout || slide.querySelector('.imported-theme-root')?.dataset?.pageKey || '',
  })));
  return { slideCount: layoutsByPage.length, layoutsByPage };
}

function resolvePageNumbers({ requestedLayouts, startPage, limit, slideCount, layoutsByPage }) {
  if (!requestedLayouts.length) {
    const lastPage = limit > 0 ? Math.min(slideCount, startPage + limit - 1) : slideCount;
    return Array.from({ length: Math.max(0, lastPage - startPage + 1) }, (_, index) => startPage + index);
  }

  const requested = new Set(requestedLayouts);
  const found = new Set(layoutsByPage.filter(row => requested.has(row.layout)).map(row => row.layout));
  const missing = requestedLayouts.filter(layout => !found.has(layout));
  if (missing.length) {
    throw new Error(`Requested layout ID(s) not found in deck: ${missing.join(', ')}`);
  }
  return layoutsByPage.filter(row => requested.has(row.layout)).map(row => row.page);
}

function readAuditRows(file) {
  if (!file || !fs.existsSync(file)) return new Map();
  const report = JSON.parse(fs.readFileSync(file, 'utf8'));
  return new Map((report.rows || []).map(row => [row.layout, row]));
}

function summarize(rows) {
  const failed = rows.filter(row => !row.ok);
  const warnings = rows.reduce((sum, row) => sum + row.warnings.length, 0);
  const errors = rows.reduce((sum, row) => sum + row.errors.length, 0);
  return {
    slideCount: rows.length,
    passedSlides: rows.length - failed.length,
    failedSlides: failed.length,
    errorCount: errors,
    warningCount: warnings,
    byGroup: countBy(rows, row => row.group || 'unknown'),
    failures: failed.map(row => ({ page: row.page, layout: row.layout, label: row.label, errors: row.errors })),
  };
}

function countBy(rows, getKey) {
  const out = {};
  for (const row of rows) {
    const key = getKey(row);
    out[key] = (out[key] || 0) + 1;
  }
  return out;
}

function normalizeText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function firstString(values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function isNearColor(rgb, target, toleranceValue) {
  if (!Array.isArray(rgb)) return false;
  return rgb.every((value, index) => Math.abs(value - target[index]) <= toleranceValue);
}

function rgbToHex(rgb) {
  return `#${rgb.map(value => Number(value).toString(16).padStart(2, '0')).join('')}`;
}

function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(Number(value || 0) * factor) / factor;
}

function parseViewport(value) {
  const match = value.match(/^(\d+)x(\d+)$/);
  if (!match) return { width: 1440, height: 900 };
  return { width: Number(match[1]), height: Number(match[2]) };
}

function parseLayoutList(value) {
  return [...new Set(String(value || '').split(',').map(item => item.trim()).filter(Boolean))];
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
    if (!next || next.startsWith('--')) {
      result[key] = true;
      continue;
    }
    result[key] = next;
    index += 1;
  }
  return result;
}
