# How the game works

## Three phases

| Phase | View | You decide |
|---|---|---|
| 1. Alarm | from above | Which way to the gear? Do the chore or run? What goes on the truck? |
| 2. Drive | from above | Which route? When to use lights, siren and horn? |
| 3. On site | from the side | Which tool first? People first, or fire first? |

**Loading means carrying.** Every item has its own fixed place in the fire station. You carry it to the truck, two slots at a time, so a good route counts and knowing the station pays off. Red arrows mark what the chief would take.

**The ground sheet.** On site the crew lays your equipment out on a sheet next to the truck, as German fire brigades do (*Gerätebereitstellung*). You pick things up from it and put them back. Extinguishers and the binder bag are refilled there.

**You see where things go.** Anything you set up shows a see-through picture first, at the exact place it will stand. It follows the mouse within arm's reach: green fits, red does not. On a touch screen, drag it into place and let go.

**The phases are linked.** Being late lets the fire grow before you arrive. Missing clothes means more damage. Forgotten equipment can be radioed for, but takes about 20 seconds.

## Fire, smoke and water

The site is a grid of 4-pixel cells, updated 30 times per second (`src/sim.js`).

- **Fire** uses up its fuel, heats its neighbours (more upwards) and throws sparks. Burning plastic drips. Each material has its own ignition heat and burning time.
- **Smoke** rises, collects under ceilings and sinks lower as it gets thicker. Crouch to stay below it. Thick smoke slows the fire down.
- **Water** falls, spreads, cools and soaks. Soaked things do not catch fire.
- **Wrong tool, real trouble:** water on burning grease explodes, water on chemicals makes toxic fumes, and water near live power gives a shock.

## Code

Plain JavaScript without any library. Files are loaded in order by `index.html`.

| File | Content |
|---|---|
| `src/data.js` | Items, upgrades, perks, missions and dialogue. **Start here to change texts or numbers.** |
| `src/homes.js` | The twelve places where the alarm catches you |
| `src/sites.js` | The twelve sites: building, people, goals, tips |
| `src/phase1.js`, `phase2.js`, `phase3.js` | Rules and drawing of each phase |
| `src/sim.js` | Fire, smoke and water |
| `src/gfx.js`, `font.js`, `audio.js` | All pictures and sounds, made in code |
| `src/ui.js`, `screens.js`, `main.js` | Menus, station, results, input, start |

## Tests

Test bots play the game through keys, pointer and menus. They need Node and Playwright.

```bash
node tests/maps.mjs           # every home and every address can be reached
node tests/play.mjs full      # play all 12 missions from alarm to finish
node tests/play.mjs site barn # play only one site
node tests/burn.mjs           # how each fire grows if nobody helps
node tests/edge.mjs           # wrong tools, fainting, losing, touch controls
node tests/repeat.mjs         # every site many times, to find problems that happen only sometimes
node tests/idle.mjs           # nobody helps: no fire may go out by itself early
node tests/realtime.mjs       # one mission in real time, with saving
```

`node tools/build.mjs` packs everything into `dist/drop-everything.html`. `node tools/mockups.mjs` renders the art style pictures again.
