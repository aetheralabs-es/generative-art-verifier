// node test/declaration.mjs [--live] · The declaration must lead to the same piece as our own reader
import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm'
import * as C from '../src/chain.js'; import * as D from '../src/declaration.js'; import { CLEAN } from '../src/clean.js'; import { gif } from '../src/gif.js'
const id = 3824837758, dir = new URL(`./fixtures/${id}/`, import.meta.url), one = (f) => JSON.parse(fs.readFileSync(new URL(f + '.json', dir)))
const read = async (u) => one(/block/.test(u) ? 'block' : /transactions/.test(u) ? 'acfg' : /assets/.test(u) ? 'asset' : /Y29kaWdv/.test(u) ? 'code' : /box/.test(u) ? 'p1' : 'app')
const draw = async (code, seed) => { const c = vm.createContext(vm.constants.DONT_CONTEXTIFY); vm.runInContext(CLEAN, c); vm.runInContext(code, c); const o = vm.runInContext(`crear(${JSON.stringify(seed)})`, c), [N, F] = vm.runInContext('[N,FRAMES]', c); return new Uint8Array(await (await gif(o, N, F)).arrayBuffer()) }
const p = await C.readPiece(id, 'mainnet', read), d = JSON.parse(JSON.stringify(D.declare(p))), r = await D.readDeclared(id, d, 'mainnet', read)
assert.deepEqual([r.code, r.seed, C.hex(r.image)], [p.code, p.seed, C.hex(p.image)]); assert.ok(C.same(await C.ipfsDigest(await draw(r.code, r.seed)), r.image)); assert.ok(JSON.stringify(d).length < 1024)
const wrong = (g, e) => { const x = structuredClone(d); g(x); return assert.rejects(D.readDeclared(id, x, 'mainnet', read), e) }
await wrong((x) => { x.code.sha256 = '0'.repeat(64) }, /code-changed/); await wrong((x) => { x.environment = 'other-1' }, /unknown-environment/)
for (const g of [(x) => { x.version = 1 }, (x) => { x.code.uri = 'https://evil.test/a' }, (x) => { x.code.uri += '&x=1' }, (x) => { x.seed.uri = 'algorand://net:nowhere/app/1?box=AA' }, (x) => { x.seed.uri = x.seed.uri.replace('://', '://net:testnet/') }, (x) => { x.seed.offset = -1 }, (x) => { x.seed.length = 0 }, (x) => { delete x.output }, (x) => { x.code = null }]) await wrong(g, /bad-declaration/)
await wrong((x) => { x.seed.offset = 80 }, /not-revealed/); await assert.rejects(D.readDeclared(id, null, 'mainnet', read), /bad-declaration/)
assert.deepEqual(D.parseBoxUri(D.boxUri(5, new Uint8Array([255, 254, 1]), 'testnet')), { network: 'testnet', app: 5, box: '//4B' }); console.log('✓ declaration', JSON.stringify(d).length, 'bytes')
if (process.argv.includes('--live')) for (const n of [3824837758, 3824852003, 3824855902, 3824866431]) { const q = await C.readPiece(n, 'mainnet'), x = await D.readDeclared(n, D.declare(q)); assert.ok(C.same(await C.ipfsDigest(await draw(x.code, x.seed)), x.image)); console.log('✓', n, q.name) }
