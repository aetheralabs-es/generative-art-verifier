// Draft: a declaration that says how an NFT image is made again. See DECLARATION.md. It only reads Algorand boxes, never other addresses.
import { NETWORKS, cidFromDigest, decodeAddress, fromB64, get, gunzip, hex, same, sha256 } from './chain.js'

export const ENVIRONMENTS = ['aethera-js-1'], URL_TEMPLATE = 'template-ipfs://{ipfscid:0:dag-pb:reserve:sha2-256}'
const HEX = /^[0-9a-f]{64}$/, whole = (n, max) => Number.isInteger(n) && n >= 0 && n <= max
const url64 = (b) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** ARC-90 address of an application box */
export const boxUri = (app, name, network = 'mainnet') => `algorand://${network === 'mainnet' ? '' : `net:${network}/`}app/${app}?box=${url64(name)}`
export function parseBoxUri(uri) {
  const m = /^algorand:\/\/(?:net:([a-z]+)\/)?app\/([1-9]\d{0,15})\?box=([\w-]{1,86})={0,2}$/.exec(uri); if (!m || !NETWORKS[m[1] ?? 'mainnet']) throw new Error('bad-uri')
  return { network: m[1] ?? 'mainnet', app: Number(m[2]), box: m[3].replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(m[3].length / 4) * 4, '=') }
}

/** Declaration of a piece read by readPiece() */
export function declare(piece, network = 'mainnet') {
  const name = new Uint8Array(9); name[0] = 112; new DataView(name.buffer).setBigUint64(1, BigInt(piece.number))
  return {
    version: 0, environment: 'aethera-js-1',
    code: { uri: boxUri(piece.app, new TextEncoder().encode('codigo'), network), encoding: 'gzip', sha256: piece.codeHash },
    seed: { uri: boxUri(piece.app, name, network), offset: 48, length: 32, ...(piece.round && { origin: { type: 'block', round: piece.round } }) },
    output: { mimetype: 'image/gif', digest: 'arc19' },
  }
}

/** Throws 'bad-declaration' when it is malformed and 'unknown-environment' when it is fine but this verifier cannot run it */
export function check(d) {
  const bad = () => { throw new Error('bad-declaration') }
  if (d?.version !== 0 || typeof d.environment !== 'string' || !HEX.test(d.code?.sha256) || !['gzip', 'identity'].includes(d.code.encoding)) bad()
  if (!whole(d.seed?.offset, 32768) || !whole(d.seed.length, 64) || !d.seed.length || d.output?.digest !== 'arc19' || typeof d.output.mimetype !== 'string') bad()
  try { parseBoxUri(d.code.uri); parseBoxUri(d.seed.uri) } catch { bad() }
  if (!ENVIRONMENTS.includes(d.environment)) throw new Error('unknown-environment')
  return d
}

/** What is needed to draw the piece again, for any contract. `image` is the digest the new file must have. */
export async function readDeclared(assetId, declaration, network = 'mainnet', read = get) {
  if (!/^[1-9]\d{0,15}$/.test(String(assetId))) throw new Error('bad-id')
  const d = check(declaration), box = async (uri) => { const u = parseBoxUri(uri); if (u.network !== network) throw new Error('bad-declaration'); return fromB64((await read(`${NETWORKS[network].algod}/v2/applications/${u.app}/box?name=b64:${encodeURIComponent(u.box)}`)).value) }
  const [{ params }, packed, holder] = await Promise.all([read(`${NETWORKS[network].algod}/v2/assets/${assetId}`), box(d.code.uri), box(d.seed.uri)])
  if (!same(await sha256(packed), Uint8Array.from(d.code.sha256.match(/../g), (x) => parseInt(x, 16)))) throw new Error('code-changed')
  const seed = holder.slice(d.seed.offset, d.seed.offset + d.seed.length); if (seed.length !== d.seed.length || seed.every((x) => !x)) throw new Error('not-revealed')
  if (params.url !== URL_TEMPLATE) throw new Error('no-digest'); const image = decodeAddress(params.reserve)
  return { assetId: Number(assetId), environment: d.environment, code: d.code.encoding === 'gzip' ? await gunzip(packed) : new TextDecoder('utf-8', { fatal: true }).decode(packed), seed: hex(seed), image, cid: cidFromDigest(image) }
}
