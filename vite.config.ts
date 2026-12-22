import { defineConfig, type Plugin, type UserConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { execFile } from 'node:child_process'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { decoderCsp, headers, productionCsp } from './src/security/policy.ts'
import pkg from './package.json' with { type: 'json' }

// The pinned official wasm-bindgen package targets Node. Replace only the
// filesystem loader and CommonJS exports. Do not fetch a WebAssembly asset.
function icedBrowser(): Plugin {
  const id = 'virtual:local-iced'
  return {
    name: 'local-iced-browser',
    enforce: 'pre',
    resolveId(source) {
      if (source === 'iced-x86') return id
    },
    load(source) {
      if (source !== id) return
      const checked = (file: string, hash: string) => {
        const bytes = readFileSync('node_modules/iced-x86/' + file)
        if (createHash('sha256').update(bytes).digest('hex') !== hash)
          throw Error('Review changed iced-x86 artifact: ' + file)
        return bytes
      }
      const js = checked(
        'iced_x86.js',
        '48dfb7549cbbd67a1462166d68f122ff1e711a64de7aa96fee74a269b293814a',
      ).toString()
      const wasm = checked(
        'iced_x86_bg.wasm',
        '4691a3806a6ba0bef8df0e0ebd1269976fb38e5c1a247ed6627c0fce73511aed',
      )
      const esm = js
        .replace(/^exports\.(\w+) = \1;$/gm, 'export { $1 };')
        .replace(
          /^const wasmPath = .+\nconst wasmBytes = .+$/m,
          "const wasmBytes = Uint8Array.from(atob('" +
            wasm.toString('base64') +
            "'), c => c.charCodeAt(0));",
        )
      if (/^exports\.|^const wasmPath/m.test(esm)) throw Error('Unexpected iced-x86 glue')
      return esm
    },
  }
}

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
      .filter((f) => /\.(tsx?|css|dat|txt|c|s|json)$/.test(f))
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
    optimizeDeps: { exclude: ['iced-x86'] },
    worker: {
      plugins: () => [icedBrowser()],
      rollupOptions: {
        output: {
          banner: (chunk) =>
            chunk.name.startsWith('disassemble.worker')
              ? '/*!\n' + readFileSync('node_modules/iced-x86/LICENSE.txt', 'utf8') + '\n*/'
              : '',
        },
      },
    },
    plugins: [
      react(),
      icedBrowser(),
      {
        name: 'scoped-response-headers',
        configureServer(server) {
          server.middlewares.use((request, response, next) => {
            if (request.url?.split('?')[0] === '/src/workers/disassemble.worker.ts')
              response.setHeader('Content-Security-Policy', decoderCsp)
            next()
          })
        },
        configurePreviewServer(server) {
          server.middlewares.use((request, response, next) => {
            const document = request.url === '/' || request.url === '/index.html'
            for (const [key, value] of Object.entries(headers))
              response.setHeader(
                key,
                key === 'Content-Security-Policy' &&
                  /^\/assets\/disassemble\.worker-[\w-]+\.js$/.test(request.url ?? '')
                  ? decoderCsp
                  : document && key === 'Content-Security-Policy'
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
              source: JSON.stringify({ info, headers, decoderCsp }),
            })
        },
      },
    ],
    // Vite sets cache-control after middleware. Keep the final static headers
    // authoritative for all assets while the middleware scopes CSP per path.
    preview: { headers: { 'Cache-Control': headers['Cache-Control'] } },
    build: {
      outDir: offline ? 'dist-offline' : enrichment ? 'dist-enrichment' : 'dist',
      assetsInlineLimit: 0,
      modulePreload: false,
      sourcemap: false,
    },
  }
})
