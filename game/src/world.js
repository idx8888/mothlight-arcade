// MOTHLIGHT's rules and state, with no drawing and no browser in it: Pip the
// lantern moth, pollen bolts, wasps, beetles and fireflies, waves, combo score,
// lives. step() advances one fixed step and returns what happened as bit flags,
// so the caller can react without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.

import {
  BEETLE, BULLET, COMBO_MAX, COMBO_WINDOW, FIELD, FIREFLY, LIVES, PLAYER,
  POOL_BULLETS, POOL_ENEMIES, POOL_PARTICLES, WASP, WAVE,
} from './config.js';

export const KIND_WASP = 0;
export const KIND_BEETLE = 1;
export const KIND_FIREFLY = 2;

export const EVENT_HIT = 1;
export const EVENT_KILL = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_CATCH = 16;
export const EVENT_SHOT = 32;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height - 110, width: PLAYER.width, height: PLAYER.height,
    invulnerable: 0, fireTimer: 0, flap: 0,
  };
  const bullets = [];
  for (let i = 0; i < POOL_BULLETS; i += 1) {
    bullets.push({ active: false, x: 0, y: 0, width: BULLET.width, height: BULLET.height });
  }
  const enemies = [];
  for (let i = 0; i < POOL_ENEMIES; i += 1) {
    enemies.push({
      active: false, kind: KIND_WASP, x: 0, y: 0, width: 0, height: 0,
      hp: 1, speed: 0, t: 0, phase: 0, sway: 0,
    });
  }
  const particles = [];
  for (let i = 0; i < POOL_PARTICLES; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  }
  const state = {
    player, bullets, enemies, particles,
    score: 0, lives: LIVES, wave: 1, elapsed: 0, time: 0,
    combo: 0, comboTimer: 0, kills: 0, caught: 0,
    spawnQueue: 0, spawnTimer: 0, waveBanner: 0, shake: 0, flash: 0,
  };

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const p = particles.find((q) => !q.active);
      if (!p) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.active = true;
      p.x = x; p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v - 40;
      p.maxLife = 0.5 + random() * 0.5;
      p.life = p.maxLife;
      p.size = 2 + random() * 3;
      p.color = color;
    }
  }

  function freeEnemy() {
    for (let i = 0; i < enemies.length; i += 1) if (!enemies[i].active) return enemies[i];
    return null;
  }

  function spawnEnemy() {
    const e = freeEnemy();
    if (!e) return;
    const roll = random();
    const kind = roll < 0.55 ? KIND_WASP : roll < 0.85 ? KIND_BEETLE : KIND_FIREFLY;
    const spec = kind === KIND_WASP ? WASP : kind === KIND_BEETLE ? BEETLE : FIREFLY;
    e.active = true;
    e.kind = kind;
    e.width = spec.width;
    e.height = spec.height;
    e.hp = spec.hp ?? 1;
    e.speed = (spec.speed + WAVE_SPEED(state.wave, kind)) * (0.9 + random() * 0.2);
    e.x = 30 + random() * (FIELD.width - 60 - e.width);
    e.y = -e.height - random() * 40;
    e.t = 0;
    e.phase = random() * Math.PI * 2;
    e.sway = 30 + random() * 50;
  }

  function WAVE_SPEED(wave, kind) {
    return (kind === KIND_WASP ? WASP.speedPerWave : kind === KIND_BEETLE ? BEETLE.speedPerWave : 0) * (wave - 1);
  }

  function startWave() {
    state.spawnQueue = WAVE.baseCount + WAVE.perWave * state.wave;
    state.spawnTimer = 0.6;
    state.waveBanner = 2.2;
  }

  function reset() {
    player.x = FIELD.width / 2 - player.width / 2;
    player.y = FIELD.height - 110;
    player.invulnerable = 0;
    player.fireTimer = 0;
    player.flap = 0;
    for (const b of bullets) b.active = false;
    for (const e of enemies) e.active = false;
    for (const p of particles) p.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.elapsed = 0;
    state.time = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.kills = 0;
    state.caught = 0;
    state.shake = 0;
    state.flash = 0;
    startWave();
  }

  function fireBullet() {
    const b = bullets.find((q) => !q.active);
    if (!b) return false;
    b.active = true;
    b.x = player.x + player.width / 2 - b.width / 2;
    b.y = player.y - b.height;
    return true;
  }

  function killEnemy(e, byBullet) {
    e.active = false;
    const spec = e.kind === KIND_WASP ? WASP : e.kind === KIND_BEETLE ? BEETLE : FIREFLY;
    const color = e.kind === KIND_WASP ? '#ff5da2' : e.kind === KIND_BEETLE ? '#ff8c42' : '#ffe066';
    burst(e.x + e.width / 2, e.y + e.height / 2, color, e.kind === KIND_BEETLE ? 16 : 10, 170);
    if (e.kind === KIND_FIREFLY) return 0; // fireflies are never shot: bolts pass through them
    state.kills += 1;
    if (state.comboTimer > 0) state.combo = Math.min(state.combo + 1, COMBO_MAX);
    else state.combo = 1;
    state.comboTimer = COMBO_WINDOW;
    const mult = state.combo;
    state.score += spec.score * mult;
    return byBullet ? 1 : 0;
  }

  /**
   * Advance one fixed step. `move` is {x, y} in -1..1, `shooting` fires bolts,
   * `ambient` only drifts the garden (title screen) without spawning danger.
   * Returns EVENT_* bit flags.
   */
  function step(dt, move, shooting, ambient) {
    let events = 0;
    state.time += dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2);
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
    }
    player.flap += dt;
    if (ambient) {
      // Title screen: a few fireflies wander the garden, nothing hunts.
      if (random() < dt * 0.5) {
        const e = freeEnemy();
        if (e) {
          e.active = true; e.kind = KIND_FIREFLY;
          e.width = FIREFLY.width; e.height = FIREFLY.height;
          e.hp = 1; e.speed = FIREFLY.speed;
          e.x = random() * FIELD.width; e.y = FIELD.height * (0.35 + random() * 0.55);
          e.t = 0; e.phase = random() * Math.PI * 2; e.sway = 20 + random() * 30;
        }
      }
      for (const e of enemies) {
        if (!e.active) continue;
        e.t += dt;
        e.x += Math.sin(e.t * 1.4 + e.phase) * e.sway * dt;
        e.y += Math.sin(e.t * 0.9 + e.phase) * 12 * dt;
      }
      return events;
    }

    state.elapsed += dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;

    // Move the moth, clamped to the garden air.
    const len = Math.hypot(move.x, move.y) || 1;
    player.x += (move.x / len) * PLAYER.speed * dt * (move.x || move.y ? 1 : 0);
    player.y += (move.y / len) * PLAYER.speed * dt * (move.x || move.y ? 1 : 0);
    player.x = Math.max(16, Math.min(FIELD.width - 16 - player.width, player.x));
    player.y = Math.max(90, Math.min(FIELD.height - 84 - player.height, player.y));

    // Fire pollen bolts.
    player.fireTimer -= dt;
    if (shooting && player.fireTimer <= 0) {
      if (fireBullet()) {
        player.fireTimer = PLAYER.fireInterval;
        events |= EVENT_SHOT;
      }
    }

    // Spawn the wave.
    if (state.spawnQueue > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnEnemy();
        state.spawnQueue -= 1;
        const interval = Math.max(WAVE.minSpawnInterval, WAVE.spawnInterval * Math.pow(WAVE.spawnScale, state.wave - 1));
        state.spawnTimer = interval * (0.75 + random() * 0.5);
      }
    }
    if (state.waveBanner > 0) state.waveBanner -= dt;

    // Bullets fly up.
    for (const b of bullets) {
      if (!b.active) continue;
      b.y -= BULLET.speed * dt;
      if (b.y + b.height < 0) b.active = false;
    }

    // Enemies drift, dive and sway.
    for (const e of enemies) {
      if (!e.active) continue;
      e.t += dt;
      if (e.kind === KIND_WASP) {
        const dx = player.x + player.width / 2 - (e.x + e.width / 2);
        e.x += Math.sin(e.t * 2.2 + e.phase) * e.sway * dt + Math.max(-40, Math.min(40, dx)) * 0.2 * dt;
        e.y += e.speed * dt;
      } else if (e.kind === KIND_BEETLE) {
        e.x += Math.sin(e.t * 1.1 + e.phase) * e.sway * 0.6 * dt;
        e.y += e.speed * dt;
      } else {
        e.x += Math.sin(e.t * 1.6 + e.phase) * e.sway * dt;
        e.y += e.speed * 0.7 * dt;
      }
      if (e.y > FIELD.height + 60) e.active = false;
    }

    // Bolts hit wasps and beetles (never fireflies).
    for (const b of bullets) {
      if (!b.active) continue;
      for (const e of enemies) {
        if (!e.active || e.kind === KIND_FIREFLY) continue;
        if (!overlaps(b, e)) continue;
        b.active = false;
        e.hp -= 1;
        burst(b.x, b.y, '#7ef9ff', 4, 90);
        if (e.hp <= 0) killEnemy(e, true);
        events |= EVENT_KILL;
        break;
      }
    }

    // The moth touches things.
    for (const e of enemies) {
      if (!e.active) continue;
      if (!overlaps(player, e)) continue;
      if (e.kind === KIND_FIREFLY) {
        e.active = false;
        state.caught += 1;
        state.score += FIREFLY.score;
        burst(e.x + e.width / 2, e.y + e.height / 2, '#ffe066', 8, 120);
        events |= EVENT_CATCH;
        continue;
      }
      if (player.invulnerable > 0) continue;
      e.active = false;
      burst(e.x + e.width / 2, e.y + e.height / 2, '#ff5da2', 14, 200);
      state.lives -= 1;
      state.combo = 0;
      state.comboTimer = 0;
      state.shake = 1;
      state.flash = 0.7;
      player.invulnerable = PLAYER.invulnerable;
      events |= EVENT_HIT;
      if (state.lives <= 0) {
        burst(player.x + player.width / 2, player.y + player.height / 2, '#ffc857', 26, 260);
        return events | EVENT_OVER;
      }
    }

    // Wave cleared: no hostiles left and nothing left to spawn.
    if (state.spawnQueue === 0 && !enemies.some((e) => e.active && e.kind !== KIND_FIREFLY)) {
      state.score += WAVE.clearBonus * state.wave;
      state.wave += 1;
      startWave();
      events |= EVENT_WAVE;
    }
    return events;
  }

  return { state, reset, step, burst };
}
