// Sound in the page: starts on the first tap, follows the ride, sleeps when the tab does.
import { createEngine } from './engine.js';
import { snapshot } from './snapshot.js';

export function createSound({ ride, camera, tunnel, isPOV }) {
  let engine = null, muted = false;
  ride.on((type, data) => {
    if (engine && engine.ctx.state === 'running') engine.event(type, data, engine.ctx.currentTime + 0.02);
  });
  document.addEventListener('visibilitychange', () => {
    if (!engine) return;
    if (document.hidden) engine.ctx.suspend();
    else engine.ctx.resume();
  });
  return {
    get muted() { return muted; },
    /** Must be called from a user gesture. */
    start() {
      if (!engine) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        engine = createEngine(new Context({ latencyHint: 'interactive' }));
      }
      engine.ctx.resume();
    },
    setMuted(value) {
      muted = value;
      engine?.setVolume(muted ? 0 : 1);
    },
    update() {
      if (!engine || engine.ctx.state !== 'running') return;
      engine.update(engine.ctx.currentTime + 0.02, snapshot({ ride, camera, tunnel, pov: isPOV() }));
    },
  };
}
