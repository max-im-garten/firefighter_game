'use strict';
/* 5x7 bitmap font for labels and speech bubbles drawn inside the world. */
const FONT_HEX = '0000000000,00005F0000,0007000700,147F147F14,242A7F2A12,2313086462,3649562050,0008070300,001C224100,0041221C00,2A1C7F1C2A,08083E0808,0080703000,0808080808,0000606000,2010080402,3E5149453E,00427F4000,7249494946,2141494D33,1814127F10,2745454539,3C4A494931,4121110907,3649494936,464949291E,0000140000,0040340000,0008142241,1414141414,0041221408,0201590906,3E415D594E,7C1211127C,7F49494936,3E41414122,7F4141413E,7F49494941,7F09090901,3E41415173,7F0808087F,00417F4100,2040413F01,7F08142241,7F40404040,7F021C027F,7F0408107F,3E4141413E,7F09090906,3E4151215E,7F09192946,2649494932,03017F0103,3F4040403F,1F2040201F,3F4038403F,6314081463,0304780403,6159494D43,007F414141,0204081020,004141417F,0402010204,4040404040,0003070800,2054547840,7F28444438,3844444428,384444287F,3854545418,00087E0902,18A4A49C78,7F08040478,00447D4000,2040403D00,7F10284400,00417F4000,7C04780478,7C08040478,3844444438,FC18242418,18242418FC,7C08040408,4854545424,04043F4424,3C4040207C,1C2040201C,3C4030403C,4428102844,4C9090907C,4464544C44,0008364100,0000770000,0041360800,0201020402'.split(',');
const GLYPHS = FONT_HEX.map((h, i) => {
  let cols = []; for (let k = 0; k < 5; k++) cols.push(parseInt(h.substr(k * 2, 2), 16));
  if (i === 0) return [0, 0, 0];
  while (cols.length > 1 && cols[0] === 0) cols.shift();
  while (cols.length > 1 && cols[cols.length - 1] === 0) cols.pop();
  return cols;
});
const glyph = ch => GLYPHS[ch.charCodeAt(0) - 32] || GLYPHS[31];
const textW = s => { let w = 0; for (const ch of s) w += glyph(ch).length + 1; return w - 1; };
/* draw text; align 0 = left, .5 = centre, 1 = right */
function txt(c, s, x, y, color, align = 0, shadow = null) {
  s = String(s); x = Math.round(x - textW(s) * align); y = Math.round(y);
  const run = (ox, oy, col) => {
    c.fillStyle = col; let cx = x + ox;
    for (const ch of s) {
      const g = glyph(ch);
      for (let i = 0; i < g.length; i++) { let b = g[i]; for (let j = 0; b; j++, b >>= 1) if (b & 1) c.fillRect(cx + i, y + oy + j, 1, 1); }
      cx += g.length + 1;
    }
  };
  if (shadow) { run(1, 1, shadow); run(0, 1, shadow); }
  run(0, 0, color);
}
/* speech bubble with its tail pointing at (x, y); wraps at maxW */
function bubble(c, s, x, y, maxW = 120, viewX = null) {
  const words = s.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (textW(t) > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  lines.push(cur);
  const w = Math.max(...lines.map(textW)) + 8, h = lines.length * 9 + 5;
  let bx = Math.round(x - w / 2), by = Math.round(y - h - 5);
  if (viewX !== null) bx = clamp(bx, Math.round(viewX) + 3, Math.round(viewX) + VIEW.w - w - 3);
  by = Math.max(3, by);
  c.fillStyle = '#181425'; c.fillRect(bx, by - 1, w, h + 2); c.fillRect(bx - 1, by, w + 2, h);
  c.fillRect(Math.round(x) - 2, by + h, 5, 3); c.fillRect(Math.round(x) - 1, by + h + 3, 3, 1);
  c.fillStyle = '#fff'; c.fillRect(bx, by, w, h); c.fillRect(Math.round(x) - 1, by + h, 3, 2);
  lines.forEach((l, i) => txt(c, l, bx + 4, by + 3 + i * 9, '#262b44'));
}
