// Languages. Czech is canonical: the game computes and saves in Czech and translates only on display (dictionary in lang.js).
// In dictionary keys %s stands for any text and %d for a number; {1}, {2}… in translations insert what was captured.
const LANGS = [['cs', 'Čeština'], ['en', 'English'], ['ja', '日本語'], ['zh', '简体中文']];
let LANG = 'cs'; const LOC = { cs: 'cs-CZ', en: 'en-GB', ja: 'ja-JP', zh: 'zh-CN' };
try { LANG = localStorage.getItem('udoli-jazyk') || ''; } catch (e) { LANG = ''; }
if (!LANGS.some(l => l[0] === LANG)) { const n = (navigator.language || 'cs').slice(0, 2); LANG = n === 'sk' ? 'cs' : LANGS.some(l => l[0] === n) ? n : 'en'; }
let exact = null, pats = null, cache = new Map();
const missing = new Set(); // for tests: Czech texts that have no translation
function loadDict() {
  exact = new Map(); pats = []; cache.clear(); done.clear(); if (LANG === 'cs' || typeof DICT === 'undefined') return; const c = LANGS.findIndex(l => l[0] === LANG);
  for (const r of DICT) if (/%[sd]/.test(r[0])) pats.push([new RegExp('^' + r[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%s/g, '((?:(?![.!?…] \\p{Lu})[^\\n])+?)').replace(/%d/g, '([-\\d.,\\s\u00a0]*\\d)') + '$', 'u'), r[c], r[0].replace(/%[sd]/g, '').length]); else exact.set(r[0], r[c]);
  pats.sort((a, b) => b[2] - a[2]);
}
const low1 = s => (LANG === 'cs' || LANG === 'en') && !/^\p{Lu}{2}/u.test(s) ? s[0].toLowerCase() + s.slice(1) : s, cz = /[ěščřžýáíéúůťďňĚŠČŘŽÝÁÍÉÚŮŤĎŇ]/;
function look(s) {
  let r = exact.get(s); if (r !== undefined) return r; r = exact.get(s[0].toUpperCase() + s.slice(1)); if (r !== undefined) return low1(r);
  const q = s.indexOf(': '); if (q > 0 && exact.has(s.slice(0, q))) return exact.get(s.slice(0, q)) + (LANG === 'en' ? ': ' : '：') + tr(s.slice(q + 2)); // “event: how it turned out”
  const P = s.split(/(?<=[.!?…“])(\s+)(?=[\p{Lu}„])/u), gap = g => g.includes('\n') ? g : LANG === 'en' ? ' ' : '';
  for (let i = P.length - 2; i > 0; i -= 2) { r = exact.get(P.slice(0, i).join('')); if (r !== undefined) return r + gap(P[i]) + tr(P.slice(i + 1).join('')); }
  for (const [re, t] of pats) { const m = re.exec(s); if (m) { r = t.replace(/\{(\d)\}/g, (_, i) => tr(m[i])); return LANG === 'en' && /^\p{Lu}/u.test(s) ? r[0].toUpperCase() + r.slice(1) : r; } }
  if (P.length > 1) return P.map((x, i) => i % 2 ? gap(x) : tr(x)).join('');
  const C = s.split(', '); if (C.length > 1) return C.map(tr).join(LANG === 'en' ? ', ' : '、');
}
// Finished texts often pass through trH once more. Remember them, or the English article “a” gets taken for the Czech “a” (= and).
const done = new Set(), plain = s => s.trim().replace(/\u00a0/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
function finished(r) { if (LANG === 'en' && / a /.test(r)) { if (done.size > 5000) done.clear(); const c = plain(r); done.add(c); for (const x of c.split(/(?<=[.!?…“”])\s+/u)) done.add(x); } return r; }
function tr(s) {
  if (LANG === 'cs' || !s || !/\p{L}/u.test(s)) return s; let r = cache.get(s); if (r !== undefined) return r; if (LANG === 'en' && done.has(plain(s)) && !exact.has(s.trim())) return s; const a = s.match(/^\s*/)[0], b = s.match(/\s*$/)[0], c = s.trim().replace(/\u00a0/g, ' ');
  r = look(c); if (r === undefined) { if (cz.test(c)) missing.add(c); r = c; } r = a + r + b; if (cache.size > 5000) cache.clear(); cache.set(s, r); return r === s ? r : finished(r);
}
// Translates texts and labels in finished HTML; leaves tags and field values alone
const trH = h => LANG === 'cs' ? h : h.replace(/(<[^>]*>)|([^<]+)/g, (_, tag, tx) => tag ? tag.replace(/(aria-label|alt|title)="([^"]+)"/g, (_, k, v) => `${k}="${tr(v)}"`) : tr(tx));
// Template with named values ({n}); {a|b} picks the Czech form by the panda's sex
const fillT = (s, x = {}, f = 0) => finished(tr(s).replace(/\{([^{}|]*)\|([^{}]*)\}/g, (_, a, b) => f ? b : a).replace(/\{(\w+)\}/g, (_, k) => x[k] ?? ''));
const _t = (s, x = {}) => fillT(s, Object.fromEntries(Object.entries(x).map(([k, v]) => [k, tr(String(v))])));
const ORIG = new Map();
function trStatic() { // texts written directly in index.html
  const W = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; const skip = '#sheet,#modal,#place,#toasts,#consent,#date,#goal,script,.pill b,#unread';
  while (n = W.nextNode()) if (n.data.trim() && !n.parentElement.closest(skip)) { if (!ORIG.has(n)) ORIG.set(n, n.data); n.data = tr(ORIG.get(n)); }
  document.querySelectorAll('header [aria-label],#dock [aria-label],canvas[aria-label]').forEach(e => { if (e.closest('#speed button')) return; if (!ORIG.has(e)) ORIG.set(e, e.getAttribute('aria-label')); e.setAttribute('aria-label', tr(ORIG.get(e))); });
  document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : LANG; document.title = tr('Pandí údolí');
}
function setLang(l) { LANG = l; try { localStorage.setItem('udoli-jazyk', l); } catch (e) { } loadDict(); trStatic(); speedUI(); render(true); }
loadDict();
