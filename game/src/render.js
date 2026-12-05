// Every screen, drawn on one canvas: flight, galaxy map, shipyard, discovery log, title
// and hull-breach. The renderer only reads world state — it never changes it — so the same
// draw call paints a live game and a staged screenshot identically. Layout is fixed grid
// positions, not measured flow, so labels never overlap: each row owns its y, each column
// owns its x.

import { CONTRACTS, MEDALS, SHIPS, SYSTEMS, TUNE, UPGRADE_TRACKS, VIEW_H, VIEW_W, jumpCost, shipById, systemById, worldById, worldsOf } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_FLIGHT = 'flight';
export const SCREEN_MAP = 'map';
export const SCREEN_SHIPYARD = 'shipyard';
export const SCREEN_LOG = 'log';
export const SCREEN_OVER = 'over';

/** Shipyard click geometry, shared with main.js so clicks land on the rows drawn here. */
export const SHIPYARD_LAYOUT = {
  shipX: 40, shipY: 170, shipRowH: 62, shipW: 560,
  upX: 660, upY: 170, upRowH: 62, upW: 580,
};

const INK = '#dfe6ff';
const DIM = '#8a94b8';
const FAINT = '#5a6486';
const GOLD = '#ffd34d';
const GOOD = '#8dff9e';
const BAD = '#ff6b5e';
const PANEL = 'rgba(10, 16, 40, 0.88)';
const LINE = '#2a3a66';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function text(str, x, y, size = 13, color = INK, align = 'left', bold = false) {
    ctx.font = `${bold ? 'bold ' : ''}${size}px monospace`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PANEL;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function bar(x, y, w, h, frac, color, bg = '#1a2340') {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.strokeStyle = LINE;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  function dangerStars(n) {
    return '\u2605'.repeat(n) + '\u2606'.repeat(5 - n);
  }

  function money(n) {
    return `${Math.floor(n).toLocaleString('en-US')} cr`;
  }

  /** The top HUD strip every screen shares: credits, fuel, ore, hull, shield, data. */
  function drawHudTop(world) {
    const s = world.state;
    const stats = world.shipStats();
    ctx.fillStyle = 'rgba(6, 9, 22, 0.92)';
    ctx.fillRect(0, 0, VIEW_W, 64);
    ctx.strokeStyle = LINE;
    ctx.beginPath();
    ctx.moveTo(0, 64.5);
    ctx.lineTo(VIEW_W, 64.5);
    ctx.stroke();
    // Columns are spaced for 13px monospace (7.8 px per char): each value's worst case
    // (e.g. "HULL 100/100 100%", 16 chars = 125 px) ends before the next column starts.
    text('STARWARDEN', 16, 26, 17, GOLD, 'left', true);
    text(`${shipById(s.shipId).name}`, 16, 46, 12, DIM);
    text(`CREDITS ${money(s.credits)}`, 210, 26, 13, INK, 'left', true);
    text(`DATA ${s.data}`, 210, 46, 12, DIM);
    text(`FUEL ${Math.floor(s.fuel)}/${TUNE.fuelMax}`, 400, 26, 13, s.fuel < 20 ? BAD : INK, 'left', true);
    bar(400, 34, 120, 8, s.fuel / TUNE.fuelMax, s.fuel < 20 ? BAD : '#4da6ff');
    text(`ORE ${s.ore.toFixed(0)} t / ${stats.cargo} t`, 560, 26, 13, INK, 'left', true);
    bar(560, 34, 120, 8, s.ore / stats.cargo, '#c98a4b');
    text(`HULL ${Math.ceil(s.hull)}/${stats.hullMax} ${Math.round((s.hull / stats.hullMax) * 100)}%`, 720, 26, 13, s.hull < stats.hullMax * 0.25 ? BAD : INK, 'left', true);
    bar(720, 34, 120, 8, s.hull / stats.hullMax, s.hull < stats.hullMax * 0.25 ? BAD : GOOD);
    text(`SHIELD ${Math.ceil(s.shield)}/${stats.shieldMax} ${Math.round((s.shield / stats.shieldMax) * 100)}%`, 880, 26, 13, INK, 'left', true);
    bar(880, 34, 120, 8, s.shield / stats.shieldMax, '#7fd4ff');
    const sys = systemById(s.systemId);
    text(`${sys.name} ${dangerStars(sys.danger)}`, 1050, 26, 13, sys.tint, 'left', true);
    text(`Day ${Math.floor(s.time / 60) + 1} ${Math.floor(s.time % 60)}s`, 1050, 46, 12, DIM);
  }

  function drawMessage(world) {
    const s = world.state;
    if (s.messageT > 0 && s.message) {
      ctx.font = 'bold 14px monospace';
      const w = ctx.measureText(s.message).width + 32;
      // Above the bottom hint strip, never over it.
      panel((VIEW_W - w) / 2, VIEW_H - 68, w, 32);
      text(s.message, VIEW_W / 2, VIEW_H - 46, 14, GOLD, 'center', true);
    }
  }

  function drawFlight(world) {
    const s = world.state;
    const stats = world.shipStats();
    const camX = s.x - VIEW_W / 2;
    const camY = s.y - VIEW_H / 2;
    ctx.fillStyle = '#070b1a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Starfield, drawn from the seeded stars, twinkling with time.
    for (const st of s.stars) {
      const sx = st.x - camX;
      const sy = st.y - camY;
      if (sx < -4 || sx > VIEW_W + 4 || sy < -4 || sy > VIEW_H + 4) continue;
      ctx.globalAlpha = 0.45 + 0.4 * Math.sin(s.time * 1.5 + st.tw);
      ctx.fillStyle = '#cdd8ff';
      ctx.beginPath();
      ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const toScreen = (x, y) => [x - camX, y - camY];

    // Worlds: body, name above, resource below; a dashed ring marks a scannable world.
    for (const w of worldsOf(s.systemId)) {
      const [sx, sy] = toScreen(w.x, w.y);
      if (sx < -160 || sx > VIEW_W + 160 || sy < -160 || sy > VIEW_H + 160) continue;
      const charted = !!s.charted[w.id];
      ctx.fillStyle = w.color;
      ctx.globalAlpha = charted ? 0.9 : 0.55;
      ctx.beginPath();
      ctx.arc(sx, sy, w.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = charted ? GOOD : w.color;
      ctx.lineWidth = charted ? 2 : 1;
      ctx.beginPath();
      ctx.arc(sx, sy, w.r + 3, 0, Math.PI * 2);
      ctx.stroke();
      if (!charted) {
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = GOLD;
        ctx.beginPath();
        ctx.arc(sx, sy, w.r + 60 + stats.scan * 0.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      text(w.name, sx, sy - w.r - 10, 14, INK, 'center', true);
      text(`${w.resource} · ${w.hazard}`, sx, sy + w.r + 18, 11, DIM, 'center');
      if (charted) text('CHARTED', sx, sy + w.r + 33, 11, GOOD, 'center', true);
    }

    // Station: a diamond with its name.
    const sys = systemById(s.systemId);
    const [stx, sty] = toScreen(sys.stationX, sys.stationY);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(stx, sty - 16);
    ctx.lineTo(stx + 14, sty);
    ctx.lineTo(stx, sty + 16);
    ctx.lineTo(stx - 14, sty);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff2c9';
    ctx.stroke();
    // The station's name is drawn after the side panels (below), so it is never
    // half-erased by one: the diamond lives in the world layer, the label on top.

    // Rocks: grey polygons, spent ones hollow.
    for (const r of s.rocks) {
      const [rx, ry] = toScreen(r.x, r.y);
      if (rx < -30 || rx > VIEW_W + 30 || ry < -30 || ry > VIEW_H + 30) continue;
      ctx.fillStyle = r.left > 0 ? '#8a8f98' : '#3a3f4a';
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = r.rot + (i / 7) * Math.PI * 2;
        const rr = r.size * (0.75 + 0.25 * Math.sin(i * 2.7));
        const px = rx + Math.cos(a) * rr;
        const py = ry + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      if (r.left > 0) text(`${Math.ceil(r.left)}t`, rx, ry - r.size - 6, 10, DIM, 'center');
    }

    // Pirates: red wedges with a hit-point bar.
    for (const p of s.pirates) {
      const [px, py] = toScreen(p.x, p.y);
      const a = Math.atan2(s.y - p.y, s.x - p.x);
      ctx.fillStyle = '#ff5e4d';
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a) * 16, py + Math.sin(a) * 16);
      ctx.lineTo(px + Math.cos(a + 2.5) * 12, py + Math.sin(a + 2.5) * 12);
      ctx.lineTo(px + Math.cos(a - 2.5) * 12, py + Math.sin(a - 2.5) * 12);
      ctx.closePath();
      ctx.fill();
      bar(px - 14, py - 26, 28, 4, p.hp / TUNE.pirateHp, BAD);
      text('PIRATE', px, py - 32, 10, BAD, 'center', true);
    }

    // Bullets.
    for (const b of s.bullets) {
      const [bx, by] = toScreen(b.x, b.y);
      ctx.strokeStyle = b.from === 'player' ? GOLD : BAD;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx - b.vx * 0.03, by - b.vy * 0.03);
      ctx.stroke();
    }

    // Autopilot target marker.
    if (s.autopilot) {
      const [ax, ay] = toScreen(s.autopilot.x, s.autopilot.y);
      ctx.strokeStyle = GOOD;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ax, ay, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ax - 14, ay);
      ctx.lineTo(ax + 14, ay);
      ctx.moveTo(ax, ay - 14);
      ctx.lineTo(ax, ay + 14);
      ctx.stroke();
    }

    // The ship: a wedge with an engine flame while thrusting, at screen centre.
    const shipX = VIEW_W / 2;
    const shipY = VIEW_H / 2;
    const thrusting = Math.hypot(s.vx, s.vy) > 4;
    ctx.save();
    ctx.translate(shipX, shipY);
    ctx.rotate(s.angle);
    if (thrusting) {
      ctx.fillStyle = '#ff9a3c';
      const flick = 24 + Math.sin(s.time * 28) * 3;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(-flick, 5);
      ctx.lineTo(-flick, -5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e8eeff';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, 10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    text(`${Math.round(world.speed())} m/s`, shipX, shipY + 34, 12, INK, 'center', true);

    drawHudTop(world);

    // Left panel: nearest world and active contracts.
    const near = world.nearestWorld();
    panel(16, 80, 250, 132);
    text('NEAREST WORLD', 28, 100, 11, DIM, 'left', true);
    if (near) {
      text(near.world.name, 28, 122, 15, INK, 'left', true);
      text(`${near.world.resource}`, 28, 141, 12, DIM);
      text(`${near.world.hazard} · ${Math.round(near.d)} m`, 28, 158, 12, DIM);
      const charted = !!s.charted[near.world.id];
      text(charted ? 'CHARTED' : 'UNCHARTED — hold still in the gold ring', 28, 178, 11, charted ? GOOD : GOLD);
      if (s.scan.worldId) {
        bar(28, 186, 226, 8, s.scan.progress / TUNE.scanSeconds, GOLD);
        text(`SCANNING ${Math.round((s.scan.progress / TUNE.scanSeconds) * 100)}%`, 28, 207, 11, GOLD, 'left', true);
      }
    } else {
      text('Deep space. Nothing near.', 28, 122, 12, DIM);
    }
    const taken = CONTRACTS.filter((c) => s.contractState[c.id] === 'taken');
    panel(16, 228, 250, 30 + Math.max(taken.length, 1) * 18);
    text(`CONTRACTS ${taken.length} TAKEN · ${s.stats.contractsDone} DONE`, 28, 248, 11, DIM, 'left', true);
    taken.slice(0, 6).forEach((c, i) => {
      text(`▸ ${c.name} — ${c.reward} cr`, 28, 268 + i * 18, 12, GOLD);
    });
    if (taken.length === 0) text('Tab: take the next contract here.', 28, 268, 12, DIM);

    // Right panel: what the hold and the mission need.
    const rock = world.nearestRock();
    panel(VIEW_W - 266, 80, 250, 118);
    text('FIELD NOTES', VIEW_W - 254, 100, 11, DIM, 'left', true);
    text(`Worlds charted ${Object.keys(s.charted).length}/22`, VIEW_W - 254, 122, 12, INK);
    text(`Medals ${Object.keys(s.medals).length}/23`, VIEW_W - 254, 141, 12, INK);
    text(`Systems visited ${Object.keys(s.visited).length}/6`, VIEW_W - 254, 160, 12, INK);
    if (rock && rock.d < 400) text(`Rock ${Math.round(rock.d)} m — hold E to mine`, VIEW_W - 254, 179, 12, rock.d < TUNE.mineRange ? GOLD : DIM);
    else text('No rock in range.', VIEW_W - 254, 179, 12, DIM);

    // Station label, on top of everything in the field — unless it would land inside a
    // side panel, where it would collide with the panel's own text; then it stays hidden.
    const labelInPanel = (x, y) =>
      (x >= 1014 && x <= 1264 && y >= 80 && y <= 198) ||
      (x >= 16 && x <= 266 && y >= 80 && y <= 340);
    if (!labelInPanel(stx, sty - 24)) text(sys.station, stx, sty - 24, 13, GOLD, 'center', true);
    if (!labelInPanel(stx, sty + 32)) text('DOCK: slow + close', stx, sty + 32, 11, DIM, 'center');

    // Docked panel.
    if (s.docked) {
      const acts = world.dockedActions();
      panel(VIEW_W / 2 - 220, 200, 440, 190);
      text(`${sys.station} — DOCKED`, VIEW_W / 2, 228, 16, GOLD, 'center', true);
      text(`F  Refuel to full — ${acts.fuelCost} cr`, VIEW_W / 2, 258, 13, INK, 'center');
      text(`R  Repair hull to full — ${acts.repairCost} cr`, VIEW_W / 2, 282, 13, INK, 'center');
      text(`S  Sell ${s.ore.toFixed(0)} t ore — ${acts.oreValue} cr`, VIEW_W / 2, 306, 13, INK, 'center');
      text('Ore sells at 4 cr/t · fuel 2 cr · repairs 3 cr/hull', VIEW_W / 2, 334, 11, DIM, 'center');
      text('Enter — undock', VIEW_W / 2, 360, 12, GOOD, 'center', true);
    }

    // Bottom hint strip.
    ctx.fillStyle = 'rgba(6, 9, 22, 0.92)';
    ctx.fillRect(0, VIEW_H - 28, VIEW_W, 28);
    text('WASD thrust · Click autopilot · E mine · Space fire · M map · Tab contract · U shipyard · L log', 16, VIEW_H - 10, 12, DIM);
    drawMessage(world);
  }

  function drawMap(world) {
    const s = world.state;
    ctx.fillStyle = '#070b1a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    for (const st of s.stars) {
      ctx.globalAlpha = 0.4 + 0.4 * Math.sin(s.time * 1.2 + st.tw);
      ctx.fillStyle = '#cdd8ff';
      ctx.beginPath();
      ctx.arc((st.x / 4000) * VIEW_W, (st.y / 4000) * (VIEW_H - 64) + 64, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawHudTop(world);
    text('GALAXY MAP — click a system to jump', 40, 108, 18, GOLD, 'left', true);
    text('Jump fuel = 6 + map distance / 60. Pirates hunt where the danger is real.', 40, 132, 12, DIM);

    // Jump lanes between neighbouring systems.
    ctx.strokeStyle = '#22305a';
    ctx.lineWidth = 1;
    const lane = (a, b) => {
      const sa = systemById(a);
      const sb = systemById(b);
      ctx.beginPath();
      ctx.moveTo(sa.mapX, sa.mapY + 40);
      ctx.lineTo(sb.mapX, sb.mapY + 40);
      ctx.stroke();
    };
    lane('solara', 'veyl');
    lane('veyl', 'kethra');
    lane('kethra', 'nul');
    lane('veyl', 'helios');
    lane('helios', 'nul');
    lane('kethra', 'aurelia');
    lane('nul', 'aurelia');

    for (const sys of SYSTEMS) {
      const x = sys.mapX;
      const y = sys.mapY + 40;
      const current = sys.id === s.systemId;
      const visited = !!s.visited[sys.id];
      const charted = worldsOf(sys.id).filter((w) => s.charted[w.id]).length;
      const total = worldsOf(sys.id).length;
      ctx.fillStyle = sys.tint;
      ctx.globalAlpha = visited ? 1 : 0.45;
      ctx.beginPath();
      ctx.arc(x, y, current ? 26 : 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = current ? GOLD : LINE;
      ctx.lineWidth = current ? 3 : 1;
      ctx.beginPath();
      ctx.arc(x, y, current ? 26 : 20, 0, Math.PI * 2);
      ctx.stroke();
      text(sys.name, x, y - 34, 14, current ? GOLD : INK, 'center', true);
      text(dangerStars(sys.danger), x, y + 40, 13, sys.tint, 'center');
      text(`${sys.station} · ${charted}/${total} charted`, x, y + 56, 11, DIM, 'center');
      if (current) text('YOU ARE HERE', x, y + 72, 11, GOLD, 'center', true);
      else text(`jump ${jumpCost(s.systemId, sys.id)} fuel`, x, y + 72, 11, s.fuel >= jumpCost(s.systemId, sys.id) ? GOOD : BAD, 'center');
      if (visited && !current) text('VISITED', x, y + 86, 10, DIM, 'center');
    }

    // Right column: contracts offered here, and the ones already taken.
    panel(40, 640, 600, 130);
    text(`CONTRACTS IN ${systemById(s.systemId).name.toUpperCase()} — Tab takes the next one`, 56, 664, 12, DIM, 'left', true);
    const here = CONTRACTS.filter((c) => c.from === s.systemId);
    here.slice(0, 3).forEach((c, i) => {
      const st = s.contractState[c.id] ?? 'open';
      text(`${st === 'done' ? 'DONE' : st === 'taken' ? 'TAKEN' : 'OPEN'}  ${c.name} — ${c.reward} cr`, 56, 688 + i * 20, 12, st === 'done' ? GOOD : st === 'taken' ? GOLD : INK);
    });
    panel(680, 640, 560, 130);
    text('ALL CONTRACTS', 696, 664, 12, DIM, 'left', true);
    const done = CONTRACTS.filter((c) => s.contractState[c.id] === 'done').length;
    const takenN = CONTRACTS.filter((c) => s.contractState[c.id] === 'taken').length;
    text(`${done}/24 done · ${takenN} taken · ${24 - done - takenN} open`, 696, 688, 13, INK);
    text(`Pirate kills ${s.stats.kills} · Jumps ${s.stats.jumps} · Ore mined ${Math.floor(s.stats.mined)} t`, 696, 712, 12, DIM);
    text('M or Esc — back to flight', 696, 736, 12, DIM);
  }

  function drawShipyard(world) {
    const s = world.state;
    const stats = world.shipStats();
    const L = SHIPYARD_LAYOUT;
    ctx.fillStyle = '#070b1a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawHudTop(world);
    text('SHIPYARD — click a ship to buy or fly it · click an upgrade to install it', 40, 108, 18, GOLD, 'left', true);
    text(`Current: ${shipById(s.shipId).name} — speed ${stats.speed} m/s · cargo ${stats.cargo} t · shield ${stats.shieldMax} · hull ${stats.hullMax} · scan ${stats.scan} · gun ${stats.gun}`, 40, 132, 12, DIM);

    text('SHIPS', L.shipX, L.shipY - 12, 13, DIM, 'left', true);
    SHIPS.forEach((ship, i) => {
      const y = L.shipY + i * L.shipRowH;
      const owned = s.owned.includes(ship.id);
      const current = s.shipId === ship.id;
      panel(L.shipX, y, L.shipW, L.shipRowH - 8);
      if (current) {
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 2;
        ctx.strokeRect(L.shipX + 0.5, y + 0.5, L.shipW, L.shipRowH - 8);
      }
      text(`${ship.name} — ${ship.blurb}`, L.shipX + 14, y + 22, 14, current ? GOLD : INK, 'left', true);
      text(`SPD ${ship.speed} · CARGO ${ship.cargo}t · SHD ${ship.shield} · HULL ${ship.hull} · SCAN ${ship.scan} · GUN ${ship.gun}`, L.shipX + 14, y + 42, 11, DIM);
      text(owned ? (current ? 'FLYING' : 'OWNED — click to fly') : `${ship.price} cr — click to buy`, L.shipX + L.shipW - 14, y + 22, 12, owned ? GOOD : GOLD, 'right', true);
    });

    text('UPGRADES', L.upX, L.upY - 12, 13, DIM, 'left', true);
    UPGRADE_TRACKS.forEach((track, i) => {
      const y = L.upY + i * L.upRowH;
      const tier = s.upgrades[track.id];
      const maxed = tier >= track.tiers.length;
      panel(L.upX, y, L.upW, L.upRowH - 8);
      text(`${track.name} — Mk ${tier}/3`, L.upX + 14, y + 22, 14, INK, 'left', true);
      text(maxed ? 'MAX TIER — all three installed' : track.tiers[tier].text, L.upX + 14, y + 42, 11, DIM);
      text(maxed ? 'MAXED' : `${track.tiers[tier].price} cr — click to buy`, L.upX + L.upW - 14, y + 22, 12, maxed ? GOOD : GOLD, 'right', true);
    });

    text('U or Esc — back to flight', 40, 760, 12, DIM);
    const ownedShips = s.owned.length;
    const installed = Object.values(s.upgrades).reduce((a, b) => a + b, 0);
    panel(40, 640, 1200, 72);
    text('FLEET SUMMARY', 56, 664, 12, DIM, 'left', true);
    text(`Ships owned ${ownedShips}/7  ·  Upgrades installed ${installed}/18  ·  Contracts ${s.stats.contractsDone}/24 done  ·  Worlds charted ${Object.keys(s.charted).length}/22  ·  Medals ${Object.keys(s.medals).length}/23`, 56, 690, 13, INK);
  }

  function drawLog(world) {
    const s = world.state;
    ctx.fillStyle = '#070b1a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawHudTop(world);
    text('DISCOVERY LOG — everything found, and every medal earned', 40, 108, 18, GOLD, 'left', true);
    text(`${Object.keys(s.charted).length}/22 worlds charted · ${Object.keys(s.medals).length}/23 medals · ${s.stats.contractsDone}/24 contracts done`, 40, 132, 12, DIM);

    panel(40, 150, 700, 600);
    text('PILOT LOG', 56, 174, 13, DIM, 'left', true);
    const entries = s.log.slice(-15).reverse();
    entries.forEach((entry, i) => {
      const t = `${Math.floor(entry.t / 60) + 1}d ${String(Math.floor(entry.t % 60)).padStart(2, '0')}s`;
      text(t, 56, 198 + i * 36, 11, FAINT);
      const wrapped = wrapText(entry.text, 78);
      wrapped.slice(0, 2).forEach((line, j) => {
        text(line, 130, 198 + i * 36 + j * 14, 12, INK);
      });
    });

    panel(780, 150, 460, 600);
    text('MEDALS', 796, 174, 13, DIM, 'left', true);
    MEDALS.forEach((medal, i) => {
      const earned = !!s.medals[medal.id];
      const y = 198 + i * 22;
      text(earned ? '\u2605' : '\u2606', 796, y, 13, earned ? GOLD : FAINT);
      text(`${medal.name} — ${medal.text}`, 818, y, 12, earned ? INK : FAINT, 'left', earned);
    });
    text('L or Esc — back to flight', 40, 772, 12, DIM);
  }

  /** Split a log line into rows of at most `width` characters, on word boundaries. */
  function wrapText(str, width) {
    const words = str.split(' ');
    const lines = [''];
    for (const word of words) {
      if ((lines[lines.length - 1] + ' ' + word).trim().length > width) lines.push(word);
      else lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + word).trim();
    }
    return lines;
  }

  function drawTitle(world) {
    const s = world.state;
    ctx.fillStyle = '#070b1a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    for (const st of s.stars) {
      ctx.globalAlpha = 0.4 + 0.4 * Math.sin(s.time * 1.2 + st.tw);
      ctx.fillStyle = '#cdd8ff';
      ctx.beginPath();
      ctx.arc((st.x / 4000) * VIEW_W, (st.y / 4000) * VIEW_H, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    text('STARWARDEN', VIEW_W / 2, 190, 64, GOLD, 'center', true);
    text('A DEEP-FIELD SURVEY', VIEW_W / 2, 232, 20, INK, 'center');
    text('You are a surveyor for the guild, flying a skiff out of Haven Station with 850 credits', VIEW_W / 2, 288, 15, DIM, 'center');
    text('and a full tank. Chart 22 worlds across 6 star systems, mine the belts, finish 24 contracts,', VIEW_W / 2, 312, 15, DIM, 'center');
    text('dodge pirates and solar flares — and come home rich. Or don\u2019t come home at all.', VIEW_W / 2, 336, 15, DIM, 'center');
    text('24 contracts · 7 ships · 6 systems · 22 worlds · 23 medals · 18 upgrade tiers · 7 space events', VIEW_W / 2, 380, 14, GOLD, 'center', true);

    panel(VIEW_W / 2 - 330, 420, 660, 190);
    const rows = [
      ['WASD / arrows', 'Thrust — fuel burns, drift stays'],
      ['Click', 'Autopilot to the point you clicked'],
      ['Hold still in a gold ring', 'Chart the world: +120 cr, +6 data'],
      ['Hold E beside a rock', 'Mine ore — sell at a station, 4 cr/t'],
      ['Space', 'Fire the cannon at pirates'],
      ['Dock: slow + close', 'Refuel, repair, sell ore'],
      ['M / Tab / U / L', 'Galaxy map · next contract · shipyard · log'],
    ];
    rows.forEach((row, i) => {
      text(row[0], VIEW_W / 2 - 310, 448 + i * 22, 13, GOLD, 'left', true);
      text(row[1], VIEW_W / 2 - 60, 448 + i * 22, 13, INK, 'left');
    });

    const blink = Math.sin(s.time * 3) > -0.2;
    if (blink) text('PRESS ENTER TO LAUNCH', VIEW_W / 2, 668, 20, GOOD, 'center', true);
    text('No network. No install. Just the sky.', VIEW_W / 2, 716, 12, FAINT, 'center');
  }

  function drawOver(world) {
    const s = world.state;
    ctx.fillStyle = 'rgba(20, 4, 8, 0.94)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text('HULL BREACH', VIEW_W / 2, 260, 56, BAD, 'center', true);
    text('The ship is coming home in pieces. The guild tows what is left back to the station.', VIEW_W / 2, 312, 15, DIM, 'center');
    panel(VIEW_W / 2 - 260, 350, 520, 150);
    text(`Worlds charted  ${Object.keys(s.charted).length}/22`, VIEW_W / 2, 384, 14, INK, 'center');
    text(`Contracts done  ${s.stats.contractsDone}/24   ·   Medals  ${Object.keys(s.medals).length}/23`, VIEW_W / 2, 410, 14, INK, 'center');
    text(`Pirates destroyed  ${s.stats.kills}   ·   Ore mined  ${Math.floor(s.stats.mined)} t`, VIEW_W / 2, 436, 14, INK, 'center');
    text(`Credits kept  ${money(s.credits)}`, VIEW_W / 2, 462, 14, GOLD, 'center', true);
    const blink = Math.sin(s.time * 3) > -0.2;
    if (blink) text('PRESS ENTER TO FLY AGAIN', VIEW_W / 2, 560, 20, GOOD, 'center', true);
  }

  /** Paint the named screen for this world. */
  function draw(world, screen) {
    if (screen === SCREEN_TITLE) drawTitle(world);
    else if (screen === SCREEN_MAP) drawMap(world);
    else if (screen === SCREEN_SHIPYARD) drawShipyard(world);
    else if (screen === SCREEN_LOG) drawLog(world);
    else if (screen === SCREEN_OVER) drawOver(world);
    else drawFlight(world);
  }

  return { draw, drawHudTop };
}
