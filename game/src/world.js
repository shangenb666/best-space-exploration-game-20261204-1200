// The simulation: one world object holds the whole game state and advances it in fixed
// 1/60 s steps. Everything the player can do is a method on the returned object, and the
// screenshot stager calls those same methods, so a staged frame is a real game state, not
// a mock. No DOM here: the renderer reads state, main.js feeds input, and node can import
// this file directly to play-test the rules headlessly.

import { CONTRACTS, EVENTS, FIELD, MEDALS, SHIPS, SYSTEMS, TUNE, UPGRADE_TRACKS, WORLDS, contractById, jumpCost, shipById, systemById, worldById, worldsOf } from './config.js';

const FIELD_W = FIELD;
const FIELD_H = FIELD;

const ROCK_COUNT = 24;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createWorld(rng) {
  const state = {
    rng,
    credits: TUNE.startCredits,
    fuel: TUNE.startFuel,
    ore: 0,
    data: 0,
    shipId: 'moth',
    owned: ['moth'],
    upgrades: { engine: 0, cannon: 0, shield: 0, cargo: 0, scanner: 0, armour: 0 },
    systemId: 'solara',
    x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2,
    hull: 100, shield: 50,
    charted: {},
    log: [],
    medals: {},
    contractState: {},
    visited: { solara: true },
    stats: { mined: 0, kills: 0, jumps: 0, charts: 0, contractsDone: 0, comets: 0, topSpeed: 0, sold: 0 },
    scan: { worldId: null, progress: 0 },
    rescue: { worldId: null, progress: 0 },
    contact: { progress: 0 },
    docked: false,
    dead: false,
    time: 0,
    eventIn: 55,
    rocks: [],
    pirates: [],
    bullets: [],
    autopilot: null,
    fireCool: 0,
    scrapeCool: 0,
    message: '',
    messageT: 0,
    stars: [],
  };

  function log(text) {
    state.log.push({ t: state.time, text });
    if (state.log.length > 80) state.log.splice(0, state.log.length - 80);
  }

  function say(text) {
    state.message = text;
    state.messageT = 3;
  }

  function awardMedal(id) {
    if (state.medals[id]) return;
    const medal = MEDALS.find((m) => m.id === id);
    if (!medal) return;
    state.medals[id] = true;
    log(`Medal earned: ${medal.name} — ${medal.text}`);
  }

  /** Current ship numbers after upgrades: speed, cargo, shield/hull maxima, scan, gun. */
  function shipStats() {
    const base = shipById(state.shipId);
    const u = state.upgrades;
    return {
      speed: Math.round(base.speed * (1 + 0.15 * u.engine)),
      cargo: base.cargo + 25 * u.cargo,
      shieldMax: base.shield + 40 * u.shield,
      hullMax: base.hull + 50 * u.armour,
      scan: base.scan + 40 * u.scanner,
      gun: base.gun + 8 * u.cannon,
    };
  }

  function speed() {
    return Math.hypot(state.vx, state.vy);
  }

  function placeAtStation() {
    const sys = systemById(state.systemId);
    state.x = sys.stationX + 140;
    state.y = sys.stationY + 40;
    state.vx = 0;
    state.vy = 0;
    state.angle = Math.PI;
    state.autopilot = null;
  }

  function makeStars() {
    state.stars = [];
    for (let i = 0; i < 260; i += 1) {
      state.stars.push({
        x: rng.range(0, FIELD_W),
        y: rng.range(0, FIELD_H),
        r: rng.range(0.6, 2.2),
        tw: rng.range(0, Math.PI * 2),
      });
    }
  }

  function makeRocks() {
    const sys = systemById(state.systemId);
    state.rocks = [];
    // Rocks gather in three belts around the system centre, so a screen of sky usually
    // holds several, instead of one rock lost in 16 million square metres of nothing.
    const belts = [650, 1200, 1800];
    let guard = 0;
    while (state.rocks.length < ROCK_COUNT && guard < 600) {
      guard += 1;
      const belt = belts[state.rocks.length % belts.length] + rng.range(-160, 160);
      const angle = rng.range(0, Math.PI * 2);
      const x = sys.stationX + Math.cos(angle) * belt;
      const y = sys.stationY + Math.sin(angle) * belt;
      if (x < 150 || x > FIELD_W - 150 || y < 150 || y > FIELD_H - 150) continue;
      if (dist(x, y, sys.stationX, sys.stationY) < 260) continue;
      if (worldsOf(state.systemId).some((w) => dist(x, y, w.x, w.y) < w.r + 120)) continue;
      if (state.rocks.some((r) => dist(x, y, r.x, r.y) < 160)) continue;
      state.rocks.push({ x, y, left: TUNE.rockYield, size: rng.range(10, 20), rot: rng.range(0, Math.PI * 2) });
    }
  }

  function reset() {
    state.credits = TUNE.startCredits;
    state.fuel = TUNE.startFuel;
    state.ore = 0;
    state.data = 0;
    state.shipId = 'moth';
    state.owned = ['moth'];
    state.upgrades = { engine: 0, cannon: 0, shield: 0, cargo: 0, scanner: 0, armour: 0 };
    state.systemId = 'solara';
    state.hull = 100;
    state.shield = 50;
    state.charted = {};
    state.log = [];
    state.medals = {};
    state.contractState = {};
    state.visited = { solara: true };
    state.stats = { mined: 0, kills: 0, jumps: 0, charts: 0, contractsDone: 0, comets: 0, topSpeed: 0, sold: 0 };
    state.scan = { worldId: null, progress: 0 };
    state.rescue = { worldId: null, progress: 0 };
    state.contact = { progress: 0 };
    state.docked = false;
    state.dead = false;
    state.time = 0;
    state.eventIn = 55;
    state.rocks = [];
    state.pirates = [];
    state.bullets = [];
    state.autopilot = null;
    state.fireCool = 0;
    state.scrapeCool = 0;
    state.message = '';
    state.messageT = 0;
    placeAtStation();
    makeStars();
    makeRocks();
    log('Day 1: signed on with the guild at Haven Station. 850 cr, a full tank, and a whole sky to chart.');
  }

  // ---- Medals: checked after every moment that could earn one. ----
  function checkMedals() {
    const s = state.stats;
    const chartCount = Object.keys(state.charted).length;
    if (chartCount >= 1) awardMedal('first-light');
    if (chartCount >= 5) awardMedal('cartographer');
    if (chartCount >= WORLDS.length) awardMedal('master-cartographer');
    if (s.mined >= 50) awardMedal('ore-baron');
    if (s.mined >= 150) awardMedal('ore-king');
    if (s.contractsDone >= 10) awardMedal('veteran');
    if (s.contractsDone >= CONTRACTS.length) awardMedal('guildmaster');
    if (state.credits >= 5000) awardMedal('tycoon');
    if (state.owned.length >= 3) awardMedal('fleet-captain');
    if (state.owned.length >= 5) awardMedal('commodore');
    if (state.owned.length >= SHIPS.length) awardMedal('admiral');
    if (state.visited.nul) awardMedal('abyss-walker');
    if (state.visited.aurelia) awardMedal('deep-diver');
    if (s.topSpeed >= 300) awardMedal('speed-demon');
    if (s.kills >= 5) awardMedal('sharpshooter');
    if (s.kills >= 10) awardMedal('pirate-hunter');
    if (s.comets >= 1) awardMedal('anomaly-hunter');
    if (s.comets >= 2) awardMedal('comet-chaser');
  }

  // ---- Charting a world: the heart of the game. ----
  function chartWorld(world) {
    if (!world || state.charted[world.id]) return false;
    state.charted[world.id] = true;
    state.credits += TUNE.scanReward;
    state.data += TUNE.scanData;
    state.stats.charts += 1;
    log(`Charted ${world.name} (+${TUNE.scanReward} cr, +${TUNE.scanData} data). ${world.story}`);
    say(`Charted ${world.name}! +${TUNE.scanReward} cr`);
    checkContracts();
    checkMedals();
    return true;
  }

  function completeContract(contract) {
    state.contractState[contract.id] = 'done';
    state.credits += contract.reward;
    state.stats.contractsDone += 1;
    log(`Contract done: ${contract.name} (+${contract.reward} cr).`);
    say(`Contract done: ${contract.name} +${contract.reward} cr`);
    if (contract.kind === 'deliver') awardMedal('long-haul');
    if (contract.id === 'c23') awardMedal('grand-tourist');
    if (contract.id === 'c24') awardMedal('six-system-ace');
    checkMedals();
  }

  /** Finish any taken contract whose goal is now met (checked after charts, docks, jumps). */
  function checkContracts() {
    for (const contract of CONTRACTS) {
      if (state.contractState[contract.id] !== 'taken') continue;
      if (contract.kind === 'chart' && state.charted[contract.target]) completeContract(contract);
      else if (contract.kind === 'chartAll' && worldsOf(contract.target).every((w) => state.charted[w.id])) completeContract(contract);
      else if (contract.kind === 'tour' && Object.keys(state.visited).length >= contract.target) completeContract(contract);
    }
  }

  /** Take the next open contract offered in the current system (Tab). */
  function takeContract() {
    const next = CONTRACTS.find((c) => c.from === state.systemId && !state.contractState[c.id]);
    if (!next) {
      say('No open contracts in this system.');
      return null;
    }
    state.contractState[next.id] = 'taken';
    log(`Took contract: ${next.name} (${next.reward} cr). ${next.blurb}`);
    say(`Contract taken: ${next.name}`);
    // A goal already met when the contract is taken (a tour of systems already visited,
    // a world already charted) completes at once, not on the next chart or jump.
    checkContracts();
    return next;
  }

  /** Buy a ship (and switch to it) or switch to one already owned. */
  function buyShip(id) {
    const ship = shipById(id);
    if (state.owned.includes(id)) {
      state.shipId = id;
      const stats = shipStats();
      state.hull = Math.min(state.hull, stats.hullMax);
      state.shield = Math.min(state.shield, stats.shieldMax);
      log(`Switched to the ${ship.name}.`);
      return true;
    }
    if (state.credits < ship.price) {
      say(`Need ${ship.price} cr for the ${ship.name}.`);
      return false;
    }
    state.credits -= ship.price;
    state.owned.push(id);
    state.shipId = id;
    const stats = shipStats();
    state.hull = stats.hullMax;
    state.shield = stats.shieldMax;
    log(`Bought the ${ship.name} for ${ship.price} cr.`);
    say(`Bought the ${ship.name}!`);
    checkMedals();
    return true;
  }

  /** Buy the next tier of an upgrade track. */
  function buyUpgrade(trackId) {
    const track = UPGRADE_TRACKS.find((t) => t.id === trackId);
    if (!track) return false;
    const tier = state.upgrades[trackId];
    if (tier >= track.tiers.length) {
      say(`${track.name} is already at max tier.`);
      return false;
    }
    const price = track.tiers[tier].price;
    if (state.credits < price) {
      say(`Need ${price} cr for ${track.name} Mk ${tier + 1}.`);
      return false;
    }
    state.credits -= price;
    state.upgrades[trackId] = tier + 1;
    const stats = shipStats();
    if (trackId === 'shield') state.shield = Math.min(stats.shieldMax, state.shield + 40);
    if (trackId === 'armour') state.hull = Math.min(stats.hullMax, state.hull + 50);
    log(`Installed ${track.name} Mk ${tier + 1} for ${price} cr.`);
    say(`${track.name} Mk ${tier + 1} installed.`);
    return true;
  }

  // ---- Docking: refuel, repair, sell ore; docking itself completes delivery contracts. ----
  function dockedActions() {
    const stats = shipStats();
    return {
      fuelCost: Math.ceil((TUNE.fuelMax - state.fuel) * TUNE.fuelPrice),
      repairCost: Math.ceil((stats.hullMax - state.hull) * TUNE.repairPrice),
      oreValue: Math.floor(state.ore * TUNE.orePrice),
    };
  }

  function refuel() {
    const { fuelCost } = dockedActions();
    if (fuelCost <= 0) { say('Tank is already full.'); return false; }
    if (state.credits < fuelCost) { say(`Need ${fuelCost} cr to refuel.`); return false; }
    state.credits -= fuelCost;
    state.fuel = TUNE.fuelMax;
    log(`Refuelled to ${TUNE.fuelMax} for ${fuelCost} cr.`);
    return true;
  }

  function repair() {
    const { repairCost } = dockedActions();
    if (repairCost <= 0) { say('Hull is already at full.'); return false; }
    if (state.credits < repairCost) { say(`Need ${repairCost} cr to repair.`); return false; }
    state.credits -= repairCost;
    state.hull = shipStats().hullMax;
    log(`Repaired the hull for ${repairCost} cr.`);
    return true;
  }

  function sellOre() {
    if (state.ore <= 0) { say('Hold is empty — nothing to sell.'); return false; }
    const value = Math.floor(state.ore * TUNE.orePrice);
    state.stats.sold += state.ore;
    state.credits += value;
    log(`Sold ${state.ore.toFixed(1)} t of ore for ${value} cr.`);
    state.ore = 0;
    checkMedals();
    return true;
  }

  function undock() {
    state.docked = false;
    const sys = systemById(state.systemId);
    state.x = sys.stationX + 140;
    state.y = sys.stationY + 40;
    state.vx = 0;
    state.vy = 0;
    say('Undocked. Fly safe.');
  }

  /** Jump to another system: fuel pays for map distance. */
  function jumpTo(toId) {
    if (toId === state.systemId) return false;
    const cost = jumpCost(state.systemId, toId);
    if (state.fuel < cost) {
      say(`Need ${cost} fuel to jump to ${systemById(toId).name}.`);
      return false;
    }
    state.fuel -= cost;
    state.systemId = toId;
    state.visited[toId] = true;
    state.stats.jumps += 1;
    state.docked = false;
    state.pirates = [];
    state.bullets = [];
    state.scan = { worldId: null, progress: 0 };
    state.rescue = { worldId: null, progress: 0 };
    placeAtStation();
    makeStars();
    makeRocks();
    const sys = systemById(toId);
    log(`Jumped to ${sys.name} (${cost} fuel). Danger ${'\u2605'.repeat(sys.danger)}${'\u2606'.repeat(5 - sys.danger)}.`);
    if (sys.danger >= 3 && rng.chance(0.45)) spawnPirates(rng.int(1, 2));
    checkContracts();
    checkMedals();
    return true;
  }

  // ---- Damage: shots and scrapes eat the shield first, then the hull. ----
  function damageShip(amount, cause) {
    let left = amount;
    if (state.shield > 0) {
      const absorbed = Math.min(state.shield, left);
      state.shield -= absorbed;
      left -= absorbed;
    }
    if (left > 0) state.hull -= left;
    if (state.hull <= 0) {
      state.hull = 0;
      state.dead = true;
      state.docked = false;
      log(`Hull breach — ${cause}. The ${shipById(state.shipId).name} is coming home in pieces.`);
      say('HULL BREACH — press Enter to fly again.');
    }
  }

  /** After a hull breach: back at the station with half a hull, half the ore, half a tank. */
  function respawn() {
    const stats = shipStats();
    state.dead = false;
    state.hull = Math.round(stats.hullMax * TUNE.respawnHullFrac);
    state.shield = 0;
    state.ore = Math.floor(state.ore / 2);
    state.fuel = Math.max(state.fuel, 50);
    state.pirates = [];
    state.bullets = [];
    placeAtStation();
    log('Towed back to the station. The guild fixes what it can and bills you for the rest.');
  }

  function spawnPirates(count) {
    for (let i = 0; i < count; i += 1) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(280, 380);
      state.pirates.push({
        x: clamp(state.x + Math.cos(a) * d, 100, FIELD_W - 100),
        y: clamp(state.y + Math.sin(a) * d, 100, FIELD_H - 100),
        vx: 0, vy: 0, hp: TUNE.pirateHp, cool: rng.range(0.5, 1.5),
      });
    }
    log(`Pirate${count > 1 ? 's' : ''} on the scope — ${count} contact${count > 1 ? 's' : ''}, weapons hot.`);
  }

  // ---- Random space events. ----
  function pickEvent() {
    const danger = systemById(state.systemId).danger;
    const bag = [
      ['flare', 3], ['ion', 3], ['pirates', danger >= 3 ? 4 : 1],
      ['derelict', 2], ['comet', 1], ['ghost', 1], ['stowaway', 2],
    ];
    let total = 0;
    for (const [, w] of bag) total += w;
    let roll = rng.next() * total;
    for (const [id, w] of bag) {
      roll -= w;
      if (roll <= 0) return EVENTS.find((e) => e.id === id);
    }
    return EVENTS[0];
  }

  function applyEvent(event) {
    log(`Event: ${event.name} — ${event.text}`);
    if (event.id === 'flare') damageShip(15, 'a solar flare');
    else if (event.id === 'ion') state.fuel = Math.max(0, state.fuel - 10);
    else if (event.id === 'pirates') spawnPirates(rng.int(1, 2));
    else if (event.id === 'derelict') state.credits += 40;
    else if (event.id === 'comet') state.stats.comets += 1;
    else if (event.id === 'ghost') awardMedal('ghost-hunter');
    else if (event.id === 'stowaway') state.credits += 120;
    say(event.name);
    checkMedals();
  }

  function nearestWorld() {
    let best = null;
    let bestD = Infinity;
    for (const w of worldsOf(state.systemId)) {
      const d = dist(state.x, state.y, w.x, w.y);
      if (d < bestD) { bestD = d; best = w; }
    }
    return best === null ? null : { world: best, d: bestD };
  }

  function nearestRock() {
    let best = null;
    let bestD = Infinity;
    for (const r of state.rocks) {
      if (r.left <= 0) continue;
      const d = dist(state.x, state.y, r.x, r.y);
      if (d < bestD) { bestD = d; best = r; }
    }
    return best === null ? null : { rock: best, d: bestD };
  }

  function fireBullet() {
    const stats = shipStats();
    let tx = state.x + Math.cos(state.angle) * 100;
    let ty = state.y + Math.sin(state.angle) * 100;
    let nearest = null;
    let nearestD = TUNE.bulletRange;
    for (const p of state.pirates) {
      const d = dist(state.x, state.y, p.x, p.y);
      if (d < nearestD) { nearestD = d; nearest = p; }
    }
    if (nearest) { tx = nearest.x; ty = nearest.y; }
    const a = Math.atan2(ty - state.y, tx - state.x);
    state.bullets.push({
      x: state.x + Math.cos(a) * 22, y: state.y + Math.sin(a) * 22,
      vx: Math.cos(a) * TUNE.bulletSpeed, vy: Math.sin(a) * TUNE.bulletSpeed,
      life: TUNE.bulletRange / TUNE.bulletSpeed, from: 'player', dmg: stats.gun,
    });
    state.fireCool = TUNE.fireCooldown;
  }

  // ---- One fixed step. `input` is { ax, ay, fire, mine }: thrust axes -1..1, Space, E. ----
  function step(dt, input) {
    state.time += dt;
    if (state.messageT > 0) state.messageT -= dt;
    if (state.fireCool > 0) state.fireCool -= dt;
    if (state.scrapeCool > 0) state.scrapeCool -= dt;
    if (state.docked || state.dead) return;

    const stats = shipStats();

    // Autopilot: click a point and the ship drifts to it; any thrust key takes over.
    if (state.autopilot) {
      const dx = state.autopilot.x - state.x;
      const dy = state.autopilot.y - state.y;
      const d = Math.hypot(dx, dy);
      if (d < 24 || (input.ax !== 0 || input.ay !== 0)) state.autopilot = null;
      else {
        const want = Math.atan2(dy, dx);
        const diff = Math.atan2(Math.sin(want - state.angle), Math.cos(want - state.angle));
        state.angle += clamp(diff, -TUNE.turnRate * dt, TUNE.turnRate * dt);
        if (Math.abs(diff) < 0.6 && state.fuel > 0) {
          state.vx += Math.cos(state.angle) * TUNE.thrustAccel * dt;
          state.vy += Math.sin(state.angle) * TUNE.thrustAccel * dt;
          state.fuel = Math.max(0, state.fuel - TUNE.thrustFuel * dt);
        }
      }
    } else if ((input.ax !== 0 || input.ay !== 0) && state.fuel > 0) {
      const len = Math.hypot(input.ax, input.ay);
      const nx = input.ax / len;
      const ny = input.ay / len;
      state.vx += nx * TUNE.thrustAccel * dt;
      state.vy += ny * TUNE.thrustAccel * dt;
      state.angle = Math.atan2(ny, nx);
      state.fuel = Math.max(0, state.fuel - TUNE.thrustFuel * dt);
    }

    // Drift: no brakes in space, only a whisper of drag.
    state.vx *= Math.pow(TUNE.drift, dt * 60);
    state.vy *= Math.pow(TUNE.drift, dt * 60);
    const sp = speed();
    if (sp > stats.speed) {
      state.vx = (state.vx / sp) * stats.speed;
      state.vy = (state.vy / sp) * stats.speed;
    }
    state.stats.topSpeed = Math.max(state.stats.topSpeed, speed());
    state.x = clamp(state.x + state.vx * dt, 40, FIELD_W - 40);
    state.y = clamp(state.y + state.vy * dt, 40, FIELD_H - 40);
    if (state.x <= 40 || state.x >= FIELD_W - 40) state.vx *= -0.3;
    if (state.y <= 40 || state.y >= FIELD_H - 40) state.vy *= -0.3;
    if (sp > 4) state.angle = Math.atan2(state.vy, state.vx);

    // Docking: slow and close to the station.
    const sys = systemById(state.systemId);
    const stationD = dist(state.x, state.y, sys.stationX, sys.stationY);
    if (stationD < TUNE.dockRange && speed() < TUNE.dockSpeed) {
      state.docked = true;
      state.vx = 0;
      state.vy = 0;
      state.autopilot = null;
      log(`Docked at ${sys.station}.`);
      if (state.hull < shipStats().hullMax * 0.1) awardMedal('survivor');
      for (const contract of CONTRACTS) {
        if (state.contractState[contract.id] !== 'taken') continue;
        if (contract.kind === 'deliver' && contract.target === state.systemId) completeContract(contract);
        else if (contract.kind === 'escort' && contract.target === state.systemId) completeContract(contract);
        else if (contract.kind === 'ore' && state.ore >= contract.target) {
          state.ore -= contract.target;
          completeContract(contract);
        }
      }
      checkMedals();
    }

    // Scanning: hold still inside a world's scan ring.
    const near = nearestWorld();
    const scanRing = near ? near.world.r + 60 + stats.scan * 0.5 : 0;
    if (near && !state.charted[near.world.id] && near.d < scanRing && speed() < 8) {
      if (state.scan.worldId !== near.world.id) state.scan = { worldId: near.world.id, progress: 0 };
      state.scan.progress += dt;
      if (state.scan.progress >= TUNE.scanSeconds) {
        state.scan = { worldId: null, progress: 0 };
        chartWorld(near.world);
      }
    } else {
      state.scan = { worldId: null, progress: 0 };
    }

    // Rescue and first contact: same hold-still ring, different clocks.
    const rescueContract = CONTRACTS.find((c) => c.kind === 'rescue' && state.contractState[c.id] === 'taken');
    if (rescueContract) {
      const target = worldById(rescueContract.target);
      const d = dist(state.x, state.y, target.x, target.y);
      if (d < target.r + 60 + stats.scan * 0.5 && speed() < 8) {
        state.rescue = { worldId: target.id, progress: state.rescue.progress + dt };
        if (state.rescue.progress >= TUNE.rescueSeconds) {
          state.rescue = { worldId: null, progress: 0 };
          log(`Rescued the crew at ${target.name}. They were cold, hungry, and very glad to see you.`);
          completeContract(rescueContract);
        }
      } else state.rescue = { worldId: null, progress: 0 };
    }
    const contactContract = CONTRACTS.find((c) => c.kind === 'contact' && state.contractState[c.id] === 'taken');
    if (contactContract && state.charted['veyl-prime'] && state.data >= 30) {
      const target = worldById('veyl-prime');
      const d = dist(state.x, state.y, target.x, target.y);
      if (d < target.r + 60 + stats.scan * 0.5 && speed() < 8) {
        state.contact.progress += dt;
        if (state.contact.progress >= TUNE.contactSeconds) {
          state.contact.progress = 0;
          log('First Contact: the 17 Hz song resolves into a greeting, repeated three times, in your own voice.');
          completeContract(contactContract);
        }
      } else state.contact.progress = 0;
    }

    // Mining: hold E beside a rock.
    if (input.mine) {
      const rock = nearestRock();
      if (rock && rock.d < TUNE.mineRange && state.ore < stats.cargo) {
        const take = Math.min(TUNE.mineRate * dt, stats.cargo - state.ore, rock.rock.left);
        state.ore += take;
        rock.rock.left -= take;
        state.stats.mined += take;
        if (rock.rock.left <= 0) log('Rock spent — nothing left but dust.');
        checkMedals();
      }
    }

    // Cannon.
    if (input.fire && state.fireCool <= 0) fireBullet();

    // Bullets fly and land.
    for (const b of state.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
    }
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      let spent = b.life <= 0 || b.x < 0 || b.x > FIELD_W || b.y < 0 || b.y > FIELD_H;
      if (!spent && b.from === 'player') {
        for (let j = state.pirates.length - 1; j >= 0; j -= 1) {
          const p = state.pirates[j];
          if (dist(b.x, b.y, p.x, p.y) < 20) {
            p.hp -= b.dmg;
            spent = true;
            if (p.hp <= 0) {
              state.pirates.splice(j, 1);
              state.credits += TUNE.pirateBounty;
              state.stats.kills += 1;
              log(`Pirate destroyed (+${TUNE.pirateBounty} cr salvage).`);
              checkMedals();
            }
            break;
          }
        }
      } else if (!spent && b.from === 'pirate') {
        if (dist(b.x, b.y, state.x, state.y) < 16) {
          damageShip(b.dmg, 'a pirate shot');
          spent = true;
        }
      }
      if (spent) state.bullets.splice(i, 1);
    }

    // Pirates close in and shoot.
    for (const p of state.pirates) {
      const d = dist(p.x, p.y, state.x, state.y);
      const a = Math.atan2(state.y - p.y, state.x - p.x);
      if (d > 220) {
        p.vx += Math.cos(a) * 60 * dt;
        p.vy += Math.sin(a) * 60 * dt;
      } else {
        p.vx *= 0.98;
        p.vy *= 0.98;
      }
      const ps = Math.hypot(p.vx, p.vy);
      if (ps > TUNE.pirateSpeed) { p.vx = (p.vx / ps) * TUNE.pirateSpeed; p.vy = (p.vy / ps) * TUNE.pirateSpeed; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.cool -= dt;
      if (p.cool <= 0 && d < TUNE.pirateRange) {
        p.cool = TUNE.pirateShotCooldown;
        const spread = rng.range(-0.12, 0.12);
        const sa = a + spread;
        state.bullets.push({
          x: p.x, y: p.y, vx: Math.cos(sa) * 300, vy: Math.sin(sa) * 300,
          life: 1.6, from: 'pirate', dmg: TUNE.pirateShotDamage,
        });
      }
    }

    // World scrape: brushing a planet too fast hurts.
    if (state.scrapeCool <= 0 && near && near.d < near.world.r + 6 && speed() > 60) {
      state.scrapeCool = 0.6;
      damageShip(10, `a scrape on ${near.world.name}`);
      const a = Math.atan2(state.y - near.world.y, state.x - near.world.x);
      state.vx = Math.cos(a) * 90;
      state.vy = Math.sin(a) * 90;
    }

    // Random events, on a timer.
    state.eventIn -= dt;
    if (state.eventIn <= 0) {
      state.eventIn = rng.range(TUNE.eventEveryMin, TUNE.eventEveryMax);
      applyEvent(pickEvent());
    }

    // Running dry between systems: drift, and the guild notices.
    if (state.fuel <= 0 && speed() < 2 && !state.docked) {
      say('Out of fuel — drifting. A station is the only place that sells it back.');
    }
  }

  reset();

  return {
    state, reset, step, shipStats, speed, chartWorld, takeContract, buyShip, buyUpgrade,
    jumpTo, refuel, repair, sellOre, undock, dockedActions, damageShip, respawn,
    spawnPirates, applyEvent, pickEvent, nearestWorld, nearestRock, checkMedals, log, say,
  };
}
