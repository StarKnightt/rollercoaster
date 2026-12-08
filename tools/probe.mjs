// Where the frame goes: draw calls and time with parts of the renderer switched off.
//   node tools/probe.mjs [--view platform]
import { openGame, args } from './lib/browser.mjs';

const a = args({ view: 'platform', w: 1920, h: 1080, html: 'dist/index.html' });
const game = await openGame({ html: a.html, width: +a.w, height: +a.h, query: 'capture=1&hud=0&q=high', quiet: true });
try {
  const rows = await game.page.evaluate(async (view) => {
    const g = window.__game;
    const run = async (label) => {
      const r = await window.__bench(view, 40);
      return `${label.padEnd(22)} ${r.avg.toFixed(1)} ms  cpu ${r.cpu.toFixed(1)}  calls ${r.calls}  tris ${(r.tris / 1e6).toFixed(2)}M`;
    };
    const out = [await run('everything')];
    const water = g.scene.children.find((o) => o.name === 'water') ?? null;
    if (water) { water.visible = false; out.push(await run('no lake/mirror')); water.visible = true; }
    const lights = [];
    g.scene.traverse((o) => { if (o.isMesh && o.castShadow) lights.push(o); });
    for (const m of lights) m.castShadow = false;
    out.push(await run('no shadow casters'));
    for (const m of lights) m.castShadow = true;
    const tally = {};
    g.scene.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const key = o.name || o.geometry.type + (o.isInstancedMesh ? ' (instanced)' : '');
      tally[key] = (tally[key] || 0) + 1;
    });
    out.push(JSON.stringify(Object.entries(tally).sort((x, y) => y[1] - x[1])));
    return out;
  }, a.view);
  console.log(rows.join('\n'));
} finally {
  await game.close();
}
