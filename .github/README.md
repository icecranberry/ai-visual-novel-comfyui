# Neighborly.EXE

Private development repository for the international edition of 邻舍.EXE. The app runs locally. The Chinese project remains the upstream source for shared features. International releases, version numbers, translations and packaging live here.

## Development

Use Node.js 22 and npm. From the project root, install the two sets of dependencies with `npm --prefix agent-core ci` and `npm --prefix web-ui ci`. Run `npm run dev` for the full development environment. Consult the terminal for the selected ports. For frontend work with an existing international backend, use `npm --prefix web-ui run dev` and set `NEIGHBORLY_AGENT_PORT` if needed. The Vue production build uses `npm --prefix web-ui run build`.

Local application data belongs to this checkout. Keep the global database separate from the Chinese edition. Existing documents named README.md and README_EN.md at the repository root describe the upstream distribution. They are not download links for Neighborly.EXE.

## Internationalization

The web interface and chat replies have independent language settings. The first set of screens supports Simplified Chinese, Japanese, English, Korean, German, French and Russian. Some areas still use Chinese. To preview longer labels before translations are ready, run `npm.cmd --prefix web-ui run dev -- --mode i18n-layout` with the international backend running.

See the [维护手册](../international/README.md) for the import and translation workflow and [界面适配与检查记录](../international/layout.md) for the screen sizes, dialogs and remaining gaps.

## Development branches

- `main` carries the international product.
- `cn-source` tracks reviewed snapshots of committed source files. See [the source reference](../.cn-source.json) for the precise upstream commit.
- `codex/sync-cn-…` branches hold a proposed import for review. Keep the merge parents when integrating them.

From PowerShell, run `npm.cmd run sync:cn` for a read-only preview. By default the importer uses the sibling Generate-image-agent checkout. Set `NEIGHBORLY_CN_SOURCE` to override it. A fresh clone uses `origin/cn-source` until the first import creates a local tracking branch. Never use an upstream repository as the push target for global releases.
