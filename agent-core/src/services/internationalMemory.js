// The stored fragments, vector model fingerprint, and user text are never rewritten.
export const foldMemoryText = value => String(value ?? '').normalize('NFKC').toLowerCase();

const runs = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]+|\p{Script=Hangul}+|[\p{Script=Latin}\p{Script=Cyrillic}\p{N}_][\p{Script=Latin}\p{Script=Cyrillic}\p{N}\p{M}_+-]*/gu;
const compact = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}ー々]/u;

export function queryTokens(query) {
  const tokens = new Set();
  const pairs = new Set();
  for (const match of foldMemoryText(query).matchAll(runs)) {
    const token = match[0];
    const chars = Array.from(token);
    if (chars.length < 2 || !/[\p{L}\p{N}]/u.test(token)) continue;
    tokens.add(token);
    // Keep complete names and words ahead of substring matches. Work on code points,
    // including supplementary Han characters. Retain the original 24-token SQL bound.
    if (compact.test(token) && chars.length > 2) {
      for (let i = 1; i < chars.length && pairs.size < 24; i++) pairs.add(chars[i - 1] + chars[i]);
    }
    if (tokens.size === 24) break;
  }
  return [...new Set([...tokens, ...pairs])].slice(0, 24);
}

// Register once per connection. The Unicode fold is scoped to entity lookup so the
// fragment index and all other SQL retain their existing comparison semantics.
const registered = new WeakSet();
export function enableEntityLookup(db) {
  if (registered.has(db)) return;
  db.function('global_fold', { deterministic: true }, foldMemoryText);
  registered.add(db);
}
