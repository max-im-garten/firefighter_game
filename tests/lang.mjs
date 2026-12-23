/* Languages: shows all screens in a made-up language (vowels with accents, texts a third longer). Every plain vowel on the screen is
   a text that nobody can translate. Also checks the pixel font, plural forms and word forms. SHOTS=dir saves pictures. */
import { createRequire } from 'node:module';
import { texts } from '../tools/lang.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = new URL('../index.html', import.meta.url).href, shots = process.env.SHOTS, { all, raw } = await texts();
let bad = 0;
const check = (n, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && info ? ' – ' + info : ''}`); };
check('no text outside of $t()', !raw.length, raw.slice(0, 5).join(' | '));

const V = { a: 'ä', e: 'é', i: 'í', o: 'ö', u: 'ü', A: 'Ä', E: 'É', I: 'Í', O: 'Ö', U: 'Ü' };
const word = p => p.split(/(<[^>]*>|\{[^}]*\})/).map((x, k) => k % 2 ? x : x.replace(/[aeiou]/gi, c => V[c])).join('');
const fake = s => s.split('|').map(p => word(p) + (p.length > 6 ? ' ' + 'ßöñ '.repeat(Math.ceil(p.length / 14)).trim() : '')).join('|');
const dict = Object.fromEntries([...all.keys()].map(s => [s, fake(s)]));

const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 675 } }), err = [];
p.on('pageerror', e => err.push(e.message));
await p.goto(url);
await p.evaluate(d => {
  Game.manual = true; UI.wipe = f => { Game.paused = false; f(); }; Save.data = Save.fresh(); Lang.add('xx', { name: 'Fäké', text: d });
  window.where = ''; window.out = {}; window.wide = [];
  window.note = s => { s = String(s).replace(/\{\w+\}/g, '').replace(/\s+/g, ' ').trim(); if (/[aeiou]/i.test(s) && !/^(II|x\d+|E)$/.test(s)) (out[where] = out[where] || new Set()).add(s); };
  window.look = w => {
    where = w; const t = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT);
    while (t.nextNode()) { const e = t.currentNode.parentElement; if (!/KBD|OPTION|STYLE/.test(e.tagName) && e.id !== 'pauseBtn') note(t.currentNode.data); }
    for (const e of document.querySelectorAll('[title],[aria-label]')) note(e.title || e.getAttribute('aria-label'));
    for (const e of document.querySelectorAll('button, #obj span, #prompt, .card')) if (e.offsetParent && e.scrollWidth > e.clientWidth + 2) wide.push(w + ': ' + (e.id || e.className || e.tagName) + ' ' + e.textContent.slice(0, 30));
  };
  const KEYS = ['text', 'label', 'doing', 'name', 'doneText', 'line', 'say', 'thanks', 'quip', 'tip', 'stuck', 'hint', 'hiddenSay', 'vicText', 'skip', 'fail', 'freed'];
  window.deep = (o, w) => { if (!o) return; where = w; for (const k of KEYS) if (typeof o[k] === 'string') note(o[k]); if (Array.isArray(o.lines)) o.lines.forEach(note); };
  Lang.set('xx');
}, dict);

const res = await p.evaluate(() => {
  const step = n => { while (n-- > 0) { Game.tick(1 / 60); UI.frame(1 / 60); } }, el = id => document.getElementById(id), site = (g, w) => { for (const o of [...g.site.objectives, ...g.vict, ...g.site.acts, ...(g.site.tips || []), g.site.star, g.site]) deep(o, w); };
  Game.setScene(new Title()); look('title'); el('topt').onclick(); look('options'); const hasLang = !!el('oL'); Game.scene.character(); look('character');
  Save.data.seen.intro = 1; Object.assign(Save.data, { next: 5, funds: 999, cookies: 50, stars: { cat: 3, kitchen: 1 }, best: { cat: 90 } });
  for (const t of ['next', 'train', 'up', 'perk', 'clues', 'missions']) { Game.setScene(new Hub(null, t)); look('hub ' + t); }
  Game.setScene(new Hub(INTRO)); UI.dlg(); look('dialog'); UI.dlg(); UI.dlg();
  TRAINING.forEach((t, i) => {
    const w = 'training ' + t.id; Game.setScene(new Phase3(Training.run(i))); const g = Game.scene; look(w); el('trGo').click(); g.p.x = 150; step(30); look(w); site(g, w);
    for (const o of g.objs) { Training.tick(g); if (g.tip) { where = w; note(g.tip.text); } o.ok = true; }
    for (const id of t.load) { g.hands = [id]; g.cur = 0; g.p.x = 240; step(5); look(w + ' in hand'); }
  });
  Game.scene.t3 = 12; Training.done(Game.scene); look('training done'); Game.paused = false;
  MISSIONS.forEach((m, i) => {
    Game.setScene(new Phase1(i)); step(400); look('home ' + m.id); const h = Game.scene.map; for (const o of [h, ...h.acts, ...(h.npcs || [])]) deep(o, 'home ' + m.id); for (const l of h.labels || []) { where = 'home sign'; note(l[0]); }
    const run = { mi: i, t1: 200, t2: 200, par1: 30, par2: 30, gear: { T: 1, J: 1, O: 1, M: 0 }, load: m.rec.slice(), missing: ['M'], cookies: 3, skipped: [], bumps: 0 };
    Game.setScene(new Phase2(run)); step(500); look('drive ' + m.id);
    const w = 'site ' + m.id; Game.setScene(new Phase3(run)); const g = Game.scene; step(200); look(w); site(g, w); UI.pause(); look(w + ' pause'); UI.resume(); g.openTruck(); look(w + ' truck'); g.closeTruck();
    for (const id of m.rec) { g.hands = [id]; g.cur = 0; g.p.x = 240; step(5); look(w + ' ' + id); }
    if (i % 4 === 0) { Game.setScene(new Results({ ...run, t3: 100, saved: 1, people: 2, keep: 80, stars: [{ ok: 1, text: g.site.star.text }], calls: 0, lost: i === 4 })); look('results'); }
  });
  const font = [...'äöüÄÖÜßéèêñçåøőžşı„“–…жщΩ'].filter(c => glyph(c) === GLYPHS[31]).join('') + (glyph('Ä').top ? '' : ' no dots on Ä');
  const star = '{n} star|{n} stars', take = 'Take the {item:low}'; Lang.set('en'); const en = [1, 3].map(n => $t(star, { n })).concat($t(take, { item: ITEMS.co2.name }), ITEMS.axe.name);
  Lang.add('pl', { text: { [star]: '{n} gwiazdka|{n} gwiazdki|{n} gwiazdek', [take]: 'Nimm {item:acc}' }, forms: { Axe: { acc: 'die Axt' } } }); Lang.set('pl'); const pl = [1, 3, 5].map(n => $t(star, { n })).concat($t(take, { item: ITEMS.axe.name }));
  return { out: Object.entries(out).map(([k, v]) => k + ': ' + [...v].slice(0, 5).join(' ~ ')), wide: [...new Set(wide)], font, forms: en.concat(pl).join(), hasLang };
});
check('every visible text is translated', !res.out.length, res.out.slice(0, 40).join('\n     '));
check('longer texts fit', !res.wide.length, res.wide.slice(0, 12).join('\n     '));
check('pixel font has the letters of other languages', !res.font, res.font);
check('plural and word forms', res.forms === '1 star,3 stars,Take the CO2 extinguisher,Axe,1 gwiazdka,3 gwiazdki,5 gwiazdek,Nimm die Axt', res.forms);
check('the options offer the languages', res.hasLang);
check('no errors', !err.length, err[0]);
if (shots) {
  await p.evaluate(() => { Lang.set('xx'); Game.setScene(new Hub(null, 'next')); Game.render(); }); await p.screenshot({ path: shots + '/lang1.png' });
  await p.evaluate(() => { Game.setScene(new Phase3(Training.run(0))); document.getElementById('trGo').click(); const g = Game.scene, run = n => { while (n-- > 0) { Game.tick(1 / 60); UI.frame(1 / 60); } }; g.p.x = 116; run(9); Input.tap('use'); run(9); Game.render(); }); await p.screenshot({ path: shots + '/lang2.png' });
}
await b.close();
process.exitCode = bad ? 1 : 0;
