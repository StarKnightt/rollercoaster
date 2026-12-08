// The film camera: steps the game one frame at a time (?hud=0, fixed 1/60 s), grabs each frame supersampled, encodes
// 1920x1080 60 fps on the GPU (NVENC), then has the game's own audio engine render the matching sound and muxes it.
//   node tools/record.mjs                       all clips into media/cinematic/
//   node tools/record.mjs --only 01,06          just some of them
//   node tools/record.mjs --draft               small and quick, for checking timing (into media/draft/)
import { openGame, args } from './lib/browser.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

// cue: where the ride starts ("seat@<m>" front seat, "shot:<camera>@<m>", "...@pause:<s>" held at the summit)
// h: time of day, 0 = bright afternoon, 1 = golden hour
export const CLIPS = [
  { name: '01-first-drop-front-seat', cue: 'seat@pause:', hold: 0.8, seconds: 8, h: 0.0 },
  { name: '02-vertical-loop', cue: 'shot:loop@258', seconds: 7, h: 0.08 },
  { name: '03-corkscrew-front-seat', cue: 'seat@462', seconds: 7, h: 0.16 },
  { name: '04-airtime-hills-flyby', cue: 'shot:hills@610', seconds: 7, h: 0.28 },
  { name: '05-tunnel-into-sunlight', cue: 'seat@962', seconds: 7, h: 0.40 },
  { name: '06-past-the-crowd', cue: 'shot:dropcrowd@pause:', hold: 0.2, seconds: 8, h: 0.52 },
  { name: '07-lake-dive-front-seat', cue: 'seat@808', seconds: 7, h: 0.72 },
  { name: '08-screaming-past', cue: 'shot:blast@306', seconds: 6, h: 0.86 },
  { name: '09-summit-drone', cue: 'shot:crest@pause:', hold: 1.8, seconds: 8, h: 0.9 },
  { name: '10-golden-park-finale', cue: 'shot:finale@pause:', hold: 0.2, seconds: 9, h: 0.96 },
];

const FPS = 60;
const a = args({});
const draft = !!a.draft;
const [W, H, scale, warm] = draft ? [960, 540, 1, 0.5] : [1920, 1080, 1.5, 0.75];
const out = a.out || (draft ? 'media/draft' : 'media/cinematic');
const only = a.only ? String(a.only).split(',') : null;
const clips = CLIPS.filter((c) => !only || only.some((o) => c.name.startsWith(o)));
mkdirSync(out, { recursive: true });

const children = new Set();
process.on('exit', () => { for (const c of children) if (c.exitCode === null) c.kill(); });

function ffmpeg(argv, { pipe = false } = {}) {
  const child = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...argv], { stdio: [pipe ? 'pipe' : 'ignore', 'inherit', 'inherit'] });
  children.add(child);
  const done = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('exit', (code) => { children.delete(child); code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)); });
  });
  return { child, done };
}

let wav = null;
const game = await openGame({
  width: W, height: H, dpr: scale, quiet: true, query: 'capture=1&hud=0&q=high',
  routes: async (url, route) => {
    if (url.pathname !== '/__sound') return false;
    wav = route.request().postDataBuffer();
    await route.fulfill({ body: 'ok' });
    return true;
  },
});

try {
  const cdp = await game.context.newCDPSession(game.page);
  for (const clip of clips) {
    const frames = Math.round(clip.seconds * FPS);
    const silent = join(out, `${clip.name}.video.mp4`), sound = join(out, `${clip.name}.wav`), final = join(out, `${clip.name}.mp4`);
    const cue = clip.hold != null ? `${clip.cue}${(clip.hold + warm).toFixed(2)}` : clip.cue;

    // roll in: forces, exposure, camera damping and motion-blur history all settle before the first kept frame
    await game.page.evaluate(async ([view, h, seconds]) => {
      window.__time(h);
      window.__setView(view, seconds);
      for (let i = 0; i < Math.round(seconds * 60); i++) await window.__step(1 / 60);
      window.__tape.start();
    }, [cue, clip.h, warm]);

    const enc = ffmpeg([
      '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', 'pipe:0',
      '-vf', `scale=${W}:${H}:flags=lanczos:in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p`,
      '-c:v', 'h264_nvenc', '-preset', 'p7', '-tune', 'hq', '-rc', 'vbr', '-cq', draft ? '26' : '18', '-b:v', '0', '-maxrate', '45M', '-bufsize', '90M',
      '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', silent,
    ], { pipe: true });

    const t0 = Date.now();
    for (let i = 0; i < frames; i++) {
      await game.page.evaluate(() => window.__step(1 / 60));
      const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95, optimizeForSpeed: true });
      if (!enc.child.stdin.write(Buffer.from(shot.data, 'base64'))) await new Promise((r) => enc.child.stdin.once('drain', r));
    }
    enc.child.stdin.end();
    await enc.done;

    wav = null;
    await game.page.evaluate(async (seconds) => {
      const bytes = await window.__tape.render(seconds);
      await fetch('/__sound', { method: 'POST', body: bytes });
    }, clip.seconds);
    if (!wav) throw new Error(`no sound for ${clip.name}`);
    writeFileSync(sound, wav);

    await ffmpeg([
      '-i', silent, '-i', sound, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
      '-af', `volume=1.5dB,alimiter=limit=0.89:level=disabled,afade=t=in:d=0.04,afade=t=out:st=${clip.seconds - 0.12}:d=0.12`,
      '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-shortest', '-movflags', '+faststart', final,
    ]).done;
    rmSync(silent);
    rmSync(sound);
    const info = await game.page.evaluate(() => window.__info());
    console.log(`${final}  ${frames} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s  (ends ${info})`);
    if (game.errors.length) throw new Error(`page errors while recording: ${game.errors[0]}`);
  }
} finally {
  await game.close();
}
