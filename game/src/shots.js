// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot, so the frame is what a short game really looks like and the same seed
// always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_FIREFLY } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 14;
const WAVE_SECONDS = 90;
const END_LIMIT_SECONDS = 240;
const SAMPLE = 1 / 30;

/**
 * Steer toward the nearest hostile and shoot when lined up; stay alive first.
 * Each step it scores a few candidate moves by how much danger the moth would
 * be in a quarter-second later and takes the safest, breaking ties toward the
 * nearest target.
 */
function autopilot(state) {
  const player = state.player;
  const pcx = player.x + player.width / 2;
  const pcy = player.y + player.height / 2;
  let target = null;
  for (const e of state.enemies) {
    if (!e.active || e.kind === KIND_FIREFLY) continue;
    if (!target || e.y > target.y) target = e;
  }
  const speed = 460;
  const look = 0.25;
  let best = null;
  for (const mx of [-1, -0.5, 0, 0.5, 1]) {
    for (const my of [-0.5, 0, 0.5]) {
      const nx = Math.max(40, Math.min(FIELD.width - 40, pcx + mx * speed * look));
      const ny = Math.max(110, Math.min(FIELD.height - 100, pcy + my * speed * look));
      let danger = 0;
      for (const e of state.enemies) {
        if (!e.active || e.kind === KIND_FIREFLY) continue;
        const ex = e.x + e.width / 2;
        const ey = e.y + e.height / 2;
        const dy = ny - ey;
        if (dy <= 0 || dy > 320) continue;
        const hw = 1 - Math.min(1, Math.abs(ex - nx) / 150);
        const vw = 1 - dy / 320;
        danger += hw * vw;
      }
      // Prefer staying near the hunting altitude and lining up under a target.
      let score = danger * 10;
      score += Math.abs(ny - 560) / 400;
      if (target) score += Math.abs(target.x + target.width / 2 - nx) / 900;
      else score += Math.abs(FIELD.width / 2 - nx) / 900;
      if (best === null || score < best.score) best = { mx, my, score, danger };
    }
  }
  const shoot = target !== null && best.danger < 0.6 && Math.abs(target.x + target.width / 2 - pcx) < 70;
  return { move: { x: best.mx, y: best.my }, shoot };
}

/** The doomed pilot: it never shoots and hovers in place, so the wasps find it. */
function doomedPilot() {
  return { move: { x: 0, y: 0 }, shoot: false };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Names: start (title), play (mid-game), wave (a later wave),
 * end (game over). Any other name is start.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false, true);
    return { screen: SCREEN_TITLE, best: 0, note: 'title screen after 5 s of ambient fireflies' };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  const pilot = name === 'end' ? doomedPilot : autopilot;
  let over = false;
  let steps = 0;
  for (; steps < limit / STEP; steps += 1) {
    const { move, shoot } = pilot(world.state);
    if (world.step(STEP, move, shoot, false) & EVENT_OVER) {
      over = true;
      break;
    }
    if (name === 'wave' && world.state.wave >= 3) break;
  }
  // Let a fresh wave's banner fade and its first enemies arrive before the
  // capture, so the frame shows play, not a banner over an empty field.
  if (!over && name !== 'end' && world.state.waveBanner > 0) {
    const settleLimit = Math.ceil(3.5 / STEP);
    for (let i = 0; i < settleLimit; i += 1) {
      steps += 1;
      const { move, shoot } = pilot(world.state);
      if (world.step(STEP, move, shoot, false) & EVENT_OVER) {
        over = true;
        break;
      }
      if (world.state.waveBanner <= 0) break;
    }
  }
  const seconds = (steps * STEP).toFixed(1);
  if (name === 'end') {
    return {
      screen: over ? SCREEN_OVER : SCREEN_PLAY,
      best: world.state.score,
      note: over
        ? `stood still, wasps caught Pip after ${seconds} s of play; final score ${world.state.score}`
        : `still alive after ${seconds} s (pilot survived); showing play instead of game over`,
    };
  }
  if (over) {
    return {
      screen: SCREEN_OVER,
      best: world.state.score,
      note: `autopilot died after ${seconds} s (score ${world.state.score}, wave ${world.state.wave}); showing its game over`,
    };
  }
  return {
    screen: SCREEN_PLAY,
    best: world.state.score,
    note: name === 'wave'
      ? `autopilot reached wave ${world.state.wave} at ${seconds} s, score ${world.state.score}, ${world.state.lives} lives left`
      : `autopilot played ${seconds} s, score ${world.state.score}, ${world.state.lives} lives left, wave ${world.state.wave}`,
  };
}
