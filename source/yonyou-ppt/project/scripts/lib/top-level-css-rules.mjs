export function scanTopLevelCssRules(css) {
  const source = String(css || '');
  const rules = [];
  let cursor = 0;

  while (cursor < source.length) {
    const openBrace = findNextBrace(source, cursor);
    if (openBrace < 0) break;
    const closeBrace = findMatchingBrace(source, openBrace);
    const rawPrelude = source.slice(cursor, openBrace);
    const prelude = stripCssComments(rawPrelude).trim();
    if (!prelude) throw new Error(`Missing CSS rule prelude before offset ${openBrace}.`);
    rules.push({
      start: cursor,
      end: closeBrace + 1,
      prelude,
      cssText: source.slice(cursor, closeBrace + 1),
    });
    cursor = closeBrace + 1;
  }

  const trailing = source.slice(cursor);
  if (stripCssComments(trailing).trim()) {
    throw new Error(`Unexpected trailing CSS content at offset ${cursor}.`);
  }
  return { rules, trailing };
}

function findNextBrace(source, start) {
  let quote = '';
  let inComment = false;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];
    if (inComment) {
      if (char === '*' && next === '/') {
        inComment = false;
        index += 1;
      }
      continue;
    }
    if (!quote && char === '/' && next === '*') {
      inComment = true;
      index += 1;
      continue;
    }
    if (quote) {
      if (char === '\\') index += 1;
      else if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === '{') return index;
    if (char === '}') throw new Error(`Unexpected closing CSS brace at offset ${index}.`);
  }
  if (quote || inComment) throw new Error('Unterminated CSS string or comment.');
  return -1;
}

function findMatchingBrace(source, openBrace) {
  let depth = 0;
  let quote = '';
  let inComment = false;
  for (let index = openBrace; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];
    if (inComment) {
      if (char === '*' && next === '/') {
        inComment = false;
        index += 1;
      }
      continue;
    }
    if (!quote && char === '/' && next === '*') {
      inComment = true;
      index += 1;
      continue;
    }
    if (quote) {
      if (char === '\\') index += 1;
      else if (char === quote) quote = '';
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return index;
      if (depth < 0) throw new Error(`Unexpected closing CSS brace at offset ${index}.`);
    }
  }
  throw new Error(`Unterminated CSS rule beginning at offset ${openBrace}.`);
}

function stripCssComments(value) {
  return value.replace(/\/\*[\s\S]*?\*\//g, '');
}
