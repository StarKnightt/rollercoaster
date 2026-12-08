// Small procedural textures made at load. Tileable value noise in four channels.
import * as THREE from 'three/webgpu';
import { Rng, smoothstep } from './math.js';

function lattice(period, seed) {
  const rng = new Rng(seed);
  const v = new Float32Array(period * period);
  for (let i = 0; i < v.length; i++) v[i] = rng.next();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const at = (i, j) => v[(((j % period) + period) % period) * period + (((i % period) + period) % period)];
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

let cloudCached = null;
/** A tiling volume of cellular noise for the clouds: R billows (three octaves), G and B finer erosion. */
export function cloudNoise3D(size = 48) {
  if (cloudCached) return cloudCached;
  const worley = (cells, seed) => {
    let state = seed;
    const random = () => ((state = (state * 16807) % 2147483647) - 1) / 2147483646;
    const points = new Float32Array(cells * cells * cells * 3);
    for (let i = 0; i < points.length; i++) points[i] = random();
    const out = new Float32Array(size * size * size);
    const wrap = (v) => (v + cells) % cells;
    for (let z = 0; z < size; z++) {
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const px = (x / size) * cells, py = (y / size) * cells, pz = (z / size) * cells;
          const cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
          let best = 9;
          for (let dz = -1; dz <= 1; dz++) {
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                const k = (wrap(cx + dx) + (wrap(cy + dy) + wrap(cz + dz) * cells) * cells) * 3;
                const ex = cx + dx + points[k] - px, ey = cy + dy + points[k + 1] - py, ez = cz + dz + points[k + 2] - pz;
                const d = ex * ex + ey * ey + ez * ez;
                if (d < best) best = d;
              }
            }
          }
          out[(z * size + y) * size + x] = Math.max(0, 1 - Math.sqrt(best));
        }
      }
    }
    return out;
  };
  const low = worley(3, 91), mid = worley(6, 173), high = worley(12, 301);
  const data = new Uint8Array(size * size * size * 4);
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255 * 1.35)));
  for (let i = 0; i < low.length; i++) {
    data[i * 4] = byte(low[i] * 0.62 + mid[i] * 0.26 + high[i] * 0.12);
    data[i * 4 + 1] = byte(mid[i] * 0.66 + high[i] * 0.34);
    data[i * 4 + 2] = byte(high[i]);
    data[i * 4 + 3] = 255;
  }
  const t = new THREE.Data3DTexture(data, size, size, size);
  t.format = THREE.RGBAFormat;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  cloudCached = t;
  return t;
}

let cached = null;
export function noiseTexture() {
  if (cached) return cached;
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const channels = [[4, 5], [8, 4], [32, 3], [64, 2]].map(([base, octaves], c) => {
    const layers = [];
    for (let o = 0; o < octaves; o++) {
      const period = Math.min(size, base << o);
      layers.push([lattice(period, 11 + c * 31 + o * 7), period, 0.5 ** o]);
    }
    return layers;
  });
  for (let c = 0; c < 4; c++) {
    let min = 1e9, max = -1e9;
    const raw = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let sum = 0, norm = 0;
        for (const [fn, period, amp] of channels[c]) {
          sum += fn((x / size) * period, (y / size) * period) * amp;
          norm += amp;
        }
        const v = sum / norm;
        raw[y * size + x] = v;
        min = Math.min(min, v);
        max = Math.max(max, v);
      }
    }
    for (let i = 0; i < raw.length; i++) data[i * 4 + c] = Math.round(((raw[i] - min) / (max - min)) * 255);
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  cached = t;
  return t;
}

/** A canvas-backed colour texture (signs, flags). */
export function canvasTexture(width, height, draw, { repeat = false, anisotropy = 8 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export const soft = smoothstep;
