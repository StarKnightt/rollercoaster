// Frame cost on the real GPU: renders each view and waits for the GPU to finish, so the number is the true
// CPU + GPU time of a frame (no vsync cap).
//   node tools/perf.mjs [--views title,top,drop] [--w 1920 --h 1080] [--q high]
import { openGame, args } from './lib/browser.mjs';

const a = args({ views: 'title,top,drop,skim,promenade,station', w: 1920, h: 1080, q: 'high', frames: 90, html: 'dist/index.html' });
const game = await openGame({ html: a.html, width: +a.w, height: +a.h, query: `capture=1&hud=0&q=${a.q}`, quiet: true });
try {
  for (const view of String(a.views).split(',')) {
    const r = await game.page.evaluate(async ([name, frames]) => window.__bench(name, frames), [view, +a.frames]);
    console.log(`${view.padEnd(11)} avg ${r.avg.toFixed(1)} ms  p95 ${r.p95.toFixed(1)} ms  cpu ${r.cpu.toFixed(1)} ms  calls ${r.calls}  tris ${(r.tris / 1e6).toFixed(2)}M`);
  }
} finally {
  await game.close();
}
