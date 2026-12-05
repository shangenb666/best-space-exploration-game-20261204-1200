# STARWARDEN — A Deep-Field Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/shangenb666/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/shangenb666/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original space exploration game that runs offline in a desktop browser from its
own files. You are a surveyor for the guild, flying a skiff out of Haven station with 850
credits and a full tank. Chart 22 worlds across 6 star systems, mine ore in the belts, finish
24 contracts, dodge pirates and solar flares, and come home rich — or don't come home at all.

**24 contracts · 7 ships · 6 systems · 22 worlds · 23 medals · 18 upgrade tiers · 7 random space events**

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network request, no install: the game is
plain static files under `game/`, and every sound is a generated WebAudio blip.

## How to play

| Key | What it does |
| --- | --- |
| WASD / arrows | Thrust (fuel burns, drift stays — space has no brakes) |
| Click | Autopilot: the ship drifts to the point you clicked |
| Hold still in a world's scan ring | Chart it: +120 cr and +6 data per world |
| Hold E beside a rock | Mine ore (sell it at a station for 4 cr a tonne) |
| Space | Fire the cannon at pirates |
| Dock (slow + close to a station) | Refuel, repair, sell ore |
| M | Galaxy map — click a system to jump (fuel pays for distance) |
| Tab | Take the next open contract in your system |
| U | Shipyard — buy ships and upgrades |
| L | Discovery log and medals |
| Enter | Launch / fly again after a hull breach |

## The game in numbers

- **6 systems, 22 worlds:** Solara Reach (home), Veyl Drift, Kethra Belt, Nul Abyss, Helios Verge, Aurelia Deep — every world has a name, a resource, a hazard and its own story in the discovery log (61 calderas on Ember, a song at 17 Hz under Veyl Prime's ice, a 17-second loop repeating for 11 years over Eventide, a moon that whispers your name over Whisper).
- **7 ships:** Moth SK-1 (survey skiff), Kestrel C-2 (courier), Badger H-3 (hauler), Lumen S-4 (science vessel), Aegis P-5 (escort frigate), Oriole V-6 (scout, 340 m/s), Leviathan D-7 (heavy freighter, 220 t hold) — distinct speed, cargo, shield, hull, scan and gun.
- **18 upgrades:** engine, cannon, shield, cargo, scanner and armour, three tiers each, bought with contract money.
- **24 contracts:** surveys (including map-all-4 surveys of Helios Verge and Aurelia Deep), ore runs, mail, two rescues (six miners, 41 days stranded; a crew that answered the whispering moon), escorts through the Abyss and the ash, a first-contact translation, a trade run at Tollgate, and two Grand Tours — visit 4 systems for 1,500 cr, all 6 for 2,000 cr.
- **23 medals:** First Light, Cartographer, Master Cartographer, Ore Baron, Ore King, Long Haul, Grand Tourist, Tycoon, Fleet Captain, Commodore, Admiral, Survivor, Anomaly Hunter, Abyss Walker, Speed Demon, Veteran, Guildmaster, and more.
- **Damage model:** pirate shots and planet scrapes eat the shield first, then the hull — both shown as numbers and percentages in the flight HUD, with a close-call medal for docking under 10% hull.
- **Events:** solar flares, ion storms, pirate ambushes, derelict signals, Comet Halcyon, a ghost drift with a photo and no one in it, and a stowaway who pays 120 cr. Danger rises with the system: Solara is ★☆☆☆☆, the Nul Abyss is ★★★★☆, Aurelia Deep is ★★★★★, and pirates only hunt where the danger is real.
- **Fuel and time make a route a decision:** jumps cost fuel by distance, thrust burns it by the second, and a station is the only place that sells it back. Run dry between systems and you drift.

## Screenshots

The four screenshots under `screenshots/` are real renders of the game's own code, staged
deterministically with `?shot=map|flight|upgrades|log&seed=1` (see `game/src/shots.js` and
`shots.json`): the galaxy map with all six systems and six contracts taken, a mid-survey flight with a scan running, the shipyard with all seven ships and the first tier of all six upgrade tracks installed, and the discovery log after five worlds charted across three systems.

## Layout

```
main.ts            the program that hands the game in (Node 22, stdlib only)
serve.ts           a tiny static server for local play
game/
  index.html       the page
  src/
    config.js      all tuning, ships, systems, contracts, upgrades, medals
    random.js      the seeded RNG (mulberry32) — same seed, same game
    world.js       the simulation: flight, scanning, mining, contracts, events
    render.js      every screen, drawn on one canvas
    input.js       keyboard and mouse
    audio.js       generated WebAudio bleeps, no sound files
    shots.js       the staged screenshot scenes (autopilot plays the real rules)
    main.js        boot, game loop, screen switching, click handling
vendor/
  makefun-game.ts  the kit's dossier library, copied unchanged
screenshots/      4 real renders of the game
```

## Handing it in

`main.ts` copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`
outside the grader) and writes `/output/dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`. It is deterministic: the same repository always writes the same
bytes. Run it twice and compare — the grader does.

---

<sub>Entered on [make.fun](https://make.fun/?ref=xt6z1twn&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
