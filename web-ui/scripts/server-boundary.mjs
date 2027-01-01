// Keep server adapters out of Vite, even when a developer imports one by mistake.
const serverFiles = ['bundledWeather.js', 'bundledProvider.js']
const serverOnly = new Set(serverFiles.map(file => file.toLowerCase()))

export function serverBoundary() {
  return {
    name: 'neighborly-server-adapters',
    enforce: 'pre',
    config() {
      // Explicitly keep Vite's default deny patterns along with project signing files.
      return { server: { fs: { deny: [
        '.env', '.env.*', '*.{crt,pem}', '**/.git/**', '*.{key,jks,keystore,p12,pfx}',
        ...serverFiles.map(file => '**/' + file),
      ] } } }
    },
    load(id) {
      const name = id.split(/[?#]/,1)[0].split(/[/\\]/).pop().toLowerCase()
      if (serverOnly.has(name)) this.error('Server-only adapter cannot be used in the web client')
    },
  }
}
