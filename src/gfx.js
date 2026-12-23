'use strict';
/* Palette (based on the 32-colour "Endesga 32" palette) and every sprite.
   Sprites are drawn from small rectangles, outlined automatically and cached. */
const C = {
  rust: '#be4a2f', orange: '#d77643', sand: '#ead4aa', tan: '#e4a672', brown: '#b86f50', dbrown: '#733e39', bark: '#3e2731',
  wine: '#a22633', red: '#e43b44', flame: '#f77622', amber: '#feae34', yellow: '#fee761', lime: '#63c74d', green: '#3e8948',
  dgreen: '#265c42', teal: '#193c3e', blue: '#124e89', sky: '#0099db', cyan: '#2ce8f5', white: '#ffffff', silver: '#c0cbdc',
  grey: '#8b9bb4', slate: '#5a6988', navy: '#3a4466', dark: '#262b44', black: '#181425', hot: '#ff0044', plum: '#68386c',
  mauve: '#b55088', pink: '#f6757a', skin: '#e8b796', skin2: '#c28569', skin3: '#8a5a44', skin4: '#5b3a31',
};
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false; return [c, x]; };
const R = (c, col, x, y, w = 1, h = 1) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
/* "colour x y w h;..." shorthand */
const drawSpec = (c, spec, ox = 0, oy = 0) => { for (const p of spec.split(';')) { const a = p.trim().split(/\s+/); if (a.length < 5) continue; R(c, C[a[0]] || a[0], +a[1] + ox, +a[2] + oy, +a[3], +a[4]); } };

const spriteCache = new Map();
/* build (or fetch) a sprite. With outline, a dark 1px edge is added around everything drawn */
function sprite(key, w, h, draw, outline = C.black) {
  let s = spriteCache.get(key); if (s) return s;
  const [cv, c] = mkCanvas(w + 2, h + 2);
  c.save(); c.translate(1, 1); draw(c); c.restore();
  if (outline) {
    const im = c.getImageData(0, 0, w + 2, h + 2), d = im.data, W = w + 2, H = h + 2, a = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) a[i] = d[i * 4 + 3] > 40 ? 1 : 0;
    c.fillStyle = outline;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (a[y * W + x]) continue;
      if ((x > 0 && a[y * W + x - 1]) || (x < W - 1 && a[y * W + x + 1]) || (y > 0 && a[(y - 1) * W + x]) || (y < H - 1 && a[(y + 1) * W + x])) c.fillRect(x, y, 1, 1);
    }
  }
  s = { cv, w: w + 2, h: h + 2 }; spriteCache.set(key, s); return s;
}
/* blit a sprite; (x, y) is where its bottom centre goes */
/* only the outline of a picture: shows where something belongs */
const outlines = new Map(); function outline(s, col) {
  const id = col + s.w; let m = outlines.get(s); if (!m) outlines.set(s, m = {}); if (m[id]) return m[id]; const { w, h } = s, [cv, c] = mkCanvas(w, h), D = s.cv.getContext('2d').getImageData(0, 0, w, h).data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && D[(y * w + x) * 4 + 3] > 99;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y) && !(on(x - 1, y) && on(x + 1, y) && on(x, y - 1) && on(x, y + 1))) R(c, col, x, y); return m[id] = { cv, w, h };
}
/* warm bodies in the thermal camera: the same figure, bare skin hottest and cooler towards the outline */
const Heat = {
  on: false, map: new WeakMap(),
  of(s) {
    let h = this.map.get(s); if (h) return h; const { w, h: H } = s, [cv, c] = mkCanvas(w, H), im = s.cv.getContext('2d').getImageData(0, 0, w, H), D = im.data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < H && D[(y * w + x) * 4 + 3] > 99, col = ['#5f187f', '#b73779', '#f8765c', '#fdd35a', '#fff3a8', '#ffffff'].map(hexRGB), out = c.createImageData(w, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) if (on(x, y)) { let d = 1; for (; d < 5; d++) if (!on(x - d, y) || !on(x + d, y) || !on(x, y - d) || !on(x, y + d)) break; const o = (y * w + x) * 4, r = D[o], g = D[o + 1], b = D[o + 2], skin = r > 150 && r - b > 40 && g > 90 && r - g > 24 && r - g < 110, q = col[skin ? 4 + (d > 1) : Math.min(d, 3)]; /* bare skin is warmest, clothes and fur hide some of it */ out.data[o] = q[0]; out.data[o + 1] = q[1]; out.data[o + 2] = q[2]; out.data[o + 3] = 255; }
    c.putImageData(out, 0, 0); h = { cv, w, h: H }; this.map.set(s, h); return h;
  },
};
function blit(c, s, x, y, flip = false, alpha = 1) {
  if (Heat.on) s = Heat.of(s);
  x = Math.round(x - s.w / 2); y = Math.round(y - s.h + 1);
  if (alpha !== 1) c.globalAlpha = alpha;
  if (flip) { c.save(); c.translate(x + s.w, y); c.scale(-1, 1); c.drawImage(s.cv, 0, 0); c.restore(); } else c.drawImage(s.cv, x, y);
  if (alpha !== 1) c.globalAlpha = 1;
}

/* ---------- people ---------- */
const HERO_LOOKS = [
  { id: 'h0', skin: C.skin, hair: C.dbrown, style: 'short' }, { id: 'h1', skin: C.skin3, hair: C.black, style: 'curly' },
  { id: 'h2', skin: C.skin, hair: C.rust, style: 'long' }, { id: 'h3', skin: C.skin2, hair: C.black, style: 'bun' },
  { id: 'h4', skin: C.skin4, hair: C.bark, style: 'long' }, { id: 'h5', skin: C.skin, hair: C.amber, style: 'curly' },
];
const heroLook = extra => Object.assign({}, HERO_LOOKS[Save.data ? Save.data.look % HERO_LOOKS.length : 0], extra);
const OUTFITS = {
  pyjama: { top: '#7bb7e8', pants: '#7bb7e8', shoes: null, dots: C.white }, paint: { top: C.white, pants: C.sky, shoes: C.dbrown, dots: C.mauve },
  casual: { top: C.lime, pants: C.navy, shoes: C.white }, towel: { top: null, pants: C.white, shoes: null }, smart: { top: C.dark, pants: C.dark, shoes: C.black, tie: C.red },
  apron: { top: C.pink, pants: C.slate, shoes: C.dbrown, apron: C.white }, party: { top: C.mauve, pants: C.blue, shoes: C.white, hat: C.yellow },
  shop: { top: C.amber, pants: C.dbrown, shoes: C.white }, costume: { top: C.amber, pants: C.amber, shoes: C.dbrown, hat: C.red, dots: C.red },
};
const GEARC = { coat: '#2f3a5c', coatHi: '#46558a', band: C.yellow, band2: C.silver, helmet: C.red, helmetHi: C.pink, boot: C.black };
const lookKey = l => [l.id || '', l.skin, l.hair, l.style, l.top, l.pants, l.shoes, l.dots, l.tie, l.apron, l.hat, l.gear ? Object.keys(l.gear).filter(k => l.gear[k]).join('') : '', l.scba, l.hazmat, l.small, l.glasses, l.beard].join('|');

/* top-down person, 14x20. dir: 0 down, 1 left, 2 right, 3 up. frame 0..3 */
function topDude(look, dir, frame) {
  return sprite('T' + lookKey(look) + dir + frame, 14, 24, c => {
    c.translate(0, 3);
    const g = look.gear || {}, sm = look.small ? 3 : 0, bob = frame % 2;
    const step = [0, 1, 0, -1][frame], skin = look.skin, top = g.J ? GEARC.coat : look.top || skin, pants = g.T ? GEARC.coat : look.pants, shoe = g.O ? GEARC.boot : look.shoes || skin;
    c.translate(0, sm - (bob ? 1 : 0));
    const leg = (x, lift) => { R(c, pants, x, 14, 3, 5 - lift - sm + (bob ? 1 : 0)); R(c, shoe, x, 18 - lift - sm + (bob ? 1 : 0), 3, 2); if (g.T) R(c, GEARC.band, x, 16 - sm, 3, 1); };
    if (dir === 0 || dir === 3) { leg(4, step > 0 ? 1 : 0); leg(7, step < 0 ? 1 : 0); }
    else { leg(5 + step, step > 0 ? 1 : 0); leg(6 - step, step < 0 ? 1 : 0); }
    const bw = dir === 1 || dir === 2 ? 6 : 8, bx = 7 - bw / 2;
    R(c, top, bx, 9, bw, 6);
    if (look.dots && !g.J) { R(c, look.dots, bx + 1, 10); R(c, look.dots, bx + 4, 12); R(c, look.dots, bx + bw - 2, 10); }
    if (look.tie && !g.J && dir !== 3) { R(c, C.white, 6, 9, 2, 2); R(c, look.tie, 6, 10, 1, 4); }
    if (look.apron && !g.J && dir !== 3) R(c, look.apron, bx + 1, 11, bw - 2, 5);
    if (g.J) { R(c, GEARC.band, bx, 13, bw, 1); R(c, GEARC.coatHi, bx, 9, bw, 1); if (dir === 3) R(c, GEARC.band2, bx + 1, 11, bw - 2, 1); }
    const arm = (x, y) => { R(c, g.J ? GEARC.coatHi : look.top || skin, x, y, 2, 4); R(c, skin, x, y + 4, 2, 1); };
    if (dir === 0 || dir === 3) { arm(1, 9 + step); arm(11, 9 - step); } else arm(6 + (dir === 2 ? step : -step), 10);
    // head
    R(c, skin, 3, 2, 8, 7);
    const h = look.hair;
    if (dir === 0) { R(c, h, 3, 1, 8, 3); R(c, h, 3, 3, 1, 2); R(c, h, 10, 3, 1, 2); R(c, C.black, 5, 5, 1, 2); R(c, C.black, 8, 5, 1, 2); R(c, C.pink, 4, 7); R(c, C.pink, 9, 7); }
    else if (dir === 3) R(c, h, 3, 1, 8, look.style === 'long' ? 8 : 6);
    else { const f = dir === 2; R(c, h, 3, 1, 8, 3); R(c, h, f ? 3 : 8, 3, 3, look.style === 'long' ? 6 : 3); R(c, C.black, f ? 9 : 4, 5, 1, 2); R(c, C.pink, f ? 8 : 5, 7); }
    if (look.style === 'long' && dir === 0) { R(c, h, 2, 3, 1, 6); R(c, h, 11, 3, 1, 6); }
    if (look.style === 'curly') { R(c, h, 2, 1, 1, 4); R(c, h, 11, 1, 1, 4); R(c, h, 4, 0, 6, 1); }
    if (look.style === 'bun') R(c, h, 5, -1, 4, 2);
    if (look.style === 'bald') { R(c, skin, 3, 1, 8, 2); }
    if (look.beard && dir !== 3) R(c, look.beard, 4, 7, 6, 2);
    if (look.glasses && dir === 0) { R(c, C.dark, 4, 5, 6, 1); }
    if (look.hat && !g.M) { R(c, look.hat, 5, -2, 4, 2); R(c, look.hat, 4, 0, 6, 1); }
    if (g.M) { R(c, GEARC.helmet, 2, 0, 10, 4); R(c, GEARC.helmetHi, 4, 0, 4, 1); R(c, C.wine, 2, 3, 10, 1); if (dir === 0) R(c, C.yellow, 6, 1, 2, 2); if (dir === 3) R(c, C.wine, 2, 4, 10, 2); }
  });
}

/* side-view person, feet at bottom centre, facing right. pose: idle run0-3 jump climb0-1 crouch crawl0-1 carry0-3 ko sit wave ram kick kneel0-1 */
function sideDude(look, pose) {
  const low = pose.startsWith('crouch') || pose.startsWith('crawl');
  return sprite('S' + lookKey(look) + pose, 18, 28, c => {
    c.translate(0, 4);
    const g = look.gear || {}, skin = look.skin, hz = look.hazmat;
    const top = hz ? C.yellow : g.J ? GEARC.coat : look.top || skin, pants = hz ? C.amber : g.T ? GEARC.coat : look.pants, shoe = hz ? C.slate : g.O ? GEARC.boot : look.shoes || skin, hi = hz ? '#fff3a0' : g.J ? GEARC.coatHi : look.top || skin;
    const f = +pose.slice(-1) || 0, sm = look.small ? 1 : 0;
    if (pose === 'ko') { R(c, pants, 1, 20, 6, 3); R(c, shoe, 0, 19, 2, 4); R(c, top, 6, 19, 6, 4); R(c, skin, 12, 18, 5, 5); R(c, look.hair, 14, 18, 3, 3); R(c, skin, 7, 22, 4, 1); return; }
    if (sm) { c.translate(3, 7); c.scale(0.7, 0.7); c.imageSmoothingEnabled = false; }
    let bodyY = 9, headY = 2, hx = 6;
    if (low) { bodyY = 14; headY = 9; hx = 9; } if (pose === 'ram') { bodyY = 10; headY = 4; hx = 8; } if (pose === 'kick') hx = 4; const kneel = pose.startsWith('kneel'); if (kneel) { bodyY = 12; headY = 5 + f; hx = 8; }
    const leg = (x, y, h, col) => { R(c, col, x, y, 3, h); R(c, shoe, x, y + h - 2, 4, 2); if (g.T && !hz && h > 4) R(c, GEARC.band, x, y + 2, 3, 1); };
    if (pose.startsWith('run') || pose.startsWith('carry')) {
      const s = [[4, 0, 9, 0], [6, 0, 7, 1], [9, 0, 4, 0], [7, 1, 6, 0]][f]; leg(s[0], 16, 7 - s[1], pants); leg(s[2], 16, 7 - s[3], pants); bodyY -= f % 2;headY -= f % 2;
    } else if (pose === 'jump') { leg(4, 16, 5, pants); leg(9, 15, 5, pants); }
    else if (pose.startsWith('climb')) { leg(6, 16, f ? 7 : 5, pants); leg(9, 16, f ? 5 : 7, pants); }
    else if (low) { R(c, pants, 3, 18, 8, 3); R(c, pants, f ? 4 : 5, 19, 3, 4); R(c, shoe, f ? 1 : 3, 21, 4, 2); R(c, pants, 9, 19, 3, 4); R(c, shoe, 9, 21, 4, 2); }
    else if (kneel) { R(c, pants, 2, 20, 8, 3); R(c, shoe, 0, 20, 3, 3); R(c, pants, 7, 17, 6, 3); leg(10, 18, 5, pants); }
    else if (pose === 'ram') { leg(2, 17, 6, pants); R(c, pants, 4, 16, 6, 3); leg(10, 17, 6, pants); }
    else if (pose === 'kick') { leg(6, 16, 7, pants); R(c, pants, 8, 14, 7, 3); R(c, shoe, 15, 12, 2, 5); }
    else if (pose === 'sit') { R(c, pants, 5, 16, 8, 3); R(c, shoe, 12, 17, 3, 4); }
    else { leg(5, 16, 7, pants); leg(9, 16, 7, pants); }
    if (look.scba && !low) { R(c, C.amber, 2, bodyY + 1, 3, 7); R(c, C.slate, 2, bodyY, 3, 1); } else if (look.scba) R(c, C.amber, 3, bodyY - 1, 6, 2);
    if (low) { R(c, top, 4, bodyY, 9, 5); if (g.J && !hz) R(c, GEARC.band, 7, bodyY, 1, 5); R(c, hi, 11, bodyY + 3, 2, 5); R(c, skin, 11, 22, 3, 1); }
    else {
      if (pose === 'ram') R(c, top, 8, bodyY, 7, 6); R(c, top, 5, bodyY, 8, 8); if (g.J && !hz) { R(c, GEARC.band, 5, bodyY + 5, 8, 1); R(c, GEARC.band2, 5, bodyY + 6, 8, 1); }
      if (look.dots && !g.J && !hz) { R(c, look.dots, 6, bodyY + 1); R(c, look.dots, 10, bodyY + 3); R(c, look.dots, 7, bodyY + 5); }
      if (look.apron && !g.J) R(c, look.apron, 9, bodyY + 2, 4, 8);
      if (look.tie && !g.J) { R(c, C.white, 11, bodyY, 2, 3); R(c, look.tie, 12, bodyY + 1, 1, 4); }
      if (pose.startsWith('climb')) { R(c, hi, 11, bodyY - (f ? 3 : 0), 3, 5); R(c, skin, 12, bodyY - (f ? 4 : 1), 2, 2); }
      else if (pose.startsWith('carry') || pose === 'spray') { R(c, hi, 8, bodyY + 2, 7, 3); R(c, skin, 15, bodyY + 2, 2, 3); }
      else if (pose === 'ram') { R(c, hi, 11, bodyY + 1, 5, 4); R(c, hi, 9, bodyY + 4, 4, 2); R(c, skin, 8, bodyY + 4, 2, 2); } // shoulder first
      else if (kneel) { R(c, hi, 9, bodyY + 2, 5, 3); R(c, hi, 12, bodyY + 3 + f * 2, 3, 2); R(c, skin, 15, bodyY + 3 + f * 2, 2, 2); R(c, skin, 14 + f, bodyY + 7 - f * 3, 2, 2); } // both hands at work
      else if (pose === 'kick') { R(c, hi, 4, bodyY + 1, 3, 5); R(c, skin, 3, bodyY + 5, 2, 2); }
      else if (pose === 'wave') { R(c, hi, 11, bodyY - 5, 3, 7); R(c, skin, 11, bodyY - 7, 3, 2); }
      else if (pose.startsWith('run')) { R(c, hi, [10, 8, 5, 8][f], bodyY + 1, 3, 5); R(c, skin, [11, 8, 5, 8][f], bodyY + 6, 2, 2); }
      else { R(c, hi, 7, bodyY + 1, 3, 6); R(c, skin, 7, bodyY + 7, 3, 1); }
    }
    // head
    R(c, skin, hx, headY, 7, 7); R(c, C.black, hx + 5, headY + 3, 1, 2); R(c, C.pink, hx + 4, headY + 5);
    R(c, look.hair, hx - 1, headY - 1, 7, 3); R(c, look.hair, hx - 1, headY, 2, look.style === 'long' ? 9 : 5);
    if (look.style === 'curly') { R(c, look.hair, hx - 2, headY - 1, 3, 5); R(c, look.hair, hx, headY - 2, 5, 2); }
    if (look.style === 'bun') R(c, look.hair, hx - 3, headY - 1, 3, 3);
    if (look.style === 'bald') R(c, skin, hx, headY - 1, 6, 3);
    if (look.beard) R(c, look.beard, hx + 3, headY + 5, 4, 3);
    if (look.glasses) { R(c, C.dark, hx + 3, headY + 3, 4, 1); R(c, C.cyan, hx + 5, headY + 4, 1, 1); }
    if (look.hat && !g.M) { R(c, look.hat, hx + 1, headY - 4, 4, 3); R(c, look.hat, hx - 1, headY - 2, 8, 1); }
    if (hz) { R(c, C.yellow, hx - 2, headY - 2, 9, 10); R(c, C.dark, hx + 3, headY + 1, 5, 4); R(c, C.cyan, hx + 4, headY + 2, 3, 1); }
    else if (g.M) { R(c, GEARC.helmet, hx - 1, headY - 2, 8, 4); R(c, GEARC.helmetHi, hx + 1, headY - 2, 4, 1); R(c, C.wine, hx - 2, headY + 1, 10, 1); R(c, C.wine, hx - 2, headY + 2, 2, 4); R(c, C.yellow, hx + 5, headY - 1, 2, 2); }
    if (look.scba && !hz) { R(c, C.dark, hx + 3, headY + 2, 5, 5); R(c, C.cyan, hx + 4, headY + 3, 3, 2); }
  });
}
const CAST = {
  hilda: { id: 'hilda', skin: C.skin, hair: C.silver, style: 'bun', top: GEARC.coat, pants: GEARC.coat, shoes: C.black, gear: { J: 1, T: 1, O: 1 } },
  theo: { id: 'theo', skin: C.skin3, hair: C.black, style: 'curly', top: GEARC.coat, pants: GEARC.coat, shoes: C.black, gear: { J: 1, T: 1, O: 1, M: 1 } },
  juno: { id: 'juno', skin: C.skin2, hair: C.plum, style: 'long', top: C.sky, pants: C.navy, shoes: C.white, glasses: 1 },
  mayor: { id: 'mayor', skin: C.skin, hair: C.grey, style: 'bald', top: C.plum, pants: C.dark, shoes: C.black, tie: C.amber, beard: C.silver },
  fritz: { id: 'fritz', skin: C.skin, hair: C.amber, style: 'curly', top: C.lime, pants: C.dbrown, shoes: C.black, glasses: 1, apron: C.sand },
  elsa: { id: 'elsa', skin: C.skin, hair: C.white, style: 'bun', top: C.mauve, pants: C.plum, shoes: C.dbrown, glasses: 1 },
  mia: { id: 'mia', skin: C.skin2, hair: C.bark, style: 'long', top: C.yellow, pants: C.red, shoes: C.white, small: 1 },
  baker: { id: 'baker', skin: C.skin4, hair: C.black, style: 'short', top: C.white, pants: C.slate, shoes: C.black, apron: C.sand, hat: C.white },
  farmer: { id: 'farmer', skin: C.skin2, hair: C.rust, style: 'short', top: C.red, pants: C.blue, shoes: C.dbrown, hat: C.amber, beard: C.rust },
  man: { id: 'man', skin: C.skin2, hair: C.black, style: 'short', top: C.sky, pants: C.slate, shoes: C.black },
  woman: { id: 'woman', skin: C.skin3, hair: C.bark, style: 'long', top: C.pink, pants: C.navy, shoes: C.white },
  student: { id: 'student', skin: C.skin, hair: C.sky, style: 'curly', top: C.dark, pants: C.slate, shoes: C.red },
  worker: { id: 'worker', skin: C.skin3, hair: C.black, style: 'short', top: C.flame, pants: C.navy, shoes: C.dbrown, hat: C.yellow },
  kid: { id: 'kid', skin: C.skin, hair: C.amber, style: 'short', top: C.lime, pants: C.blue, shoes: C.red, small: 1 },
  hiker: { id: 'hiker', skin: C.skin, hair: C.dbrown, style: 'long', top: C.green, pants: C.tan, shoes: C.dbrown },
};
const RANDOM_LOOKS = ['man', 'woman', 'student', 'worker', 'hiker', 'baker', 'elsa'];

/* ---------- animals ---------- */
const catSprite = pose => sprite('cat' + pose, 16, 12, c => {
  const o = C.flame, d = C.rust;
  if (pose === 'sit') { R(c, o, 4, 5, 6, 7); R(c, o, 7, 1, 7, 6); R(c, o, 7, 0, 2, 2); R(c, o, 12, 0, 2, 2); R(c, d, 5, 6, 1, 4); R(c, d, 9, 1, 1, 2); R(c, C.white, 9, 7, 2, 4); R(c, C.lime, 9, 3, 1, 1); R(c, C.lime, 12, 3, 1, 1); R(c, C.pink, 11, 4); R(c, o, 1, 10, 4, 2); R(c, C.white, 1, 10, 1, 2); }
  else if (pose === 'scared') { R(c, o, 2, 4, 9, 5); R(c, o, 3, 3, 6, 1); R(c, o, 10, 2, 5, 5); R(c, o, 10, 0, 1, 2); R(c, o, 14, 0, 1, 2); R(c, d, 4, 3, 1, 4); R(c, d, 7, 3, 1, 4); R(c, o, 2, 9, 1, 3); R(c, o, 5, 9, 1, 3); R(c, o, 8, 9, 1, 3); R(c, o, 10, 9, 1, 3); R(c, o, 0, 0, 2, 6); R(c, C.yellow, 11, 3, 1, 2); R(c, C.yellow, 13, 3, 1, 2); R(c, C.hot, 12, 5, 2, 1); }
  else { const f = pose === 'walk1' ? 1 : 0; R(c, o, 2, 4, 9, 4); R(c, o, 10, 1, 5, 5); R(c, o, 10, 0, 1, 1); R(c, o, 14, 0, 1, 1); R(c, d, 4, 4, 1, 3); R(c, d, 7, 4, 1, 3); R(c, o, 2 + f, 8, 2, 4); R(c, o, 5 - f, 8, 2, 4); R(c, o, 8 + f, 8, 2, 4); R(c, o, 0, 1, 2, 4); R(c, C.lime, 13, 3); R(c, C.white, 9, 6, 2, 2); }
});
const drawAnimal = (c, kind, f) => {
  if (kind === 'goat') { R(c, C.white, 3, 5, 12, 6); R(c, C.white, 14, 1, 5, 6); R(c, C.tan, 15, -0, 1, 2); R(c, C.tan, 18, 0, 1, 2); R(c, C.black, 17, 3); R(c, C.silver, 16, 7, 2, 3); R(c, C.silver, 3 + f, 11, 2, 5); R(c, C.silver, 7 - f, 11, 2, 5); R(c, C.silver, 12 + f, 11, 2, 5); }
  if (kind === 'pig') { R(c, C.pink, 2, 5, 14, 8); R(c, C.pink, 14, 4, 6, 6); R(c, C.mauve, 19, 7, 2, 2); R(c, C.black, 17, 6); R(c, C.mauve, 15, 3, 2, 2); R(c, C.mauve, 3 + f, 13, 2, 3); R(c, C.mauve, 12 - f, 13, 2, 3); R(c, C.mauve, 1, 6, 1, 2); R(c, C.yellow, 13, 9, 1, 2); }
  if (kind === 'dog') { R(c, C.brown, 3, 6, 11, 5); R(c, C.brown, 13, 2, 6, 5); R(c, C.dbrown, 12, 3, 2, 5); R(c, C.black, 17, 4); R(c, C.black, 19, 5, 1, 1); R(c, C.brown, 4 + f, 11, 2, 5); R(c, C.brown, 11 - f, 11, 2, 5); R(c, C.brown, 1, 3 + f, 2, 4); R(c, C.red, 12, 7, 3, 1); }
  if (kind === 'guinea') { R(c, C.white, 6, 11, 10, 5); R(c, C.brown, 6, 11, 4, 4); R(c, C.brown, 13, 11, 3, 2); R(c, C.black, 14, 12); }
  if (kind === 'parrot') { R(c, C.lime, 8, 4, 5, 8); R(c, C.red, 8, 2, 5, 4); R(c, C.amber, 13, 4, 2, 2); R(c, C.black, 11, 4); R(c, C.sky, 7, 7, 3, 7); R(c, C.dbrown, 9, 12, 1, 2); }
  if (kind === 'duck') { R(c, C.yellow, 5, 9, 8, 5); R(c, C.yellow, 11, 5, 5, 5); R(c, C.flame, 16, 8, 2, 1); R(c, C.black, 14, 6); R(c, C.flame, 7 + f, 14, 2, 2); }
};
const animal = (kind, f = 0) => sprite('an' + kind + f, 22, 16, c => drawAnimal(c, kind, f));
/* the parrot in the air: wings up, level, down, level */
const parrotFly = f => sprite('anfly' + f, 22, 18, c => {
  R(c, C.sky, 1, 9, 5, 1); R(c, C.sky, 2, 10, 5, 2); R(c, C.lime, 6, 8, 8, 4); R(c, C.lime, 7, 12, 5, 1); R(c, C.red, 13, 6, 5, 4); R(c, C.amber, 18, 7, 2, 2); R(c, C.amber, 18, 9, 1, 1); R(c, C.black, 16, 7);
  if (f === 0) { R(c, C.lime, 8, 5, 4, 3); R(c, C.lime, 7, 2, 4, 3); R(c, C.sky, 5, 0, 4, 3); } else if (f === 2) { R(c, C.lime, 8, 11, 4, 3); R(c, C.lime, 7, 13, 4, 2); R(c, C.sky, 5, 15, 4, 2); } else { R(c, C.sky, 6, 9, 5, 2); R(c, C.yellow, 9, 9, 3, 1); }
});
/* the same animal with its head down at the food */
const animalEats = (kind, f = 0) => kind === 'cat' ? sprite('catE' + f, 16, 12, c => { const o = C.flame, d = C.rust; R(c, o, 2, 4, 9, 4); R(c, o, 10, 6 + f, 5, 5); R(c, o, 10, 5 + f, 1, 1); R(c, o, 14, 5 + f, 1, 1); R(c, d, 4, 4, 1, 3); R(c, d, 7, 4, 1, 3); for (const x of [2, 5, 8]) R(c, o, x, 8, 2, 4); R(c, o, 0, 0, 2, 5); R(c, C.lime, 13, 8 + f); })
  : sprite('ane' + kind + f, 22, 16, c => { const [t, q] = mkCanvas(22, 16), hx = { goat: 14, pig: 14, dog: 12, guinea: 13, parrot: 8, duck: 11 }[kind], down = { goat: 6, pig: 3, dog: 7, guinea: 0, parrot: 4, duck: 5 }[kind] + f; drawAnimal(q, kind, 0); c.drawImage(t, 0, 0, hx, 16, 0, 0, hx, 16); c.drawImage(t, hx, 0, 22 - hx, 16, hx, down, 22 - hx, 16); });

/* ---------- vehicles ---------- */
const truckSide = (open, lightF) => sprite('truckS' + open + lightF, 104, 46, c => {
  R(c, C.red, 0, 8, 72, 28); R(c, C.red, 72, 10, 28, 26); R(c, C.pink, 0, 8, 72, 2); R(c, C.pink, 74, 10, 24, 1);
  R(c, C.white, 0, 24, 100, 4); R(c, C.yellow, 0, 28, 100, 2); R(c, C.wine, 0, 33, 100, 3);
  for (let i = 0; i < 3; i++) { const x = 4 + i * 22; R(c, open ? C.black : C.silver, x, 12, 19, 18); if (open) { R(c, C.grey, x + 1, 20, 17, 1); R(c, C.amber, x + 3, 14, 4, 6); R(c, C.sky, x + 9, 15, 5, 5); R(c, C.lime, x + 2, 23, 6, 5); R(c, C.yellow, x + 11, 22, 4, 6); } else { for (let y = 14; y < 29; y += 3) R(c, C.grey, x, y, 19, 1); R(c, C.slate, x + 7, 28, 5, 1); } }
  R(c, C.dark, 78, 13, 12, 9); R(c, C.dark, 92, 13, 6, 10); R(c, C.cyan, 79, 14, 10, 7); R(c, C.white, 81, 14, 2, 5); R(c, C.cyan, 93, 14, 5, 8); R(c, C.silver, 88, 25, 4, 1); R(c, C.wine, 90, 11, 1, 22);
  // roof ladder + lights
  R(c, C.silver, 2, 3, 66, 1); R(c, C.silver, 2, 6, 66, 1); for (let x = 4; x < 68; x += 5) R(c, C.grey, x, 3, 1, 4);
  R(c, C.dark, 78, 7, 14, 3); R(c, lightF === 1 ? C.cyan : C.blue, 79, 6, 5, 3); R(c, lightF === 2 ? C.cyan : C.blue, 86, 6, 5, 3); R(c, lightF === 1 ? C.cyan : C.blue, 0, 5, 3, 3);
  R(c, C.yellow, 98, 29, 2, 3); R(c, C.slate, 96, 34, 6, 3); R(c, C.black, 4, 34, 90, 3);
  for (const x of [12, 30, 78]) { R(c, C.black, x, 32, 14, 12); R(c, C.black, x + 1, 31, 12, 14); R(c, C.dark, x + 2, 33, 10, 10); R(c, C.silver, x + 4, 35, 6, 6); R(c, C.slate, x + 6, 37, 2, 2); }
});
const carSide = (col, state = '') => sprite('carS' + col + state, 50, 24, c => {
  const hi = C.white;
  R(c, col, 1, 9, 48, 9); R(c, col, 10, 2, 26, 8); R(c, hi, 12, 2, 20, 1); R(c, C.dark, 12, 4, 10, 6); R(c, C.dark, 24, 4, 10, 6); R(c, state === 'broken' ? C.slate : C.cyan, 13, 5, 8, 4); R(c, state === 'broken' ? C.slate : C.cyan, 25, 5, 8, 4);
  R(c, C.yellow, 47, 11, 2, 3); R(c, C.wine, 1, 11, 2, 3); R(c, C.slate, 0, 16, 50, 2); R(c, C.silver, 21, 12, 3, 1);
  if (state === 'broken') { R(c, C.black, 40, 8, 6, 3); R(c, C.white, 14, 5, 1, 3); R(c, C.white, 16, 6, 3, 1); R(c, C.white, 28, 5, 1, 4); R(c, C.black, 22, 10, 1, 7); R(c, C.slate, 36, 9, 8, 2); R(c, C.dark, 38, 12, 8, 1); }
  if (state === 'open') { R(c, C.black, 23, 4, 12, 13); R(c, C.dbrown, 25, 10, 6, 6); }
  for (const x of [7, 34]) { R(c, C.black, x, 14, 10, 9); R(c, C.silver, x + 3, 17, 4, 3); }
});
const ambulance = f => sprite('amb' + f, 72, 36, c => {
  R(c, C.white, 0, 4, 50, 24); R(c, C.white, 50, 9, 18, 19); R(c, C.red, 0, 17, 68, 4); R(c, C.red, 20, 8, 3, 8); R(c, C.red, 17, 11, 9, 2); R(c, C.dark, 53, 11, 11, 7); R(c, C.cyan, 54, 12, 9, 5); R(c, f ? C.cyan : C.blue, 44, 2, 6, 2); R(c, C.slate, 0, 27, 70, 2); R(c, C.yellow, 67, 21, 2, 3);
  for (const x of [8, 50]) { R(c, C.black, x, 24, 11, 11); R(c, C.silver, x + 4, 28, 3, 3); }
});

/* "sprite stacking": vehicles seen from above are built from horizontal slices */
const stackCache = new Map();
function vehicleStack(kind, col) {
  const key = kind + col; let s = stackCache.get(key); if (s) return s;
  const L = [], mk = (w, h, f) => { const [cv, c] = mkCanvas(w, h); f(c); L.push(cv); return cv; };
  if (kind === 'truck') {
    const w = 20, h = 46;
    mk(w, h, c => { R(c, C.black, 1, 5, 18, 8); R(c, C.black, 1, 30, 18, 11); });
    mk(w, h, c => { R(c, C.black, 1, 5, 18, 8); R(c, C.black, 1, 30, 18, 11); R(c, C.dark, 3, 1, 14, 44); });
    for (let i = 0; i < 9; i++) mk(w, h, c => {
      const col2 = i === 3 ? C.white : i === 4 ? C.yellow : i < 2 ? C.wine : C.red;
      R(c, col2, 1, 0, 18, 45); if (i > 4 && i < 8) { R(c, C.dark, 2, 0, 16, 3); R(c, C.cyan, 3, 0, 14, 1); R(c, C.dark, 1, 5, 1, 5); R(c, C.dark, 18, 5, 1, 5); }
      if (i > 1 && i < 7) { R(c, C.silver, 1, 15, 1, 26); R(c, C.silver, 18, 15, 1, 26); } if (i === 1) { R(c, C.yellow, 2, 0, 3, 1); R(c, C.yellow, 15, 0, 3, 1); R(c, C.hot, 2, 44, 3, 1); R(c, C.hot, 15, 44, 3, 1); }
      if (i === 8) { R(c, C.red, 1, 1, 18, 44); R(c, C.pink, 2, 2, 16, 1); R(c, C.wine, 1, 13, 18, 1); }
    });
    mk(w, h, c => { R(c, C.red, 2, 2, 16, 42); R(c, C.dark, 2, 5, 16, 3); R(c, C.silver, 6, 15, 1, 28); R(c, C.silver, 13, 15, 1, 28); for (let y = 16; y < 43; y += 4) R(c, C.silver, 6, y, 8, 1); });
    mk(w, h, c => { R(c, C.dark, 3, 5, 14, 3); R(c, C.silver, 6, 15, 1, 28); R(c, C.silver, 13, 15, 1, 28); for (let y = 16; y < 43; y += 4) R(c, C.silver, 6, y, 8, 1); });
  } else {
    const van = kind === 'van', w = 14, h = van ? 30 : 26;
    mk(w, h, c => { R(c, C.black, 0, 4, 14, 5); R(c, C.black, 0, h - 9, 14, 5); });
    for (let i = 0; i < 4; i++) mk(w, h, c => { R(c, i === 0 ? C.dark : col, 1, 0, 12, h); if (i === 2) { R(c, C.yellow, 1, 0, 3, 1); R(c, C.yellow, 10, 0, 3, 1); R(c, C.hot, 1, h - 1, 3, 1); R(c, C.hot, 10, h - 1, 3, 1); } if (i === 3) { R(c, 'rgba(255,255,255,.25)', 2, 1, 10, 4); } });
    const a = van ? 3 : 7, b = van ? h - 1 : h - 4;
    for (let i = 0; i < (van ? 5 : 3); i++) mk(w, h, c => { R(c, C.dark, 2, a, 10, b - a); R(c, C.cyan, 3, a, 8, 1); if (van && i > 0) R(c, col, 2, a + 3, 10, b - a - 3); });
    mk(w, h, c => { R(c, col, 2, a + 1, 10, b - a - 2); R(c, 'rgba(255,255,255,.35)', 3, a + 2, 8, 2); });
  }
  s = L; stackCache.set(key, s); return s;
}
/* angle 0 = facing up */
function drawStack(c, layers, x, y, ang) {
  const w = layers[0].width, h = layers[0].height;
  c.save(); c.translate(Math.round(x) + 3, Math.round(y) + 4); c.rotate(ang); c.globalAlpha = .3; R(c, C.black, -w / 2, -h / 2, w, h); c.restore();
  for (let i = 0; i < layers.length; i++) { c.save(); c.translate(Math.round(x), Math.round(y) - i); c.rotate(ang); c.drawImage(layers[i], -w / 2, -h / 2); c.restore(); }
}

/* ---------- 16x16 item icons ---------- */
const ICONS = {
  ladder: 'amber 4 0 2 16;amber 10 0 2 16;tan 6 2 4 1;tan 6 5 4 1;tan 6 8 4 1;tan 6 11 4 1;tan 6 14 4 1',
  hose: 'sand 3 3 10 2;sand 3 11 10 2;sand 2 4 2 8;sand 12 4 2 8;tan 5 6 6 1;tan 5 9 6 1;tan 5 6 1 4;tan 10 6 1 4;red 12 12 3 3;silver 14 13 2 1',
  hydrant: 'red 5 3 6 10;pink 5 3 2 8;wine 4 13 8 2;red 3 6 10 3;silver 2 6 2 3;silver 12 6 2 3;amber 6 1 4 2;wine 5 5 6 1',
  foam: 'red 5 5 6 10;pink 6 6 1 7;black 6 2 4 3;slate 9 1 4 2;slate 12 2 2 5;white 6 9 4 3',
  co2: 'dark 5 5 6 10;slate 6 6 1 7;black 6 2 4 3;slate 9 1 4 2;black 12 3 2 7;black 11 9 4 3;cyan 6 9 4 2',
  blanket: 'red 2 4 12 9;pink 3 5 10 1;wine 2 11 12 2;white 6 7 4 1;silver 3 13 1 2;silver 12 13 1 2',
  axe: 'dbrown 7 4 2 12;brown 7 5 1 10;silver 3 1 6 5;white 3 1 1 5;red 9 2 4 3;red 12 3 2 1',
  spreader: 'amber 6 8 5 7;yellow 7 9 1 5;black 5 14 7 2;silver 3 0 2 6;silver 11 0 2 6;grey 4 5 3 3;grey 9 5 3 3;silver 4 3 2 2;silver 10 3 2 2',
  saw: 'flame 1 7 7 6;amber 2 8 3 2;black 2 5 5 2;silver 8 8 8 4;grey 8 7 7 1;grey 9 12 6 1;black 3 13 3 1',
  pump: 'sky 3 5 10 7;cyan 4 6 5 1;dark 2 12 12 2;silver 12 6 3 2;black 5 2 6 3;slate 1 7 2 3;yellow 9 8 2 2',
  fan: 'dark 2 1 12 12;silver 3 2 10 10;dark 7 2 2 10;dark 3 6 10 2;amber 7 6 2 2;flame 3 13 10 2;grey 4 3 2 2;grey 10 9 2 2',
  scba: 'amber 5 3 6 11;yellow 6 4 1 8;slate 6 1 4 2;dark 4 6 8 1;dark 4 11 8 1;dark 2 9 3 5;cyan 2 10 2 2',
  cushion: 'flame 1 8 14 6;amber 1 8 14 2;yellow 2 9 4 1;rust 1 13 14 1;white 6 10 4 1;white 7 9 2 3;slate 14 10 2 3',
  absorb: 'sand 4 4 9 11;white 5 5 2 8;brown 4 2 9 2;green 7 8 4 3;tan 2 14 13 1;tan 1 15 14 1',
  evac: 'amber 0 10 16 1;white 2 6 10 4;skin 12 5 3 4;dbrown 13 4 2 2;red 5 6 2 4;dark 2 11 1 4;dark 13 11 1 4',
  medkit: 'white 2 5 12 9;silver 2 12 12 2;red 7 6 2 6;red 5 8 6 2;dark 6 3 4 2',
  treats: 'amber 4 3 8 11;yellow 5 5 1 8;red 4 3 8 2;dbrown 6 10 4 3;dbrown 5 8 1 2;dbrown 7 7 1 2;dbrown 9 7 1 2;dbrown 10 9 1 2',
  hazmat: 'yellow 4 2 8 13;amber 4 13 8 2;dark 5 4 6 4;cyan 6 5 4 1;yellow 2 8 2 5;yellow 12 8 2 5;slate 5 15 2 1;slate 9 15 2 1',
  thermal: 'dark 2 4 9 8;slate 3 5 7 6;hot 5 7 3 3;yellow 6 8 1 1;black 11 6 4 4;dark 4 12 4 3',
  cones: 'flame 6 1 3 3;white 5 4 5 2;flame 4 6 7 3;white 4 9 7 2;flame 3 11 9 2;rust 1 13 13 2',
  monitor: 'red 5 5 6 4;pink 6 5 4 1;silver 10 2 6 3;grey 10 4 6 1;slate 7 9 2 3;dark 3 12 2 4;dark 11 12 2 4;dark 6 12 4 2',
  boots: 'black 3 2 5 10;dark 4 3 1 8;yellow 3 4 5 1;black 3 11 9 4;slate 3 14 9 1;yellow 10 11 2 2',
  trousers: '#2f3a5c 3 1 10 5;#2f3a5c 3 6 4 9;#2f3a5c 9 6 4 9;yellow 3 10 4 1;yellow 9 10 4 1;red 4 1 1 4;red 11 1 1 4',
  jacket: '#2f3a5c 3 2 10 12;#46558a 1 3 3 8;#46558a 12 3 3 8;yellow 3 8 10 1;silver 3 9 10 1;yellow 1 8 3 1;yellow 12 8 3 1;silver 7 2 1 12',
  helmet: 'red 3 3 10 7;pink 4 3 5 1;wine 1 9 14 2;yellow 9 5 3 3;wine 1 11 3 3',
  cookie: 'orange 3 2 10 12;orange 2 4 12 8;tan 4 3 7 2;dbrown 5 6 2 2;dbrown 9 5 2 2;dbrown 8 10 2 2;dbrown 4 10 1 1;dbrown 11 9 1 1',
  coin: 'amber 3 2 10 12;amber 2 4 12 8;yellow 4 3 8 2;yellow 3 5 1 6;flame 7 5 2 6;flame 6 5 4 1;flame 6 10 4 1',
  star: 'yellow 7 1 2 3;yellow 6 3 4 3;yellow 1 5 14 3;yellow 3 8 10 2;yellow 3 10 4 3;yellow 9 10 4 3;amber 2 13 3 1;amber 11 13 3 1;white 7 3 1 3',
  lantern: 'dark 7 0 2 2;amber 5 2 6 1;flame 3 3 10 9;amber 5 3 2 9;yellow 7 5 2 5;amber 9 3 2 9;amber 5 12 6 1;red 7 13 2 3',
  wrench: 'silver 2 1 3 4;silver 6 1 3 4;silver 3 4 5 3;grey 5 6 3 8;silver 4 13 5 2',
};
const icon = name => sprite('ic' + name, 16, 16, c => drawSpec(c, ICONS[name] || 'hot 2 2 12 12'));
const iconURLs = {};
const iconURL = name => iconURLs[name] || (iconURLs[name] = icon(name).cv.toDataURL());

/* ---------- 40x40 dialogue portraits ---------- */
function portrait(who, mood = 'ok') {
  if (who === 'biscuit') return sprite('pf-biscuit', 40, 40, c => { R(c, C.sky, 0, 0, 40, 40); R(c, C.cyan, 0, 28, 40, 12); drawSpec(c, 'flame 8 12 24 20;flame 8 6 6 8;flame 26 6 6 8;pink 10 9 3 4;pink 27 9 3 4;rust 18 12 4 6;rust 8 20 4 2;rust 28 20 4 2;white 14 24 12 7;lime 12 18 5 5;lime 23 18 5 5;black 14 18 2 5;black 25 18 2 5;pink 18 24 4 2;black 19 27 2 2;flame 10 32 20 8;white 16 32 8 8;red 10 31 20 2;amber 18 32 4 4'); }, null);
  const l = who === 'you' ? heroLook({ gear: { J: 1 } }) : CAST[who], g = l.gear || {};
  return sprite('pf' + who + mood + (who === 'you' ? l.id : ''), 40, 40, c => {
    const bg = { hilda: C.blue, theo: C.dgreen, juno: C.plum, mayor: C.sand, fritz: C.amber, elsa: C.pink, mia: C.sky, baker: C.brown, farmer: C.green, you: C.sky }[who] || C.slate;
    R(c, bg, 0, 0, 40, 40); c.globalAlpha = .16; for (let y = 0; y < 40; y += 4) for (let x = (y / 4 % 2) * 4; x < 40; x += 8) R(c, C.white, x, y, 4, 4); c.globalAlpha = 1;
    const top = g.J ? GEARC.coat : l.top;
    if (l.style === 'long') R(c, l.hair, 8, 10, 24, 25);
    R(c, C.black, 5, 31, 30, 9); R(c, top, 6, 32, 28, 8); R(c, l.skin, 16, 28, 8, 6); if (g.J) { R(c, C.yellow, 6, 37, 28, 2); R(c, GEARC.coatHi, 6, 32, 28, 1); R(c, C.silver, 19, 34, 2, 6); }
    if (l.apron) R(c, l.apron, 13, 34, 14, 6); if (l.tie) { R(c, C.white, 16, 33, 8, 4); R(c, l.tie, 18, 34, 4, 6); }
    R(c, C.black, 9, 9, 22, 21); R(c, l.skin, 10, 9, 20, 20); R(c, l.skin, 8, 17, 3, 5); R(c, l.skin, 29, 17, 3, 5);
    // hair
    if (l.style !== 'bald') { R(c, l.hair, 9, 5, 22, 8); R(c, l.hair, 8, 8, 4, 10); R(c, l.hair, 28, 8, 4, 10); } else { R(c, l.skin, 11, 6, 18, 6); R(c, l.hair, 8, 13, 3, 6); R(c, l.hair, 29, 13, 3, 6); }
    if (l.style === 'curly') for (const [x, y] of [[7, 5], [12, 2], [18, 1], [24, 2], [29, 5], [6, 10], [30, 10]]) R(c, l.hair, x, y, 6, 6);
    if (l.style === 'bun') R(c, l.hair, 15, 0, 10, 6);
    if (g.M) { R(c, C.red, 8, 2, 24, 9); R(c, C.pink, 12, 3, 10, 2); R(c, C.wine, 5, 10, 30, 3); R(c, C.yellow, 17, 4, 6, 6); }
    else if (l.hat) { R(c, l.hat, 11, 0, 18, 6); R(c, l.hat, 7, 5, 26, 3); }
    // face
    const ey = 18; R(c, C.white, 13, ey, 5, 4); R(c, C.white, 22, ey, 5, 4); R(c, C.black, 15, ey, 2, 4); R(c, C.black, 23, ey, 2, 4);
    if (mood === 'happy') { R(c, l.skin, 13, ey + 2, 5, 2); R(c, l.skin, 22, ey + 2, 5, 2); }
    if (mood === 'worry') { R(c, C.bark, 13, ey - 3, 2, 1); R(c, C.bark, 15, ey - 4, 3, 1); R(c, C.bark, 25, ey - 3, 2, 1); R(c, C.bark, 22, ey - 4, 3, 1); } else { R(c, C.bark, 13, ey - 3, 5, 1); R(c, C.bark, 22, ey - 3, 5, 1); }
    R(c, C.pink, 11, 23, 3, 2); R(c, C.pink, 26, 23, 3, 2); c.globalAlpha = .25; R(c, C.black, 19, 21, 2, 3); c.globalAlpha = 1;
    if (l.beard) { R(c, l.beard, 11, 24, 18, 6); R(c, l.beard, 14, 30, 12, 2); }
    if (mood === 'worry') R(c, C.dbrown, 17, 26, 6, 2); else if (mood === 'happy') { R(c, C.dbrown, 15, 25, 10, 3); R(c, C.white, 16, 25, 8, 1); } else R(c, C.dbrown, 16, 26, 8, 1);
    if (l.glasses) { for (const x of [12, 21]) { R(c, C.dark, x, ey - 1, 7, 1); R(c, C.dark, x, ey + 4, 7, 1); R(c, C.dark, x, ey, 1, 4); R(c, C.dark, x + 6, ey, 1, 4); } R(c, C.dark, 19, ey + 1, 2, 1); }
  }, null);
}

/* soft round light used for glow and darkness */
const glowCache = {};
function glow(r, g, b, size) {
  const k = r + ',' + g + ',' + b + ',' + size; if (glowCache[k]) return glowCache[k];
  const [cv, c] = mkCanvas(size, size), gr = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(.35, `rgba(${r},${g},${b},.55)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  c.fillStyle = gr; c.fillRect(0, 0, size, size); return glowCache[k] = cv;
}
/* multiply-blend darkness with holes of light. lights: [x, y, radius, r, g, b] in view space */
let lightCv = null, lightCtx = null;
function drawLighting(c, ambient, lights) {
  const S = 4, w = Math.ceil(VIEW.w / S), h = Math.ceil(VIEW.h / S);
  if (!lightCv || lightCv.width !== w) [lightCv, lightCtx] = mkCanvas(w, h);
  const l = lightCtx; l.globalCompositeOperation = 'source-over'; l.fillStyle = ambient; l.fillRect(0, 0, w, h); l.globalCompositeOperation = 'lighter'; l.globalAlpha = .8;
  for (const [x, y, r, cr, cg, cb] of lights) { const d = r * 2 / S; l.drawImage(glow(cr, cg, cb, 64), x / S - d / 2, y / S - d / 2, d, d); }
  l.globalAlpha = 1; c.save(); c.globalCompositeOperation = 'multiply'; c.imageSmoothingEnabled = false; c.drawImage(lightCv, 0, 0, w * S, h * S); c.restore();
}

/* ---------- art styles: whole-picture palette remaps, selectable in Options ---------- */
const hexRGB = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const STYLES = [
  { id: 'storybook', name: 'Sunny Storybook', note: 'Warm and bright, 32 colours. The default.' },
  { id: 'ember', name: 'Ember Dusk', note: 'Cool blue shadows and glowing orange fire. More dramatic.', dither: 18,
    pal: ['#0d1025', '#1b1f47', '#2b2f6b', '#3f4a8c', '#5b6fb0', '#86a0cf', '#c3d3e8', '#fff4d8', '#3b1b3f', '#6b2346', '#a8323f', '#e2512d', '#ff8a2a', '#ffc44d', '#ffe99a', '#2b5560', '#3f8a7a', '#8a6a7f', '#c79a90'] },
  { id: 'toybox', name: 'Toybox Pop', note: 'Few, very saturated colours, like plastic toys.', dither: 0,
    pal: ['#1d1a3a', '#ffffff', '#ff3b3b', '#ff8a1f', '#ffd52e', '#2fc75b', '#16803f', '#1f9bff', '#1b4fc4', '#8fe3ff', '#ff8fc0', '#8b3fc9', '#ffdcae', '#b06a3b', '#6b3a2a', '#9aa7c7', '#56608a', '#d4dcf0', '#5e2140', '#2d2c6e', '#12523f', '#3f2f5c', '#8a2233'] },
  { id: 'pager', name: 'Pocket Pager', note: 'Five shades like an old handheld – fire stays orange.', dither: 34,
    pal: ['#1a2b26', '#35564a', '#5f8a63', '#9cc07a', '#dcebb0', '#e8622c'] },
];
const styleLUT = {};
function buildLUT(st) {
  const p = st.pal.map(hexRGB), lut = new Uint8Array(32768 * 3), mono = st.id === 'pager';
  for (let i = 0; i < 32768; i++) {
    const r = (i >> 10 & 31) * 8.226, g = (i >> 5 & 31) * 8.226, b = (i & 31) * 8.226; let best = 0, bd = 1e9;
    if (mono) {
      const l = .35 * r + .5 * g + .15 * b; if (r > 170 && b < 90 && r - b > 120) best = 5; else best = l < 38 ? 0 : l < 88 ? 1 : l < 138 ? 2 : l < 196 ? 3 : 4;
    } else for (let k = 0; k < p.length; k++) { const dr = r - p[k][0], dg = g - p[k][1], db = b - p[k][2], rm = (r + p[k][0]) / 2, d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db; if (d < bd) { bd = d; best = k; } }
    lut[i * 3] = p[best][0]; lut[i * 3 + 1] = p[best][1]; lut[i * 3 + 2] = p[best][2];
  }
  return lut;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v - 7.5) / 16);
function applyStyle(c, idx = Save.data ? Save.data.opt.style : 0) {
  const st = STYLES[idx] || STYLES[0]; if (!st.pal) return;
  const lut = styleLUT[st.id] || (styleLUT[st.id] = buildLUT(st)), w = c.canvas.width, h = c.canvas.height, im = c.getImageData(0, 0, w, h), d = im.data;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const o = BAYER[(y & 3) * 4 + (x & 3)] * st.dither; let r = d[i] + o, g = d[i + 1] + o, b = d[i + 2] + o;
    r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; b = b < 0 ? 0 : b > 255 ? 255 : b;
    const k = ((r >> 3) << 10 | (g >> 3) << 5 | b >> 3) * 3; d[i] = lut[k]; d[i + 1] = lut[k + 1]; d[i + 2] = lut[k + 2];
  }
  c.putImageData(im, 0, 0);
}
