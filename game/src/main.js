// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between six screens: title, flight, map, shipyard, log and the
// hull-breach screen. Clicks mean different things per screen: autopilot in flight, a
// jump target on the map, a purchase in the shipyard.
//
// ?seed=N fixes the random pattern. ?shot=map|flight|upgrades|log (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot.

import { STEP, TUNE } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_BACK, ACTION_CONFIRM, ACTION_CONTRACT, ACTION_LOG, ACTION_MAP, ACTION_REFUEL, ACTION_REPAIR, ACTION_SELL, ACTION_SHIPYARD, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_FLIGHT, SCREEN_LOG, SCREEN_MAP, SCREEN_OVER, SCREEN_SHIPYARD, SCREEN_TITLE, SHIPYARD_LAYOUT } from './render.js';
import { stageShot } from './shots.js';
import { SHIPS, SYSTEMS, UPGRADE_TRACKS, jumpCost, systemById } from './config.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let prevCharts = 0;
  let prevDone = 0;
  let mineTick = 0;

  function announce(message) {
    status.textContent = message;
  }

  function launch() {
    world.reset();
    screen = SCREEN_FLIGHT;
    announce('Flying. Chart the gold-ringed worlds; dock slow and close to a station.');
  }

  function flyAgain() {
    world.respawn();
    screen = SCREEN_FLIGHT;
    announce('Flying again. The guild towed you back; half the ore stayed out there.');
  }

  function handleFlightClick(click) {
    if (!click) return;
    const s = world.state;
    if (s.docked) return;
    // Canvas coordinates to world coordinates through the camera.
    const camX = s.x - canvas.width / 2;
    const camY = s.y - canvas.height / 2;
    s.autopilot = { x: camX + click.x, y: camY + click.y };
    audio.click();
  }

  function handleMapClick(click) {
    if (!click) return;
    for (const sys of SYSTEMS) {
      const dx = click.x - sys.mapX;
      const dy = click.y - (sys.mapY + 40);
      if (dx * dx + dy * dy < 34 * 34) {
        if (sys.id === world.state.systemId) return;
        if (world.jumpTo(sys.id)) audio.jump();
        return;
      }
    }
  }

  function handleShipyardClick(click) {
    if (!click) return;
    const L = SHIPYARD_LAYOUT;
    SHIPS.forEach((ship, i) => {
      const y = L.shipY + i * L.shipRowH;
      if (click.x >= L.shipX && click.x <= L.shipX + L.shipW && click.y >= y && click.y <= y + L.shipRowH - 8) {
        if (world.buyShip(ship.id)) audio.coin();
      }
    });
    UPGRADE_TRACKS.forEach((track, i) => {
      const y = L.upY + i * L.upRowH;
      if (click.x >= L.upX && click.x <= L.upX + L.upW && click.y >= y && click.y <= y + L.upRowH - 8) {
        if (world.buyUpgrade(track.id)) audio.coin();
      }
    });
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions) audio.unlock();
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) launch();
      return;
    }
    if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) flyAgain();
      return;
    }
    if (actions & ACTION_MAP && screen !== SCREEN_MAP) screen = SCREEN_MAP;
    else if (actions & ACTION_MAP && screen === SCREEN_MAP) screen = SCREEN_FLIGHT;
    else if (actions & ACTION_SHIPYARD && screen !== SCREEN_SHIPYARD) screen = SCREEN_SHIPYARD;
    else if (actions & ACTION_SHIPYARD && screen === SCREEN_SHIPYARD) screen = SCREEN_FLIGHT;
    else if (actions & ACTION_LOG && screen !== SCREEN_LOG) screen = SCREEN_LOG;
    else if (actions & ACTION_LOG && screen === SCREEN_LOG) screen = SCREEN_FLIGHT;
    else if (actions & ACTION_BACK && screen !== SCREEN_FLIGHT) screen = SCREEN_FLIGHT;
    if (screen === SCREEN_FLIGHT) {
      if (actions & ACTION_CONTRACT) world.takeContract();
      const s = world.state;
      if (s.docked) {
        if (actions & ACTION_REFUEL && world.refuel()) audio.coin();
        if (actions & ACTION_REPAIR && world.repair()) audio.coin();
        if (actions & ACTION_SELL && world.sellOre()) audio.coin();
        if (actions & ACTION_CONFIRM) world.undock();
      }
    }
    const click = input.takeClick();
    if (click) {
      if (screen === SCREEN_FLIGHT) handleFlightClick(click);
      else if (screen === SCREEN_MAP) handleMapClick(click);
      else if (screen === SCREEN_SHIPYARD) handleShipyardClick(click);
    }
  }

  function step() {
    if (screen !== SCREEN_FLIGHT) return;
    const axes = input.axes();
    world.step(STEP, {
      ax: axes.ax,
      ay: axes.ay,
      fire: input.fire(),
      mine: input.mine(),
    });
    // Sound follows the world: a chime when a world charts, coins when a contract
    // pays, a tick while the mining laser works.
    const s = world.state;
    if (s.stats.charts > prevCharts) {
      prevCharts = s.stats.charts;
      audio.chart();
    }
    if (s.stats.contractsDone > prevDone) {
      prevDone = s.stats.contractsDone;
      audio.coin();
    }
    if (input.mine()) {
      mineTick -= STEP;
      if (mineTick <= 0) {
        mineTick = 0.5;
        audio.mine();
      }
    }
    if (world.state.dead && screen === SCREEN_FLIGHT) {
      screen = SCREEN_OVER;
      audio.alarm();
      announce('Hull breach. Press Enter to fly again.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_FLIGHT) {
      while (accumulator >= STEP && screen === SCREEN_FLIGHT) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen);
  }

  // Leaving the tab pauses a running game rather than letting pirates shoot unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_FLIGHT) {
      announce('Paused — tab hidden.');
    }
  });

  announce('STARWARDEN. Press Enter to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
