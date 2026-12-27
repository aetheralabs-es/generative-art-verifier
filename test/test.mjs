// node test/test.mjs · Offline: a real MainNet piece stored in fixtures/. The artwork there is ours; never run unknown art with node:vm.
import assert from 'node:assert/strict'; import crypto from 'node:crypto'; import fs from 'node:fs'; import vm from 'node:vm'
import * as C from '../src/chain.js'; import { CLEAN } from '../src/clean.js'; import { gif } from '../src/gif.js'
const dir = new URL('./fixtures/', import.meta.url), ok = (t) => console.log('✓', t)
for (const n of [0, 1, 55, 111, 112, 127, 128, 129, 1000]) { const b = crypto.randomBytes(n); assert.equal(C.hex(C.sha512_256(b)), crypto.createHash('sha512-256').update(b).digest('hex')) } ok('SHA-512/256 matches Node at every padding edge')
const load = (id, alter = (x) => x) => async (url) => {
  const f = /block/.test(url) ? 'block' : /transactions/.test(url) ? 'acfg' : /assets/.test(url) ? 'asset' : /Y29kaWdv/.test(url) ? 'code' : /box/.test(url) ? 'p1' : 'app'
  const p = new URL(`${id}/${f}.json`, dir); if (!fs.existsSync(p)) throw new Error('network'); return alter(JSON.parse(fs.readFileSync(p, 'utf8')), f)
}
async function draw(code, seed) { const c = vm.createContext(vm.constants.DONT_CONTEXTIFY); vm.runInContext(CLEAN, c); vm.runInContext(code, c); const o = vm.runInContext(`crear(${JSON.stringify(seed)})`, c), [N, F] = vm.runInContext('[N,FRAMES]', c); return new Uint8Array(await (await gif(o, N, F)).arrayBuffer()) }
const id = 3824837758, p = await C.readPiece(id, 'mainnet', load(id))
assert.deepEqual(p.checks, { creator: true, program: true, seed: true, locked: true }); ok('reads the piece: ' + p.name)
const file = await draw(p.code, p.seed); assert.ok(C.same(await C.ipfsDigest(file), p.image)); ok(`redrawn image is identical, ${file.length} bytes: ${C.cidFromDigest(p.image)}`)
assert.ok(!C.same(await C.ipfsDigest(await draw(p.code, p.seed.replace(/^./, (c) => (c === '0' ? '1' : '0')))), p.image)); ok('another seed does not match')
file[file.length - 2] ^= 1; assert.ok(!C.same(await C.ipfsDigest(file), p.image)); ok('one changed bit does not match')
const bad = (f, g) => C.readPiece(id, 'mainnet', load(id, (d, k) => { if (k === f) g(d); return d }))
await assert.rejects(bad('acfg', (d) => d.transactions.forEach((t) => { t['application-transaction']['application-id'] = 1 })), /not-generative/); ok('a lying indexer is caught')
assert.equal((await bad('app', (d) => { d.params['approval-program'] = 'CoEB' })).checks.program, false); ok('an unknown contract is reported')
assert.equal((await bad('block', (d) => { d.block.seed = 'A' + d.block.seed.slice(1) === d.block.seed ? 'B' + d.block.seed.slice(1) : 'A' + d.block.seed.slice(1) })).checks.seed, false); ok('a seed that is not from its block is reported')
assert.equal((await bad('asset', (d) => { d.params.manager = d.params.creator })).checks.locked, false); ok('an editable NFT is reported')
await assert.rejects(bad('p1', (d) => { const b = Buffer.from(d.value, 'base64'); b[7] ^= 1; d.value = b.toString('base64') }), /not-generative/); ok('a box of another NFT is refused')
for (const x of ['0', '-1', '1e5', '../x', '']) await assert.rejects(C.readPiece(x, 'mainnet', load(id)), /bad-id/); ok('bad ids are refused')
