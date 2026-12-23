'use strict';
/* Game data: equipment, upgrades, perks, story and mission list.
   Most balancing can be done in this file. */

/* size = slots on the truck. from = first mission (1-based) where the item is in the depot */
const ITEMS = {
  ladder:   { name: 'Ladder', size: 2, from: 1, desc: 'Four parts that plug together. Reach upper windows, roofs and branches.' },
  hose:     { name: 'Hose', size: 1, from: 1, desc: 'Connect one end to the truck, a hydrant or a pump. Never on burning grease or live power!' },
  treats:   { name: 'Animal treats', size: 1, from: 1, desc: 'Throw one down. While an animal eats, you can catch it. 5 pieces.' },
  axe:      { name: 'Axe', size: 1, from: 1, desc: 'Opens locked doors and windows, chops debris.' },
  medkit:   { name: 'First-aid kit', size: 1, from: 1, desc: 'Treat injured people – and yourself. 3 uses.' },
  blanket:  { name: 'Fire blanket', size: 1, from: 2, desc: 'Smothers one small fire at once. Great on pans. 2 uses.' },
  foam:     { name: 'Foam extinguisher', size: 1, from: 2, desc: 'Works on grease, fuel and chemicals. Small tank.' },
  hydrant:  { name: 'Hydrant kit', size: 1, from: 2, desc: 'Set up a hydrant and connect a hose: the water never runs out.' },
  cones:    { name: 'Traffic cones', size: 1, from: 3, desc: 'Secure a road so nobody drives into the scene.' },
  spreader: { name: 'Rescue spreader', size: 2, from: 3, desc: 'The "jaws of life": opens wrecked cars and jammed shutters.' },
  absorb:   { name: 'Oil binder', size: 1, from: 3, desc: 'Sprinkle it on spilled fuel or chemicals. When the grains turn dark, the spill is soaked up.' },
  scba:     { name: 'Breathing set', size: 1, from: 4, desc: 'Clean air inside smoke, for as long as the bottle lasts.' },
  pump:     { name: 'Pump', size: 2, from: 5, desc: 'Pumps water into a hose: out of a flooded cellar, or from a pond onto the fire.' },
  co2:      { name: 'CO2 extinguisher', size: 1, from: 5, desc: 'Safe on live electrics.' },
  saw:      { name: 'Chainsaw', size: 1, from: 6, desc: 'Cuts trunks, beams and firebreaks.' },
  fan:      { name: 'Smoke fan', size: 2, from: 7, desc: 'Blows smoke out through the next open window.' },
  cushion:  { name: 'Jump cushion', size: 2, from: 7, desc: 'People can jump from a window onto it.' },
  hazmat:   { name: 'Hazmat suit', size: 1, from: 8, desc: 'Protects against chemicals and fumes. A bit slow.' },
  thermal:  { name: 'Thermal camera', size: 1, from: 9, desc: 'See people, animals and heat through smoke.' },
  monitor:  { name: 'Water cannon', size: 2, from: 10, desc: 'Put it down, aim it and connect a hose. It keeps spraying on its own.' },
};
const GEAR = {
  T: { name: 'Turnout trousers', icon: 'trousers', time: 1.5 }, O: { name: 'Boots', icon: 'boots', time: .9 },
  J: { name: 'Jacket', icon: 'jacket', time: 1.4 }, M: { name: 'Helmet', icon: 'helmet', time: .7 },
};

/* ---------- upgrades (station money) and perks (thank-you cookies) ---------- */
const UPGRADES = [
  { id: 'rack', group: 'Truck', name: 'Bigger lockers', icon: 'wrench', cost: [150, 300, 500], fx: ['+1 equipment slot', '+2 equipment slots', '+3 equipment slots'] },
  { id: 'tank', group: 'Truck', name: 'Water tank', icon: 'hose', cost: [120, 260], fx: ['+40% water', '+90% water'] },
  { id: 'engine', group: 'Truck', name: 'Engine tuning', icon: 'wrench', cost: [140, 280], fx: ['+10% speed', '+20% speed'] },
  { id: 'siren', group: 'Truck', name: 'Louder siren', icon: 'cones', cost: [100, 220], fx: ['Cars react from further away', 'Even further, and they clear faster'] },
  { id: 'gps', group: 'Truck', name: 'Navigation', icon: 'thermal', cost: [180, 320], fx: ['Exact target on the minimap', 'Shows the best route, avoiding roadworks'] },
  { id: 'hoselen', group: 'Gear', name: 'Longer hose', icon: 'hose', cost: [90, 200], fx: ['+35% reach', '+80% reach'] },
  { id: 'press', group: 'Gear', name: 'Stronger pump', icon: 'pump', cost: [160, 340], fx: ['Harder water jet', 'Much harder water jet'] },
  { id: 'air', group: 'Gear', name: 'Bigger air bottles', icon: 'scba', cost: [130, 260], fx: ['+40% air', '+90% air'] },
  { id: 'coat', group: 'Gear', name: 'Better turnout gear', icon: 'jacket', cost: [150, 310], fx: ['25% less heat damage', '45% less heat damage'] },
  { id: 'belt', group: 'Gear', name: 'Tool belt', icon: 'axe', cost: [220], fx: ['Carry 3 tools instead of 2'] },
  { id: 'rollers', group: 'Station', name: 'Equipment trolley', icon: 'cones', cost: [80, 180], fx: ['Bring 3 slots of equipment to the truck at once', 'Bring 4 slots at once'] },
  { id: 'spare', group: 'Station', name: 'Spare kit locker', icon: 'boots', cost: [110], fx: ['Gear from the station locker goes on at normal speed'] },
  { id: 'preload', group: 'Station', name: 'Standard load', icon: 'ladder', cost: [240], fx: ['Hose and axe are always on the truck, using no slots'] },
];
const PERKS = [
  { id: 'quick', name: 'Quick change', cost: 8, stars: 0, icon: 'trousers', desc: 'Put on gear 35% faster.' },
  { id: 'sprint', name: 'Sprinter', cost: 10, stars: 0, icon: 'boots', desc: 'Run 12% faster, everywhere.' },
  { id: 'sleeper', name: 'Light sleeper', cost: 8, stars: 2, icon: 'star', desc: 'No groggy start when the alarm rings.' },
  { id: 'hurdle', name: 'Hurdler', cost: 10, stars: 3, icon: 'cones', desc: 'Climb fences and windows twice as fast.' },
  { id: 'hunch', name: 'Old hand\'s hunch', cost: 12, stars: 5, icon: 'helmet', desc: 'Gustav\'s old notes mark more useful items in the station.' },
  { id: 'whisper', name: 'Animal whisperer', cost: 12, stars: 6, icon: 'treats', desc: 'Animals trust you, even without treats.' },
  { id: 'lungs', name: 'Iron lungs', cost: 16, stars: 8, icon: 'scba', desc: 'Smoke harms you 35% slower.' },
  { id: 'strong', name: 'Strong arms', cost: 16, stars: 10, icon: 'spreader', desc: 'Carry people at nearly full speed.' },
  { id: 'steady', name: 'Steady hands', cost: 18, stars: 12, icon: 'wrench', desc: 'Set up equipment 40% faster on site.' },
  { id: 'wind', name: 'Second wind', cost: 22, stars: 16, icon: 'cookie', desc: 'Once per mission: get back up instead of fainting.' },
];
const RANKS = [[0, 'Trainee'], [4, 'Firefighter'], [9, 'Senior Firefighter'], [15, 'Crew Leader'], [22, 'Fire Officer'], [30, 'Deputy Chief'], [36, 'Legend of Lindenbrook']];
const rankOf = s => { let r = RANKS[0]; for (const x of RANKS) if (s >= x[0]) r = x; return r; };

const NAMES = { hilda: 'Chief Hilda', theo: 'Theo', juno: 'Juno, dispatch', mayor: 'Mayor Pfeffer', fritz: 'Fritz Funke', elsa: 'Grandma Elsa', mia: 'Mia', baker: 'Ansel the baker', farmer: 'Farmer Rosa', you: 'You', biscuit: 'Biscuit' };

const INTRO = [
  ['hilda', 'happy', 'Welcome to the Lindenbrook Volunteer Fire Brigade! Five members, one truck, and very good coffee.'],
  ['hilda', 'ok', 'Here is the deal: you live your normal life. When your phone screams, you drop everything, get your gear on and get to the truck.'],
  ['theo', 'happy', 'Everything! I once left half a haircut behind.'],
  ['mayor', 'worry', 'Ahem. The town may not be able to afford this brigade much longer. We decide after the 200th Lantern Festival.'],
  ['hilda', 'ok', 'So let\'s show them why Lindenbrook needs us. Go home, rest. And keep that phone charged.'],
];

/* ---------- missions ----------
   home: phase-1 scenario; dest: city cell for phase 2; site: phase-3 builder; info: [seconds after alarm, text] */
/* what the crew at the truck says when you spray them */
const SOAKED = {
  theo: { water: ['Hey! I am not on fire!', 'Very funny. The fire is over there!', 'Stop it! My sandwich is in that pocket!', 'I had a shower this morning, thanks.', 'Keep going and YOU wash the truck.', 'Now my socks are wet. Happy?'], soft: 'Aah, a little shower. Now stop it.', full: 'WHOA! Turn that thing down!', foam: ['Do I look like a cake?', 'Great. Now I am a snowman.'], co2: ['Brrr! That is freezing!', 'My moustache is ice! And I have no moustache!'], end: 'Finally. Where is my towel?' },
  hilda: { water: ['Excuse me?!', 'I am your chief, not a campfire!', 'Thirty years on duty, and now this.', 'This goes into the report.', 'You are on toilet duty tomorrow.', 'I water my flowers more gently than that.'], soft: 'Is that all the pressure you have?', full: 'WATER OFF! That is an order!', foam: ['Very festive. Stop it.', 'I asked for coffee with foam. Not this.'], co2: ['It is not THAT hot today!', 'Cold feet are for beginners.'], end: 'We will talk about this later.' },
};
/* water strengths of the hose. v: speed of the jet, n: drops per tick, use: tank per second, walk: how fast you can walk while spraying, kick: push backwards. With full water you practically stand still, as in real life */
const FLOW = [
  { name: 'Soft', v: .66, n: 1.8, use: .75, walk: .9, kick: 0, spread: .1 },
  { name: 'Normal', v: 1, n: 2.5, use: 1.5, walk: .65, kick: 22, spread: .05 },
  { name: 'Full', v: 1.3, n: 5, use: 3.5, walk: .42, kick: 230, spread: .035 },
];
/* empty tank: only the little water that flows in comes out again, as a steady trickle */
const DRY = { v: .3, n: .7, use: 0, walk: .9, kick: 0, spread: .16, pw: .3 };
/* the ladder has four parts that plug together: height in cells with 1 to 4 parts */
const LADDER = [9, 17, 26, 34];
const MISSIONS = [
  { id: 'cat', title: 'Up a Tree', code: 'TECH 1 – Animal in distress', addr: 'Linden Park, big oak', home: 'breakfast', when: 'Saturday, 08:12', calm: 'Pancakes. A slow, perfect morning.', dest: 'park', site: 'park', sky: 'day', rec: ['ladder', 'treats', 'hose'], useful: [],
    info: [[0, 'Cat stuck in the big oak in Linden Park.'], [6, 'Caller is Mia, age 7. The cat is called Biscuit and is "a bit jumpy". But he loves treats.'], [13, 'Mia says a paper lantern in the tree is flickering. Dry leaves below it.']],
    after: [['mia', 'happy', 'You saved Biscuit! He has no home, you know. He just lives in the park.'], ['theo', 'happy', 'We have a warm engine bay and a mouse problem. Just saying.'], ['hilda', 'ok', 'Fine. But he is on probation. Now, that lantern... it was a free sample for the festival. Orange plastic. It melted right through.']],
    clue: 'A free "Glow Buddy" festival lantern melted in the park and lit the leaves.' },
  { id: 'kitchen', title: 'Doughnut Disaster', code: 'FIRE 2 – Kitchen fire', addr: '4 Baker\'s Lane', home: 'renovate', when: 'Sunday, 14:40', calm: 'One more wall to paint. Radio on, brush in hand.', dest: 'bakery', site: 'kitchen', sky: 'day', rec: ['blanket', 'hose'], useful: ['foam', 'medkit', 'hydrant'],
    info: [[0, 'Smoke from a kitchen on Baker\'s Lane.'], [5, 'Baker was frying doughnuts at home. The pan is burning – hot GREASE.'], [12, 'He is still inside, coughing. Curtains have caught fire too.']],
    after: [['baker', 'happy', 'My kitchen! My doughnuts! ... My hero! Free pastries for the brigade, for life!'], ['juno', 'ok', 'Odd thing: he says he turned the stove off. A little lantern on the shelf dripped burning plastic into the pan.'], ['hilda', 'worry', 'Orange plastic? That is two.']],
    clue: 'A Glow Buddy on the baker\'s shelf dripped into the frying pan.' },
  { id: 'crash', title: 'Midnight Fender', code: 'TECH 2 – Road accident, person trapped', addr: 'Mill Road, by the river', home: 'sleep', when: 'Tuesday, 02:37', calm: 'Deep sleep. Dreaming of a very big pancake.', dest: 'mill', site: 'crash', sky: 'night', rec: ['spreader', 'cones', 'foam', 'absorb'], useful: ['medkit'],
    info: [[0, 'Two cars collided on Mill Road. One driver is trapped.'], [6, 'Other cars keep passing at speed. The scene is not secured.'], [12, 'Caller smells petrol. A puddle is spreading under the wreck, and the other car is smoking.']],
    after: [['theo', 'ok', 'Driver says a box of lanterns fell off a delivery van right in front of her.'], ['hilda', 'ok', 'A van in the middle of the night. No company name on it, just a smiling light bulb.']],
    clue: 'Boxes of lanterns fell off a night delivery van with a smiling light bulb on it.' },
  { id: 'attic', title: 'Attic Attack', code: 'FIRE 3 – Roof fire, person in building', addr: '11 Maple Street', home: 'tv', when: 'Friday, 20:55', calm: 'Movie night. The detective is about to reveal the killer.', dest: 'maple', site: 'attic', sky: 'dusk', rec: ['ladder', 'hose', 'scba'], useful: ['hydrant', 'axe', 'medkit'],
    info: [[0, 'Flames from the roof of a house on Maple Street.'], [6, 'Grandma Elsa is on the upper floor. The stairs are full of smoke.'], [12, 'There is a hydrant in front of the house. Her parrot Captain is up in the attic.']],
    after: [['elsa', 'happy', 'Bless you, dear. Captain says thank you as well. He says it rather rudely.'], ['elsa', 'ok', 'I was storing decorations up there for the festival. Three boxes of those cheerful little lights.'], ['juno', 'worry', 'Chief, I ran the numbers. We normally get four fires a year. This is number three this month.']],
    clue: 'Three boxes of festival lanterns were stored in Elsa\'s attic.' },
  { id: 'flood', title: 'Basement Swimming', code: 'TECH 2 – Flooded cellar', addr: '2 River Row', home: 'bath', when: 'Sunday, 19:20', calm: 'Hot bath. Rubber duck. Total peace.', dest: 'river', site: 'flood', sky: 'dusk', rec: ['pump', 'medkit'], useful: ['co2', 'treats', 'axe'],
    info: [[0, 'Burst pipe, cellar filling with water fast.'], [6, 'A student is standing on the washing machine and will not move.'], [12, 'The fuse box is down there and still ON. Switch it off upstairs before anyone gets wet.']],
    after: [['mayor', 'ok', 'A swimming pool in the cellar! At least that was not a fire.'], ['theo', 'worry', 'The pipe burst because a wall heater melted next to it. Orange plastic all over it, Mayor.'], ['mayor', 'worry', 'Orange... plastic. I see. I must make a phone call.']],
    clue: 'Mayor Pfeffer went very pale when he heard about the orange plastic.' },
  { id: 'barn', title: 'Hay Fever', code: 'FIRE 3 – Barn fire, animals inside', addr: 'Rosa\'s Farm, east road', home: 'dinner', when: 'Saturday, 19:48', calm: 'A dinner date. It is going really well, actually.', dest: 'farm', site: 'barn', sky: 'dusk', rec: ['hose', 'pump', 'axe'], useful: ['treats', 'saw', 'scba'],
    info: [[0, 'Barn on fire at Rosa\'s farm. Lots of dry hay.'], [6, 'Animals still inside: two goats and a very large pig called Duchess.'], [12, 'No hydrants out there! There is a duck pond next to the barn.']],
    after: [['farmer', 'happy', 'Duchess is safe! She will remember you. Pigs remember everything.'], ['farmer', 'ok', 'A young fellow paid me to keep his boxes in the barn. Curly hair, very polite. Fritz something.'], ['hilda', 'ok', 'Fritz Funke. The inventor. He used to fix our radio.']],
    clue: 'Fritz Funke, a local inventor, rented Rosa\'s barn to store his lanterns.' },
  { id: 'flats', title: 'Smoke on the Stairs', code: 'FIRE 3 – Smoke in apartment block', addr: 'Tower Court 7', home: 'cinema', when: 'Thursday, 21:15', calm: 'Row 5, middle seat. The good bit is coming.', dest: 'tower', site: 'flats', sky: 'night', rec: ['fan', 'cushion', 'scba'], useful: ['hose', 'hydrant', 'medkit', 'ladder'],
    info: [[0, 'Smoke in the stairwell of Tower Court. Four floors.'], [6, 'Fire is on the ground floor. Smoke is rising through the building.'], [12, 'People at the windows on floors 2 and 3. One says she is ready to jump.'], [18, 'A father and his boy are missing on the top floor. The flat is full of smoke. Bring a fan!']],
    after: [['student', 'happy', 'I JUMPED! Can I do it again?'], ['juno', 'ok', 'Every flat got a free lantern in the post this week. "Glow Buddy – light up the festival!" Sent by... the town hall.'], ['hilda', 'worry', 'The mayor ordered these?']],
    clue: 'The town hall itself mailed a Glow Buddy to every home.' },
  { id: 'lab', title: 'The Smell at Number 9', code: 'HAZMAT – Chemical leak', addr: 'Funke\'s Workshop, Dock 9', home: 'bbq', when: 'Sunday, 13:05', calm: 'Garden party. You are in charge of the sausages.', dest: 'dock', site: 'lab', sky: 'day', rec: ['hazmat', 'foam'], useful: ['absorb', 'medkit', 'fan', 'axe'],
    info: [[0, 'Chemical leak in a workshop at the docks. Bad smell.'], [6, 'Green fumes. The stuff reacts with WATER – do not use the hose on it!'], [12, 'The inventor is still inside. He says he can "fix it in a minute". He cannot.']],
    after: [['fritz', 'worry', 'I only wanted to make a lamp everyone could afford. The mayor needed ten thousand of them. So I found a cheaper plastic.'], ['fritz', 'worry', 'It gets too hot after a few hours. I have been trying to tell him. I have a safe version nearly ready!'], ['mayor', 'worry', 'I... may have ignored some letters. The festival must go on, Chief!']],
    clue: 'The lanterns overheat after a few hours. Fritz knew – and the mayor ignored his letters.' },
  { id: 'storm', title: 'The Big Blow', code: 'TECH 3 – Storm damage', addr: '18 Orchard Way', home: 'storm', when: 'Wednesday, 03:10', calm: 'Storm outside. Power is out. Trying to sleep anyway.', dest: 'orchard', site: 'storm', sky: 'storm', rec: ['saw', 'ladder'], useful: ['medkit', 'cones', 'co2', 'axe'],
    info: [[0, 'A tree has fallen on a house on Orchard Way.'], [6, 'A power line is down in the garden and sparking. Turn it off at the pole box first.'], [12, 'A boy is trapped upstairs. His dog refuses to leave the porch roof.']],
    after: [['kid', 'happy', 'Your chainsaw is SO loud!'], ['hilda', 'ok', 'Good work. But the storm blew the festival banners straight off. Maybe it is a sign.'], ['mayor', 'worry', 'The deliveries are already in the warehouse. It is too late to cancel. Isn\'t it?']],
    clue: 'Ten thousand lanterns are sitting in one warehouse, ready for the festival.' },
  { id: 'hill', title: 'Linden Hill', code: 'FIRE 4 – Wildfire', addr: 'Linden Hill, hikers\' hut', home: 'birthday', when: 'Saturday, 15:30', calm: 'Birthday party. Someone is about to cut the cake.', dest: 'hill', site: 'hill', sky: 'heat', rec: ['hose', 'pump', 'saw'], useful: ['monitor', 'medkit', 'scba'],
    info: [[0, 'Grass fire on Linden Hill, wind from the west.'], [6, 'Two hikers are at the hut. The fire is moving towards them.'], [12, 'There is a creek for the pump. Cut the bushes to stop the fire spreading.']],
    after: [['theo', 'ok', 'Someone let a lantern fly up here for practice. Fritz, please tell me the new ones do not fly.'], ['fritz', 'happy', 'The new ones do not fly! And they stay cold. But I need two more days to swap them all.'], ['hilda', 'ok', 'The festival is tomorrow.']],
    clue: 'Fritz has a safe version, but the festival comes before he can swap them all.' },
  { id: 'warehouse', title: 'Ten Thousand Lights', code: 'FIRE 4 – Warehouse fire', addr: 'Dock 3, festival storage', home: 'market', when: 'Sunday, 11:20', calm: 'Weekly shopping. You are choosing a melon.', dest: 'storage', site: 'warehouse', sky: 'day', rec: ['hose', 'scba', 'spreader'], useful: ['thermal', 'hydrant', 'fan', 'monitor', 'foam'],
    info: [[0, 'The lantern warehouse is burning.'], [6, 'Heavy black smoke. A worker is behind a jammed shutter at the back.'], [12, 'Shelves full of plastic. If it gets too hot in there, everything goes at once.']],
    after: [['mayor', 'worry', 'This is my fault. I saved a few coins and nearly burned down the town.'], ['hilda', 'ok', 'Then help us put it right. Half the old lanterns are already hanging in the square.'], ['mayor', 'ok', 'Tonight I will tell everyone the truth. And you, my friend – please keep your phone on.']],
    clue: 'The warehouse is saved, but thousands of old lanterns already hang in the town square.' },
  { id: 'festival', title: 'Festival of Lights', code: 'FIRE 5 – All units to the square', addr: 'Lindenbrook Town Square', home: 'festival', when: 'Sunday, 21:00', calm: 'The 200th Lantern Festival. You are in the parade, dressed as a dragon.', dest: 'square', site: 'festival', sky: 'night', rec: ['hose', 'hydrant', 'ladder'], useful: ['foam', 'medkit', 'cushion', 'scba', 'monitor'],
    info: [[0, 'Lanterns are catching fire all over the square!'], [6, 'Fritz is on the clock tower trying to cut the power. He is stuck.'], [12, 'The mayor is under the stage. There is a hydrant by the fountain.']],
    after: [['mayor', 'happy', 'People of Lindenbrook! I was wrong, and these volunteers were right. The brigade stays. With a bigger budget!'], ['fritz', 'happy', 'And here they are: ten thousand COLD lanterns. Three, two, one...'], ['mia', 'happy', 'It is so pretty! Biscuit is crying! No, wait, he is just hungry.'], ['hilda', 'happy', 'You dropped everything, every single time. Welcome to the brigade. For real now.'], ['theo', 'happy', 'Oh no. Is that your phone or mine?']],
    clue: 'The town square was saved. The brigade stays. And Biscuit got a very small helmet.' },
];
const missionItems = idx => Object.keys(ITEMS).filter(k => ITEMS[k].from <= idx + 1);

/* texts in these tables that get translated, see lang.js */
Lang.data.push([ITEMS, 'name', 'desc'], [GEAR, 'name'], [UPGRADES, 'group', 'name', 'fx'], [PERKS, 'name', 'desc'], [[{ list: RANKS }, { list: INTRO }, { list: NAMES }], 'list'], [SOAKED, 'water', 'soft', 'full', 'foam', 'co2', 'end'], [FLOW, 'name'],
  [MISSIONS, 'title', 'code', 'addr', 'when', 'calm', 'info', 'after', 'clue']);
