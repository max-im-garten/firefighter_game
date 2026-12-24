# Plan: generated missions

Status: **plan only, nothing is built yet** (23 December 2026). Build it after the big pass on the missions, because it reuses what that pass produces.

## The idea in short

When all twelve missions are done, the station offers a new mode, working title **"On Duty"**. Every call is made up fresh by the game. You pick one of three levels. You are on duty: fully dressed, in the station. The alarm rings, the call comes in bit by bit, and you decide what goes on the truck. Then you drive and work on site as usual.

What is fixed (from the request): unlocked after all missions, generated calls, a set of rules with three levels, start fully equipped in the station, pack the truck yourself.

Everything else below is a proposal.

## How one call plays

1. **Station.** You wear everything (`gear` all set) and stand in the station. A few quiet seconds, then the alarm.
2. **Packing.** This is the heart of the mode, because getting dressed is gone. The messages arrive one after the other, as today. The first one gives the kind of call, later ones give details. Waiting for them costs time, leaving early means guessing. The truck has 6 slots (up to 9 with upgrades).
3. **Drive.** As in the missions, to an address that fits the call.
4. **On site.** One to four problems that belong together. From level 2 on, something can happen later (event window).
5. **Result.** Three stars, coins, and the choice between "Next call", "Same call again" and "Back to the station".

Forgot something? The radio on site still brings it after about 20 seconds and costs coins, so a wrong load never ends a call.

## Rules for the three levels

All numbers live in one table (`RULES`), so balancing never touches the generator. First values, to be tuned with bots and by playing:

| | 1 Routine | 2 Serious | 3 Major alarm |
|---|---|---|---|
| Problem points to spend | 3 | 6 | 10 |
| Problems | 1–2 | 2–3 | 3–4 |
| Slots needed at most (truck has 6) | 4 | 5 | 6 |
| People and animals | 0–2 | 1–3 | 2–5 |
| Floors | 1 | 1–2 | 2–3 |
| Fires at the start | 0–1 | 1–2 | 2–3 |
| Speed of the fire (`sim.spread`) | 0.9 | 1.0 | 1.15 |
| Later event | never | 40% | always, sometimes two |
| Hydrant or pond | always, close | mostly | sometimes far away |
| Messages | everything you need to know | one detail comes late | one detail is missing, one is only a guess |
| Night, storm, wind | rare | sometimes | often |
| Full road blocks | 0 | 1 | 2–3 |
| Tips from Theo | all | the first one | only when asked |
| Coins (three stars) | 60 | 110 | 180 |

Relaxed mode works on top of this, as in the missions.

## How a call is made

A call is not a random heap of cells. It is put together from **places** and **problems**, both made by hand, and checked afterwards.

### Places

A place builds the ground, buildings and decoration, and offers **spots** where problems can go: rooms (with floor, width and the way to get there), upper windows, roofs, cellar, yard, road, trees.

First set: family house (1–3 floors), block of flats, workshop, warehouse, farm, road, park, town square. Width, floors, room order, wallpaper and furniture vary.

### Problems

A problem card knows what it costs, which spots it fits, which tools solve it, what the dispatcher says about it, its goal and its tip. Every one of the 20 tools is needed by at least one card. Most cards exist already as a training level or in a mission, so they can be taken from there.

| Card | Points | Solved by (slots) | Comes from |
|---|---|---|---|
| Small fire | 1 | hose (1) | training "hose" |
| Large fire | 3 | hose + hydrant kit (2), or hose + pump at a pond (3), or water cannon + hose + hydrant kit (4) | "hydrant", "monitor", barn |
| Pan or fryer on fire | 1 | blanket (1) or foam (1), never water | "blanket", kitchen |
| Fuel fire | 2 | foam (1) | "foam" |
| Fuel spill | 1 | oil binder (1) | "absorb" |
| Electrical fire | 2 | CO2 (1), or main switch first, then hose (1) | "co2", flood |
| Person at an upper window | 2 | ladder (2) or jump cushion (2) | "ladder", "cushion" |
| Locked door | 1 | axe (1), or 60 seconds by hand | "axe" |
| Jammed shutter | 2 | spreader (2) | "spreader" |
| Person in a wrecked car | 3 | spreader (2) | "spreader", crash |
| Injured person | 1 | first-aid kit (1) | "medkit" |
| People behind smoke | 2 | breathing set (1) or fan (2) | "scba", "fan" |
| Search in black smoke | 3 | thermal camera + breathing set (2) | "thermal" |
| Traffic | 1 | cones (1) | "cones" |
| Flooded cellar | 3 | pump + hose (3) | "pump", flood |
| Chemical leak | 3 | hazmat suit + oil binder (2) | "hazmat", lab |
| Fallen tree | 2 | chainsaw (1) | "saw", storm |
| Grass fire | 3 | hose (1), chainsaw for a gap (1) | hill |
| Cat in a tree or on a roof | 2 | ladder + treats (3) | "treats", cat |
| Runaway animals | 1 | treats (1) | "treats", barn |
| Live power line | 1 | switch on site (0), but first | storm |

### Later events

An event starts after a time or a trigger (a door opened, a person saved, a fire reaching a room). It is shown in the event window and always leaves time to react. Examples: a lantern falls, a second room catches fire, a window breaks and feeds the fire, someone shouts from upstairs, the power comes back on, a dog runs back in.

An event may only need a tool that is already part of the call or that has an alternative, so nobody loses because of something that could not be known.

### Steps of the generator

1. **Seed and level.** One number decides the whole call, for example `2-48213`. The same number builds the same call, for "Same call again", for sharing and for tests. (The fire itself still behaves a little differently each time, because the simulation uses real randomness.)
2. **Place.** Pick one that fits the level and was not used in the last three calls.
3. **Problems.** Spend the points. The first card is the main problem and gives the call its name. The others must fit the free spots, must not contradict each other, and may only add tools as long as the slot limit holds.
4. **Lock and key.** Connect them: the person sits behind the locked door, the tree lies in front of the entrance, the fire is between you and the stairs. This order makes a call feel designed.
5. **People, furniture, weather, water, address, road blocks.**
6. **Texts.** Whole sentences with places to fill in, never glued together, so translation keeps working: `$t('{who} is at the upper window.', { who })`.
7. **Checks** (next section). If one fails, use the next number. After 20 tries take one from a small list of calls that are known to be good.

### Checks before a call is offered

| Check | Why | When |
|---|---|---|
| All needed tools fit in the slots of the level, with the cheapest solution for each problem | The call must be solvable with a truck without upgrades | in the game |
| Every person, goal, switch and exit can be reached with these tools, also up and down | No dead ends (we had one behind the roof of the ladder level) | in the game |
| The safety tape has free space for everybody and is close enough | People cramped at the truck | in the game |
| Water is enough: hydrant or pond as soon as the fuel is more than one tank can handle | "The Big Blow": impossible with the tank only | in the game |
| Trial run of the fire without help: it must neither die down by itself nor take everything before you can get there | Warehouse burns itself out, wildfire stays small | in the game |
| Air is enough: time to reach each person against the smoke there | Fair rescues | in the game |
| A bot plays the call and wins | The real proof | tests only, many numbers per level |

The trial run is affordable: 60 seconds of fire take 350 to 750 ms on the sites we have today (measured in the test browser; slower on weak devices). It runs in small slices during the quiet seconds in the station, before the alarm, so there is no wait and the dispatcher never has to take anything back.

## Mechanics have to be general first

The generator can only combine what works anywhere, without extra code for one place. The rule for the pass on the missions: **a mechanic belongs to a thing** (a cable, a person, a puddle, a room), **never to a mission.** A mission only says what stands where, who says what, and what happens in the story.

Where we are today:

| State | Mechanics | To do |
|---|---|---|
| General already | fire, embers, smoke, water on the floor, hoses with two ends, pump, hydrant, ladder lengths, doors and axe, carrying, first aid, jump cushion, fan, water on grease and on chemicals, thermal camera picture, safety tape, treats, event window, radio | nothing |
| General, but only switched on in the training levels | people following you, animals on a leash (`S.follow`) | remove the switch and close the gaps below |
| Shared, but set up by hand for each site | traffic and cones, animals that run away, fallen tree | work out the values from the place (road, walls, branches) |
| Written again for each site | electricity (flooded cellar, storm, CO2 training, each with its own shock), room full of black smoke and people hidden in it (apartment block, fan training, camera training), burning fuel and water that spreads it (road accident, foam training), leaks that grow (road accident, laboratory) | one version each, then remove the copies |

How the last group should work:

- **Electricity:** cables, fuse boxes and lamps are live until their switch is off. Water that touches something live gives a shock to whoever sprays it or stands in it. CO2 is safe. The lanterns of the festival use the same power.
- **Smoke rooms:** a room can have a source of smoke. It fills up, and air from a fan, an open window or a vent empties it. People in thick smoke are hidden by the smoke itself, the camera shows them. No list of hidden people for each mission.
- **Fuel:** burning fuel floats on water and spreads, foam covers it, binder soaks it up. The same on a road, in a garage and in a laboratory.
- **Leaks and valves:** a source that lets something out until it is closed.

Following was tried out in all missions (only in a test, the game is unchanged). It works in Attic Attack, Smoke on the Stairs, The Smell at Number 9, Ten Thousand Lights and partly in the others. Gaps:

- Linden Hill: the hikers refuse to cross the creek.
- Basement Swimming: the student refuses at a place where you have to jump.
- Ten Thousand Lights: puddles from your own hose count as "too deep", so people stop again and again. They still get there.
- Festival of Lights: Fritz stops at burning lanterns, which is right, but he then needs a way around or some help.
- Hay Fever: no result yet. The test bot did not manage to catch the pig in this setup, and whether that is the bot or the leash is still open.

**Proof that it is general:** a mechanic counts as done when the training level, the missions and the generator use the same code, and a test puts it into a random room and it works there.

## Stars, rewards and saving

- **Stars per call:** everybody safe and the job done; in time (goal worked out from the way, the drive and the problems); one special star that fits the main problem, for example "No water damage", "Hut still standing", "Nobody injured".
- **Shift:** calls that you finish one after the other count as a shift. A lost call ends it. The best shift for each level is shown on the board. That gives a reason to go on without a hard end.
- **Own save data:** `Save.data.gen = { done: [0,0,0], best: [0,0,0], last: [] }`. Stars from this mode do **not** count for the 36 mission stars and the ranks. Old saves get the new field when they load.
- **Coins and cookies** as in the missions, but a bit lower, so the missions stay the best way to earn upgrades.
- Three perks and upgrades do nothing here (Quick change, Light sleeper, Spare kit locker). Say so in the shop, or give them a second use.

## Changes in the code

| Where | What |
|---|---|
| new `src/gen.js` | `RULES`, `PLACES`, `PROBLEMS`, `makeCall(level, seed)`, checks |
| `src/phase1.js`, `phase2.js`, `phase3.js`, `screens.js`, `ui.js` | A run carries its mission itself (`run.ms`) in place of looking it up with `MISSIONS[mi]`. Useful for the missions too, and the first step |
| `src/homes.js` | A map "on duty" with only the station and street. If the town map becomes persistent (see the remarks), this is simply the station on it |
| `src/sites.js` | Take the reusable parts out of the missions and training levels, so that missions, training and generator share them |
| `src/screens.js` | New tab "On Duty" with three levels, best shift, the number of the last call and a field to enter one |
| Test versions | The mode is off when `EDITION` is set |
| Tests | `tests/gen.mjs`: build and check 1000 calls per level without a browser; bots play about 30 per level. Each problem card brings its own piece of bot |

## Order of work

Each step can be played and is useful by itself.

1. **General mechanics** (part of the pass on the missions, see above). Proof: no copies left in `sites.js` and `training.js`, all missions and training levels still pass.
2. **Groundwork.** `run.ms`, station map, start fully dressed. Proof: the twelve missions still pass all tests.
3. **First playable call.** One place (family house), four cards (small fire, locked door, injured person, person at an upper window), level 1, all checks. *Stop here and playtest: is packing without getting dressed fun?*
4. **More variety.** All places, all cards, levels 1 and 2, texts and tips.
5. **Later events and level 3.**
6. **Shifts, stars, rewards, board, entering a number.**
7. **Balancing** with bots over many calls, then by playing. Target for bots: at least 98% of level 1 and 90% of level 3 are winnable, and no tool is needed in fewer than 5% of the calls.

## Depends on the pass on the missions

- **General mechanics** (see above). Without them every problem card would need its own code for every place.
- Persistent town map: decides what the station map looks like.
- Obstacles on the driving map: used here as well.
- Hose keeps its state when it is put down.
- Stages of the warehouse and a stronger wildfire: these become the pattern for large fires and grass fires.

## Risks

- **Calls feel the same.** Counter: few but strong combinations (lock and key), places that look different, no repeats within the last three calls.
- **Unfair calls.** Counter: checks, alternatives for most problems, radio for missing tools.
- **Several copies of the same mechanic**, so a fix in one place does not reach the others. Counter: general mechanics come first, not along the way.

## Open questions

1. Name of the mode: "On Duty"?
2. Does a lost call end the shift, or do you get three lives?
3. Are upgrades from the missions active here? Proposal: yes, but every call is solvable without them.
4. Should there be a call of the day, the same number for everybody? Easy to add with the numbers, but without a server there is no shared high score.
5. Should level 2 and 3 be open at once, or after some calls on the level below? Proposal: all open, you have finished the story.
