import { defineConfig, type UserConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { headers, productionCsp } from './src/security/policy.ts'
import pkg from './package.json' with { type: 'json' }

async function identify(edition: string) {
  const git = async (...args: string[]) =>
    (await promisify(execFile)('git', args, { encoding: 'utf8' })).stdout.trim()
  const repo = existsSync('.git')
  const commit = repo ? await git('rev-parse', 'HEAD') : process.env.BAS_SNAPSHOT_REVISION
  const dirty = repo
    ? Boolean(await git('status', '--porcelain'))
    : process.env.BAS_SNAPSHOT_DIRTY !== '0'
  const files = [
    'package.json',
    'package-lock.json',
    'index.html',
    'vite.config.ts',
    'public/mark.svg',
    ...readdirSync('src', { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.(tsx?|css|dat|txt)$/.test(f))
      .map((f) => 'src/' + f.replaceAll('\\', '/')),
  ].sort()
  const h = createHash('sha256')
  for (const f of files)
    h.update(f + '\0').update(createHash('sha256').update(readFileSync(f)).digest())
  const source = h.digest('hex')
  return {
    edition,
    version: pkg.version,
    commit: commit && /^[0-9a-f]{40}$/.test(commit) ? commit : null,
    dirty,
    source,
    id: pkg.version + '-' + edition.toLowerCase() + '-' + source.slice(0, 12),
  }
}
export default defineConfig(async ({ command, mode, isPreview }): Promise<UserConfig> => {
  const offline = mode === 'offline'
  const enrichment =
    mode === 'enrichment' || (mode === 'development' && command === 'serve' && !isPreview)
  const csp = enrichment
    ? productionCsp.replace(
        "connect-src 'none'",
        'connect-src https://rdap.verisign.com https://api.certspotter.com https://dns.google',
      )
    : productionCsp
  const info = await identify(
    command === 'serve' && !isPreview ? 'Development' : offline ? 'Offline' : 'Web',
  )
  if (enrichment) info.id += '-opt-in'
  return {
    base: '/',
    envDir: false,
    define: {
      __ENRICHMENT__: JSON.stringify(enrichment),
      __VERSION__: JSON.stringify(pkg.version),
      __BUILD__: JSON.stringify(info),
    },
    plugins: [
      react(),
      {
        name: 'enrichment-preview-headers',
        configurePreviewServer(server) {
          if (!enrichment) return
          server.middlewares.use((request, response, next) => {
            const document = request.url === '/' || request.url === '/index.html'
            for (const [key, value] of Object.entries(headers))
              response.setHeader(
                key,
                document && key === 'Content-Security-Policy'
                  ? csp + "; frame-ancestors 'none'"
                  : value,
              )
            next()
          })
        },
      },
      {
        name: 'local-suffix-rules',
        transform(_, id) {
          if (!id.endsWith('/public_suffix_list.dat?raw')) return
          const text = readFileSync('src/data/public_suffix_list.dat', 'utf8')
          const list = text
            .split('\n')
            .filter(
              (line) =>
                line && (!line.startsWith('//') || line.includes('===BEGIN PRIVATE DOMAINS===')),
            )
          // Group consecutive rules by their common tail. Keep order and the private boundary.
          const packed: string[] = []
          for (let i = 0; i < list.length;) {
            const rule = list[i++]
            const at = rule.indexOf('.')
            if (at < 0 || rule.startsWith('//')) {
              packed.push(rule)
              continue
            }
            const tail = rule.slice(at)
            const labels = [rule.slice(0, at)]
            while (i < list.length && list[i].endsWith(tail))
              labels.push(list[i++].slice(0, -tail.length))
            packed.push(labels.length === 1 ? rule : tail + '=' + labels.join(','))
          }
          return 'export default ' + JSON.stringify(packed.join('\n'))
        },
      },
      {
        name: 'production-csp',
        apply: 'build',
        transformIndexHtml() {
          return [
            {
              tag: 'meta',
              attrs: { 'http-equiv': 'Content-Security-Policy', content: csp },
              injectTo: 'head-prepend',
            },
          ]
        },
        generateBundle() {
          if (offline)
            this.emitFile({
              type: 'asset',
              fileName: 'build.json',
              source: JSON.stringify({ info, headers }),
            })
        },
      },
    ],
    preview: { headers: enrichment ? undefined : headers },
    build: {
      outDir: offline ? 'dist-offline' : enrichment ? 'dist-enrichment' : 'dist',
      assetsInlineLimit: 0,
      modulePreload: false,
      sourcemap: false,
    },
  }
})
