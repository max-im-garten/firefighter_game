# Mission remarks

Remarks from playtesting, collected for the bigger pass on the missions. **Only record them here, do not change the code yet.** The pass gets planned first.

## All missions

*Remarks:*

- Driving: show all obstacles on the map. Orange for the ones you can pass, red for the ones you cannot pass, like the construction site that blocks the whole road. Reveal them when the truck gets close. (23 December 2026)
- Hose: when you put it down, it keeps the state it had in your hands. Water on stays on, water off stays off. (23 December 2026)
- Getting to the truck: the map should persist. If you are not at home, you have to run to the fire station where it really is. The bike makes it faster. (23 December 2026)

*What the code does today (nothing changed):*

- Jams, delivery vans, one-lane roadworks and people on the road are on the map from the start. A jam is red, the others are orange.
- Full road blocks are only on the map with the Navigation upgrade, and there they are orange. Without it you see them only on the road.
- To adapt with it: the radio message "Traffic jam on your route, marked red on the map", and what the Navigation upgrade is still good for (its best route already avoids road blocks that you have not seen yet).
- Hose: a hose end on the floor always runs as long as its other end has water (`stepEnds`). You can only lay it down while the water is off (`hoseActs`), and picking it up always starts with the water off.
- Getting to the truck: every mission has its own small map (`homes.js`). In eight missions you are at home, always in the same house with the station across the street. In the other four (restaurant, cinema, market, festival) `addStation` puts the same station right next to that place, so it is never far away.
- The driving phase has a separate town map (`CITY`), where the station has a fixed place and every truck starts. The restaurant, cinema and market have no place on it yet; the festival square has one.
- The bike already exists in exactly those four missions and is 1.75 times as fast as walking, but only outdoors. The goal time is worked out from the way (`parTime`).

*To decide in the plan:*

- A jam opens with the siren. Is it orange then, because you can pass it?
- How close is close, and does an obstacle stay on the map once you have seen it?
- Hose: does the same go for picking it up, so a running hose keeps running in your hands? And does a hose on the floor keep its strength (soft, normal, full)?
- Hose at a pump: laid down with the water off, the pump waits and does not empty the cellar. Is there a way to turn on a hose that lies on the floor, or do you pick it up for that? The training level for the pump and its hints need a check.
- Persistent map: one connected town that you run through, or the same streets shown closer up? Where are the home, restaurant, cinema, market and festival in it, and how long may the longest run take?
- Persistent map: your gear lies around where you are when the alarm comes. Does it stay like that away from home, or do you put it on at the station?

*Open points from development:*

- The training levels are approved. Their values and mechanics (hoses with two ends, pump, tape, following people, embers) still have to be checked and balanced in each mission.
- Only mission 1 has been replayed since those changes. Water on the floor now also puts out burning floors, which may make some fires easier.
- The event window (`g.event`) can show important things that happen elsewhere, for example a fire that starts in another room.

*Findings of the balancing pass (23 December 2026, nothing changed):*

How it was measured: test bots played every mission many times with different equipment, orders and delays. They are quicker and more precise than a person, never look around and never get lost. So read "easy" as "easy for somebody who knows the mission". What the numbers cannot tell: whether it is fun, and how a first try feels.

Repeat it with `node tests/balance/run.mjs <mission> n=4 load=hose,axe` (one bot per mission in `tests/balance`).

| Mission | Verdict | Time on site | Saved | Main point |
|---|---|---|---|---|
| 1 Up a Tree | fine, third star is luck | 34–87 s | 62–100% | Star depends on the kiosk catching fire |
| 2 Doughnut Disaster | **too hard** | 161–207 s | 50–62% | Third star (75%) not possible with the recommended tools |
| 3 Midnight Fender | fine to easy | 42–55 s | 100% | Cones protect nothing |
| 4 Attic Attack | rescue easy, star **not possible** | 76–112 s | 27–39% | Star needs 40% |
| 5 Basement Swimming | easy, but **briefing unfair** | 76–86 s | 99% | The pump needs a hose, nobody says so |
| 6 Hay Fever | good | 109–169 s | 41–60% | The pump is not needed |
| 7 Smoke on the Stairs | easy | 82–92 s | 89–90% | The smoke vent does nothing |
| 8 The Smell at Number 9 | **too easy** | 39 s | 99% | Hazmat suit not needed |
| 9 The Big Blow | swings a lot, **briefing unfair** | 71–203 s | 37–78% | Fire is never mentioned, no hose recommended |
| 10 Linden Hill | **too easy**, then suddenly not | 57–67 s | 96–99% | 10 seconds decide everything |
| 11 Ten Thousand Lights | **too easy** | 78–104 s | 45–78% | Hose and spreader are enough |
| 12 Festival of Lights | fine, harsh for helping first | 80–110 s | 37–58% | Rescuing people first can lose the mission |

What is true for many missions:

- **Following and leash only work in the training levels.** In the missions healthy people and animals are still carried (`site.follow` is only set in `training.js`). This is the biggest gap between training and missions.
- **The recommended tools do not fit any more** in half of the missions (see each mission). Hoses are missing where they are needed (5, 7, 9), and some recommended tools are never needed (axe in 6, ladder in 4 and 12, pump and saw in 10, breathing set in 11).
- **Seven missions cannot be lost** (1, 3, 5, 7, 8, 9, 10): no limit for the damage. Doing nothing just takes longer. In 9 you can rescue everybody, wait until the house has burnt down, and get three stars.
- **Third stars are automatic or impossible.** Practically automatic: 7 (4 minutes), 8, 11 (33%), 5 and 9 (no shocks). Not reachable with the recommended tools: 2 and 4.
- **The first minute decides.** Fires grow fast at first and then run out of fuel. Whoever starts right away wins easily, whoever hesitates cannot catch up. Large fires should start slower and last longer.
- **The hydrant is hardly ever needed.** With the normal jet the tank only ran dry in mission 9. It does help in 12.
- **Goal time for the way there** (second star): the bot needs 55 to 70% of it, with 32 to 51 seconds to spare. Tightest in Hay Fever and Attic Attack, loosest in Linden Hill. Looks fine for people, needs a check by playing.
- **Money:** all twelve missions with three stars bring at most 2,700 coins, all upgrades cost 5,040. After that a repeat pays only 20 coins, so the rest would take more than 100 repeats. Either cheaper upgrades, better pay for repeats, or the generated missions fill this gap.

Suggested order for the pass: 1. make the mechanics general, so that they work the same in training, missions and generated calls (following, leash, electricity, smoke rooms, burning fuel, leaks, traffic; details in the [plan for generated missions](PLAN_GENERATED_MISSIONS.md#mechanics-have-to-be-general-first)), 2. recommended tools and briefings, 3. star limits, 4. the four fires that need new values or stages (Doughnut Disaster, The Big Blow, Linden Hill, Ten Thousand Lights), 5. more use for the tools in Midnight Fender, Smoke on the Stairs and The Smell at Number 9.

## 1. Up a Tree

`cat` · TECH 1 – Animal in distress

*Remarks:* none yet.

*Open points from development:*

- If the leaf fire reaches the kiosk, often only about 65% is saved. The third star needs 90%.

*Findings of the balancing pass (23 December 2026, nothing changed):*

- Rescue Biscuit first, then fetch the hose: 34 to 87 seconds, two or three stars. Only 2 of 6 runs saved everything, in the others the kiosk caught fire and 62 to 70% was left.
- Hose ready before the lantern falls, or water 6 seconds after it: 100% saved, three stars every time (18 of 20 runs; in the other two the test bot failed to reach Biscuit).
- So the third star depends on having the hose at hand, but nothing tells you that in time. For a first mission this is a nice secret, not a problem.

*Suggestion:* let Theo say "That lantern does not look safe. Lay out the hose, just in case." when you arrive. Or lower the star from 90% to 80%.

## 2. Doughnut Disaster

`kitchen` · FIRE 2 – Kitchen fire

*Remarks:* none yet.

*Findings of the balancing pass (23 December 2026, nothing changed):*

- With hose and blanket (recommended): 10 of 10 finished, 161 to 207 seconds, 50 to 62% saved. **Never the third star (75%)**, and Ansel stayed awake in only 3 of 10 runs. Your own health often drops below 30.
- With the foam extinguisher in place of the blanket: 90 to 126 seconds, 78 to 83% saved, third star every time. It is only listed as "useful" and is much better than what is recommended.
- With a first-aid kit you can wake Ansel up (7 of 7).
- If nobody helps, Ansel faints after about 36 seconds. That is very tight for the second mission.
- "Crouch to stay below the smoke" is only true at the start. After 25 to 30 seconds the smoke near the stove reaches the floor.
- From too far away the blanket lands on the curtain and is wasted.

*Suggestions:* Ansel faints more slowly (`tough` .6 to .35, tried out: awake in 6 of 6 runs). Third star at 55 to 60%. First-aid kit recommended. The blanket prefers the burning pan when it is in reach. Hint: "If the smoke reaches the floor, get out and breathe."

## 3. Midnight Fender

`crash` · TECH 2 – Road accident, person trapped

*Remarks:* none yet.

*Findings of the balancing pass (23 December 2026, nothing changed):*

- 42 to 55 seconds, three stars, 100% saved. The purple car catches fire in every run, as you wanted, and water does not put it out.
- **The cones protect nothing.** Cars only hit you on the far right (from x 560), the wrecks and the drivers are at 420 to 530. The only hit in all runs happened while placing the cones.
- The hint "First aid before you move her would be good" can cost the third star, because the spilled fuel catches fire about 40 seconds after the car.
- The oil binder is recommended but not needed, the foam covers the fuel as well.
- The burning road does no harm to anybody.

*Suggestions:* cars reach the wrecks as long as there are no cones (`danger` 560 to about 390). Fuel catches fire after 55 seconds in place of 40, or drop the first-aid hint while the car burns. The burning road hurts people near it. Less foam, so that you need the binder.

## 4. Attic Attack

`attic` · FIRE 3 – Roof fire, person in building

*Remarks:* none yet.

*Open points from development:*

- Check where the safety tape stands and whether there is enough room for the people behind it.

*Findings of the balancing pass (23 December 2026, nothing changed):*

- With the recommended tools: 8 of 8 finished, 76 to 112 seconds, 27 to 39% saved. **The third star (40%) was not reached once** in 35 runs, not even with hydrant or upgrades.
- The rescue is easy: Grandma Elsa is out after about 12 seconds, the parrot after about 36. After that you only mop up, without any pressure.
- Only if you fight the fire first does it get dangerous for Elsa.
- The ladder is not needed, the stairs work too (100 to 158 seconds). The axe changes nothing, because the window breaks by hand.
- The hint "The hydrant is right behind the truck!" is wrong. It stands between the equipment and the house.
- Tape: enough room for one person and a parrot.

*Suggestions:* third star at 30 to 33%. Fire grows more slowly but does not end by itself, so the fight after the rescue matters. The parrot faints faster (`tough` .3 to about .7, not tried), so that he is urgent. Correct the hydrant hint. A real job for the axe, for example a stuck attic hatch.

## 5. Basement Swimming

`flood` · TECH 2 – Flooded cellar

*Remarks:* none yet.

*Open points from development:*

- The pump now needs a hose with its end outside, otherwise the cellar does not get empty. The test bot in `tests/balance` knows this now.

*Findings of the balancing pass (23 December 2026, nothing changed):*

- With pump, hose, CO2 and first-aid kit: 76 to 86 seconds, 99% saved, mostly three stars. The bot fainted in 2 of 8 runs.
- **With the recommended tools (pump, first-aid kit) you cannot finish**, because the pump needs a hose now. The hose is not in any list, and Juno mentions it only after the power is off. If you order it by radio: 172 to 199 seconds, 38% saved.
- A hose from the truck to the pump does nothing while the tank is full: the water has nowhere to go, the cellar stays full, and nothing tells you why.
- Without CO2 the small fire at the fuse box grows to 100 to 250 cells and makes you faint. It is described as "smouldering".
- The first-aid kit, treats and axe were never needed.

*Suggestions:* recommend pump, hose and CO2, first-aid kit as useful, no treats and axe. The dispatcher says that the pump needs a hose. If the tank is full, Theo says "Lay the other end outside" (or the tank overflows on the street). Keep the fire at the fuse box small.

## 6. Hay Fever

`barn` · FIRE 3 – Barn fire, animals inside

*Remarks:* none yet.

*Findings of the balancing pass (23 December 2026, nothing changed):*

- The best balanced mission. Recommended tools: 6 of 6 with three stars, 109 to 169 seconds, 41 to 60% saved, and health gets low at times.
- The order matters, which is good: short spray, then the pig, then the goats, then the rest of the fire. Spraying for 30 seconds first cost the star for people and animals in all 8 runs and lost 2 of them. The pig faints after about 50 to 57 seconds.
- **The pump at the pond is not needed.** With the tank only it even went a little faster (100 to 112 seconds, 48 to 52% saved), and the tank never fell below about 70%.
- The axe is recommended but never needed. The saw has nothing to do. Treats are not needed either, because sneaking up works well.

*Suggestions:* a second fire in the hay on the ground floor, so that the tank is not enough and the pump matters. Treats in place of the axe as recommended. An early hint: "Duchess is coughing. Get the animals out soon!" Later on: the leash.

## 7. Smoke on the Stairs

`flats` · FIRE 3 – Smoke in apartment block

*Remarks:* none yet.

*Findings of the balancing pass (23 December 2026, nothing changed):*

- 82 to 92 seconds, 89 to 90% saved, three stars every time. Even with 2 minutes of breaks (205 seconds) there are still three stars.
- **The smoke vent does nothing.** The stairs only fill up to 4 to 8% with smoke, the goal "Clear the smoke from the stairs" is done from the start (limit 12%). The hint about the vent and the message "Smoke is rising through the building" promise more than there is.
- The hose is not recommended, although putting out the fire is a goal. Without it: 123 to 125 seconds, 70% saved, one faint.
- What works well: the dark top flat really needs the fan and the broken window, and the jump cushion saves 80 seconds.
- You cannot lose, and there is little time pressure.

*Suggestions:* the fire in the hallway fills the stairs to 40 to 60% within about 20 seconds, so that vent and fan are needed on the way up. Third star at 2:30 in place of 4 minutes. The caretaker starts with less air (88 to 60). Hose recommended.

## 8. The Smell at Number 9

`lab` · HAZMAT – Chemical leak

*Remarks:* none yet.

*Findings of the balancing pass (23 December 2026, nothing changed):*

- 39 seconds, three stars, no harm at all. Without the hazmat suit it is even quicker (27 to 32 seconds) and just as safe.
- **The fumes stay so low that they only harm you when you crouch.** The hint "Hazmat suit on before you go in" is not true in practice.
- Foam or oil binder alone is enough. Fan, axe and first-aid kit have no use.
- Fritz's air stays at 100% and the fire at the workbench only starts after 50 seconds. Most players will never see it.
- What works: water on the chemical causes a reaction and costs the third star.

*Suggestions:* fumes rise to head height, so that you need the suit. Fire after about 25 seconds. Fritz has less air (60) and loses it in the fumes. More spots than the foam can cover, the binder does the rest. The reaction also hurts you. A second person or a second room, because the mission is very short.

## 9. The Big Blow

`storm` · TECH 3 – Storm damage

*Remarks:*

- The fallen tree catches fire quickly, and with only the tank it is impossible to put out. (23 December 2026)

*What the code says about it (nothing changed):*

- The site has no hydrant and no open water, so the tank is the only water there is.
- The fire starts small, on the shelf in the living room. The trunk through the roof and its branch in the house are real wood ("log") that burns for a long time, and the crown is dry leaves, although it is raining.
- The hose is neither recommended nor listed as useful for this mission, although putting out the fire is one of its goals.

*Findings of the balancing pass (23 December 2026, nothing changed):*

- It can be won with the tank, but only with the right order. Trunk and Jonas first: 71 to 102 seconds, 70 to 75% saved. Fire first: 101 to 203 seconds, 37 to 78%.
- **Your remark is confirmed.** The tree catches fire after about 15 seconds (10 to 28). The way: shelf in the living room, floor above it, foot of the trunk that lies on that floor, then up into the crown. A quick fight needs 36 to 70% of the tank. With a burning tree it takes 140 to 195%, so the tank is empty after about 2 minutes and you wait for it to refill.
- **The briefing never mentions a fire**, and the hose is neither recommended nor useful. With the recommended tools and a hose by radio: 188 to 257 seconds, 29 to 37% saved, one faint every time.
- You can also ignore the fire: rescue everybody, wait until all is burnt down, three stars (4 of 4 runs, 4 to 48% saved).
- The ladder is not needed. The saw is. Cones cannot be placed at all, CO2 is too weak.

*Suggestions:* recommend the hose, and the dispatcher mentions smoke. The trunk does not lie directly on the wooden floor (tried out with a gap: it catches fire after about 90 to 100 seconds, fire first then takes 97 to 112 seconds and saves 75 to 80%). Wet leaves in the rain burn less. After that, a limit for the damage (lost below 40 to 50%). Third star for the house in place of "no shocks". Remove cones and CO2.

## 10. Linden Hill

`hill` · FIRE 4 – Wildfire

*Remarks:*

- The wildfire is put out instantly, so it is no big challenge. (23 December 2026)

*What the code does today (nothing changed):*

- The fire starts right next to the creek, where the pump gives endless water. Fire and water are only about 13 cells (one eighth of the screen) apart.
- It stays small. If nobody helps, only about 35 to 60 cells burn at the same time during the first minute, as one narrow front. It then grows to about 110 cells.
- Grass and leaves leave no embers (`COAL`), so the fire does not come back once the flames are out.
- Sparks that start new fires ahead of the front are rare, about one every 7 seconds, and land close to it.

*Findings of the balancing pass (23 December 2026, nothing changed):*

- **Your remark is confirmed.** With an immediate start the fire is out after about 14 seconds. 57 to 67 seconds, 96 to 99% saved, three stars. The rest of the time is carrying the hikers.
- The hose alone is enough and even a bit better than with the pump. The tank is never empty. The saw for a gap in the grass is not needed.
- **But there is an edge:** if the bot starts 10 seconds later, the fire gets away, burns for over 2 minutes and only 61 to 66% is left (4 of 4 runs). The same happened in 2 of 4 runs after arriving 15 seconds late. So it is either trivial or out of hand, with nothing in between.
- You cannot lose the mission.

*Suggestions:* two or three separate fronts far from the creek, so that you have to choose. The front moves slowly but steadily, and sparks jump over the path. Embers in the grass that need a second round. Then the saw is good for a gap that protects the hut, and the pump for endless water. A limit for the damage.

## 11. Ten Thousand Lights

`warehouse` · FIRE 4 – Warehouse fire

*Remarks:*

- Opening the vents makes it too easy. (23 December 2026)
- This is the first large fire. It should have several stages that need different tools: dealing with smoke, rescuing people with the infrared camera, and so on. (23 December 2026)

*What the code does today (nothing changed):*

- The lever for the roof vents is just inside the front door, takes 1 second and opens all vents at once. Measured with nobody fighting the fire: smoke at head height is down from 43% to 5% about 25 seconds after opening them. With closed vents it is still at 44% by then.
- Without help the fire burns itself out in about 50 to 70 seconds, because the shelves are plastic and burn fast. Waiting is still no way to win: less than 15% was left in 3 of 4 runs, and then the mission is lost.
- There is one person, the worker behind the jammed shutter, always at the same place. So the spreader is the only special tool that you really need.
- The building is a single large hall, one storey high, with an office at the back. The thermal camera, fan, water cannon and foam are listed as useful, but nothing needs them.

*Ideas for the plan (not decided):*

- Stage 1, smoke: the lever is jammed or the vents only open one section each, so you need breathing gear and the fan to get in.
- Stage 2, search: several workers in black smoke at changing places, only visible with the thermal camera.
- Stage 3, shutter: free the way to the back with the spreader.
- Stage 4, large fire: hydrant and water cannon hold the fire while it moves from section to section. Opened vents feed it with air.
- The event window can announce each stage, for example when the next section catches fire.

*Findings of the balancing pass (23 December 2026, nothing changed):*

- 78 to 104 seconds, three stars, 45 to 78% saved, no damage to your own health.
- **It is not only the vents.** With closed vents the bot also got three stars in 8 of 8 runs (69 to 110 seconds, 51 to 76% saved). The main reason is the fire itself: one hose at the door stops it, and it runs out of fuel quickly.
- The breathing set and the hydrant made no difference. Only hose and spreader are needed. Without a hose you cannot win.
- The third star (33%) came in every run with a hose.

*Suggestions:* the stages above solve most of this. In addition: shelves burn longer and the sections catch fire one after the other, so that one hose is not enough. Smoke stays at head height until you do something about it. Third star at about 55%.

## 12. Festival of Lights

`festival` · FIRE 5 – All units to the square

*Remarks:* none yet.

*Findings of the balancing pass (23 December 2026, nothing changed):*

- Fire first, with the hydrant: 6 of 6 with three stars, 80 to 110 seconds, 37 to 58% saved.
- **Rescuing people first is punished:** 14 to 16% saved, and 2 of 6 runs were lost (limit 15%). For a game about helping people this feels wrong.
- Tank only: 6 of 6 finished when fighting first (17 to 19% saved), 4 of 6 lost when rescuing first. So the hydrant really matters here.
- Arriving 15 seconds late means about 500 burning cells in place of 140.
- The ladder is recommended, but the clock tower has its own. The breathing set, first-aid kit and jump cushion have no real use.
- The hose from the truck is too short to reach Mia at the far end of the square. It has to be connected to the hydrant, and the hint for that comes after 16 seconds.
- Water cannon: no result, the bot aims too badly with it.

*Suggestions:* limit for a lost mission from 15% to 8% (tried out: rescuing first then finished 12 of 12 times, but without the third star). Hydrant hint right at the start, with the reason. No ladder in the recommended list. As the finale it could have stages, like the warehouse, and use what you learned before.
