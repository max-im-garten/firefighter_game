'use strict';
/* Languages. The English text in the code is the source text and also the key: $t('Open the door').
   A language is one file in lang/, see docs/LANGUAGES.md. Missing translations fall back to English.
   $t('Take the {item:low}', { item })       placeholders. ":low" = lower case, other forms come from the language file ({item:acc})
   $t('{n} star|{n} stars', { n })           plural, chosen by n. A translation has as many parts as its language has plural forms
   Never glue sentences together from parts, other languages have another word order. */
const Lang = {
  code: 'en', all: { en: { name: 'English', text: {}, forms: {} } }, data: [], found: null,
  add(code, def) { this.all[code] = { name: code, text: {}, forms: {}, ...def }; },
  /* saved choice, else the language of the browser, else English */
  pick() { const has = c => c && Object.prototype.hasOwnProperty.call(this.all, c), saved = Save.data.opt.lang; if (has(saved)) return saved; for (const l of navigator.languages || []) { if (has(l)) return l; const s = l.split('-')[0]; if (has(s)) return s; } return 'en'; },
  set(code) { this.code = code; const L = this.all[code]; this.rule = new Intl.PluralRules(code); const order = ['zero', 'one', 'two', 'few', 'many', 'other']; this.kinds = this.rule.resolvedOptions().pluralCategories.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b)); this.L = L; document.documentElement.lang = code; this.apply(); },
  /* texts in constant tables (data.js, TRAINING ...) and in index.html are replaced in place, so everybody else can just use them */
  apply() {
    if (!this.found) { this.found = []; const take = (o, k) => { const v = o[k]; if (typeof v === 'string') this.found.push([o, k, v]); else if (v) for (const i of Object.keys(v)) { const x = v[i]; if (typeof x === 'string') this.found.push([v, i, x]); else if (Array.isArray(x)) this.found.push([x, x.length - 1, x[x.length - 1]]); } }; for (const [table, ...fields] of this.data) for (const row of Object.values(table)) for (const f of fields) take(row, f); }
    for (const [o, k, src] of this.found) o[k] = $t(src);
    for (const e of document.querySelectorAll('[data-text]')) { e.dataset.text = e.dataset.text || e.textContent; e.textContent = $t(e.dataset.text); } for (const e of document.querySelectorAll('[data-label]')) e.setAttribute('aria-label', $t(e.dataset.label));
  },
  /* which part of a|b|c: by the language of the text, English when it is not translated */
  plural(parts, n, own) { if (!own) return parts[n === 1 ? 0 : 1]; const k = this.kinds.indexOf(this.rule.select(n)); return parts[Math.min(k, parts.length - 1)]; },
  form(v, f) { v = String(v); const F = this.L && this.L.forms[v]; if (F && F[f]) return F[f]; return f === 'low' && /^\p{Lu}[^\p{Lu}\d]/u.test(v) ? v.charAt(0).toLowerCase() + v.slice(1) : v; },
};
function $t(s, v) {
  const own = Lang.L && Lang.L.text[s]; let r = own || s; if (!v) return r;
  if (r.includes('|') && typeof v.n === 'number') r = Lang.plural(r.split('|'), v.n, !!own);
  return r.replace(/\{(\w+)(?::(\w+))?\}/g, (all, k, f) => v[k] === undefined ? all : f ? Lang.form(v[k], f) : v[k]);
}
