// Plays missions in a real browser. node tests/play.mjs [site|full] [ids...]   SHOTS=dir saves a picture every few seconds.
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import { dirname, join } from 'node:path'; import { mkdirSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'), root = join(dirname(fileURLToPath(import.meta.url)), '..'), [mode = 'site', ...ids] = process.argv.slice(2), shots = process.env.SHOTS; if (shots) mkdirSync(shots, { recursive: true });
const br = await chromium.launch(), pg = await br.newPage({ viewport: { width: 1200, height: 675 } }); let errs = 0, bad = 0; pg.on('pageerror', e => { errs++; console.log('PAGE ERROR', e.stack.split('\n').slice(0, 4).join(' | ')); });
await pg.goto('file://' + join(root, 'index.html')); await pg.waitForTimeout(200); await pg.addScriptTag({ path: join(root, 'tests/bot.js') }); const all = await pg.evaluate(() => MISSIONS.map(m => m.id));
const url = 'file://' + join(root, 'index.html'), out = {}, queue = (ids.length ? ids : all).slice(), order = queue.slice();
const work = async () => { while (queue.length) { const id = queue.shift(), pg = await br.newPage({ viewport: { width: 1200, height: 675 } }); pg.on('pageerror', e => { errs++; console.log('PAGE ERROR', id, e.stack.split('\n').slice(0, 4).join(' | ')); }); await pg.goto(url); await pg.addScriptTag({ path: join(root, 'tests/bot.js') });
  const r = await pg.evaluate(([id, mode, shot]) => {
    Game.manual = true; UI.wipe = f => f(); Save.data = Save.fresh(); Save.data.opt.sound = 0; Save.data.opt.music = 0; Save.data.next = 12; Bot.fail = null; const mi = MISSIONS.findIndex(m => m.id === id), pics = []; let low = 100, lung = 100; Bot.onFrame = n => { const p = Game.scene.p; if (p && p.hp !== undefined) { low = Math.min(low, p.hp); lung = Math.min(lung, p.lungs); } if (shot && n % 240 === 0) { Game.render(); pics.push(Game.canvas.toDataURL()); } };
    let run; if (mode === 'site') { run = { mi, t1: 20, t2: 20, par1: 30, par2: 30, gear: { T: 1, J: 1, O: 1, M: 1 }, load: BOT_LOAD[id].slice(), missing: [], cookies: 0, skipped: [], chores: 1, choresDone: 1, bumps: 0 }; Game.setScene(new Phase3(run)); }
    else { Game.setScene(new Phase1(mi)); Bot.run(Bot.home(), 120); if (!Bot.fail) { Bot.run(Bot.drive(), 150); run = Game.scene.run; } }
    if (!Bot.fail) Bot.run(Bot.site(), 420); const g = Game.scene, R = g.r || g.run || {}; Game.render(); if (shot) pics.push(Game.canvas.toDataURL());
    return { fail: Bot.fail, t1: R.t1, par1: R.par1, t2: R.t2, par2: R.par2, bumps: R.bumps, t3: R.t3 ?? g.t, keep: R.keep ?? (g.keepPct && g.keepPct()), stars: (R.stars || []).map(s => s.ok ? '*' : '-').join(''), lost: R.lost, faints: R.faints ?? g.faints, low: Math.round(low), lung: Math.round(lung), pics };
  }, [id, mode, !!shots]);
  r.pics.forEach((p, i) => writeFileSync(join(shots, `${id}-${String(i).padStart(2, '0')}.png`), Buffer.from(p.split(',')[1], 'base64'))); if (r.fail || r.lost) bad++;
  const n = v => v === undefined ? '?' : Math.round(v); out[id] = (`${r.fail || r.lost ? 'FAIL' : 'ok  '} ${id.padEnd(10)} ${mode === 'full' ? `home ${n(r.t1)}/${n(r.par1)}s drive ${n(r.t2)}/${n(r.par2)}s (${n(r.bumps)} bumps) ` : ''}site ${n(r.t3)}s stars ${r.stars || '---'} saved ${n(r.keep)}% faints ${n(r.faints)} lowest health ${r.low} lungs ${r.lung}${r.lost ? ' LOST' : ''}${r.fail ? '\n       ' + r.fail : ''}`);
await pg.close(); } };
await Promise.all([1, 2, 3, 4].map(work)); for (const id of order) console.log(out[id]);
await br.close(); process.exit(errs || bad ? 1 : 0);
