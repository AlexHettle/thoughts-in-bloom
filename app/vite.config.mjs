import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readdirSync } from 'node:fs'

// Vite copies public/ even when Git ignores a file there. Check it before
// serving or building so that a misplaced pond export stays private.
const art = new Set(['pond.png', 'seal.svg'])
for (const file of readdirSync(new URL('./public/', import.meta.url), {withFileTypes:true})) {
  if (!file.isFile() || !art.delete(file.name)) {
    throw Error('Unexpected file in public/. Keep only the reviewed pond print and seal here.')
  }
}
if (art.size) throw Error('Missing public artwork: '+[...art].join(', '))

export default defineConfig({
  base: './',
  server: {
    watch: { ignored: ['**/.smoke/**', '**/release/**', '**/backups/**', '**/*.sqlite*'] },
    fs: {
      deny: [
        '.env', '.env.*', '*.{crt,pem,key,pfx,p12}', '**/.git/**', '.npmrc',
        '**/.smoke/**', '**/backups/**', '**/release/**', '*.sqlite*', '*.db*',
        'Thoughts in Bloom*.json', 'backup.json', '*.backup.json', '*.exe',
      ],
    },
  },
  plugins: [
    react(),
    {
      name: 'local-preview',
      apply: 'serve',
      // Vite injects React Refresh and opens a loopback WebSocket in development.
      transformIndexHtml(html) {
        return html.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
          .replace("connect-src 'none'", "connect-src 'self' ws://127.0.0.1:*")
      },
    },
  ],
})
