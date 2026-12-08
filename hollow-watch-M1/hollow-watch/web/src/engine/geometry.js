// Turns level boxes into one interleaved mesh per material: pos(3) normal(3) uv(2).
const FACES = [
  { n: [1, 0, 0],  c: (a, b) => [[b[0], a[1], b[2]], [b[0], a[1], a[2]], [b[0], b[1], a[2]], [b[0], b[1], b[2]]] },
  { n: [-1, 0, 0], c: (a, b) => [[a[0], a[1], a[2]], [a[0], a[1], b[2]], [a[0], b[1], b[2]], [a[0], b[1], a[2]]] },
  { n: [0, 1, 0],  c: (a, b) => [[a[0], b[1], b[2]], [b[0], b[1], b[2]], [b[0], b[1], a[2]], [a[0], b[1], a[2]]] },
  { n: [0, -1, 0], c: (a, b) => [[a[0], a[1], a[2]], [b[0], a[1], a[2]], [b[0], a[1], b[2]], [a[0], a[1], b[2]]] },
  { n: [0, 0, 1],  c: (a, b) => [[a[0], a[1], b[2]], [b[0], a[1], b[2]], [b[0], b[1], b[2]], [a[0], b[1], b[2]]] },
  { n: [0, 0, -1], c: (a, b) => [[b[0], a[1], a[2]], [a[0], a[1], a[2]], [a[0], b[1], a[2]], [b[0], b[1], a[2]]] },
];

export function buildMeshes(boxes, uvScale) {
  const out = {};
  for (const bx of boxes) {
    const m = out[bx.mat] || (out[bx.mat] = { v: [], i: [] });
    const s = uvScale(bx.mat);
    for (const f of FACES) {
      const base = m.v.length / 8;
      for (const p of f.c(bx.min, bx.max)) {
        const u = f.n[0] ? p[2] : p[0], v = f.n[1] ? p[2] : p[1];
        m.v.push(p[0], p[1], p[2], f.n[0], f.n[1], f.n[2], u * s, v * s);
      }
      m.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  for (const k of Object.keys(out)) { out[k].v = new Float32Array(out[k].v); out[k].i = new Uint32Array(out[k].i); }
  return out;
}
