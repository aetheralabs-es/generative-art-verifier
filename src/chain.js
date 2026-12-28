// Reads a piece from Algorand and checks what the chain can prove. No dependencies; works in browsers and in Node 20+.
import { PROGRAMS } from './programs.js'

export const NETWORKS = Object.fromEntries(['mainnet', 'testnet'].map((n) => [n, { algod: `https://${n}-api.4160.nodely.dev`, indexer: `https://${n}-idx.4160.nodely.dev` }]))
const URL_TEMPLATE = 'template-ipfs://{ipfscid:0:dag-pb:reserve:sha2-256}'
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const text = new TextEncoder()

export const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
export const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i])
export const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const toB64 = (b) => btoa(String.fromCharCode(...b))
const join = (...l) => { const r = new Uint8Array(l.reduce((n, b) => n + b.length, 0)); let i = 0; for (const b of l) { r.set(b, i); i += b.length } return r }
const uint64 = (n) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(n)); return b }
const readUint64 = (b, i) => Number(new DataView(b.buffer, b.byteOffset).getBigUint64(i))
export const sha256 = async (b) => new Uint8Array(await crypto.subtle.digest('SHA-256', b))

// ---- SHA-512/256: Algorand addresses use it and Web Crypto does not offer it. The constants are computed, not typed.
const M = (1n << 64n) - 1n, rot = (x, n) => ((x >> n) | (x << (64n - n))) & M
const primes = []; for (let i = 2; primes.length < 80; i++) if (primes.every((p) => i % p)) primes.push(i)
const root = (n, k) => { let a = 0n, b = 1n << 80n; while (a < b) { const m = (a + b + 1n) >> 1n; if (m ** k <= n) a = m; else b = m - 1n } return a & M }
const K = primes.map((p) => root(BigInt(p) << 192n, 3n)), H512 = primes.slice(0, 8).map((p) => root(BigInt(p) << 128n, 2n))
function sha512(data, start) {
  const len = data.length, all = new Uint8Array(Math.ceil((len + 17) / 128) * 128), h = [...start], w = []
  all.set(data); all[len] = 0x80; const v = new DataView(all.buffer); v.setBigUint64(all.length - 8, BigInt(len) * 8n)
  for (let o = 0; o < all.length; o += 128) {
    for (let i = 0; i < 16; i++) w[i] = v.getBigUint64(o + i * 8)
    for (let i = 16; i < 80; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = (w[i - 16] + (rot(x, 1n) ^ rot(x, 8n) ^ (x >> 7n)) + w[i - 7] + (rot(y, 19n) ^ rot(y, 61n) ^ (y >> 6n))) & M }
    let [a, b, c, d, e, f, g, z] = h
    for (let i = 0; i < 80; i++) {
      const t1 = (z + (rot(e, 14n) ^ rot(e, 18n) ^ rot(e, 41n)) + ((e & f) ^ (~e & M & g)) + K[i] + w[i]) & M, t2 = ((rot(a, 28n) ^ rot(a, 34n) ^ rot(a, 39n)) + ((a & b) ^ (a & c) ^ (b & c))) & M
      z = g; g = f; f = e; e = (d + t1) & M; d = c; c = b; b = a; a = (t1 + t2) & M
    }
    ;[a, b, c, d, e, f, g, z].forEach((x, i) => { h[i] = (h[i] + x) & M })
  }
  const r = new DataView(new ArrayBuffer(64)); h.forEach((x, i) => r.setBigUint64(i * 8, x)); return new Uint8Array(r.buffer)
}
const IV = (() => { const v = new DataView(sha512(text.encode('SHA-512/256'), H512.map((x) => x ^ 0xa5a5a5a5a5a5a5a5n)).buffer); return Array.from({ length: 8 }, (_, i) => v.getBigUint64(i * 8)) })()
export const sha512_256 = (b) => sha512(b, IV).slice(0, 32)

// ---- Addresses and content identifiers
export function encodeAddress(key) {
  const b = join(key, sha512_256(key).slice(28)); let bits = 0, v = 0, s = ''
  for (const x of b) { v = (v << 8) | x; bits += 8; while (bits >= 5) { bits -= 5; s += B32[(v >> bits) & 31] } v &= 31 }
  return bits ? s + B32[(v << (5 - bits)) & 31] : s
}
export function decodeAddress(s) {
  const o = []; let bits = 0, v = 0; for (const c of s) { const i = B32.indexOf(c); if (i < 0) throw new Error('Bad address'); v = (v << 5) | i; bits += 5; if (bits >= 8) { bits -= 8; o.push((v >> bits) & 255); v &= (1 << bits) - 1 } }
  const key = Uint8Array.from(o.slice(0, 32)); if (encodeAddress(key) !== s) throw new Error('Bad address'); return key
}
export const appAddress = (id) => encodeAddress(sha512_256(join(text.encode('appID'), uint64(id))))
export function cidFromDigest(d) { let n = BigInt('0x1220' + hex(d)), s = ''; while (n) { s = B58[Number(n % 58n)] + s; n /= 58n } return s }

// SHA-256 digest inside the CIDv0 that `ipfs add --cid-version=0` gives a file: 256 KiB chunks in UnixFS, plus a linking node when there are several
const CHUNK = 262144, varint = (n) => { const b = []; while (n > 127) { b.push((n % 128) | 128); n = Math.floor(n / 128) } b.push(n); return Uint8Array.from(b) }
const num = (f, n) => join([f << 3], varint(n)), bytes = (f, b) => join([(f << 3) | 2], varint(b.length), b)
export async function ipfsDigest(file) {
  const leaves = []
  for (let i = 0; i < Math.max(1, file.length); i += CHUNK) { const c = file.subarray(i, i + CHUNK), n = bytes(1, join(num(1, 2), c.length ? bytes(2, c) : [], num(3, c.length))); leaves.push({ hash: await sha256(n), size: n.length, data: c.length }) }
  if (leaves.length > 174) throw new Error('File too large'); if (leaves.length === 1) return leaves[0].hash
  return sha256(join(...leaves.map((l) => bytes(2, join(bytes(1, join([0x12, 0x20], l.hash)), bytes(2, []), num(3, l.size)))), bytes(1, join(num(1, 2), num(3, file.length), ...leaves.map((l) => num(4, l.data))))))
}

// ---- Reading
export async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) })
  if (r.status === 404) throw new Error('not-found'); if (r.status === 403 || r.status === 429) throw new Error('quota'); if (!r.ok) throw new Error('network')
  return r.json()
}
export async function gunzip(b, max = 5e6) {
  const rd = new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(), l = []; let n = 0
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > max) { rd.cancel(); throw new Error('code-too-large') } l.push(value) }
  return new TextDecoder('utf-8', { fatal: true }).decode(join(...l))
}

/**
 * Everything the chain says about a piece, with one entry per check: true, false or null (could not be checked).
 * The indexer is only asked for the application id, and its answer is checked against the asset's creator address.
 */
export async function readPiece(assetId, network, read = get) {
  if (!/^[1-9]\d{0,15}$/.test(String(assetId))) throw new Error('bad-id')
  const net = NETWORKS[network], asset = (await read(`${net.algod}/v2/assets/${assetId}`)).params
  const { transactions } = await read(`${net.indexer}/v2/assets/${assetId}/transactions?tx-type=acfg&limit=10`)
  const app = transactions.map((t) => t['application-transaction']?.['application-id']).find((id) => id && appAddress(id) === asset.creator)
  if (!app) throw new Error('not-generative')
  const number = Number(/#([1-9]\d{0,8})$/.exec(asset.name ?? '')?.[1]); if (!number) throw new Error('not-generative')
  const box = async (name) => fromB64((await read(`${net.algod}/v2/applications/${app}/box?name=b64:${encodeURIComponent(toB64(name))}`)).value)
  const [info, piece, packed] = await Promise.all([read(`${net.algod}/v2/applications/${app}`), box(join(text.encode('p'), uint64(number))), box(text.encode('codigo'))])
  if (piece.length !== 81 || readUint64(piece, 0) !== Number(assetId)) throw new Error('not-generative')
  const round = readUint64(piece, 40), seed = piece.slice(48, 80), linked = !!(piece[80] & 128); if (seed.every((x) => !x)) throw new Error('not-revealed')
  const programHash = hex(await sha256(fromB64(info.params['approval-program'])))
  let fairSeed = null // contracts from before 25 Dec 2026 do not keep the round
  if (round) try { const b = await read(`${net.algod}/v2/blocks/${round}?header-only=true&format=json`); fairSeed = same(await sha256(join(fromB64(b.block.seed), uint64(app), uint64(number))), seed) } catch { /* old blocks may not be available: stays null */ }
  return {
    assetId: Number(assetId), app, number, name: asset.name, round, seed: hex(seed), code: await gunzip(packed), codeHash: hex(await sha256(packed)),
    image: linked && asset.url === URL_TEMPLATE ? decodeAddress(asset.reserve) : null,
    checks: { creator: true, program: (PROGRAMS[network] ?? []).includes(programHash), seed: fairSeed, locked: !asset.manager && !asset.freeze && !asset.clawback },
  }
}
