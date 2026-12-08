// Screenshots of named views from the built game.
//   node tools/shot.mjs --views title,top,drop --out <dir> [--w 1280 --h 720] [--q high] [--query "h=0.8"]
import { openGame, args } from './lib/browser.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const a = args({ views: 'title', out: 'shots', w: 1280, h: 720, q: 'high', query: '', settle: 24, html: 'dist/index.html' });
mkdirSync(a.out, { recursive: true });
const game = await openGame({
  html: a.html, width: +a.w, height: +a.h, mobile: !!a.mobile, dpr: a.dpr ? +a.dpr : 1,
  query: `capture=1&hud=${a.hud ? 1 : 0}&q=${a.q}&${a.query}`,
});
try {
  for (const view of String(a.views).split(',')) {
    const info = await game.page.evaluate(async ([name, n]) => {
      window.__setView(name, n / 60);
      for (let i = 0; i < n; i++) await window.__step(1 / 60);
      return window.__info?.() ?? '';
    }, [view, +a.settle]);
    const file = join(a.out, `${view.replace(/[^\w.-]+/g, '_')}.jpg`);
    await game.page.screenshot({ path: file, type: 'jpeg', quality: 90 });
    console.log(file, info);
  }
  if (game.errors.length) {
    console.error(`${game.errors.length} page errors`);
    process.exitCode = 1;
  }
} finally {
  await game.close();
}
