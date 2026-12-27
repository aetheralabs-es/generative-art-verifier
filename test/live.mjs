// node test/live.mjs [asset ids] · Online: redraws real MainNet pieces. Defaults are our own; node:vm is not a security barrier, so never pass unknown art.
import vm from 'node:vm'
import { ipfsDigest, readPiece, same } from '../src/chain.js'; import { CLEAN } from '../src/clean.js'; import { gif } from '../src/gif.js'
const ids = process.argv.length > 2 ? process.argv.slice(2) : ['3824837758', '3824852003', '3824855902', '3824866431']
for (const id of ids) {
  const p = await readPiece(id, 'mainnet'), c = vm.createContext(vm.constants.DONT_CONTEXTIFY)
  vm.runInContext(CLEAN, c); vm.runInContext(p.code, c)
  const art = vm.runInContext(`crear(${JSON.stringify(p.seed)})`, c), [N, F] = vm.runInContext('[N,FRAMES]', c)
  const image = !!p.image && same(await ipfsDigest(new Uint8Array(await (await gif(art, N, F)).arrayBuffer())), p.image), good = image && Object.values(p.checks).every((x) => x === true)
  console.log(good ? '✓' : '✗', id, p.name, JSON.stringify({ ...p.checks, image })); if (!good) process.exitCode = 1
}
