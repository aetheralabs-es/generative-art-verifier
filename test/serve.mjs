// node test/serve.mjs · Serves the page on http://127.0.0.1:8793 answering Algorand requests from fixtures/, so it works offline.
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' }
const patch = `<script>{const real=fetch.bind(self);self.fetch=(u,o)=>{u=String(u);const f=/block/.test(u)?'block':/transactions/.test(u)?'acfg':/assets/.test(u)?'asset':/Y29kaWdv/.test(u)?'code':/box/.test(u)?'p1':'app';return real('/test/fixtures/'+(new URLSearchParams(location.search).get('asset'))+'/'+f+'.json',o)}}</script>`
http.createServer((q, r) => {
  const p = path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), f = path.join(root, p === '/' ? 'index.html' : p)
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.writeHead(404).end()
  let b = fs.readFileSync(f); if (p === '/') b = b.toString().replace("connect-src ", "connect-src 'self' ").replace('<script type="module"', patch + '<script type="module"')
  r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'text/plain' }).end(b)
}).listen(8793, '127.0.0.1')
