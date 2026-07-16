export const REMOVED_YONYOU_LAYOUT_KEYS = new Set([
  'theme10_page002',
  'theme10_page003',
  'theme10_page004',
  'theme10_page005',
  'theme10_page051',
  'theme10_page052',
  'theme10_page068',
]);

export function filterYonyouReleasedPages(pages = []) {
  return pages.filter(page => !REMOVED_YONYOU_LAYOUT_KEYS.has(page?.key));
}

export function applyYonyouNativePageDefaults(page) {
  if (page?.themeKey !== 'theme10' || page?.key !== 'theme10_page042') return page;
  return {
    ...page,
    defaultProps: {
      ...(page.defaultProps || {}),
      title: page.defaultProps?.title || page.defaultProps?.overline || page.label || '三联影像',
    },
  };
}
