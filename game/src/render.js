// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Canvas shapes and glow only — every sprite is drawn,
// no image files. Text that holds a number is rebuilt only when the number
// changes, so a frame allocates nothing.
import { FIELD, FONT, LIVES, PALETTE } from './config.js';
import { KIND_BEETLE, KIND_FIREFLY, KIND_WASP } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

/** Fixed decoration, seeded once so every frame (and every screenshot) agrees. */
function makeScenery() {
  const rnd = createRandom(20261201);
  const stars = [];
  for (let i = 0; i < 110; i += 1) {
    stars.push({ x: rnd() * FIELD.width, y: rnd() * 430, r: 0.6 + rnd() * 1.6, phase: rnd() * Math.PI * 2, speed: 0.6 + rnd() * 1.8 });
  }
  const flowers = [];
  const colors = [PALETTE.flowerPink, PALETTE.flowerGold, PALETTE.flowerCyan, '#b78cff'];
  for (let i = 0; i < 46; i += 1) {
    flowers.push({
      x: rnd() * FIELD.width, y: 648 + rnd() * 62, r: 3 + rnd() * 4,
      color: colors[i % colors.length], sway: rnd() * Math.PI * 2,
    });
  }
  const tufts = [];
  for (let i = 0; i < 60; i += 1) tufts.push({ x: rnd() * FIELD.width, y: 636 + rnd() * 76, h: 8 + rnd() * 16 });
  return { stars, flowers, tufts };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scenery = makeScenery();
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE  ');
  const bestLabel = cachedLabel('BEST  ');
  const comboLabel = cachedLabel('COMBO x');

  const skyGrad = (() => {
    const g = context.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    return g;
  })();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = size + (weight || '');
    if (!fonts.has(key)) fonts.set(key, `${weight || ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function glow(x, y, r, color, alpha) {
    const g = context.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    context.globalAlpha = alpha;
    context.fillStyle = g;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }

  function drawSky(state) {
    context.fillStyle = skyGrad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const s of scenery.stars) {
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(state.time * s.speed + s.phase));
      context.globalAlpha = tw;
      context.fillStyle = '#dfe6ff';
      context.beginPath();
      context.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // Moon, top left, with a soft halo.
    glow(112, 96, 110, PALETTE.moonGlow, 0.28);
    context.fillStyle = PALETTE.moon;
    context.beginPath();
    context.arc(112, 96, 42, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(224,180,90,0.5)';
    context.beginPath();
    context.arc(100, 86, 8, 0, Math.PI * 2);
    context.arc(126, 106, 6, 0, Math.PI * 2);
    context.arc(122, 80, 5, 0, Math.PI * 2);
    context.fill();
    // Far hills, then the near garden floor.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, 620);
    context.quadraticCurveTo(320, 560, 640, 606);
    context.quadraticCurveTo(960, 652, 1280, 592);
    context.lineTo(1280, 720);
    context.lineTo(0, 720);
    context.fill();
    context.fillStyle = PALETTE.garden;
    context.beginPath();
    context.moveTo(0, 668);
    context.quadraticCurveTo(360, 636, 700, 664);
    context.quadraticCurveTo(1020, 690, 1280, 656);
    context.lineTo(1280, 720);
    context.lineTo(0, 720);
    context.fill();
    // Grass tufts and glowing night flowers.
    context.strokeStyle = '#1d5c33';
    context.lineWidth = 2;
    for (const t of scenery.tufts) {
      context.beginPath();
      context.moveTo(t.x, t.y);
      context.lineTo(t.x - 3, t.y - t.h);
      context.moveTo(t.x + 4, t.y);
      context.lineTo(t.x + 7, t.y - t.h * 0.8);
      context.stroke();
    }
    for (const f of scenery.flowers) {
      const sway = Math.sin(state.time * 0.8 + f.sway) * 2;
      glow(f.x + sway, f.y - 6, 12, f.color, 0.35);
      context.fillStyle = f.color;
      context.beginPath();
      context.arc(f.x + sway, f.y - 6, f.r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff8d6';
      context.beginPath();
      context.arc(f.x + sway, f.y - 6, f.r * 0.4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawMoth(x, y, w, h, flap, alpha) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const wing = Math.sin(flap * 22) * 0.55;
    context.save();
    context.globalAlpha = alpha;
    glow(cx, cy, 46, PALETTE.mothGlow, 0.5);
    // Wings: two ellipses that flap.
    context.fillStyle = PALETTE.mothWing;
    context.beginPath();
    context.ellipse(cx - w * 0.34, cy - 4 - wing * 8, w * 0.36, h * 0.42 * (1 - wing * 0.35), -0.5 - wing * 0.4, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(cx + w * 0.34, cy - 4 - wing * 8, w * 0.36, h * 0.42 * (1 - wing * 0.35), 0.5 + wing * 0.4, 0, Math.PI * 2);
    context.fill();
    // Wing spots.
    context.fillStyle = PALETTE.mothWingDark;
    context.beginPath();
    context.arc(cx - w * 0.34, cy - 6 - wing * 8, 4, 0, Math.PI * 2);
    context.arc(cx + w * 0.34, cy - 6 - wing * 8, 4, 0, Math.PI * 2);
    context.fill();
    // Body and head.
    context.fillStyle = PALETTE.mothBody;
    context.beginPath();
    context.ellipse(cx, cy, 6, h * 0.5, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(cx, cy - h * 0.52, 5, 0, Math.PI * 2);
    context.fill();
    // Antennae.
    context.strokeStyle = PALETTE.mothBody;
    context.lineWidth = 1.6;
    context.beginPath();
    context.moveTo(cx - 3, cy - h * 0.52);
    context.quadraticCurveTo(cx - 10, cy - h * 0.85, cx - 14, cy - h * 0.8);
    context.moveTo(cx + 3, cy - h * 0.52);
    context.quadraticCurveTo(cx + 10, cy - h * 0.85, cx + 14, cy - h * 0.8);
    context.stroke();
    // Eyes.
    context.fillStyle = '#1a1030';
    context.beginPath();
    context.arc(cx - 2, cy - h * 0.52, 1.4, 0, Math.PI * 2);
    context.arc(cx + 2, cy - h * 0.52, 1.4, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawWasp(e) {
    const cx = e.x + e.width / 2;
    const cy = e.y + e.height / 2;
    const flutter = Math.sin(e.t * 30) * 4;
    glow(cx, cy, 34, PALETTE.wasp, 0.35);
    context.fillStyle = 'rgba(255,255,255,0.75)';
    context.beginPath();
    context.ellipse(cx - 8, cy - 12 - flutter, 12, 5, -0.6, 0, Math.PI * 2);
    context.ellipse(cx + 8, cy - 12 + flutter, 12, 5, 0.6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.wasp;
    context.beginPath();
    context.ellipse(cx, cy, e.width / 2, e.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.waspStripe;
    context.fillRect(cx - 8, cy - e.height / 2 + 4, 5, e.height - 8);
    context.fillRect(cx + 3, cy - e.height / 2 + 4, 5, e.height - 8);
    // Stinger.
    context.beginPath();
    context.moveTo(cx - 5, cy + e.height / 2 - 2);
    context.lineTo(cx + 5, cy + e.height / 2 - 2);
    context.lineTo(cx, cy + e.height / 2 + 9);
    context.fill();
  }

  function drawBeetle(e) {
    const cx = e.x + e.width / 2;
    const cy = e.y + e.height / 2;
    glow(cx, cy, 40, PALETTE.beetle, 0.3);
    context.fillStyle = PALETTE.beetle;
    context.beginPath();
    context.ellipse(cx, cy, e.width / 2, e.height / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.beetleShell;
    context.beginPath();
    context.ellipse(cx, cy - 4, e.width / 2 - 8, e.height / 2 - 8, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#ffd9b0';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(cx, cy - e.height / 2 + 4);
    context.lineTo(cx, cy + e.height / 2 - 4);
    context.stroke();
    // Horn and legs.
    context.fillStyle = '#5a2400';
    context.beginPath();
    context.moveTo(cx - 6, cy - e.height / 2);
    context.lineTo(cx + 6, cy - e.height / 2);
    context.lineTo(cx, cy - e.height / 2 - 12);
    context.fill();
    context.strokeStyle = '#5a2400';
    context.lineWidth = 2.5;
    for (const s of [-1, 1]) {
      context.beginPath();
      context.moveTo(cx + s * e.width * 0.3, cy + 6);
      context.lineTo(cx + s * (e.width * 0.5 + 6), cy + 16);
      context.moveTo(cx + s * e.width * 0.3, cy - 4);
      context.lineTo(cx + s * (e.width * 0.5 + 6), cy - 2);
      context.stroke();
    }
    // Cracked shell shows damage: fewer shine spots as hp falls.
    context.fillStyle = 'rgba(255,240,200,0.9)';
    for (let i = 0; i < e.hp; i += 1) {
      context.beginPath();
      context.arc(cx - 12 + i * 12, cy - 10, 2.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawFirefly(e) {
    const cx = e.x + e.width / 2;
    const cy = e.y + e.height / 2;
    const pulse = 0.5 + 0.5 * Math.sin(e.t * 5 + e.phase);
    glow(cx, cy, 18 + pulse * 10, PALETTE.firefly, 0.35 + pulse * 0.4);
    context.fillStyle = PALETTE.firefly;
    context.beginPath();
    context.arc(cx, cy, 4 + pulse * 1.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fffbe0';
    context.beginPath();
    context.arc(cx, cy, 2, 0, Math.PI * 2);
    context.fill();
  }

  function drawField(state) {
    drawSky(state);
    for (const b of state.bullets) {
      if (!b.active) continue;
      const cx = b.x + b.width / 2;
      const cy = b.y + b.height / 2;
      glow(cx, cy, 16, PALETTE.bullet, 0.7);
      context.fillStyle = '#e8feff';
      context.beginPath();
      context.ellipse(cx, cy, 3.5, 8, 0, 0, Math.PI * 2);
      context.fill();
    }
    for (const e of state.enemies) {
      if (!e.active) continue;
      if (e.kind === KIND_WASP) drawWasp(e);
      else if (e.kind === KIND_BEETLE) drawBeetle(e);
      else drawFirefly(e);
    }
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    const player = state.player;
    const blink = player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0;
    if (!blink) drawMoth(player.x, player.y, player.width, player.height, player.flap, 1);
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Lives, top left: little moths.
    text('LIVES', 24, 18, 20, PALETTE.muted, 'left', '600 ');
    for (let i = 0; i < LIVES; i += 1) {
      if (i < state.lives) drawMoth(96 + i * 40, 8, 30, 22, state.time + i, 1);
      else {
        context.globalAlpha = 0.25;
        drawMoth(96 + i * 40, 8, 30, 22, 0, 1);
        context.globalAlpha = 1;
      }
    }
    // Score, top centre, big.
    text(scoreLabel(state.score), FIELD.width / 2, 12, 34, PALETTE.text, 'center', '700 ');
    if (state.combo > 1) {
      text(comboLabel(state.combo), FIELD.width / 2, 52, 20, PALETTE.gold, 'center', '700 ');
    }
    // Wave, top right.
    text(waveLabel(state.wave), FIELD.width - 24, 18, 24, PALETTE.text, 'right', '600 ');
    // Wave banner.
    if (state.waveBanner > 0) {
      context.globalAlpha = Math.min(1, state.waveBanner);
      text(`WAVE ${state.wave}`, FIELD.width / 2, 220, 44, PALETTE.gold, 'center', '800 ');
      text('the garden stirs…', FIELD.width / 2, 272, 20, PALETTE.muted, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, accent, yOverride, topOverride) {
    const top = topOverride !== undefined ? topOverride : PANEL.top;
    const height = top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = yOverride !== undefined ? yOverride : (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(7,10,29,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, PANEL.width - 2, height - 2);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 46, PALETTE.text, 'center', '800 ');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + top + i * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.gold, 'center', '600 ');
  }

  const TITLE_LINES = [
    'Guide Pip, the lantern moth, through the night garden.',
    'Shoot the wasps and beetles — catch fireflies by touch.',
    'Arrows / WASD or mouse to fly · Space or click to shoot.',
    'P pauses · M mutes · a firefly caught is +25.',
  ];
  const PAUSED_LINES = ['The garden waits for you.'];
  const OVER_LINES = ['', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shake = state.shake > 0 ? state.shake * 7 : 0;
    const sx = shake ? (Math.sin(state.time * 47) * shake) : 0;
    const sy = shake ? (Math.cos(state.time * 39) * shake) : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + sx * view.scale, view.y + sy * view.scale);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      drawHud({ ...state, score: 0, lives: LIVES, wave: 1, combo: 0, waveBanner: 0 });
      context.textBaseline = 'alphabetic';
      // The big moth hovering over the title.
      drawMoth(FIELD.width / 2 - 34, 58, 68, 50, state.time, 1);
      text('MOTHLIGHT', FIELD.width / 2, 168, 84, PALETTE.mothWing, 'center', '800 ');
      text('a lantern-moth arcade', FIELD.width / 2, 204, 22, PALETTE.muted, 'center');
      drawPanel('', TITLE_LINES, 'Press Space or click to play', PALETTE.mothWing, 240, 96);
    } else if (screen === SCREEN_PLAY) {
      drawHud(state);
    } else if (screen === SCREEN_PAUSED) {
      drawHud(state);
      drawPanel('PAUSED', PAUSED_LINES, 'Press P or Space to keep flying');
    } else if (screen === SCREEN_OVER) {
      drawHud(state);
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      drawPanel('THE GARDEN DARKENS', OVER_LINES, 'Press Space or click to fly again', PALETTE.wasp);
      text(`wasps popped ${state.kills} · fireflies caught ${state.caught} · reached wave ${state.wave}`, FIELD.width / 2, 566, 19, PALETTE.muted, 'center');
    }
    if (state.flash > 0) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.fillStyle = `rgba(255,93,162,${state.flash * 0.25})`;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (muted) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.font = `600 16px ${FONT}`;
      context.fillStyle = PALETTE.muted;
      context.textAlign = 'right';
      context.fillText('muted (M)', canvas.width - 14, canvas.height - 14);
    }
  }

  return { draw, view };
}
