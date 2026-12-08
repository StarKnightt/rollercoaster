// Plays the built game the way a visitor would: start screen, a press of Ride, the HUD, cinematic mode, sound.
// Desktop and phone. Screenshots go to --out; any page error fails the run.
//   node tools/play.mjs --out <dir>
import { openGame, args } from './lib/browser.mjs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const a = args({ out: 'shots/play', html: 'dist/index.html' });
mkdirSync(a.out, { recursive: true });
const sizes = {
  desktop: { width: 1280, height: 720 },
  phone: { width: 390, height: 844, mobile: true, dpr: 2 },
  sideways: { width: 844, height: 390, mobile: true, dpr: 2 },
  // a browser without WebGPU, as on many phones: the WebGL2 fallback has to run the same ride
  'phone-webgl': { width: 390, height: 844, mobile: true, dpr: 2, webgl: true },
};
let failed = 0;
for (const [name, size] of Object.entries(sizes)) {
  const game = await openGame({ html: a.html, ...size, quiet: true, query: '' });
  const { page } = game;
  const shot = (tag) => page.screenshot({ path: join(a.out, `${name}-${tag}.jpg`), type: 'jpeg', quality: 88 });
  try {
    await page.waitForTimeout(1800);
    await shot('1-title');
    if (size.mobile) await page.tap('#ride');
    else await page.click('#ride');
    await page.waitForTimeout(5500);
    await shot('2-ride');
    // drag to look, then the cinematic cameras
    await page.mouse.move(size.width / 2, size.height / 2);
    const info = await page.evaluate(() => ({
      s: +window.__game.ride.state.s.toFixed(1), v: +window.__game.ride.state.v.toFixed(2),
      tier: window.__game.QUALITY.name, dpr: window.__game.renderer.getPixelRatio(),
      lock: !!document.pointerLockElement,
    }));
    // with the mouse locked the buttons are out of reach, as for a real visitor: the C key switches
    if (size.mobile) await page.tap('#btnCam');
    else await page.keyboard.press('c');
    await page.waitForTimeout(5000);
    await shot('3-cinema');
    const fps = await page.evaluate(() => new Promise((done) => {
      let n = 0;
      const t0 = performance.now();
      const tick = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(tick); else done((n * 1000) / (performance.now() - t0)); };
      requestAnimationFrame(tick);
    }));
    console.log(name, JSON.stringify(info), `fps ${fps.toFixed(1)}`, `errors ${game.errors.length}`);
    failed += game.errors.length;
  } finally {
    await game.close();
  }
}
if (failed) process.exitCode = 1;
