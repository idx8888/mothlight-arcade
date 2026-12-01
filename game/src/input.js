// Keyboard and pointer input. Held keys give a steering vector; the mouse steers
// by position when it has moved recently. One-shot presses (start, restart, pause,
// mute) are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice. Holding Space or the mouse button
// fires the pollen bolt.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let keyShoot = false;
  let mouseShoot = false;
  let mouseX = null;
  let mouseY = null;
  let mouseAge = Infinity;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) {
      keyShoot = true;
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (CONFIRM.has(event.code)) keyShoot = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    left = right = up = down = keyShoot = mouseShoot = false;
    mouseX = mouseY = null;
  });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseAge = 0;
  });
  canvas.addEventListener('pointerdown', (event) => {
    mouseShoot = true;
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseAge = 0;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    mouseShoot = false;
  });

  return {
    /** Steering vector {x, y} in -1..1: keys win, otherwise the mouse position. */
    steer(playerX, playerY, view) {
      mouseAge += 1 / 60;
      const kx = (right ? 1 : 0) - (left ? 1 : 0);
      const ky = (down ? 1 : 0) - (up ? 1 : 0);
      if (kx !== 0 || ky !== 0) return { x: kx, y: ky };
      if (mouseX !== null && mouseAge < 2.5 && view) {
        const wx = (mouseX - view.x) / view.scale;
        const wy = (mouseY - view.y) / view.scale;
        const dx = wx - playerX;
        const dy = wy - playerY;
        const dist = Math.hypot(dx, dy);
        if (dist > 14) return { x: dx / dist, y: dy / dist };
      }
      return { x: 0, y: 0 };
    },
    shooting() {
      return keyShoot || mouseShoot;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
