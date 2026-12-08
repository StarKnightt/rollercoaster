// Renders the game's sound for a stretch of the ride to a WAV, through the same offline path the recorder uses.
//   node tools/sound.mjs --cue "seat@pause:1" --seconds 12 --out clip.wav
import { openGame, args } from './lib/browser.mjs';
import { writeFileSync } from 'node:fs';

const a = args({ cue: 'seat@pause:1', seconds: 10, out: 'clip.wav', html: 'dist/index.html' });
let wav = null;
const game = await openGame({
  html: a.html, width: 480, height: 270, quiet: true, query: 'capture=1&hud=0&q=low',
  routes: async (url, route) => {
    if (url.pathname !== '/__sound') return false;
    wav = route.request().postDataBuffer();
    await route.fulfill({ body: 'ok' });
    return true;
  },
});
try {
  await game.page.evaluate(async ([cue, seconds]) => {
    window.__setView(cue);
    window.__tape.start();
    for (let i = 0; i < seconds * 60; i++) await window.__step(1 / 60);
    const bytes = await window.__tape.render(seconds);
    await fetch('/__sound', { method: 'POST', body: bytes });
  }, [String(a.cue), +a.seconds]);
  writeFileSync(a.out, wav);
  console.log(a.out, wav.length, 'bytes', `errors ${game.errors.length}`);
} finally {
  await game.close();
}
