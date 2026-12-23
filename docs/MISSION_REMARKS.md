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

## 1. Up a Tree

`cat` · TECH 1 – Animal in distress

*Remarks:* none yet.

*Open points from development:*

- If the leaf fire reaches the kiosk, often only about 65% is saved. The third star needs 90%.

## 2. Doughnut Disaster

`kitchen` · FIRE 2 – Kitchen fire

*Remarks:* none yet.

## 3. Midnight Fender

`crash` · TECH 2 – Road accident, person trapped

*Remarks:* none yet.

## 4. Attic Attack

`attic` · FIRE 3 – Roof fire, person in building

*Remarks:* none yet.

*Open points from development:*

- Check where the safety tape stands and whether there is enough room for the people behind it.

## 5. Basement Swimming

`flood` · TECH 2 – Flooded cellar

*Remarks:* none yet.

*Open points from development:*

- The pump now needs a hose with its end outside, otherwise the cellar does not get empty. The test bot does not know this yet.

## 6. Hay Fever

`barn` · FIRE 3 – Barn fire, animals inside

*Remarks:* none yet.

## 7. Smoke on the Stairs

`flats` · FIRE 3 – Smoke in apartment block

*Remarks:* none yet.

## 8. The Smell at Number 9

`lab` · HAZMAT – Chemical leak

*Remarks:* none yet.

## 9. The Big Blow

`storm` · TECH 3 – Storm damage

*Remarks:*

- The fallen tree catches fire quickly, and with only the tank it is impossible to put out. (23 December 2026)

*What the code says about it (nothing changed):*

- The site has no hydrant and no open water, so the tank is the only water there is.
- The fire starts small, on the shelf in the living room. The trunk through the roof and its branch in the house are real wood ("log") that burns for a long time, and the crown is dry leaves, although it is raining.
- The hose is neither recommended nor listed as useful for this mission, although putting out the fire is one of its goals.

## 10. Linden Hill

`hill` · FIRE 4 – Wildfire

*Remarks:*

- The wildfire is put out instantly, so it is no big challenge. (23 December 2026)

*What the code does today (nothing changed):*

- The fire starts right next to the creek, where the pump gives endless water. Fire and water are only about 13 cells (one eighth of the screen) apart.
- It stays small. If nobody helps, only about 35 to 60 cells burn at the same time during the first minute, as one narrow front. It then grows to about 110 cells.
- Grass and leaves leave no embers (`COAL`), so the fire does not come back once the flames are out.
- Sparks that start new fires ahead of the front are rare, about one every 7 seconds, and land close to it.

## 11. Ten Thousand Lights

`warehouse` · FIRE 4 – Warehouse fire

*Remarks:*

- Opening the vents makes it too easy. (23 December 2026)
- This is the first large fire. It should have several stages that need different tools: dealing with smoke, rescuing people with the infrared camera, and so on. (23 December 2026)

*What the code does today (nothing changed):*

- The lever for the roof vents is just inside the front door, takes 1 second and opens all vents at once. Measured with nobody fighting the fire: smoke at head height is down from 43% to 5% about 25 seconds after opening them. With closed vents it is still at 44% by then.
- Without help the fire burns itself out in about 50 to 70 seconds, because the shelves are plastic and burn fast. Waiting is almost a way to win, as long as enough is left (15%, for the star 33%).
- There is one person, the worker behind the jammed shutter, always at the same place. So the spreader is the only special tool that you really need.
- The building is a single large hall, one storey high, with an office at the back. The thermal camera, fan, water cannon and foam are listed as useful, but nothing needs them.

*Ideas for the plan (not decided):*

- Stage 1, smoke: the lever is jammed or the vents only open one section each, so you need breathing gear and the fan to get in.
- Stage 2, search: several workers in black smoke at changing places, only visible with the thermal camera.
- Stage 3, shutter: free the way to the back with the spreader.
- Stage 4, large fire: hydrant and water cannon hold the fire while it moves from section to section. Opened vents feed it with air.
- The event window can announce each stage, for example when the next section catches fire.

## 12. Festival of Lights

`festival` · FIRE 5 – All units to the square

*Remarks:* none yet.
