// MOTHLIGHT — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 46,
  height: 34,
  speed: 460,
  invulnerable: 2,
  fireInterval: 0.16,
};

export const LIVES = 3;

/** Enemies per wave and how fast they arrive. */
export const WAVE = {
  baseCount: 5,
  perWave: 2,
  spawnInterval: 1.2,
  spawnScale: 0.96,
  minSpawnInterval: 0.45,
  clearBonus: 100,
};

export const WASP = { hp: 1, speed: 140, speedPerWave: 10, score: 50, width: 44, height: 30 };
export const BEETLE = { hp: 3, speed: 72, speedPerWave: 5, score: 100, width: 58, height: 46 };
export const FIREFLY = { speed: 60, score: 25, width: 18, height: 18 };

export const BULLET = { width: 8, height: 16, speed: 760 };

export const COMBO_WINDOW = 2.0;
export const COMBO_MAX = 5;

export const POOL_ENEMIES = 48;
export const POOL_BULLETS = 32;
export const POOL_PARTICLES = 160;

/** Seconds of ambient drifting the title screen shows before a game starts. */
export const TITLE_AMBIENT = 5;

export const PALETTE = {
  backdrop: '#070a1d',
  skyTop: '#0b1030',
  skyMid: '#1a1440',
  skyLow: '#2b1d52',
  moon: '#ffe9a8',
  moonGlow: '#ffdf8a',
  hillFar: '#141a38',
  hillNear: '#0e2418',
  garden: '#0a1f14',
  flowerPink: '#ff7ad9',
  flowerGold: '#ffd166',
  flowerCyan: '#7ef9ff',
  mothWing: '#ffc857',
  mothWingDark: '#e08e2b',
  mothBody: '#3a2b1e',
  mothGlow: '#ffe9a8',
  bullet: '#7ef9ff',
  wasp: '#ff5da2',
  waspStripe: '#2b1030',
  beetle: '#ff8c42',
  beetleShell: '#b34700',
  firefly: '#ffe066',
  panel: '#131a33',
  panelEdge: '#3d4a7a',
  text: '#f4f1ff',
  muted: '#aab3d6',
  gold: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'mothlight.best';
