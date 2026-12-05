// The staged screenshot scenes behind ?shot=map|flight|upgrades|log (with &seed=1).
// Each scene plays the real rules forward from a fresh world — the same chartWorld,
// takeContract, buyUpgrade, jumpTo and applyEvent the player uses — then freezes the
// frame where the screen is densest. The same seed always gives the same frame.

import { CONTRACTS, SYSTEMS, TUNE, WORLDS, jumpCost, systemById, worldById } from './config.js';
import { SCREEN_FLIGHT, SCREEN_LOG, SCREEN_MAP, SCREEN_SHIPYARD } from './render.js';

/** Step the sim with no input until `done()` is true or `maxSteps` pass. */
function runUntil(world, done, maxSteps = 60 * 30) {
  for (let i = 0; i < maxSteps; i += 1) {
    world.step(1 / 60, { ax: 0, ay: 0, fire: false, mine: false });
    if (done()) return true;
  }
  return false;
}

/** Fly (by teleport, the way a staged scene must) beside a world and hold still until it charts. */
function chartByHolding(world, worldId) {
  const w = worldById(worldId);
  const s = world.state;
  const stats = world.shipStats();
  s.x = w.x;
  s.y = w.y - (w.r + 60 + stats.scan * 0.5 - 12);
  s.vx = 0;
  s.vy = 0;
  s.autopilot = null;
  runUntil(world, () => !!s.charted[worldId]);
}

/** Hold still in a world's ring until the scan is `frac` done, then freeze it there. */
function scanPartway(world, worldId, frac) {
  const w = worldById(worldId);
  const s = world.state;
  const stats = world.shipStats();
  s.x = w.x;
  s.y = w.y - (w.r + 60 + stats.scan * 0.5 - 12);
  s.vx = 0;
  s.vy = 0;
  s.autopilot = null;
  runUntil(world, () => s.scan.progress >= TUNE.scanSeconds * frac);
}

function stageMap(world) {
  const s = world.state;
  s.credits = 2400;
  // Chart five worlds across three systems, jumping the real way between them.
  chartByHolding(world, 'ember');
  chartByHolding(world, 'cinder');
  world.jumpTo('veyl');
  chartByHolding(world, 'veyl-prime');
  chartByHolding(world, 'whisper');
  world.jumpTo('kethra');
  chartByHolding(world, 'kethra-prime');
  world.jumpTo('solara');
  // Take six contracts: the next open one in each system we visit.
  world.takeContract();
  world.jumpTo('veyl');
  world.takeContract();
  world.jumpTo('kethra');
  world.takeContract();
  world.jumpTo('solara');
  world.takeContract();
  world.takeContract();
  world.takeContract();
  s.credits = 1240;
  s.fuel = 76;
  s.ore = 18;
  s.data = 24;
  return { screen: SCREEN_MAP };
}

function stageFlight(world) {
  const s = world.state;
  s.credits = 2400;
  chartByHolding(world, 'ember');
  chartByHolding(world, 'cinder');
  world.jumpTo('veyl');
  chartByHolding(world, 'veyl-prime');
  chartByHolding(world, 'glint');
  world.takeContract();
  world.takeContract();
  // The scan of Whisper, 45% done; then pirates drop in close, and the cannon answers
  // while the scan keeps running to about 60%.
  scanPartway(world, 'whisper', 0.45);
  world.spawnPirates(3);
  for (let i = 0; i < 30; i += 1) {
    world.step(1 / 60, { ax: 0, ay: 0, fire: true, mine: false });
  }
  // Freeze the frame: a little drift, a little battle damage, a full hold.
  s.vx = 30;
  s.vy = 22;
  s.hull = 82;
  s.shield = 34;
  s.credits = 1130;
  s.fuel = 68;
  s.ore = 12;
  return { screen: SCREEN_FLIGHT };
}

function stageUpgrades(world) {
  const s = world.state;
  s.credits = 6000;
  chartByHolding(world, 'ember');
  world.takeContract();
  // First tier of all six upgrade tracks, then two more hulls in the fleet.
  for (const track of ['engine', 'cannon', 'shield', 'cargo', 'scanner', 'armour']) world.buyUpgrade(track);
  world.buyShip('kestrel');
  world.buyShip('badger');
  s.credits = 2450;
  s.fuel = 88;
  s.ore = 9;
  s.data = 12;
  return { screen: SCREEN_SHIPYARD };
}

function stageLog(world) {
  const s = world.state;
  s.credits = 2400;
  world.takeContract();
  chartByHolding(world, 'ember');
  chartByHolding(world, 'cinder');
  world.jumpTo('veyl');
  chartByHolding(world, 'veyl-prime');
  chartByHolding(world, 'whisper');
  world.jumpTo('kethra');
  chartByHolding(world, 'kethra-prime');
  // A comet, a stowaway, a derelict and a ghost drift, all through the real event path.
  const comet = { id: 'comet', name: 'Comet Halcyon', text: 'Comet Halcyon crosses the sky, bright as a second sun.' };
  const stowaway = { id: 'stowaway', name: 'Stowaway', text: 'A stowaway climbs out of the hold, pays 120 cr, and asks to be dropped anywhere.' };
  const derelict = { id: 'derelict', name: 'Derelict signal', text: 'A derelict hails on a dead channel. Salvage: +40 cr.' };
  const ghost = { id: 'ghost', name: 'Ghost drift', text: 'A drifting ship passes close. A photo floats inside: a crew, and no one in it.' };
  world.applyEvent(comet);
  world.applyEvent(stowaway);
  world.applyEvent(derelict);
  world.applyEvent(ghost);
  s.credits = 1680;
  s.fuel = 61;
  s.ore = 14;
  return { screen: SCREEN_LOG };
}

/**
 * Set `world` to the named scene (map, flight, upgrades or log; any other name is flight)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'map') return stageMap(world);
  if (name === 'upgrades') return stageUpgrades(world);
  if (name === 'log') return stageLog(world);
  return stageFlight(world);
}
