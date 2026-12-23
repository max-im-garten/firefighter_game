'use strict';
/* Phase 1 maps. A map is a grid of characters painted by small builder calls.
   Floors:  . wood  , tiles  : carpet  _ concrete  g grass  p path  a asphalt  = sidewalk  - road  z stage/plaza
   Special: ~ slippery  m mess (slow)  s squeeze (slow, "sorry!")
   Solid:   # wall  H hedge  T tree  L locker  + everything in FURN
   Passable with effort: F fence, W window, J jammed door.  D door opens by itself. */
const T1 = 16;
const FURN = 'btkofvBiqlnPcCSKXVEUOYAMNQI$%&R';
const SOLID1 = new Set(['#', 'H', 'T', 'L', 'F', 'W', 'J', ...FURN]);
const OUTDOOR = new Set(['g', 'p', 'a', '=', '-', 'z', '*', 'G']);

class TileMap {
  constructor(w, h, fill = 'g') { this.w = w; this.h = h; this.g = Array.from({ length: h }, () => Array(w).fill(fill)); this.acts = []; this.npcs = []; this.under = {}; this.cars = []; this.labels = []; }
  at(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? '#' : this.g[y][x]; }
  put(ch, x, y, w = 1, h = 1) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.w && j < this.h) { const old = this.g[j][i]; if (!SOLID1.has(old) && SOLID1.has(ch)) this.under[i + ',' + j] = old; this.g[j][i] = ch; } return this; }
  room(x, y, w, h, floor) { for (let j = y - 1; j <= y + h; j++) for (let i = x - 1; i <= x + w; i++) { const edge = j === y - 1 || j === y + h || i === x - 1 || i === x + w; if (edge) this.put('#', i, j); else { this.g[j][i] = floor; delete this.under[i + ',' + j]; } } return this; }
  solid(x, y) { return SOLID1.has(this.at(x, y)); }
  gear(k, x, y) { this.acts.push({ type: 'gear', k, x, y }); return this; }
  chore(label, x, y, time, cookies, done, skip) { this.acts.push({ type: 'chore', label, x, y, time, cookies, doneText: done, skip }); return this; }
}

/* every item has its own fixed place in the station, so you can learn where things are: [x, y] from the lot's left edge */
const RACK = {
  medkit: [5, 4], treats: [6, 4], axe: [7, 4], hose: [8, 4], ladder: [9, 4], blanket: [10, 4], foam: [11, 4],
  hydrant: [7, 2], cones: [8, 2], spreader: [9, 2], absorb: [10, 2], scba: [11, 2], pump: [12, 2], co2: [13, 2],
  saw: [3, 4], fan: [3, 5], cushion: [3, 6], hazmat: [13, 4], thermal: [13, 5], monitor: [13, 6],
};
/* right-hand side shared by all maps: street, fire station, parking lot with the truck */
function addStation(m, ox, lotY = 0) {
  const h = m.h; m.put('=', ox, 0, 1, h).put('-', ox + 1, 0, 4, h).put('=', ox + 5, 0, 1, h); m.street = ox + 1;
  for (let y = 0; y < h; y++) if (m.at(ox - 1, y) === 'G') m.put('=', ox, y);
  const sx = ox + 6; m.put('g', sx, 0, m.w - sx, h).put('H', sx, 0, m.w - sx, 1).put('H', m.w - 1, 0, 1, h).put('H', sx, h - 1, m.w - sx, 1);
  m.room(sx + 3, 2, 11, 5, '_'); m.put('D', sx + 5, 7).put('_', sx + 8, 7, 4, 1); m.garage = [sx + 8, 7, 4];
  m.put('L', sx + 3, 2, 4, 1); for (const [id, [x, y]] of Object.entries(RACK)) { m.put('R', sx + x, y); m.acts.push({ type: 'rack', id, x: sx + x, y }); } m.rackAt = [sx + 9, 5]; m.acts.push({ type: 'locker', x: sx + 4, y: 3, label: $t('Station locker') });
  m.put('a', sx, 8, 17, h - 10); m.put('X', sx + 6, 12, 7, 2); m.truck = { x: (sx + 6) * 16 + 56, y: 14 * 16, tx: sx + 6, ty: 12 };
  m.labels.push([$t('FIRE STATION'), (sx + 8.5) * 16, 4]); m.put('T', sx + 15, 3).put('T', sx + 15, 6); m.lotX = sx; return m;
}
function walls(m, w, h) { m.put('H', 0, 0, w, 1).put('H', 0, 0, 1, h).put('H', 0, h - 1, w, 1); }

/* the player's own home: same floor plan each time, so you can learn it */
function houseMap(floorSwap = {}) {
  const m = new TileMap(56, 19, 'g'); walls(m, 28, 19); m.put('F', 27, 1, 1, 17);
  m.room(3, 3, 6, 5, '.').room(10, 3, 4, 5, ',').room(15, 3, 7, 5, ',').room(3, 9, 11, 2, '.').room(3, 12, 6, 4, ':').room(10, 12, 5, 4, '.').room(15, 9, 7, 7, '.');
  m.put('.', 14, 12, 1, 4).put('.', 14, 9, 1, 2);
  m.put('D', 6, 8).put('D', 11, 8).put('D', 18, 8).put('D', 6, 11).put('D', 11, 11).put('D', 22, 13).put('D', 22, 5);
  m.put('W', 2, 5).put('W', 5, 2).put('W', 12, 2).put('W', 16, 2).put('W', 19, 16).put('W', 5, 16).put('W', 22, 10);
  m.put('p', 23, 13, 4, 1).put('G', 27, 13).put('p', 23, 5, 2, 1).put('p', 24, 5, 1, 8);
  m.put('b', 3, 3, 2, 2).put('n', 5, 3).put('l', 8, 3).put('l', 8, 4); m.put('q', 10, 3).put('i', 11, 3).put('B', 13, 3, 1, 3);
  m.put('k', 15, 3, 2, 1).put('o', 17, 3).put('k', 18, 3, 2, 1).put('f', 20, 3).put('t', 18, 5, 2, 2).put('C', 17, 5).put('C', 20, 6);
  m.put('v', 21, 11, 1, 2).put('c', 17, 11, 1, 3).put('t', 19, 11, 1, 2).put('P', 21, 9).put('P', 21, 15).put('K', 3, 12, 1, 2).put('t', 7, 12, 2, 1).put('C', 8, 13).put('K', 10, 15, 2, 1).put('P', 3, 9);
  m.put('T', 25, 3).put('T', 24, 16).put('*', 24, 8).put('*', 26, 9).put('*', 25, 12).put('*', 23, 15);
  addStation(m, 28); m.homey = true; return m;
}

const HOMES = {
  breakfast() {
    const m = houseMap(); m.start = [17, 6]; m.outfit = 'apron'; m.look = 3;
    m.gear('T', 5, 6).gear('J', 12, 10).gear('O', 21, 14).gear('M', 7, 13);
    m.chore($t('Turn off the stove'), 17, 4, .7, 3, $t('Stove off. Pancakes saved!'), $t('You left the stove on. The pancakes are now a carpet tile.'));
    m.quip = $t('My pancakes!'); m.tip = $t('Trousers first, then boots – doing it the other way round costs time.'); return m;
  },
  renovate() {
    const m = houseMap(); m.start = [18, 13]; m.outfit = 'paint';
    m.put('.', 17, 11, 1, 3).put('.', 19, 11, 1, 2); m.put('~', 16, 11, 2, 2).put('~', 19, 12, 2, 1).put('~', 15, 14, 2, 1).put('m', 18, 9, 3, 2).put('E', 20, 14).put('O', 17, 10).put('O', 19, 14).put('J', 22, 13).put('m', 12, 13, 2, 2);
    m.gear('T', 8, 15).gear('J', 8, 7).gear('O', 15, 7).gear('M', 21, 7);
    m.chore($t('Close the paint lid'), 17, 11, .8, 3, $t('Lid on. Very professional.'), $t('The paint bucket was left open. It is now a paint brick.'));
    m.quip = $t('The paint is still wet!'); m.tip = $t('The front door is stuck behind the ladder. Kitchen door, window, or push through?'); return m;
  },
  sleep() {
    const m = houseMap(); m.start = [4, 5]; m.outfit = 'pyjama'; m.stuck = $t('Get up!'); m.groggy = 4; m.dark = .2; m.night = true;
    m.put('m', 6, 6, 2, 1).put('m', 9, 9, 2, 1).put('m', 17, 14, 2, 1);
    m.gear('T', 8, 6).gear('O', 4, 10).gear('J', 15, 13).gear('M', 21, 7);
    m.acts.push({ type: 'light', x: 5, y: 7, label: $t('Light switch'), time: .25 });
    m.chore($t('Let the neighbour\'s cat out'), 13, 10, .8, 3, $t('Off you go, puss.'), $t('The neighbour\'s cat spent the night on your pillow.'));
    m.npcs.push({ cat: 1, x: 13, y: 9 }); m.quip = $t('Whuh... pancake?'); m.tip = $t('It is dark. The light switch is by the bedroom door.'); return m;
  },
  tv() {
    const m = houseMap(); m.start = [18, 12]; m.outfit = 'casual'; m.stuck = $t('Off the couch!'); m.dark = .45; m.night = true;
    m.put('m', 18, 14, 3, 1); m.gear('T', 12, 6).gear('O', 23, 12).gear('J', 4, 15).gear('M', 16, 7);
    m.npcs.push({ look: 'man', x: 16, y: 12, lines: [$t('But who did it?!'), $t('You will miss the end!')] }, { look: 'woman', x: 16, y: 14, wander: 1, lines: [$t('Go! We will pause it!')] });
    m.chore($t('Tell them who did it'), 17, 14, 1, 3, $t('"It was the gardener!" – "NOOO!"'), $t('You never told them how the film ended.'));
    m.quip = $t('It was the gardener anyway.'); m.tip = $t('Someone left your boots outside the front door.'); return m;
  },
  bath() {
    const m = houseMap(); m.start = [12, 5]; m.outfit = 'towel'; m.stuck = $t('Out of the bath!');
    m.put('~', 10, 4, 3, 4).put('~', 11, 9, 2, 1).put('~', 9, 10, 2, 1); m.foamTrail = true;
    m.gear('T', 14, 14).gear('O', 7, 9).gear('J', 7, 4).gear('M', 16, 4);
    m.chore($t('Turn off the tap'), 12, 3, .6, 3, $t('Tap off.'), $t('You left the tap running. You are your own next call.'));
    m.quip = $t('Where is my towel?!'); m.tip = $t('Wet feet! Short taps keep you from sliding.'); return m;
  },
  storm() {
    const m = houseMap(); m.start = [4, 5]; m.outfit = 'pyjama'; m.stuck = $t('Get up!'); m.groggy = 3; m.dark = .1; m.night = true; m.rain = true; m.noPower = true;
    m.put('J', 22, 13).put('T', 24, 10).put('m', 9, 9, 2, 2).put('~', 19, 14, 2, 1).put('T', 24, 6).put('g', 24, 5);
    m.gear('T', 3, 10).gear('O', 20, 4).gear('J', 10, 13).gear('M', 7, 15);
    m.acts.push({ type: 'light', x: 5, y: 6, label: $t('Grab the torch'), time: .4, torch: true });
    m.chore($t('Close the window'), 5, 3, .9, 3, $t('Window shut. Bed stays dry.'), $t('The window was open. Your bed is now a pond.'));
    m.quip = $t('Of course. In THIS weather.'); m.tip = $t('No power, and the front door is jammed by the wind.'); return m;
  },
  birthday() {
    const m = houseMap(); m.start = [19, 14]; m.outfit = 'party'; m.put('.', 17, 11, 1, 3).put('.', 19, 11, 1, 2).put('t', 17, 12, 3, 1).put('m', 15, 14, 2, 1).put('m', 23, 13, 2, 1);
    for (const [x, y] of [[16, 11], [18, 10], [20, 11], [16, 14], [12, 13], [24, 11], [25, 14], [10, 10]]) m.npcs.push({ look: hash2(x, y) < .5 ? 'kid' : 'mia', x, y, wander: 3, lines: [$t('Cake!'), $t('Where are you going?'), $t('Can I drive the truck?'), $t('Again! Again!')] });
    m.npcs.push({ look: 'elsa', x: 18, y: 13, lines: [$t('But you have not blown out the candles!')] });
    m.gear('T', 4, 14).gear('O', 13, 6).gear('J', 20, 7).gear('M', 25, 7);
    m.chore($t('Blow out the candles'), 18, 11, .8, 4, $t('Fffffff! Make a wish.'), $t('The candles burned down into the cake. Waxy.'));
    m.quip = $t('Save me a slice!'); m.tip = $t('A child is wearing your helmet as a hat somewhere in the garden.'); return m;
  },
  bbq() {
    const m = houseMap(); m.start = [24, 7]; m.outfit = 'apron'; m.put('p', 24, 8).put('T', 25, 3); m.put('U', 25, 7).put('t', 24, 10, 1, 2).put('g', 25, 12).put('~', 23, 14, 3, 2);
    for (const [x, y, l] of [[25, 9, 'farmer'], [23, 9, 'woman'], [26, 6, 'man'], [25, 15, 'kid'], [23, 11, 'student']]) m.npcs.push({ look: l, x, y, wander: 1, lines: [$t('Are the sausages done?'), $t('Your apron is on fire. Just kidding.'), $t('Go, go!')] });
    m.gear('T', 12, 14).gear('O', 23, 4).gear('J', 7, 6).gear('M', 18, 7);
    m.chore($t('Hand over the tongs'), 24, 6, .8, 4, $t('Rosa is in charge of the sausages now.'), $t('Nobody watched the sausages. They are charcoal.'));
    m.quip = $t('Somebody take the tongs!'); m.tip = $t('The lawn sprinkler makes the grass slippery.'); return m;
  },
  dinner() {
    const m = new TileMap(62, 19, 'g'); walls(m, 34, 19); m.room(3, 3, 16, 10, ':').room(20, 3, 6, 10, ',').room(3, 14, 7, 2, '.');
    m.put('D', 26, 6).put('D', 19, 8).put('D', 6, 13).put('D', 10, 14).put('W', 10, 2).put('W', 2, 7).put('W', 14, 13).put('J', 19, 4);
    m.put('=', 11, 14, 22, 3).put('=', 27, 1, 6, 16).put('g', 32, 1, 1, 17).put('=', 33, 1, 1, 17); m.put('=', 30, 1, 4, 17);
    for (const [x, y] of [[4, 4], [8, 4], [12, 4], [16, 4], [6, 8], [10, 8], [14, 8], [4, 11], [12, 11]]) { m.put('t', x, y).put('C', x - 1, y).put('C', x + 1, y); }
    m.put('D', 17, 13).put('k', 20, 3, 6, 1).put('o', 22, 3).put('o', 23, 3).put('f', 25, 4).put('t', 22, 7, 2, 1).put('P', 3, 3).put('P', 18, 12).put('S', 4, 14, 2, 1).put('A', 3, 12);
    m.start = [10, 9]; m.outfit = 'smart'; m.night = true; m.dark = .75;
    m.npcs.push({ look: 'hiker', x: 11, y: 9, lines: [$t('Is this about my hair?'), $t('Go! I will order dessert.')] }, { look: 'baker', x: 22, y: 5, wander: 2, lines: [$t('Not through my kitchen!'), $t('Hot soup!')] }, { look: 'man', x: 8, y: 6, wander: 4, lines: [$t('Your bill, sir?'), $t('Mind the soup!')] }, { look: 'woman', x: 14, y: 6, wander: 4, lines: [$t('Careful!'), $t('More bread?')] });
    m.put('V', 28, 11, 3, 1); m.carX = 28; m.cars.push([29.5, 11, C.lime]);
    m.gear('T', 27, 12).gear('J', 30, 12).gear('O', 29, 10).gear('M', 8, 15);
    m.acts.push({ type: 'bike', x: 28, y: 5 });
    m.chore($t('Explain and kiss goodbye'), 12, 9, 1.4, 5, $t('"That was actually very cool."'), $t('You left without a word. You will need flowers. Big ones.'));
    m.chore($t('Pay the bill'), 17, 10, .8, 3, $t('Keep the change!'), $t('You did not pay. The restaurant knows where you work.'));
    m.quip = $t('I can explain. Later!'); m.tip = $t('Your gear is around your car out front. The helmet is in the cloakroom.'); addStation(m, 34); return m;
  },
  cinema() {
    const m = new TileMap(64, 19, 'g'); walls(m, 36, 19); m.room(3, 3, 18, 11, ':').room(22, 3, 8, 11, '.').room(3, 15, 8, 2, '.');
    m.put('A', 5, 3, 14, 1); for (let r = 0; r < 4; r++) { m.put('Q', 5, 5 + r * 2, 13, 1); m.put('s', 5, 6 + r * 2, 13, 1); } m.put('s', 5, 4, 13, 1);
    m.put('D', 21, 5).put('D', 21, 12).put('D', 30, 8).put('J', 2, 12).put('D', 7, 14).put('W', 26, 14).put('D', 11, 15);
    m.put('k', 23, 3, 5, 1).put('f', 28, 3).put('P', 29, 4).put('P', 29, 13).put('$', 23, 7, 2, 1).put('S', 4, 16, 3, 1); m.put('=', 31, 1, 5, 17).put('=', 12, 15, 24, 3);
    m.start = [11, 10]; m.outfit = 'casual'; m.dark = .28; m.night = true; m.stuck = $t('Squeeze out!');
    for (let r = 0; r < 4; r++) for (let i = 0; i < 13; i++) if (hash2(i, r, 4) < .5 && !(r === 2 && Math.abs(i - 6) < 2)) m.npcs.push({ look: RANDOM_LOOKS[Math.floor(hash2(i, r) * 7)], x: 5 + i, y: 5 + r * 2, seat: 1, lines: [$t('Shhh!'), $t('Sit down!'), $t('My popcorn!'), $t('Hey!'), $t('I can\'t see!')] });
    m.npcs.push({ look: 'student', x: 26, y: 6, lines: [$t('Extra butter?')] });
    m.cars.push([33.5, 12, C.lime]); m.put('V', 32, 12, 3, 1);
    m.gear('T', 32, 11).gear('J', 34, 13).gear('O', 28, 12).gear('M', 9, 15); m.acts.push({ type: 'bike', x: 32, y: 6 });
    m.chore($t('Give away your popcorn'), 19, 10, .7, 3, $t('A stranger loves you now.'), $t('You ran off with the popcorn. It is all over the street.'));
    m.quip = $t('Sorry! Sorry! Sorry!'); m.tip = $t('Rows are tight. The short way to the aisle beats the short way to the door.'); addStation(m, 36); return m;
  },
  market() {
    const m = new TileMap(62, 19, 'g'); walls(m, 34, 19); m.room(3, 3, 24, 12, ',');
    for (let i = 0; i < 5; i++) { m.put('S', 6 + i * 4, 5, 1, 7); m.put('K', 7 + i * 4, 5, 1, 7); }
    m.put('S', 3, 3, 18, 1).put('N', 23, 6, 1, 2).put('N', 23, 9, 1, 2).put('N', 23, 12, 1, 2).put('D', 27, 8).put('J', 2, 13).put('D', 10, 15).put('m', 12, 9, 2, 2).put('~', 16, 7, 2, 2).put('I', 20, 13, 1, 1);
    m.put('=', 28, 1, 6, 17).put('=', 4, 16, 30, 2); m.start = [13, 6]; m.outfit = 'shop';
    for (const [x, y, l] of [[9, 8, 'elsa'], [17, 5, 'man'], [21, 8, 'woman'], [5, 9, 'student'], [14, 13, 'kid'], [25, 12, 'worker'], [24, 9, 'farmer']]) m.npcs.push({ look: l, x, y, wander: 3, lines: [$t('There is a queue, you know!'), $t('Oh! An emergency?'), $t('Watch the melons!'), $t('Go go go!')] });
    m.cars.push([30.5, 12, C.lime]); m.put('V', 29, 12, 3, 1); m.gear('T', 29, 11).gear('J', 31, 13).gear('O', 25, 4).gear('M', 4, 13); m.acts.push({ type: 'bike', x: 29, y: 5 });
    m.chore($t('Put the melon back'), 13, 4, .7, 3, $t('The melon rests.'), $t('You stole a melon. In uniform. It was in the paper.'));
    m.quip = $t('The melon must wait.'); m.tip = $t('Someone spilled milk in aisle three.'); addStation(m, 34); return m;
  },
  festival() {
    const m = new TileMap(62, 19, 'g'); walls(m, 34, 19); m.put('=', 1, 1, 33, 17).put('z', 8, 5, 12, 8); m.put('A', 4, 2, 8, 2).put('I', 13, 8, 2, 2);
    for (const [x, y] of [[16, 2], [21, 2], [26, 2], [4, 15], [10, 15], [22, 15], [27, 15]]) m.put('$', x, y, 3, 1); for (const [x, y] of [[2, 6], [2, 11], [22, 6], [22, 12], [30, 3], [30, 16]]) m.put('T', x, y);
    m.put('F', 25, 5, 1, 9).put('=', 25, 9); m.start = [9, 7]; m.outfit = 'costume'; m.night = true; m.dark = .7; m.lanterns = true;
    for (let i = 0; i < 26; i++) { const x = 3 + Math.floor(hash2(i, 1) * 26), y = 4 + Math.floor(hash2(i, 2) * 11); if (!m.solid(x, y)) m.npcs.push({ look: ['man', 'woman', 'kid', 'mia', 'student', 'elsa', 'baker'][i % 7], x, y, wander: 3, lines: [$t('Nice dragon!'), $t('Is that smoke?'), $t('Happy festival!'), $t('Run, dragon, run!')] }); }
    m.gear('T', 24, 14).gear('J', 6, 13).gear('O', 28, 4).gear('M', 17, 4); m.acts.push({ type: 'bike', x: 27, y: 8 });
    m.chore($t('Pass on the dragon head'), 11, 6, .9, 5, $t('Mia is the dragon now. She is thrilled.'), $t('You ran through town as a dragon. Great photos.'));
    m.quip = $t('Make way for the dragon!'); m.tip = $t('Go around the crowd, not through it.'); addStation(m, 34); return m;
  },
};

/* walking distance between two tiles (climbing costs extra); used for par times and tests */
function pathCost(m, from, to, opts = {}) {
  const key = (x, y) => y * m.w + x, D = new Float32Array(m.w * m.h).fill(1e9), q = [[from[0], from[1]]]; D[key(...from)] = 0;
  while (q.length) {
    const [x, y] = q.shift(), d = D[key(x, y)];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, ch = m.at(nx, ny); if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) continue;
      const climb = 'FWJ'.includes(ch) && !opts.noClimb; if (SOLID1.has(ch) && !climb) continue;
      const c = d + (climb ? 14 : ch === 's' || ch === 'm' ? 2 : 1); if (c < D[key(nx, ny)]) { D[key(nx, ny)] = c; q.push([nx, ny]); }
    }
  }
  return to ? D[key(...to)] : D;
}
/* par = shortest route over all gear and the truck, plus dressing and loading time, plus some slack */
function parTime(m) {
  const gear = m.acts.filter(a => a.type === 'gear'), truck = m.rackAt, toTruck = pathCost(m, m.rackAt, null)[(m.truck.ty - 1) * m.w + m.truck.tx + 3], pts = [m.start, ...gear.map(g => [g.x, g.y]), truck], D = pts.map(p => pts.map(() => 0));
  pts.forEach((p, i) => { const f = pathCost(m, p, null); pts.forEach((q, j) => D[i][j] = f[q[1] * m.w + q[0]]); });
  let best = 1e9; const n = gear.length, rec = (at, used, c) => { if (used === (1 << n) - 1) { best = Math.min(best, c + D[at][n + 1]); return; } for (let i = 0; i < n; i++) if (!(used >> i & 1)) rec(i + 1, used | 1 << i, c + D[at][i + 1]); };
  rec(0, 0, 0); return Math.round((best * 16 / 92 + 5 + 3 * toTruck * 16 / 82 + 3) * 1.3 + (m.groggy || 0) + 14);
}
