// Real frame times: lets the ride run live (its own animation loop, as a visitor sees it) for one whole lap, front
// seat and then cinematic, and reports the time between frames per part of the ride.
//   node tools/frames.mjs [--w 1920 --h 1080] [--q high] [--mode ride,cine]
import { openGame, args } from './lib/browser.mjs';

const a = args({ w: 1920, h: 1080, q: 'high', mode: 'ride,cine', html: 'dist/index.html' });

for (const mode of String(a.mode).split(',')) {
  const game = await openGame({ html: a.html, width: +a.w, height: +a.h, quiet: true, query: `hud=0&q=${a.q}${mode === 'cine' ? '&cine' : ''}` });
  try {
    await game.page.waitForTimeout(1500);
    const run = await game.page.evaluate(() => new Promise((done) => {
      const { ride, renderer } = window.__game;
      const rows = [];
      let last = performance.now(), travelled = 0, was = ride.state.s, calls = 0, tris = 0;
      const t0 = last;
      const tick = () => {
        const now = performance.now();
        rows.push([ride.state.section, now - last]);
        last = now;
        let step = ride.state.s - was;
        if (step < -ride.track.length / 2) step += ride.track.length;
        travelled += Math.max(0, step);
        was = ride.state.s;
        calls = Math.max(calls, renderer.info.render.drawCalls);
        tris = Math.max(tris, renderer.info.render.triangles);
        if (travelled < ride.track.length && now - t0 < 240000) requestAnimationFrame(tick);
        else done({ rows, calls, tris, seconds: (now - t0) / 1000, lap: travelled / ride.track.length });
      };
      requestAnimationFrame(tick);
    }));
    const groups = new Map();
    for (const [section, ms] of run.rows.slice(1)) {
      if (!groups.has(section)) groups.set(section, []);
      groups.get(section).push(ms);
    }
    groups.set('all', run.rows.slice(1).map((r) => r[1]));
    console.log(`\n${mode === 'cine' ? 'cinematic' : 'front seat'}, ${a.w}x${a.h}, ${a.q}: ${run.seconds.toFixed(0)} s, ${run.lap.toFixed(2)} laps, peak ${run.calls} draw calls, ${(run.tris / 1e6).toFixed(1)}M triangles`);
    console.log('| Part | Frames | Median | 95th | 99th | Worst | Over 20 ms |\n|---|---:|---:|---:|---:|---:|---:|');
    for (const [name, list] of groups) {
      const s = [...list].sort((x, y) => x - y);
      const at = (p) => s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(1);
      console.log(`| ${name} | ${s.length} | ${at(0.5)} | ${at(0.95)} | ${at(0.99)} | ${s[s.length - 1].toFixed(1)} | ${s.filter((x) => x > 20).length} |`);
    }
    if (game.errors.length) { console.error(`${game.errors.length} page errors`); process.exitCode = 1; }
  } finally {
    await game.close();
  }
}
