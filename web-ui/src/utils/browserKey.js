// Keep using an existing value in place. Upgrading must not copy, discard or
// revive cleared drafts, or reset preferences shared by already-open tabs.
export function browserKey(suffix) {
  const key = 'neighborly' + suffix
  const legacy = 'linshe' + suffix
  try {
    if (localStorage.getItem(key) === null && localStorage.getItem(legacy) !== null) return legacy
  } catch { /* Disabled storage: let the caller use its in-memory fallback. */ }
  return key
}
