// A repository is a hint for future manual checks, never a trust grant.
// Match the exact bytes so that undo can recover a known version and a local
// edit with the same id never inherits a repository's update channel.
export function createGithubOrigins(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS mod_github_sources (
    kind TEXT NOT NULL, id TEXT NOT NULL, sha256 TEXT NOT NULL, repo TEXT NOT NULL,
    repo_id INTEGER NOT NULL, commit_sha TEXT NOT NULL, nsfw INTEGER, PRIMARY KEY(kind,id,sha256)
  )`);
  // NULL means the installation predates NSFW metadata. Do not infer it from a package ID.
  if (!db.prepare('PRAGMA table_info(mod_github_sources)').all().some(column => column.name === 'nsfw')) {
    db.exec('ALTER TABLE mod_github_sources ADD COLUMN nsfw INTEGER');
  }
  const find = db.prepare(`SELECT repo, repo_id AS repoId, commit_sha AS "commit", nsfw
    FROM mod_github_sources WHERE kind=? AND id=? AND sha256=?`);
  const save = db.prepare(`INSERT OR REPLACE INTO mod_github_sources
    (kind,id,sha256,repo,repo_id,commit_sha,nsfw) VALUES(?,?,?,?,?,?,?)`);
  // A publisher may also add the warning after releasing the same files.
  const fill = db.prepare(`UPDATE mod_github_sources SET nsfw=1
    WHERE kind=? AND id=? AND sha256=? AND repo_id=? AND nsfw IS NOT 1`);

  function get(type, row) {
    if (!row || row.localSource || (type === 'code' && !row.library)) return;
    const source = find.get(type, row.id, row.sha256);
    if (source) source.nsfw = source.nsfw === 1;
    return source;
  }
  function view(mods, extensions) {
    const origins = {};
    for (const [type, rows] of [['content', mods], ['code', extensions]]) {
      for (const row of rows) {
        const source = get(type, row);
        if (source) origins[type + ':' + row.id] = source;
      }
    }
    return origins;
  }
  function record(rows, source, nsfw) {
    for (const { type, id, sha256, change } of rows) {
      if (change !== 'same') save.run(type, id, sha256, source.repo, source.repoId, source.commit, nsfw ? 1 : 0);
    }
  }
  function backfillNsfw(rows, repoId) {
    let changed = 0;
    for (const row of rows) {
      if (row.change === 'same' && !row.conflict) changed += fill.run(row.type, row.id, row.sha256, repoId).changes;
    }
    return changed > 0;
  }
  return { get, view, record, backfillNsfw };
}
