/* Languages: collects every text of the game and compares it with the files in lang/.
   node tools/lang.mjs              check: texts in the code that cannot be translated, and what is missing in each language
   node tools/lang.mjs de Deutsch   create or update lang/de.js: new texts are added empty, translations are kept, unused ones move to "old"
   See docs/LANGUAGES.md. */
import { spawnSync } from 'node:child_process'; import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url'; import vm from 'node:vm';
const root = fileURLToPath(new URL('..', import.meta.url)), require = createRequire(import.meta.url);
/* the parser that comes with node needs a switch, so ask a second node for it */
const SCAN = String.raw`
const acorn = require('internal/deps/acorn/acorn/dist/acorn'), fs = require('fs'), out = { texts: [], raw: [], load: [] };
const human = s => /[A-Za-z]{2,}/.test(s) && (/^[^a-z#<]*[A-Z"'(].*[a-z]/.test(s) && !/^[a-z]/.test(s) || /[a-z]{2,} [a-z]{2,}/.test(s) || /^[A-Z !?]{3,}$/.test(s));
const SKIP = /^(use strict|FWJ|HTF|Escape|Enter|Space|KeyE|Arrow|\(pointer: coarse\)|dim load|dim truck|NFD|8px monospace|English)$/;
for (const f of process.argv.slice(1)) {
  const src = fs.readFileSync(f, 'utf8'), name = f.split('/').pop(), ast = acorn.parse(src, { ecmaVersion: 'latest', locations: true });
  const take = n => { if (n.type === 'Literal' && typeof n.value === 'string') out.texts.push([n.value, name]); else if (n.type === 'ConditionalExpression') { take(n.consequent); take(n.alternate); } else if (n.type === 'MemberExpression' && n.object.type === 'ArrayExpression') n.object.elements.forEach(take); else if (n.type !== 'Identifier' && !(n.type === 'MemberExpression' && name === 'lang.js')) out.raw.push(name + ':' + n.loc.start.line + ' $t() needs a plain text: ' + src.slice(n.start, n.end).slice(0, 80)); };
  const walk = (n, fn, par) => {
    if (!n || typeof n.type !== 'string') return; const inF = fn || /Function/.test(n.type);
    if (n.type === 'CallExpression' && n.callee.name === '$t') { take(n.arguments[0]); walk(n.arguments[1], fn, n); return; }
    let s = null; if (n.type === 'Literal' && typeof n.value === 'string' && fn && !(par.type === 'BinaryExpression' && /==/.test(par.operator))) s = n.value.replace(/<[^>]*>?/g, ' ').trim();
    if (n.type === 'Literal' && typeof n.value === 'string' && !fn && human(n.value) && !SKIP.test(n.value)) out.load.push([n.value, name + ':' + n.loc.start.line]);
    if (n.type === 'TemplateLiteral' && fn) s = n.quasis.map(q => q.value.raw).join('{}').replace(/<[^>]*>?/g, ' ').replace(/^[^<]*>/, '').replace(/\{\}/g, ' ').trim();
    if (s && human(s) && !SKIP.test(s) && !/^[a-z-]+=|[;{]/.test(s) && !/[a-z]="/.test(s)) out.raw.push(name + ':' + n.loc.start.line + ' ' + s.slice(0, 90));
    for (const k in n) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(x => walk(x, inF, n)); else if (v && typeof v === 'object') walk(v, inF, n); }
  }; walk(ast, false, null);
}
process.stdout.write(JSON.stringify(out));`;
/* every English text, in the order of the code */
export async function texts() {
  const files = readdirSync(root + 'src').filter(f => f.endsWith('.js')).map(f => root + 'src/' + f), r = spawnSync(process.execPath, ['--expose-internals', '-e', SCAN, ...files], { encoding: 'utf8', maxBuffer: 1e8 }); if (r.status) throw Error(r.stderr);
  const { texts: code, raw, load } = JSON.parse(r.stdout), { chromium } = require('playwright'), b = await chromium.launch(), p = await b.newPage(); await p.goto(pathToFileURL(root + 'index.html').href);
  const tables = await p.evaluate(() => [...Lang.found.map(f => f[2]), ...[...document.querySelectorAll('[data-text]')].map(e => e.dataset.text), ...[...document.querySelectorAll('[data-label]')].map(e => e.dataset.label)]); await b.close();
  const all = new Map(); for (const s of tables) all.set(s, 'tables'); for (const [s, f] of code) if (!all.has(s)) all.set(s, f); all.delete(''); for (const [s, f] of load) if (!all.has(s)) raw.push(`${f} constant that is in no table of Lang.data: ${s.slice(0, 80)}`); return { all, raw };
}
const load = code => { let def = null; vm.runInNewContext(readFileSync(`${root}lang/${code}.js`, 'utf8'), { Lang: { add: (c, d) => { def = d; } } }); return def; }, holes = s => (s.split('|')[0].match(/\{\w+/g) || []).sort().join();
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [code, name] = process.argv.slice(2), { all, raw } = await texts(); let bad = raw.length;
  console.log(`${all.size} texts, ${[...all.keys()].join(' ').split(/\s+/).length} words`); for (const r of raw) console.log('NOT TRANSLATABLE ' + r);
  if (code) {
    if (!/^[a-z]{2,3}(-[A-Za-z]+)?$/.test(code)) throw Error('language code like de, fr, pt-BR'); mkdirSync(root + 'lang', { recursive: true }); const f = `${root}lang/${code}.js`, d = existsSync(f) ? load(code) : {}, T = d.text || {}, old = { ...d.old }, q = JSON.stringify; for (const k in T) if (!all.has(k) && T[k]) old[k] = T[k];
    let o = `/* ${name || d.name || code}. English on the left, translation on the right; empty = English is shown. Keep {names} and <br>. Rules: docs/LANGUAGES.md */\nLang.add(${q(code)}, {\n  name: ${q(name || d.name || code)},\n  /* other forms of a word, used by {item:acc} and so on: "translated word": { acc: "...", dat: "..." } */\n  forms: ${q(d.forms || {}, null, 2).replace(/\n/g, '\n  ')},\n  text: {`, at = ''; for (const [s, w] of all) { if (w !== at) o += `\n    // ${at = w}\n`; o += `    ${q(s)}: ${q(T[s] || old[s] || '')},\n`; delete old[s]; }
    writeFileSync(f, o + `  },\n  old: ${q(old, null, 2).replace(/\n/g, '\n  ')},\n});\n`); const h = readFileSync(root + 'index.html', 'utf8'), tag = `<script src="lang/${code}.js"></script>`; if (!h.includes(tag)) writeFileSync(root + 'index.html', h.replace('<script src="src/lang.js"></script>', m => m + '\n' + tag)); console.log(`lang/${code}.js written`);
  }
  for (const f of existsSync(root + 'lang') ? readdirSync(root + 'lang').filter(f => f.endsWith('.js')) : []) { const c = f.slice(0, -3), T = load(c).text; let miss = 0; for (const s of all.keys()) { if (!T[s]) miss++; else if (holes(s) !== holes(T[s])) { bad++; console.log(`${c}: other {names} in "${T[s]}"`); } } console.log(`${c}: ${all.size - miss} of ${all.size} translated`); }
  process.exitCode = bad ? 1 : 0;
}
