// The cut for X: the first drop first, then one event per shot, front seat and outside alternating, the light going
// from bright afternoon to golden hour, nothing shown twice, and the whole park to finish.
//   node tools/record.mjs && node tools/cut.mjs
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

// [clip, from s, to s]
export const CUT = [
  ['01-first-drop-front-seat', 1.6, 5.0],        // the best moment, first: the whole park, over, straight down
  ['02-vertical-loop', 0.5, 5.2],                // outside: up and over
  ['03-corkscrew-front-seat', 0.4, 4.8],         // seat: the world rolls
  ['04-airtime-hills-flyby', 0.9, 4.9],          // outside, low: it comes from far off and screams past
  ['05-tunnel-into-sunlight', 0.7, 5.5],         // seat: dark, neon, burst into sun
  ['06-past-the-crowd', 3.6, 7.9],               // from the crowd: down the drop and past them
  ['07-lake-dive-front-seat', 0.8, 5.2],         // seat: skimming trees and water
  ['08-screaming-past', 1.6, 5.8],               // down in the grass: out of the loop and past at full speed
  ['10-golden-park-finale', 0.4, 7.4],           // the whole park, golden
];

const dir = 'media/cinematic', out = 'media/rollercoaster-x-cut.mp4';
const files = CUT.map(([name]) => `${dir}/${name}.mp4`);
const missing = files.filter((f) => !existsSync(f));
if (missing.length) { console.error(`record these first: ${missing.join(', ')}`); process.exit(1); }
mkdirSync('media', { recursive: true });

const length = CUT.reduce((sum, [, a, b]) => sum + (b - a), 0);
const graph = (audioTail) => {
  const parts = CUT.map(([, a, b], i) => {
    const d = (b - a).toFixed(3);
    return `[${i}:v]trim=${a}:${b},setpts=PTS-STARTPTS[v${i}];[${i}:a]atrim=${a}:${b},asetpts=PTS-STARTPTS,afade=t=in:d=0.025,afade=t=out:st=${(b - a - 0.04).toFixed(3)}:d=0.04,apad=whole_dur=${d}[a${i}]`;
  });
  const join = CUT.map((_, i) => `[v${i}][a${i}]`).join('');
  return `${parts.join(';')};${join}concat=n=${CUT.length}:v=1:a=1[v][mix];[mix]afade=t=out:st=${(length - 0.8).toFixed(3)}:d=0.8,${audioTail}[a]`;
};
const inputs = files.flatMap((f) => ['-hwaccel', 'cuda', '-i', f]);   // decode on the GPU too

// first pass measures the loudness, second pass sets it to what X expects (about -14 LUFS)
const probe = spawnSync('ffmpeg', ['-hide_banner', ...inputs, '-filter_complex', graph('loudnorm=I=-14:TP=-1.2:LRA=11:print_format=json'), '-map', '[a]', '-vn', '-f', 'null', '-', '-map', '[v]', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64e6 });
const found = /\{[^{}]*"input_i"[^{}]*\}/.exec(probe.stderr);
if (!found) { console.error(probe.stderr.slice(-3000)); process.exit(1); }
const m = JSON.parse(found[0]);

const child = spawn('ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-y', ...inputs,
  '-filter_complex', graph(`loudnorm=I=-14:TP=-1.2:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`),
  '-map', '[v]', '-map', '[a]',
  '-c:v', 'h264_nvenc', '-preset', 'p7', '-tune', 'hq', '-rc', 'vbr', '-cq', '19', '-b:v', '0', '-maxrate', '28M', '-bufsize', '56M', '-profile:v', 'high',
  '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-r', '60',
  '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out,
], { stdio: ['ignore', 'inherit', 'inherit'] });
process.on('exit', () => { if (child.exitCode === null) child.kill(); });
child.on('exit', (code) => {
  console.log(code === 0 ? `${out}: ${CUT.length} shots, ${length.toFixed(1)} s` : `ffmpeg exited ${code}`);
  process.exitCode = code ?? 1;
});
