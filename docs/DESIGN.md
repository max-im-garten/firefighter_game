# How the game works

## Three phases

| Phase | View | You decide |
|---|---|---|
| 1. Alarm | from above | Which way to the gear? Do the chore or run? What goes on the truck? |
| 2. Drive | from above | Which route? When to use lights, siren and horn? |
| 3. On site | from the side | Which tool first? People first, or fire first? |

**Loading means carrying.** Every item has its own fixed place in the fire station. You carry it to the truck, two slots at a time, so a good route counts and knowing the station pays off. Red arrows mark what the chief would take.

**The ground sheet.** On site the crew lays your equipment out on a sheet next to the truck, as German fire brigades do (*Gerätebereitstellung*). You pick things up from it and put them back. Extinguishers and the binder bag are refilled there.

**Fires come back.** Stop spraying too early and the fire flares up again from what still burns. Only a fire that is completely out stays out. 

**Embers.** Where water puts out a flame, wood and hay often keep glowing. Embers dry the wood and light it again after a few seconds. More water cools them until they are dark, and only then does a fire count as out. Foam and the blanket smother them completely. About one ember in twelve is a deep one: it glows brighter and needs 5 more seconds of water, whatever the strength.

A flame that is back spreads over everything that burnt before and gets no water (`WATER.again`, `relight`). Keep all of this when tuning `WATER` and `EMBER` (`src/sim.js`).

**The ladder has four parts.** Each length (`LADDER` in `src/data.js`) is fixed: too short does not reach, too long hits what is above. Mouse wheel, R or "Length" change it, like the strength of the jet.

**Healthy people walk, injured people are carried.** Talk to somebody and they take the way you took, also over stairs and ladders. They refuse smoke, fire, deep water and jumps, and say why (`follow`, `danger` in `src/phase3.js`). They wade through shallow water and climb a step (`WADE`, `HOP` in `src/things.js`). It is the same in training and in all missions.

**E acts, F uses the tool.** E is for normal things: talk, carry, doors, picking up. Everything done with a tool is F, the mouse button or a touch on the picture, only with that tool in hand (`toolSpot` in `src/phase3.js`). The yellow label shows E, the white one F, or Q when the right tool is in the other hand.

**The right tool is worth the walk.** A locked door takes five swings with the axe (F, not E) or a whole minute and about a third of your health by hand (`DOOR_HITS`, `DOOR_FORCE`, `DOOR_HURT` in `src/phase3.js`; `forceTime()` is the place for a skill that makes it faster).

**You see where things go.** Anything you set up shows a see-through picture first, at the exact place it will stand. It follows the mouse within arm's reach: green fits, red does not. On a touch screen, drag it into place and let go.

**The road fights back, fairly.** Every route has obstacles you can always get through with the right signal: a traffic jam opens a lane in the middle for the siren, a worker opens the barrier at one-lane roadworks for blue lights, a parked delivery van moves for the horn, and people crossing step aside for siren or horn. They are marked on the map.

**Pain always has a reason.** In smoke your character coughs, says what is wrong and what would help, and the lungs bar turns red. Fumes, heat and water have their own words.

**The phases are linked.** Being late lets the fire grow before you arrive. Missing clothes means more damage. Forgotten equipment can be radioed for, but takes about 20 seconds.

## Fire, smoke and water

The site is a grid of 4-pixel cells, updated 30 times per second (`src/sim.js`).

- **Fire** uses up its fuel, heats its neighbours (more upwards) and throws sparks. Burning plastic drips. Each material has its own ignition heat and burning time.
- **Smoke** rises, collects under ceilings and sinks lower as it gets thicker. Crouch to stay below it. Thick smoke slows the fire down.
- **Water** falls, spreads, cools and soaks. Soaked things do not catch fire. A burning cell shrinks first and needs a steady jet, so a short splash is not enough. Water that runs along the floor (`seep`, values in `RUNOFF`) puts out flames and embers in the floor and soaks into the layers below.
- **The fan** pushes smoke through a room and out of the next opening. In *Smoke on the Stairs* one flat is so black that you only find the people in it after blowing it clear.
- **The hose** lies where you walked and is reeled in when you walk back.
- **Wrong tool, real trouble:** water on burning grease explodes, water on chemicals makes toxic fumes, and water near live power gives a shock.

**Smoke and people.** People in a dark room can be reached as soon as the air is clear from the floor to head height (`lowSmoke`). Smoke may stay under the ceiling.

**Thermal camera.** `drawHeat` draws an infrared picture over the scene: flames, embers, hot air, people and animals (`Heat` recolours their figures). The smoke itself stays as thick as it is.

**Controls.** Every button has one meaning: E is for the world, F or a click for the tool, R to adjust it. The controller has the same three (Y, X or RT, B), and driving uses the same keys. Taking something apart needs a longer press: `add(..., hold = true)` in `interact`. The hose is a switch (`g.hoseOn`), by touch it runs while the finger is on the picture.

**Hoses.** A hose has two ends (`hoseActs` in `phase3.js`). It comes off the sheet rolled up and without water. E at the truck, a hydrant, a pump or the water cannon connects one end. With the loose end you can spray, or connect it to another device: then it stays there (`g.lines`) and you can fetch another hose, the truck has three. `supply(device)` says what comes out: the tank or endless water. A hydrant or pump connected to the truck keeps its tank full. The port of the truck is at its back. `drawPorts` shows blue arrows where the end in your hands fits, and a sign at the edge if that place is out of the picture. The loose end can also be laid down (hold E while standing still): then the line ends in `{ kind: 'end' }` and the water runs out there (`stepEnds`), also out of the tank of the truck. In code and tests: `g.hoseFrom = g.truckDev`.

**Pump.** `stepPump`: without a hose the water shoots up and falls back, with a closed hose the pump waits. A flooded cellar only gets empty if the water leaves the house: through a hose end outside, a jet, the truck or the water cannon. Before you can move the pump, take the hose off.

**Water cannon.** You aim it by hand, right after setting it up and again whenever you like (E at the cannon). It never turns by itself, and it only sprays while a hose brings water.

**Wrong tool first.** In the training levels for axe, foam, CO2 and hydrant you start without the right tool. After you have seen why it is needed, `g.bring(id, text)` puts it on the sheet and Theo explains.

**Animals.** `panicAI` runs away, always faster than the player; crouching you can sneak up. A thrown treat lies on the ground (`updateTreats`), animals on the same level come and eat, and only then (or when they stand still) you can catch them. Cats and small dogs are carried, goats and pigs walk on a leash (`canLeash`). `catAI` finds the branches by itself.

**A mechanic belongs to a thing, never to a mission.** The rules for power, smoke, fuel, leaks, traffic, water and animals stand once in `src/things.js`. A mission or level only says where something is and what people say: `S.power().live(...).fuse(...)`, `S.smokeRoom({...})`, `S.leak({...}).tap(...)`, `S.fuelFire({...})`, `S.traffic({...})`, `S.pond(...)`, `S.fallenTree(...)`. A thing can have `step`, `drop` (a drop hits it) and `front` (drawn in front). `S.find('smoke')` gives the first one of a kind. Something new goes there, too, and gets a check in `tests/systems.mjs`.

**Power.** Water from your own hose on a live part gives a shock and sparks. All water that touches a live part is live until the switch is off.

**Smoke rooms.** In thick fire smoke you see people from close by. In a closed smoke room (`smokeRoom`) you do not see them at all, except with the thermal camera, until the smoke lifts from the floor (`veil`).

**Traffic.** `traffic()` sends cars from the right. A hit takes a third of the health from you and the person with you (`carHit`). With cones the cars queue up behind them.

**Safety tape.** `setTape` puts red and white tape between the equipment and the first wall, door, water or person. Everybody you lead or carry across `tapeX` is safe (`deliver`). They walk to a free place from `spots()`, the injured lie right behind the tape. `v.to` is somebody at the site who gets the person or animal instead. Cars do not hit anybody behind the tape.

**Controller.** `src/pad.js` presses the same actions as the keyboard. `key(action)` gives the name of the key or button in use, `byDevice(keys, touch, controller)` picks one of three texts. `keyPic(action)` draws the button. `Pad.auto` puts the raw order of some browsers right: it finds sticks and triggers by where they rest. Options has "Set up the controller" (`Pad.setup`), which asks for each button and saves the answers per device in `opt.pads`. A button counts only after it was seen up, so a stuck button or a second device does nothing. The left stick only moves, the right stick only aims.

## Code

Plain JavaScript without any library. Files are loaded in order by `index.html`.

| File | Content |
|---|---|
| `src/data.js` | Items, upgrades, perks, missions and dialogue. **Start here to change texts or numbers.** |
| `src/homes.js` | The twelve places where the alarm catches you |
| `src/sites.js` | The twelve sites: building, people, goals, tips |
| `src/things.js` | Everything on site with its own behaviour, one version of each: power, smoke rooms, leaks, burning fuel, traffic, ponds, trees, animals |
| `src/phase1.js`, `phase2.js`, `phase3.js` | Rules and drawing of each phase |
| `src/lang.js` | Languages: `$t('text')`, tables that get translated, see [LANGUAGES.md](LANGUAGES.md) |
| `src/training.js` | The training yard: one small level per item, with instructions and steps. Theo at the truck tells a tip for each step when asked ("!" = new tip) |
| `src/sim.js` | Fire, smoke and water |
| `src/gfx.js`, `font.js`, `audio.js` | All pictures and sounds, made in code |
| `src/ui.js`, `screens.js`, `main.js` | Menus, station, results, input, start |


**Event window:** when something important happens that you might not see, call `g.event({ x, y, text, on })` from the site script (example: the lantern in `park`). A window shows the place live, and a flame marker leads there as long as `on()` is true. Open it about a second before the event, so that you see it happen.

## Tests

Test bots play the game through keys, pointer and menus. They need Node and Playwright.

```bash
node tests/maps.mjs           # every home and every address can be reached
node tests/play.mjs full      # play all 12 missions from alarm to finish
node tests/play.mjs site barn # play only one site
node tests/burn.mjs           # how each fire grows if nobody helps
node tests/pad.mjs            # a pretend controller: menus, labels, aiming, shoulder buttons
node tests/edge.mjs           # wrong tools, fainting, losing, touch controls
node tests/roads.mjs          # every obstacle: blocked without the signal, open with it
node tests/edition.mjs        # a test version only offers what it should, version number on the title
node tests/train.mjs          # all 21 training levels: a bot finishes each one, and none finishes by itself
node tests/systems.mjs        # every mechanic in random houses, and no copies of the rules in missions or levels
node tests/repeat.mjs         # every site many times, to find problems that happen only sometimes
node tests/idle.mjs           # nobody helps: no fire may go out by itself early
node tests/balance/run.mjs cat # measures one mission: time, stars, water, health (n=4 load=hose,axe up=tank:1 late=15 log=1)
node tests/realtime.mjs       # one mission in real time, with saving
```

`tools/padtest.html` is a page to test a controller outside the game: it shows the raw values and writes a short report. `node tools/build.mjs` packs everything into `dist/drop-everything.html`.
