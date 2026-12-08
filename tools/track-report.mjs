// Checks the track geometry without a browser: sections, speeds, g-forces and self-clearance.
//   node tools/track-report.mjs [out.json]
import { buildTrack } from '../src/track/curve.js';
import { writeFileSync } from 'node:fs';

const t = buildTrack();
const G = 9.81;
console.log(`length ${t.length.toFixed(0)} m, ${t.n} samples`);
for (const [name, [a, b]] of Object.entries(t.sections)) {
  let vmin = 1e9, vmax = 0, ymin = 1e9, ymax = -1e9, gmin = 1e9, gmax = -1e9, lat = 0;
  for (let i = Math.floor(a / t.step); i < Math.min(t.n, Math.ceil(b / t.step)); i++) {
    const v = t.speed[i], y = t.pos[i * 3 + 1];
    const j = (i + 5) % t.n, h = (i - 5 + t.n) % t.n;
    const k = [0, 1, 2].map((c) => (t.tan[j * 3 + c] - t.tan[h * 3 + c]) / (10 * t.step));
    const felt = [k[0] * v * v, k[1] * v * v + G, k[2] * v * v];
    const up = [0, 1, 2].map((c) => t.up[i * 3 + c]), right = [0, 1, 2].map((c) => t.right[i * 3 + c]);
    const gn = (felt[0] * up[0] + felt[1] * up[1] + felt[2] * up[2]) / G;
    const gl = (felt[0] * right[0] + felt[1] * right[1] + felt[2] * right[2]) / G;
    vmin = Math.min(vmin, v); vmax = Math.max(vmax, v); ymin = Math.min(ymin, y); ymax = Math.max(ymax, y);
    gmin = Math.min(gmin, gn); gmax = Math.max(gmax, gn); lat = Math.max(lat, Math.abs(gl));
  }
  console.log(`${name.padEnd(10)} s ${a.toFixed(0).padStart(4)}..${b.toFixed(0).padStart(4)}  v ${vmin.toFixed(1)}..${vmax.toFixed(1)}  y ${ymin.toFixed(1)}..${ymax.toFixed(1)}  g ${gmin.toFixed(1)}..${gmax.toFixed(1)}  lat ${lat.toFixed(1)}`);
}

// self clearance
const hits = [];
for (let i = 0; i < t.n; i += 2) {
  for (let j = i + 30; j < t.n; j += 2) {
    const arc = Math.min((j - i) * t.step, t.length - (j - i) * t.step);
    if (arc < 12) continue;
    const d = Math.hypot(t.pos[i * 3] - t.pos[j * 3], t.pos[i * 3 + 1] - t.pos[j * 3 + 1], t.pos[i * 3 + 2] - t.pos[j * 3 + 2]);
    if (d < 4.0) hits.push([d, i * t.step, j * t.step]);
  }
}
hits.sort((a, b) => a[0] - b[0]);
console.log(`close passes < 4 m: ${hits.length}`, hits.slice(0, 5).map((h) => `${h[0].toFixed(2)}m @${h[1].toFixed(0)}/${h[2].toFixed(0)}`).join(' '));

const out = process.argv[2];
if (out) {
  writeFileSync(out, JSON.stringify({ step: t.step, pos: Array.from(t.pos), tags: Array.from(t.tagIds), names: t.tags }));
}
