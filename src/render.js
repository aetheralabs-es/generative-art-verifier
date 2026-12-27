// Draws a piece in the browser. The artist's code is untrusted: it runs in a worker, inside a frame with its own
// opaque origin and a policy that forbids any network access, and only numbers come out of it.
import { CLEAN } from './clean.js'
import { gif } from './gif.js'

const BEFORE = `{const send=self.postMessage.bind(self);self.addEventListener('message',({data:seed})=>{try{const o=crear(seed);send({palette:o.paleta,traits:JSON.stringify(o.rasgos??{}),N,FRAMES});for(let n=0;n<FRAMES;n++){const x=Uint8Array.from(o.indices(n));send({n,x},[x.buffer])}send({end:1})}catch(e){send({error:String(e).slice(0,300)})}})};${CLEAN}`
const FRAME = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline' blob:;worker-src blob:"><script>addEventListener('message',({data,ports:[p]})=>{const w=new Worker(URL.createObjectURL(new Blob([data.source],{type:'text/javascript'})));w.onmessage=({data:m})=>p.postMessage(m,m.x?[m.x.buffer]:[]);w.onerror=e=>{e.preventDefault();p.postMessage({error:String(e.message).slice(0,300)})};w.postMessage(data.seed)},{once:true})</script>`

/** onFrame(n, indices, palette, N, FRAMES) is called as frames arrive. Resolves to { traits, file }. */
export function render(code, seed, onFrame = () => {}, timeout = 120000) {
  const frame = document.createElement('iframe'); frame.sandbox = 'allow-scripts'; frame.hidden = true; frame.srcdoc = FRAME
  const frames = []; let head, timer
  return new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), timeout)
    frame.onload = () => {
      const { port1, port2 } = new MessageChannel()
      port1.onmessage = ({ data: m }) => {
        try {
          if (m.error) throw new Error('art: ' + m.error)
          if (!head) {
            const { N, FRAMES, palette } = m
            if (!(Number.isInteger(N) && N > 0 && N <= 1024 && Number.isInteger(FRAMES) && FRAMES > 0 && FRAMES <= 240)) throw new Error('art: size')
            if (!Array.isArray(palette) || !palette.length || palette.length > 63 || !palette.every((c) => Array.isArray(c) && c.length === 3 && c.every((x) => Number.isInteger(x) && x >= 0 && x < 256))) throw new Error('art: palette')
            head = { N, FRAMES, palette, traits: JSON.parse(m.traits) }
          } else if (m.end) { if (frames.length !== head.FRAMES) throw new Error('art: frames'); resolve() }
          else { if (m.n !== frames.length || m.n >= head.FRAMES || !(m.x instanceof Uint8Array) || m.x.length !== head.N ** 2 || m.x.some((v) => v >= head.palette.length)) throw new Error('art: frame'); frames.push(m.x); onFrame(m.n, m.x, head.palette, head.N, head.FRAMES) }
        } catch (e) { reject(e) }
      }
      frame.contentWindow.postMessage({ source: BEFORE + code, seed }, '*', [port2])
    }
    document.body.append(frame)
  }).then(async () => ({ traits: head.traits, file: new Uint8Array(await (await gif({ paleta: head.palette, indices: (n) => frames[n] }, head.N, head.FRAMES)).arrayBuffer()) })).finally(() => { clearTimeout(timer); frame.remove() })
}
