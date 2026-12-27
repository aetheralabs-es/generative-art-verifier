// Animated GIF of a piece. Part of the format: changing a single byte here breaks every existing piece.
export async function gif(o, N, FRAMES, ver = () => {}) {
  const B = [], le = (n) => [n & 255, n >> 8], T = 63, tx = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0)), pal = new Uint8Array(192); o.paleta.forEach((p, i) => pal.set(p, i * 3))
  B.push(tx('GIF89a'), Uint8Array.from([...le(N), ...le(N), 0xF5, 0, 0]), pal, Uint8Array.from([0x21, 0xFF, 11]), tx('NETSCAPE2.0'), Uint8Array.from([3, 1, 0, 0, 0])); let ant = null
  for (let n = 0; n < FRAMES; n++) {
    const a = Uint8Array.from(o.indices(n)), d = a.map((v, i) => (ant && ant[i] === v ? T : v)); ant = a
    B.push(Uint8Array.from([0x21, 0xF9, 4, n ? 5 : 4, ...le(n % 3 ? 8 : 9), T, 0, 0x2C, 0, 0, 0, 0, ...le(N), ...le(N), 0, 6]))
    const s = []; let bits = 0, nb = 0, cs = 7, dic = new Map(), nx = 66, p = d[0]; const em = (v) => { bits |= v << nb; nb += cs; while (nb >= 8) { s.push(bits & 255); bits >>>= 8; nb -= 8 } }
    em(64); for (let q = 1; q < d.length; q++) { const k = p << 6 | d[q], v = dic.get(k); if (v !== undefined) p = v; else { em(p); if (nx < 4096) { dic.set(k, nx++); if (nx - 1 === 1 << cs && cs < 12) cs++ } else { em(64); dic = new Map(); nx = 66; cs = 7 } p = d[q] } }
    em(p); em(65); if (nb) s.push(bits & 255); for (let q = 0; q < s.length; q += 255) { const z = s.slice(q, q + 255); B.push(Uint8Array.from([z.length, ...z])) } B.push(Uint8Array.from([0]))
    if (n % 3 === 0) { ver(n, a); await new Promise((r) => setTimeout(r)) }
  }
  B.push(Uint8Array.from([0x3B])); return new Blob(B, { type: 'image/gif' })
}
