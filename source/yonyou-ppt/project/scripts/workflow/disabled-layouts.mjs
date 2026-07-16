// Layouts intentionally removed from this derived skill's selection surface.
// The runtime components stay available so older generated files can still open.
export const DISABLED_LAYOUTS_BY_THEME = Object.freeze({
  theme10: Object.freeze([
    'theme10_page023',
    'theme10_page043',
    'theme10_page050',
    'theme10_page078',
    'theme10_page079',
  ]),
});

export function themeKeyForLayout(layout) {
  const match = String(layout || '').match(/^(theme\d+)_page\d+$/);
  return match ? match[1] : '';
}

export function getDisabledLayoutsForTheme(themeKey) {
  return new Set(DISABLED_LAYOUTS_BY_THEME[String(themeKey || '')] || []);
}

export function isLayoutDisabledForTheme(layout, themeKey = themeKeyForLayout(layout)) {
  return getDisabledLayoutsForTheme(themeKey).has(String(layout || ''));
}

export function disabledLayoutMessage(layout, themeKey = themeKeyForLayout(layout)) {
  if (!isLayoutDisabledForTheme(layout, themeKey)) return '';
  return `layout is disabled for ${themeKey} because it does not fit the Yonyou fixed light theme`;
}
