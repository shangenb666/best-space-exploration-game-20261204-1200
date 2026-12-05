// Keyboard and mouse, read once per frame: held keys become a thrust vector, fresh
// key presses become one-shot actions, and clicks become canvas coordinates. main.js asks
// takeActions() each frame, so a press is never handled twice.

export const ACTION_CONFIRM = 1 << 0;
export const ACTION_MAP = 1 << 1;
export const ACTION_CONTRACT = 1 << 2;
export const ACTION_SHIPYARD = 1 << 3;
export const ACTION_LOG = 1 << 4;
export const ACTION_BACK = 1 << 5;
export const ACTION_REFUEL = 1 << 6;
export const ACTION_REPAIR = 1 << 7;
export const ACTION_SELL = 1 << 8;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  m: ACTION_MAP,
  M: ACTION_MAP,
  Tab: ACTION_CONTRACT,
  u: ACTION_SHIPYARD,
  U: ACTION_SHIPYARD,
  l: ACTION_LOG,
  L: ACTION_LOG,
  Escape: ACTION_BACK,
  f: ACTION_REFUEL,
  F: ACTION_REFUEL,
  r: ACTION_REPAIR,
  R: ACTION_REPAIR,
  s: ACTION_SELL,
  S: ACTION_SELL,
};

export function createInput(canvas) {
  const held = new Set();
  let pressed = 0;
  let click = null;
  let mouse = { x: 0, y: 0 };

  function onKeyDown(event) {
    if (event.key === 'Tab' || event.key === ' ') event.preventDefault();
    if (event.repeat) return;
    // Track both the raw key and its lowercase form so 'W' and 'w' match the same held key.
    held.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    held.add(event.key);
    const action = KEY_ACTIONS[event.key];
    if (action) pressed |= action;
  }

  function onKeyUp(event) {
    held.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    held.delete(event.key);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onClick(event) {
    onMouseMove(event);
    click = { x: mouse.x, y: mouse.y };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('click', onClick);

  function isDown(...keys) {
    return keys.some((k) => held.has(k));
  }

  return {
    /** Thrust axes from WASD or arrows, each -1..1, normalised by the caller if needed. */
    axes() {
      const ax = (isDown('d', 'ArrowRight') ? 1 : 0) - (isDown('a', 'ArrowLeft') ? 1 : 0);
      const ay = (isDown('s', 'ArrowDown') ? 1 : 0) - (isDown('w', 'ArrowUp') ? 1 : 0);
      return { ax, ay };
    },
    fire() {
      return isDown(' ');
    },
    mine() {
      return isDown('e', 'E');
    },
    /** One-shot actions pressed since the last call; clears them. */
    takeActions() {
      const out = pressed;
      pressed = 0;
      return out;
    },
    /** The click since the last call, in canvas coordinates; clears it. */
    takeClick() {
      const out = click;
      click = null;
      return out;
    },
  };
}
