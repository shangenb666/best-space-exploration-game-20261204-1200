// STARWARDEN — all tuning and content data for the game.
// One file holds every number and name the simulation uses, so balancing is editing data,
// not code: ships, star systems and their worlds, contracts, upgrade tracks, medals, events.
// Nothing here reads the network or the disk; it is plain data plus tiny lookups.

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const FIELD = 4000; // each star system is a 4000 x 4000 field
export const STEP = 1 / 60;

export const TUNE = {
  startCredits: 850,
  startFuel: 100,
  fuelMax: 100,
  thrustAccel: 150, // px/s^2 while a thrust key is held
  thrustFuel: 0.9, // fuel per second of thrust
  drift: 0.999, // per-step velocity retention: space has no brakes
  turnRate: 3.4,
  scanSeconds: 3, // hold still in a world's scan ring this long to chart it
  scanReward: 120,
  scanData: 6,
  mineRate: 2, // tonnes of ore per second while holding E beside a rock
  mineRange: 70,
  rockYield: 12, // tonnes a rock holds before it is spent
  orePrice: 4, // credits per tonne sold at a station
  fuelPrice: 2, // credits per unit of fuel
  repairPrice: 3, // credits per hull point repaired
  bulletSpeed: 520,
  bulletRange: 460,
  fireCooldown: 0.28,
  pirateShotDamage: 8,
  pirateHp: 45,
  pirateShotCooldown: 1.6,
  pirateSpeed: 95,
  pirateRange: 380,
  pirateBounty: 25, // credits for destroying a pirate
  dockRange: 95,
  dockSpeed: 25, // must be slower than this to dock
  jumpBase: 6, // jump fuel cost = base + distance / jumpDiv
  jumpDiv: 60,
  eventEveryMin: 45, // seconds between random space events, at the soonest
  eventEveryMax: 75,
  respawnHullFrac: 0.5, // hull fraction after a hull breach
  rescueSeconds: 3, // hold in a rescue world's ring this long
  contactSeconds: 5, // hold in Veyl Prime's ring this long for First Contact
};

// ---- Ships: seven hulls, each with its own speed, hold, shield, hull, scan and gun. ----
export const SHIPS = [
  { id: 'moth', name: 'Moth SK-1', blurb: 'Survey skiff', price: 0, speed: 180, cargo: 40, shield: 50, hull: 100, scan: 120, gun: 10 },
  { id: 'kestrel', name: 'Kestrel C-2', blurb: 'Courier', price: 900, speed: 260, cargo: 25, shield: 40, hull: 80, scan: 100, gun: 12 },
  { id: 'badger', name: 'Badger H-3', blurb: 'Hauler', price: 1400, speed: 150, cargo: 120, shield: 80, hull: 160, scan: 90, gun: 8 },
  { id: 'lumen', name: 'Lumen S-4', blurb: 'Science vessel', price: 1800, speed: 200, cargo: 35, shield: 60, hull: 110, scan: 200, gun: 10 },
  { id: 'aegis', name: 'Aegis P-5', blurb: 'Escort frigate', price: 2600, speed: 190, cargo: 50, shield: 140, hull: 200, scan: 110, gun: 22 },
  { id: 'oriole', name: 'Oriole V-6', blurb: 'Scout', price: 3200, speed: 340, cargo: 20, shield: 45, hull: 90, scan: 130, gun: 14 },
  { id: 'leviathan', name: 'Leviathan D-7', blurb: 'Heavy freighter', price: 4500, speed: 140, cargo: 220, shield: 120, hull: 260, scan: 100, gun: 16 },
];

export function shipById(id) {
  return SHIPS.find((s) => s.id === id) ?? SHIPS[0];
}

// ---- Star systems: six, each with a station, a danger rating and its worlds. ----
// mapX/mapY place the system on the galaxy map; danger is 1..5 stars and sets how often
// pirates hunt there. Every world has a resource, a hazard and one log line of its own.
export const SYSTEMS = [
  { id: 'solara', name: 'Solara Reach', danger: 1, station: 'Haven Station', mapX: 280, mapY: 460, stationX: 2000, stationY: 2000, tint: '#ffd34d' },
  { id: 'veyl', name: 'Veyl Drift', danger: 2, station: 'Veyl Anchorage', mapX: 520, mapY: 340, stationX: 2000, stationY: 2000, tint: '#7fd4ff' },
  { id: 'kethra', name: 'Kethra Belt', danger: 3, station: 'Tollgate', mapX: 800, mapY: 480, stationX: 2000, stationY: 2000, tint: '#ff9a5c' },
  { id: 'nul', name: 'Nul Abyss', danger: 4, station: 'Nul Relay', mapX: 940, mapY: 220, stationX: 2000, stationY: 2000, tint: '#b78cff' },
  { id: 'helios', name: 'Helios Verge', danger: 4, station: 'Helios Perch', mapX: 460, mapY: 170, stationX: 2000, stationY: 2000, tint: '#ff6b5e' },
  { id: 'aurelia', name: 'Aurelia Deep', danger: 5, station: 'Aurelia Gate', mapX: 1060, mapY: 500, stationX: 2000, stationY: 2000, tint: '#8dff9e' },
];

export function systemById(id) {
  return SYSTEMS.find((s) => s.id === id) ?? SYSTEMS[0];
}

export const WORLDS = [
  // Solara Reach — home.
  { id: 'ember', name: 'Ember', system: 'solara', x: 2400, y: 1700, r: 46, color: '#ff7a3c', resource: 'Basalt ore', hazard: 'Solar flares', story: 'Ember counts 61 calderas, and every one of them is still warm.' },
  { id: 'cinder', name: 'Cinder', system: 'solara', x: 1500, y: 2500, r: 34, color: '#b8b0a6', resource: 'Cinder glass', hazard: 'Ash storms', story: 'Cinder is one long ash fall; the glass dunes sing when the wind turns.' },
  { id: 'pale', name: 'Pale', system: 'solara', x: 2600, y: 2600, r: 28, color: '#dfe9f2', resource: 'Water ice', hazard: 'White-outs', story: 'Pale is so white the horizon disappears. The beacon there blinks twice, then once.' },
  // Veyl Drift.
  { id: 'veyl-prime', name: 'Veyl Prime', system: 'veyl', x: 2300, y: 1500, r: 52, color: '#7fd4ff', resource: 'Methane ice', hazard: 'Deep cold', story: 'A song at 17 Hz hums under Veyl Prime\u2019s ice, too low for any ear, too steady to be weather.' },
  { id: 'whisper', name: 'Whisper', system: 'veyl', x: 1600, y: 2400, r: 30, color: '#c9b8ff', resource: 'Whisper quartz', hazard: 'The whisper', story: 'A moon that whispers your name. The crew that answered it never came back the same.' },
  { id: 'frostbite', name: 'Frostbite', system: 'veyl', x: 2800, y: 2700, r: 36, color: '#a8d8ff', resource: 'Helium-3', hazard: 'Cryo geysers', story: 'Frostbite vents helium in columns a kilometre high, then freezes its own breath.' },
  { id: 'glint', name: 'Glint', system: 'veyl', x: 1300, y: 1500, r: 24, color: '#ffe9a8', resource: 'Gold seams', hazard: 'Glare', story: 'Glint is one flat mirror of gold dust. Pilots land by instrument or not at all.' },
  // Kethra Belt.
  { id: 'kethra-prime', name: 'Kethra Prime', system: 'kethra', x: 2400, y: 2300, r: 48, color: '#ff9a5c', resource: 'Iron-nickel', hazard: 'Debris fields', story: 'Kethra Prime wears a ring of wreckage from a war nobody here will name.' },
  { id: 'rust', name: 'Rust', system: 'kethra', x: 1500, y: 1700, r: 38, color: '#c96a3b', resource: 'Rust ore', hazard: 'Corrosive dust', story: 'Six miners were stranded on Rust for 41 days, drinking reclaimed suit water.' },
  { id: 'shard', name: 'Shard', system: 'kethra', x: 2700, y: 1400, r: 26, color: '#e8e4da', resource: 'Crystal shards', hazard: 'Razor ridges', story: 'Shard is a single crystal the size of a city, cracked once, down the middle.' },
  { id: 'anvil', name: 'Anvil', system: 'kethra', x: 1800, y: 2900, r: 32, color: '#8a8f98', resource: 'Titanium', hazard: 'Magnetics', story: 'Anvil\u2019s magnetic field eats compasses. Old charts of it disagree by whole degrees.' },
  // Nul Abyss.
  { id: 'eventide', name: 'Eventide', system: 'nul', x: 2500, y: 1600, r: 40, color: '#8a7fd4', resource: 'Dark matter traces', hazard: 'Time drift', story: 'A 17-second loop repeats over Eventide. It has repeated for 11 years.' },
  { id: 'hollow', name: 'Hollow', system: 'nul', x: 1400, y: 2600, r: 34, color: '#5c5478', resource: 'Void glass', hazard: 'Sensor ghosts', story: 'Hollow reads empty on every sensor, then reads back a second ship that is not there.' },
  { id: 'wraith', name: 'Wraith', system: 'nul', x: 2900, y: 2600, r: 28, color: '#6e6a8a', resource: 'Wraith silk', hazard: 'Static storms', story: 'Wraith\u2019s storms carry voices on the static. The guild logs them and never plays them back.' },
  // Helios Verge.
  { id: 'helios-prime', name: 'Helios Prime', system: 'helios', x: 2300, y: 2400, r: 54, color: '#ffb03c', resource: 'Solar plasma', hazard: 'Flare bursts', story: 'Helios Prime burns so bright the survey drones come back with their lenses fogged.' },
  { id: 'ash', name: 'Ash', system: 'helios', x: 1600, y: 1600, r: 36, color: '#7a7268', resource: 'Ash carbon', hazard: 'Burning rain', story: 'Ash rains burning grit. The escort that crossed it last came home with no paint left.' },
  { id: 'flare', name: 'Flare', system: 'helios', x: 2800, y: 1800, r: 30, color: '#ff5e3c', resource: 'Flare gas', hazard: 'Eruptions', story: 'Flare erupts on a clock nobody has solved. The old hands count to nine and duck.' },
  { id: 'corona', name: 'Corona', system: 'helios', x: 1500, y: 2900, r: 26, color: '#ffdca8', resource: 'Corona dust', hazard: 'Radiation', story: 'Corona dust glows faintly at night, spelling nothing, in no language, in perfect rows.' },
  // Aurelia Deep.
  { id: 'aurelia-prime', name: 'Aurelia Prime', system: 'aurelia', x: 2400, y: 1700, r: 50, color: '#8dff9e', resource: 'Aurelia spores', hazard: 'Spore tides', story: 'Aurelia Prime breathes spores that glow green for a day, then go dark all at once.' },
  { id: 'deepwell', name: 'Deepwell', system: 'aurelia', x: 1500, y: 2400, r: 34, color: '#3c6e8a', resource: 'Abyssal water', hazard: 'Crushing dark', story: 'Deepwell\u2019s ocean is a kilometre deep and black as ink, and something in it counts ships.' },
  { id: 'last-light', name: 'Last Light', system: 'aurelia', x: 2800, y: 2800, r: 30, color: '#ffe9c9', resource: 'Light ore', hazard: 'Fading sun', story: 'Last Light is the farthest world with a sunrise. Past it, the stars stop rising.' },
  { id: 'farshore', name: 'Farshore', system: 'aurelia', x: 1300, y: 1600, r: 28, color: '#9ec9ff', resource: 'Farshore kelp', hazard: 'Tide rips', story: 'Farshore\u2019s kelp forests sway against a tide that has no moon to pull it.' },
];

export function worldById(id) {
  return WORLDS.find((w) => w.id === id);
}

export function worldsOf(systemId) {
  return WORLDS.filter((w) => w.system === systemId);
}

// ---- Contracts: 24 jobs, taken with Tab in their home system, paid on completion. ----
// goal.kind: chart (one world), chartAll (every world in a system), ore (deliver tonnes by
// docking with that much ore aboard), deliver (dock at a station in the target system),
// rescue (hold in the world's ring), escort (dock at the destination station), contact
// (hold in Veyl Prime's ring with its song charted), tour (visit N systems).
export const CONTRACTS = [
  { id: 'c01', name: 'First Light', from: 'solara', kind: 'chart', target: 'ember', reward: 120, blurb: 'Chart Ember, the first world out of Haven.' },
  { id: 'c02', name: 'Cinder Ashes', from: 'solara', kind: 'chart', target: 'cinder', reward: 150, blurb: 'Chart Cinder and its glass dunes.' },
  { id: 'c03', name: 'Pale Run', from: 'solara', kind: 'chart', target: 'pale', reward: 170, blurb: 'Chart Pale, where the horizon disappears.' },
  { id: 'c04', name: 'Veyl Deep Scan', from: 'veyl', kind: 'chart', target: 'veyl-prime', reward: 240, blurb: 'Chart Veyl Prime and listen under its ice.' },
  { id: 'c05', name: 'Whisper Watch', from: 'veyl', kind: 'chart', target: 'whisper', reward: 280, blurb: 'Chart Whisper. Do not answer it.' },
  { id: 'c06', name: 'Frostbite Claim', from: 'veyl', kind: 'chart', target: 'frostbite', reward: 230, blurb: 'Chart Frostbite and its helium vents.' },
  { id: 'c07', name: 'Kethra Sweep', from: 'kethra', kind: 'chart', target: 'kethra-prime', reward: 320, blurb: 'Chart Kethra Prime through the debris.' },
  { id: 'c08', name: 'Rust Survey', from: 'kethra', kind: 'chart', target: 'rust', reward: 300, blurb: 'Chart Rust, where the miners waited.' },
  { id: 'c09', name: 'Eventide Loop', from: 'nul', kind: 'chart', target: 'eventide', reward: 420, blurb: 'Chart Eventide. The loop is 17 seconds. It has been 11 years.' },
  { id: 'c10', name: 'Helios Verge: Map All Four', from: 'helios', kind: 'chartAll', target: 'helios', reward: 900, blurb: 'Chart all four worlds of Helios Verge.' },
  { id: 'c11', name: 'Aurelia Deep: Map All Four', from: 'aurelia', kind: 'chartAll', target: 'aurelia', reward: 1200, blurb: 'Chart all four worlds of Aurelia Deep.' },
  { id: 'c12', name: 'Ore Run: 20 Tonnes', from: 'solara', kind: 'ore', target: 20, reward: 350, blurb: 'Bring 20 t of ore to any station.' },
  { id: 'c13', name: 'Ore Baron Run: 50 Tonnes', from: 'kethra', kind: 'ore', target: 50, reward: 800, blurb: 'Bring 50 t of ore to any station.' },
  { id: 'c14', name: 'Deep Core Haul: 80 Tonnes', from: 'nul', kind: 'ore', target: 80, reward: 1300, blurb: 'Bring 80 t of ore to any station.' },
  { id: 'c15', name: 'Mail Run: Solara\u2013Veyl', from: 'solara', kind: 'deliver', target: 'veyl', reward: 180, blurb: 'Carry the guild mail to Veyl Drift.' },
  { id: 'c16', name: 'Mail Run: Kethra Express', from: 'veyl', kind: 'deliver', target: 'kethra', reward: 260, blurb: 'Carry the guild mail to the Kethra Belt.' },
  { id: 'c17', name: 'Tollgate Trade Run', from: 'solara', kind: 'deliver', target: 'kethra', reward: 500, blurb: 'Run trade goods to Tollgate in the Kethra Belt.' },
  { id: 'c18', name: 'Six Miners, 41 Days', from: 'kethra', kind: 'rescue', target: 'rust', reward: 700, blurb: 'Rescue the six miners stranded on Rust.' },
  { id: 'c19', name: 'The Whisper Crew', from: 'veyl', kind: 'rescue', target: 'whisper', reward: 850, blurb: 'Rescue the crew that answered the whispering moon.' },
  { id: 'c20', name: 'Abyss Escort', from: 'helios', kind: 'escort', target: 'nul', reward: 650, blurb: 'Escort a freighter through the Nul Abyss.' },
  { id: 'c21', name: 'Ash Escort', from: 'nul', kind: 'escort', target: 'helios', reward: 600, blurb: 'Escort a freighter through the Helios ash.' },
  { id: 'c22', name: 'First Contact', from: 'veyl', kind: 'contact', target: 'veyl-prime', reward: 1000, blurb: 'Translate the 17 Hz song under Veyl Prime\u2019s ice.' },
  { id: 'c23', name: 'Grand Tour: Four Systems', from: 'solara', kind: 'tour', target: 4, reward: 1500, blurb: 'Visit any four star systems.' },
  { id: 'c24', name: 'Grand Tour: All Six', from: 'aurelia', kind: 'tour', target: 6, reward: 2000, blurb: 'Visit all six star systems.' },
];

export function contractById(id) {
  return CONTRACTS.find((c) => c.id === id);
}

// ---- Upgrades: six tracks, three tiers each. ----
export const UPGRADE_TRACKS = [
  { id: 'engine', name: 'Engines', tiers: [
    { price: 400, text: 'Mk I thrusters: +15% top speed' },
    { price: 900, text: 'Mk II thrusters: +15% top speed' },
    { price: 1600, text: 'Mk III thrusters: +15% top speed' },
  ] },
  { id: 'cannon', name: 'Cannon', tiers: [
    { price: 350, text: 'Mk I cannon: +8 gun damage' },
    { price: 800, text: 'Mk II cannon: +8 gun damage' },
    { price: 1500, text: 'Mk III cannon: +8 gun damage' },
  ] },
  { id: 'shield', name: 'Shields', tiers: [
    { price: 400, text: 'Mk I shield: +40 max shield' },
    { price: 900, text: 'Mk II shield: +40 max shield' },
    { price: 1700, text: 'Mk III shield: +40 max shield' },
  ] },
  { id: 'cargo', name: 'Cargo', tiers: [
    { price: 300, text: 'Mk I hold: +25 t cargo' },
    { price: 700, text: 'Mk II hold: +25 t cargo' },
    { price: 1300, text: 'Mk III hold: +25 t cargo' },
  ] },
  { id: 'scanner', name: 'Scanner', tiers: [
    { price: 350, text: 'Mk I scanner: +40 scan range' },
    { price: 800, text: 'Mk II scanner: +40 scan range' },
    { price: 1400, text: 'Mk III scanner: +40 scan range' },
  ] },
  { id: 'armour', name: 'Armour', tiers: [
    { price: 450, text: 'Mk I armour: +50 max hull' },
    { price: 1000, text: 'Mk II armour: +50 max hull' },
    { price: 1800, text: 'Mk III armour: +50 max hull' },
  ] },
];

// ---- Medals: 23, each with a short rule the simulation checks after every big moment. ----
export const MEDALS = [
  { id: 'first-light', name: 'First Light', text: 'Chart your first world.' },
  { id: 'cartographer', name: 'Cartographer', text: 'Chart 5 worlds.' },
  { id: 'master-cartographer', name: 'Master Cartographer', text: 'Chart all 22 worlds.' },
  { id: 'ore-baron', name: 'Ore Baron', text: 'Mine 50 t of ore in total.' },
  { id: 'ore-king', name: 'Ore King', text: 'Mine 150 t of ore in total.' },
  { id: 'long-haul', name: 'Long Haul', text: 'Finish a mail run.' },
  { id: 'grand-tourist', name: 'Grand Tourist', text: 'Finish the four-system Grand Tour.' },
  { id: 'six-system-ace', name: 'Six-System Ace', text: 'Finish the six-system Grand Tour.' },
  { id: 'tycoon', name: 'Tycoon', text: 'Hold 5,000 credits at once.' },
  { id: 'fleet-captain', name: 'Fleet Captain', text: 'Own 3 ships.' },
  { id: 'commodore', name: 'Commodore', text: 'Own 5 ships.' },
  { id: 'admiral', name: 'Admiral', text: 'Own all 7 ships.' },
  { id: 'survivor', name: 'Survivor', text: 'Dock with hull under 10%.' },
  { id: 'anomaly-hunter', name: 'Anomaly Hunter', text: 'Meet Comet Halcyon.' },
  { id: 'abyss-walker', name: 'Abyss Walker', text: 'Enter the Nul Abyss.' },
  { id: 'speed-demon', name: 'Speed Demon', text: 'Reach 300 m/s.' },
  { id: 'veteran', name: 'Veteran', text: 'Finish 10 contracts.' },
  { id: 'guildmaster', name: 'Guildmaster', text: 'Finish all 24 contracts.' },
  { id: 'deep-diver', name: 'Deep Diver', text: 'Enter Aurelia Deep.' },
  { id: 'ghost-hunter', name: 'Ghost Hunter', text: 'Survive a ghost drift.' },
  { id: 'sharpshooter', name: 'Sharpshooter', text: 'Destroy 5 pirates.' },
  { id: 'pirate-hunter', name: 'Pirate Hunter', text: 'Destroy 10 pirates.' },
  { id: 'comet-chaser', name: 'Comet Chaser', text: 'Witness Comet Halcyon twice.' },
];

// ---- Random space events: seven, weighted by system danger. ----
export const EVENTS = [
  { id: 'flare', name: 'Solar flare', text: 'A solar flare washes over the ship. Shield down 15.' },
  { id: 'ion', name: 'Ion storm', text: 'An ion storm scrambles the tanks. Fuel down 10.' },
  { id: 'pirates', name: 'Pirate ambush', text: 'Pirates drop out of the dark, guns hot.' },
  { id: 'derelict', name: 'Derelict signal', text: 'A derelict hails on a dead channel. Salvage: +40 cr.' },
  { id: 'comet', name: 'Comet Halcyon', text: 'Comet Halcyon crosses the sky, bright as a second sun.' },
  { id: 'ghost', name: 'Ghost drift', text: 'A drifting ship passes close. A photo floats inside: a crew, and no one in it.' },
  { id: 'stowaway', name: 'Stowaway', text: 'A stowaway climbs out of the hold, pays 120 cr, and asks to be dropped anywhere.' },
];

/** Fuel a jump between two systems costs, from their galaxy-map distance. */
export function jumpCost(fromId, toId) {
  const a = systemById(fromId);
  const b = systemById(toId);
  const dist = Math.hypot(a.mapX - b.mapX, a.mapY - b.mapY);
  return TUNE.jumpBase + Math.round(dist / TUNE.jumpDiv);
}
