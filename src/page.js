import { cidFromDigest, ipfsDigest, readPiece, same } from './chain.js'
import { render } from './render.js'

const T = {
  en: {
    title: 'Check a generative piece', lead: 'Reads the artwork’s code and seed from Algorand, draws the piece again in your browser and compares it with the image recorded in the NFT.', asset: 'NFT id (asset id)', network: 'Network', go: 'Check', save: 'Save the redrawn image',
    how: 'What is checked', h1: 'The code and the seed are read from the collection’s contract, not from any website.', h2: 'The piece is redrawn from scratch and its fingerprint is compared with the one in the NFT.', h3: 'Nothing is signed and no wallet is needed.', limits: 'It proves that the image comes from that code and that seed. It does not judge who the artist is, or the price. It currently recognises collections made with the AetheraMarket contract.',
    reading: 'Reading Algorand…', drawing: 'Drawing the piece…', good: 'Verified: the image is identical', bad: 'The image does not match', warn: 'The image is identical, but read the notes', noimage: 'No image recorded yet, so there is nothing to compare',
    creator: 'Created by the collection’s contract', program: 'Known contract: it cannot be changed, and the art code was frozen before the first sale', seed: 'The seed comes from the block fixed at purchase', locked: 'The NFT can no longer be edited', picture: 'Redrawn image equals the recorded one', unknown: 'not checked',
    dapp: 'Contract', number: 'Piece', seedv: 'Seed', cid: 'Image', codev: 'Code (SHA-256)',
    'bad-id': 'Type the NFT’s number, digits only.', 'not-found': 'That NFT does not exist on this network.', 'not-generative': 'That NFT is not from a collection this page recognises.', 'not-revealed': 'That piece has no seed yet.', quota: 'The public node has reached its limit. Try again later.', network_: 'Algorand could not be read. Try again.', timeout: 'The artwork took too long to draw.', art: 'The artwork’s code failed: ',
  },
  es: {
    title: 'Comprueba una pieza generativa', lead: 'Lee de Algorand el código y la semilla de la obra, vuelve a dibujar la pieza en tu navegador y la compara con la imagen anotada en el NFT.', asset: 'Número del NFT (asset id)', network: 'Red', go: 'Comprobar', save: 'Guardar la imagen redibujada',
    how: 'Qué se comprueba', h1: 'El código y la semilla se leen del contrato de la colección, no de ninguna web.', h2: 'La pieza se dibuja desde cero y su huella se compara con la del NFT.', h3: 'No se firma nada ni hace falta billetera.', limits: 'Demuestra que la imagen sale de ese código y esa semilla. No valora quién es el artista ni el precio. Por ahora reconoce colecciones hechas con el contrato de AetheraMarket.',
    reading: 'Leyendo Algorand…', drawing: 'Dibujando la pieza…', good: 'Comprobada: la imagen es idéntica', bad: 'La imagen no coincide', warn: 'La imagen es idéntica, pero lee las notas', noimage: 'Aún no hay imagen anotada, así que no hay nada que comparar',
    creator: 'Creada por el contrato de la colección', program: 'Contrato conocido: no se puede cambiar y el código del arte quedó congelado antes de la primera venta', seed: 'La semilla sale del bloque fijado en la compra', locked: 'El NFT ya no se puede modificar', picture: 'La imagen redibujada es igual a la anotada', unknown: 'sin comprobar',
    dapp: 'Contrato', number: 'Pieza', seedv: 'Semilla', cid: 'Imagen', codev: 'Código (SHA-256)',
    'bad-id': 'Escribe el número del NFT, solo cifras.', 'not-found': 'Ese NFT no existe en esta red.', 'not-generative': 'Ese NFT no es de una colección que esta página reconozca.', 'not-revealed': 'Esa pieza aún no tiene semilla.', quota: 'El nodo público ha llegado a su límite. Prueba más tarde.', network_: 'No se ha podido leer Algorand. Prueba otra vez.', timeout: 'La obra ha tardado demasiado en dibujarse.', art: 'El código de la obra ha fallado: ',
  },
}
const $ = (id) => document.getElementById(id), query = new URLSearchParams(location.search)
let lang = query.get('lang') ?? (navigator.language.startsWith('es') ? 'es' : 'en'); if (!T[lang]) lang = 'en'
let state = null, loop, saved, run = 0

function show() {
  const t = T[lang]; document.documentElement.lang = lang; document.title = t.title + ' · Aethera Labs'; $('lang').textContent = lang === 'es' ? 'English' : 'Español'
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t[e.dataset.t]
  $('result').hidden = !state; if (!state) return
  const { step, error, piece: p, match } = state; let cls = '', msg = t[step]
  if (error) { cls = 'no'; msg = error.startsWith('art: ') ? t.art + error.slice(5) : t[error] ?? t.network_ }
  else if (step === 'done') { const ok = p.checks.program && p.checks.locked && p.checks.seed !== false; [cls, msg] = match === null ? ['maybe', t.noimage] : !match ? ['no', t.bad] : ok ? ['yes', t.good] : ['maybe', t.warn] }
  $('verdict').className = cls; $('verdict').textContent = msg; $('name').textContent = p?.name ?? ''
  $('checks').replaceChildren(...(p ? [...Object.entries(p.checks), ...(step === 'done' ? [['picture', match]] : [])].map(([k, v]) => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.className = v ? 'yes' : v === null ? 'maybe' : 'no'; b.textContent = v ? '✓' : v === null ? '–' : '✗'; s.textContent = t[k] + (v === null ? ` (${t.unknown})` : ''); li.append(b, s); return li }) : []))
  $('facts').replaceChildren(...(p ? [['dapp', p.app], ['number', p.number], ['seedv', p.seed], ['codev', p.codeHash], ...(p.image ? [['cid', cidFromDigest(p.image)]] : [])].flatMap(([k, v]) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = t[k]; b.textContent = v; return [a, b] }) : []))
}
function paint(x, palette, N) { const c = $('canvas'); if (c.width !== N) c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N); x.forEach((v, i) => { const [r, gg, b] = palette[v]; im.data.set([r, gg, b, 255], i * 4) }); g.putImageData(im, 0, 0) }

async function check(id, network) {
  const mine = ++run, set = (s) => { if (mine === run) { state = { ...state, ...s }; show() } }
  clearInterval(loop); if (saved) URL.revokeObjectURL(saved); $('save').hidden = true; $('go').disabled = true; $('bar').hidden = false; $('bar').value = 0; $('canvas').getContext('2d').clearRect(0, 0, 1024, 1024); state = null; set({ step: 'reading' })
  try {
    const piece = await readPiece(id, network); set({ step: 'drawing', piece }); const frames = []; let pal, size
    const { file } = await render(piece.code, piece.seed, (n, x, palette, N, F) => { frames.push(x); pal = palette; size = N; $('bar').value = (n + 1) / F; if (n % 6 === 0) paint(x, palette, N) })
    set({ step: 'done', match: piece.image ? same(await ipfsDigest(file), piece.image) : null })
    saved = URL.createObjectURL(new Blob([file], { type: 'image/gif' })); Object.assign($('save'), { href: saved, download: `${piece.assetId}.gif`, hidden: false })
    let n = 0; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) loop = setInterval(() => { n = (n + 1) % frames.length; paint(frames[n], pal, size) }, 1000 / 12)
  } catch (e) { set({ error: e.message }) } finally { $('go').disabled = false; $('bar').hidden = true }
}
$('lang').onclick = () => { lang = lang === 'es' ? 'en' : 'es'; show() }
$('form').onsubmit = (e) => { e.preventDefault(); const id = $('asset').value.trim(), network = $('network').value; history.replaceState(null, '', `?asset=${encodeURIComponent(id)}&network=${network}&lang=${lang}`); check(id, network) }
show(); if (query.get('network') === 'testnet') $('network').value = 'testnet'
if (query.get('asset')) { $('asset').value = query.get('asset'); check($('asset').value, $('network').value) }
