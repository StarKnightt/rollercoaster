// The sound of a recorded clip: the recorder logs what happened frame by frame, then the very same engine renders
// it faster than real time into a WAV.
import { createEngine } from './engine.js';
import { snapshot } from './snapshot.js';

export function createTape({ ride, camera, tunnel, isPOV }) {
  let recording = false, time = 0;
  let frames = [], events = [];
  ride.on((type, data) => { if (recording) events.push({ t: time, type, data: { ...data } }); });

  return {
    start() {
      recording = true;
      time = 0;
      frames = [];
      events = [];
    },
    /** Call once after every captured frame. */
    log(dt) {
      if (!recording) return;
      frames.push({ t: time, s: snapshot({ ride, camera, tunnel, pov: isPOV() }) });
      time += dt;
    },
    /** Renders the log to 16-bit stereo WAV bytes. */
    async render(duration = time, rate = 48000) {
      recording = false;
      // half a second of run-up lets the filters and loops settle before the first frame
      const lead = 0.5;
      const ctx = new OfflineAudioContext(2, Math.ceil((duration + lead) * rate), rate);
      const engine = createEngine(ctx);
      if (frames.length) engine.update(0, frames[0].s);
      for (const f of frames) engine.update(f.t + lead, f.s);
      for (const e of events) engine.event(e.type, e.data, e.t + lead);
      const buffer = await ctx.startRendering();
      return wav(buffer, Math.floor(lead * rate), Math.floor(duration * rate));
    },
  };
}

function wav(buffer, from, count) {
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
  const bytes = new DataView(new ArrayBuffer(44 + count * 4));
  const text = (o, s) => { for (let i = 0; i < s.length; i++) bytes.setUint8(o + i, s.charCodeAt(i)); };
  text(0, 'RIFF');
  bytes.setUint32(4, 36 + count * 4, true);
  text(8, 'WAVEfmt ');
  bytes.setUint32(16, 16, true);
  bytes.setUint16(20, 1, true);
  bytes.setUint16(22, 2, true);
  bytes.setUint32(24, buffer.sampleRate, true);
  bytes.setUint32(28, buffer.sampleRate * 4, true);
  bytes.setUint16(32, 4, true);
  bytes.setUint16(34, 16, true);
  text(36, 'data');
  bytes.setUint32(40, count * 4, true);
  for (let i = 0; i < count; i++) {
    const j = from + i;
    bytes.setInt16(44 + i * 4, Math.max(-1, Math.min(1, left[j] || 0)) * 32767, true);
    bytes.setInt16(46 + i * 4, Math.max(-1, Math.min(1, right[j] || 0)) * 32767, true);
  }
  return new Uint8Array(bytes.buffer);
}
