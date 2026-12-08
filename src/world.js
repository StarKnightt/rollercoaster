// Builds every system of the park and runs their per-frame animation.
import * as THREE from 'three/webgpu';
import { createTerrain } from './park/terrain.js';
import { createTrackMesh } from './track/mesh.js';
import { createSupports } from './track/supports.js';
import { createTrain } from './train/train.js';
import { createVegetation } from './park/vegetation.js';
import { createGrass } from './park/grass.js';
import { createLake } from './park/lake.js';
import { createRides } from './park/rides.js';
import { createStalls } from './park/stalls.js';
import { createCrowd } from './park/crowd.js';
import { createStation } from './park/station.js';
import { createTunnel } from './park/tunnel.js';
import { createDecor } from './park/decor.js';
import { setTunnel } from './core/gpu.js';
import { debug } from './core/debug.js';

export async function createWorld({ scene, renderer, camera, sky, track, ride, progress }) {
  const updates = [];
  const ctx = { scene, renderer, camera, sky, track, ride, updates };
  const step = async (label, fraction, fn) => {
    progress?.(label, fraction);
    await new Promise((r) => setTimeout(r, 0));
    const t0 = performance.now();
    const out = await fn();
    debug(`[build] ${label} ${(performance.now() - t0).toFixed(0)} ms`);
    return out;
  };

  const bore = [0, 0.33, 0.66, 1].map((k) => {
    const [a, b] = track.sections.tunnel;
    const f = { pos: new THREE.Vector3(), tan: new THREE.Vector3(), up: new THREE.Vector3(), right: new THREE.Vector3() };
    track.frame(a + (b - a) * k, f);
    return f.pos.clone();
  });
  setTunnel(bore);

  ctx.terrain = await step('Mowing the lawns', 0.15, () => createTerrain(ctx));
  ctx.map = ctx.terrain.map;
  ctx.heightAt = ctx.terrain.heightAt;
  ctx.trackMesh = await step('Welding the track', 0.3, () => createTrackMesh(ctx));
  ctx.supports = await step('Raising the supports', 0.4, () => createSupports(ctx));
  ctx.vegetation = await step('Planting palms', 0.6, () => createVegetation(ctx));
  await step('Growing the grass', 0.62, () => createGrass(ctx));
  await step('Filling the lake', 0.66, () => createLake(ctx));
  await step('Spinning up the rides', 0.72, () => createRides(ctx));
  ctx.seats = [];
  await step('Opening the food stands', 0.78, () => createStalls({ ...ctx, clearOfTrack: ctx.vegetation.clearOfTrack }));
  await step('Letting the crowd in', 0.84, () => createCrowd({ ...ctx, clearOfTrack: ctx.vegetation.clearOfTrack }));
  await step('Building the station', 0.86, () => createStation(ctx));
  ctx.tunnel = await step('Digging the tunnel', 0.88, () => createTunnel(ctx));
  await step('Hanging the flags', 0.89, () => createDecor({ ...ctx, clearOfTrack: ctx.vegetation.clearOfTrack }));
  ctx.train = await step('Bringing out the train', 0.9, () => createTrain(ctx));

  return {
    ctx,
    update(dt, time) {
      for (const fn of updates) fn(dt, time);
    },
  };
}
