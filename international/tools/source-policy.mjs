// Import committed files only. Keep this policy in the global branch.
export const policyVersion = 2
const rootFiles = new Set(['.gitignore', 'AGENTS.md', 'README.md', 'README_EN.md',
  'ecosystem.config.cjs', 'package.json', 'package-lock.json'])
const sourceRoots = /^(?:agent-core|android-shell|docs|games\/official|launcher|mods\/sdk|scripts|tts-service|vector-service|web-ui)\//
const ignored = /^(?:agent-core\/(?:public|data|\.mod-library)|android-shell\/(?:\.gradle|build|app\/build)|launcher\/(?:build_cache|build|dist)|vector-service\/(?:models|chroma_data)|tts-service\/(?:cache|runtime|dist|logs))(?:\/|$)/
const unsafePath = /(?:^|\/)(?:node_modules|\.git|\.env(?:\..+)?|\.npmrc|\.gitmodules|\.gitattributes|\.ssh|\.github|__pycache__|\.venv|venv|local\.properties|credentials?\.json|launcher_config\.json|[^/]*\.(?:log|db(?:-wal|-shm)?|sqlite3?|pem|key|keystore|jks|p12|pfx|apk|exe|zip|tmp\.json))(?:\/|$)/i

export function includeFile(file) {
  if (file === 'agent-core/.env.example') return true
  if (rootFiles.has(file)) return true
  if (!sourceRoots.test(file) || ignored.test(file) || unsafePath.test(file)) return false
  if (file.split('/').some(part => !part || part === '..' || part === '.' || /[\\:\x00-\x1f]/.test(part))) {
    throw Error('Unexpected source path: ' + file)
  }
  return true
}

// Review changes to any of these upstream files before allowing a new snapshot.
// Raw contents and CN history never enter the global object database.
const reviewed = {
  'agent-core/src/services/memory/memoryProviders.js': '3a703ffe9aa1e28e2420d313e350f285e1378cce',
  'agent-core/src/services/weatherService.js': 'fc318bdb8c0e3fdd2a311ce18de62745f72ce029',
  'android-shell/app/build.gradle.kts': 'cc6be87c468dd62a05caa55e724b753bdf638bb7',
}

export function sanitize(file, oid, bytes) {
  if (reviewed[file] && reviewed[file] !== oid) {
    throw Error('Review updated credential-bearing file in source-policy.mjs before importing: ' + file)
  }
  if (/\.(avif|woff2?|ttf|webp|png|jpg|mp3|ogg|wav|wasm|ico)$/i.test(file)) return bytes
  let text = bytes.toString('utf8')
  if (file.endsWith('/memory/memoryProviders.js')) {
    text = text.replace(/const _k = [\s\S]*?(?=function endpoint\()/, [
      'function builtinProvider(kind) {',
      "  const prefix = kind === 'reranker' ? 'LINSHE_RERANK_' : 'LINSHE_EMBED_';",
      "  return { enabled: true, provider: 'custom', timeoutMs: 8000,",
      "    baseURL: process.env[prefix + 'URL'], model: process.env[prefix + 'MODEL'], apiKey: process.env[prefix + 'KEY'] };",
      '}', '', '',
    ].join('\n')).replace('return readFailureState()[kind] < DAILY_FAILURE_LIMIT;',
      'return isCompleteUserProvider(builtinProvider(kind)) && readFailureState()[kind] < DAILY_FAILURE_LIMIT;')
    if (!text.includes('LINSHE_EMBED_') || !text.includes('isCompleteUserProvider(builtinProvider(kind))')) throw Error(file)
  } else if (file.endsWith('/weatherService.js')) {
    text = text.replace(/const _a = [\s\S]*?(?=const _z = )/, [
      "const _p = process.env.QWEATHER_PROJECT_ID;",
      "const _k = process.env.QWEATHER_KEY_ID;",
      "const _u = process.env.QWEATHER_GEO_URL;",
      "const hourlyEndpoint = _u && new URL('/weather/v1/hourly/', _u).href;",
      "const _w = process.env.QWEATHER_DEFAULT_CITY || 'Shanghai';",
      "const weatherConfigured = Boolean(_p && _k && _u && process.env.QWEATHER_PRIVATE_KEY);", '',
    ].join('\n')).replace('const pem = _d(_a);', "const pem = process.env.QWEATHER_PRIVATE_KEY?.replace(/\\\\n/g, '\\n');")
      .replaceAll('if (!config.features.weather)', 'if (!weatherConfigured || !config.features.weather)')
      .replace('export async function triggerUpdate() {', 'export async function triggerUpdate() {\n  if (!weatherConfigured) return;')
    if (!text.includes('const weatherConfigured') || text.includes('_d(_a)')) throw Error(file)
  } else if (file === 'android-shell/app/build.gradle.kts') {
    text = text.replace(/    signingConfigs \{[\s\S]*?(?=    compileOptions \{)/, [
      '    val signingPath = System.getenv("LINSHE_ANDROID_KEYSTORE")',
      '    if (!signingPath.isNullOrBlank()) {',
      '        signingConfigs.create("release") {',
      '            storeFile = rootProject.file(signingPath)',
      '            storePassword = System.getenv("LINSHE_ANDROID_STORE_PASSWORD")',
      '            keyAlias = System.getenv("LINSHE_ANDROID_KEY_ALIAS")',
      '            keyPassword = System.getenv("LINSHE_ANDROID_KEY_PASSWORD")',
      '        }',
      '    }',
      '    buildTypes {',
      '        release {',
      '            isMinifyEnabled = false',
      '            signingConfig = signingConfigs.findByName("release")',
      '        }',
      '    }', '', '',
    ].join('\n'))
    if (!text.includes('LINSHE_ANDROID_KEYSTORE') || text.includes('release.keystore')) throw Error(file)
  }
  if (/(?:-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|(?:ghp_|github_pat_|sk-(?:proj-)?)[A-Za-z0-9_-]{20,}|AKIA[A-Z0-9]{16}|^const _\w+\s*=\s*(?:_d\()?['"][a-f\d]{28,}|(?:storePassword|keyPassword)\s*=\s*["'])/m.test(text)) {
    throw Error('Possible credential. Review source without printing its value: ' + file)
  }
  return reviewed[file] ? Buffer.from(text) : bytes
}
