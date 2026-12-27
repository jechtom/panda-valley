// Trailer shots. Runs inside the game page after the game's own scripts (main.js is left out, render.mjs drives the time).
// Every shot sets up a real valley with the real simulation and models, then moves a free camera (window.CAM) through it.
const TALL = innerHeight > innerWidth;
const L10 = (cs, en, ja, zh) => ({ cs, en, ja, zh })[LANG], CJK = LANG === 'ja' || LANG === 'zh'; // Japanese and Chinese have no spaces, | marks where a caption may break
const lerp = (a, b, k) => a + (b - a) * k, sat = v => Math.max(0, Math.min(1, v)), ease = k => { k = sat(k); return k * k * (3 - 2 * k); }, out = k => 1 - Math.pow(1 - sat(k), 3);
let CLOCK = 0; const SOUNDS = []; // [time in the shot, sound of the game]
const snd1 = k => SOUNDS.push([CLOCK, k]);
FX.sound = snd1; UI.toast = () => { }; UI.letter = () => { }; $('#boot').remove(); $('#toasts').hidden = true;

/* ---------- overlay ---------- */
document.head.insertAdjacentHTML('beforeend', `<style>
#hud,#goal,#dock,#consent{display:none!important}
#ov{position:fixed;inset:0;pointer-events:none;z-index:99}${CJK ? 'body,button,input,select{font-family:Gabarito,"' + (LANG === 'ja' ? 'M PLUS Rounded 1c' : 'Noto Sans SC') + '"!important}#cap{font-weight:900!important;line-height:1.16!important;letter-spacing:0!important}#cap span{white-space:nowrap}#end h1{line-height:1.05!important;letter-spacing:0!important}' + (TALL ? '#end h1{top:17%!important;font-size:' + (LANG === 'ja' ? 74 : 104) + 'px!important}' : '') : ''}
#cap{position:absolute;left:7%;right:7%;text-align:center;font-weight:800;line-height:1.04;letter-spacing:-.01em;color:#fff;text-wrap:balance;${TALL ? 'top:13.5%;font-size:51px' : 'bottom:8%;font-size:58px'}}
#cap span{display:inline-block;margin:0 .03em;paint-order:stroke fill;-webkit-text-stroke:.2em #14362c;text-shadow:0 .1em .3em rgba(8,30,24,.45)}
#tap{position:absolute;width:46px;height:46px;margin:-23px;border-radius:50%;background:rgba(255,255,255,.55);border:3px solid #fff;box-shadow:0 2px 14px rgba(0,0,0,.4);opacity:0}
#white{position:absolute;inset:0;background:#f3f6ea;opacity:0}
${TALL ? '#sheet,#place{bottom:128px!important}' : '#sheet,#place{left:auto!important;transform:none!important;right:5%!important;bottom:50%!important;translate:0 50%;width:430px!important;max-height:560px!important}.side #cap{left:3%;right:41%}'}
${TALL ? '.hi #cap{top:8.5%}' : ''}.post .ph{height:${TALL ? 250 : 270}px!important;object-fit:cover}
#end{position:absolute;inset:0;display:none;text-align:center;color:#fff;background:linear-gradient(rgba(12,44,36,.42),rgba(12,44,36,.3) 45%,rgba(12,44,36,0) 62%)}
#end>*{position:absolute;left:0;right:0}
#end h1{margin:0;font-weight:900;letter-spacing:-.02em;line-height:.95;paint-order:stroke fill;-webkit-text-stroke:.16em #14362c;text-shadow:0 .08em .3em rgba(8,30,24,.5);${TALL ? 'top:12%;font-size:92px' : 'top:8%;font-size:124px'}}
#end p{paint-order:stroke fill;-webkit-text-stroke:.2em #14362c;font-weight:800;${TALL ? 'top:36%;font-size:31px;margin:0' : 'top:27%;font-size:38px;margin:0'}}
#end div{${TALL ? 'top:48%' : 'top:38%'}}#end b{display:inline-block;background:#d8336b;border-radius:99px;font-weight:800;box-shadow:0 8px 30px rgba(8,30,24,.5);${TALL ? 'padding:13px 22px 15px;font-size:24px' : 'padding:14px 34px 17px;font-size:36px'}}
</style>`);
document.body.insertAdjacentHTML('beforeend', '<div id="ov"><div id="white"></div><div id="end"></div><div id="cap"></div><div id="tap"></div></div>');
let capTxt = '';
function caption(txt, t, t0 = .08) { // words pop in one after another
  const E = $('#cap'); if (txt !== capTxt) { capTxt = txt; E.innerHTML = txt.split(CJK ? '|' : ' ').map(w => `<span>${w}</span>`).join(CJK ? '' : ' '); }
  [...E.children].forEach((s, i) => { const k = (t - t0 - i * .07) / .22, q = k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2); s.style.opacity = sat(k * 3); s.style.transform = `translateY(${(1 - q) * 22}px) scale(${.6 + .4 * q})`; });
}
const tapAt = (x, y, on) => { const e = $('#tap'); e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.opacity = on > 0 ? 1 : 0; e.style.transform = `scale(${on > 1 ? .72 : 1})`; };
const mid = q => { const r = (typeof q === 'string' ? $(q) : q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

/* ---------- camera ---------- */
// orbit around a point; d is meant for the tall format, the wide one may use its own distance
function cam(x, y, z, d, yaw, pitch, o = {}) { const D = TALL ? d : o.w ?? d * .72; window.CAM = { p: [x + Math.sin(yaw) * Math.cos(pitch) * D, y + Math.sin(pitch) * D, z + Math.cos(yaw) * Math.cos(pitch) * D], t: [x, y, z], fov: o.fov ?? 34, dx: o.dx ?? 0, dy: o.dy ?? (TALL ? -.06 : .03), d: D }; }

/* ---------- valley ---------- */
const at = (d, h) => (d - 1) * 24 + h; // day (1–3 spring, 4–6 summer, 7–9 autumn, 10–12 winter) and hour
const FURG = { black: ['N', 'N'], brown: ['b', 'b'], white: ['w', 'w'], caramel: ['b', 'w'] };
let KEEP = 1;
function fresh(t) { newGame(); S.pend = 1; S.evIn = 9999; S.intro = 1; S.rep = 70; S.money = 9e5; S.t = t; S.day0 = season(); for (const p of S.pandas) p.born = dayf() - (p.name === 'Bao' ? 17 : 7); }
function pd(name, x, z, fur = 'black', age = 14, sex = 'f', g = {}) { const p = mkPanda({ name, sex, age, trait: ['hravy', 'druzny'], genes: { c: FURG[fur], patch: g.patch ?? rand(), ear: g.ear ?? rand(), chub: g.chub ?? rand(.3, 1) } }); addPanda(p, x, z); return p; }
function put(type, i, j, r = 0, lvl = 0, color) { if (!canPlace(type, i, j, r)) { console.log('NOPLACE', type, i, j); return null; } const b = build(type, i, j, r, 1); if (lvl) b.lvl = lvl; if (color !== undefined) b.color = color; if (lvl || color !== undefined) refreshB(b); return b; }
const find = (type, n = 0) => S.buildings.filter(b => b.type === type)[n];
function use(p, b, slot = 0, k = 'play') { const sl = SLOT[b.type][slot], end = local(b, sl.at[0], sl.at[2]); p.x = end[0]; p.z = end[1]; p.rot = b.r * Math.PI / 2 + (sl.rot || 0); setAct(p, { k, b: b.id, slot, end, y: sl.at[1], rotTo: p.rot, pose: sl.pose, dur: 99 }); return p; }
const stay = (p, pose, face, k = 'look') => { if (face) { p.rot = Math.atan2(face[0] - p.x, face[1] - p.z); } setAct(p, { k, pose, dur: 99, face }); return p; };
const go = (p, pts) => setAct(p, { k: 'wander', pose: 'sit', dur: 99, path: pts.map(a => [...a]) });
function season01(sn, au) { window.SEAS = [sn, au]; } // season look at once instead of a slow transition
function clearing() { S.parcels = S.parcels.map(() => 1); S.buildings = []; S.pandas = []; S.poops = []; ACT.clear(); rebuildOcc(); }

// The grand sanctuary in the order in which it grows; s = second of the time-lapse
const lane = (type, L) => L.map(([i, j]) => [type, i, j]);
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => a + k);
const GRAND = [
  ...lane('path', span(2, 27).filter(i => i !== 14).map(i => [i, 16])),
  ['den', 9, 12, 0, 1, 1], ...lane('arrow', [[17, 17], [18, 17], [19, 17], [17, 18], [18, 18], [19, 18]]), ['pond', 10, 18], ['flowers', 13, 17], ['flowers', 13, 19], ['flowers', 13, 21], ['flowers', 13, 23], ['flowers', 13, 25],
  ['ball', 9, 22], ['swing', 6, 18], ['slide', 4, 20], ['log', 11, 23], ['flowers', 15, 17], ['flowers', 15, 20], ['flowers', 15, 23], ['lantern', 13, 18], ['lantern', 15, 18], ['plum', 12, 17], ['plum', 16, 19],
  ['den', 17, 12, 0, 1, 2], ['tower', 6, 22], ['hammock', 9, 25], ...lane('umbrella', [[21, 17], [22, 17], [23, 17], [21, 18], [22, 18], [23, 18]]), ['feeder', 8, 20], ['feeder', 20, 20], ['lookout', 17, 26, 2], ['tea', 17, 21], ['maple', 20, 24], ['maple', 5, 26], ['plum', 2, 18], ['pine', 1, 24], ['lantern', 13, 22], ['lantern', 15, 22],
  ['den', 5, 12, 0, 2, 2], ['den', 21, 12, 0, 2, 0], ['shop', 21, 21], ['clinic', 1, 12], ['nursery', 25, 12], ['hut', 26, 18], ['edu', 24, 25], ['hedge', 12, 15], ['hedge', 16, 15], ['lantern', 13, 26], ['lantern', 15, 26], ['plum', 8, 15], ['plum', 20, 15], ['maple', 24, 20], ['pine', 28, 22],
  ...lane('path', span(1, 11).map(j => [12, j])), ...lane('path', span(1, 11).map(j => [16, j])), ['gazebo', 9, 8], ['statue', 18, 8], ['den', 5, 7, 0, 2, 3], ['den', 21, 7, 0, 2, 4], ['lampions', 13, 10], ['maple', 8, 10], ['plum', 20, 10], ['plum', 3, 10], ['maple', 25, 10], ['maple', 11, 5], ['maple', 17, 5], ['flowers', 13, 9], ['flowers', 14, 9], ['flowers', 15, 9],
  ['waterfall', 2, 2], ['onsen', 23, 2], ['pine', 6, 2], ['pine', 6, 4], ['rock', 5, 5], ['maple', 22, 4], ['plum', 27, 6], ['rock', 21, 2], ['plum', 1, 7], ['pine', 27, 9], ['pagoda', 13, 3],
];
function grand(t) { fresh(t); clearing(); put('den', 13, 12, 0, 3, 0); for (let j = 16; j < 29; j++) put('path', 14, j); for (const o of GRAND) put(...o); }
const NM = ['Tofu', 'Lotos', 'Mandle', 'Oolong', 'Perla', 'Sezam', 'Kapka', 'Long', 'Rosa', 'Mrak', 'Nudle', 'Šen'];

/* ---------- shots: dur in seconds, set() once, run(t) before every frame ---------- */
const start = t => { fresh(t); demolish(S.buildings.find(b => b.type === 'maple')); };
const SHOTS = {
  hook: { dur: 2, set() { start(at(1, 9.6)); const b = S.pandas[0]; b.x = 1.55; b.z = 1.55; stay(b, 'eat', [2.6, 9]); const m = S.pandas[1]; m.x = 8; m.z = 9; stay(m, 'sit'); },
    run(t) { cam(1.55, .82, 1.6, lerp(4.5, 4.05, t / 2), .22 + t * .05, .13, { w: 3.7, fov: 32 }); caption(L10('Sedm let tu nikdo nebyl.', 'Abandoned for seven years.', '7年間、|誰もいなかった', '整整七年，|空无一人'), t, .15); if (Math.abs(t - .6) < .001) snd1('crunch'); } },
  two: { dur: 2, set() { start(at(1, 10)); const [b, m] = S.pandas; b.x = 1.7; b.z = 1.9; stay(b, 'eat', [2.4, 9]); m.x = -.1; m.z = 3.1; setAct(m, { k: 'roll', pose: 'roll', dur: 99, dir: 1.2 }); },
    run(t) { cam(.6, .5, 1.2, lerp(12, 25, ease(t / 2)), .3 + t * .06, lerp(.42, .62, ease(t / 2)), { w: lerp(9, 17, ease(t / 2)) }); caption(L10('Jen dvě tvrdohlavé pandy.', 'Except for two stubborn pandas.', '残ったのは|頑固な|パンダ2頭', '只剩两只|倔强的熊猫'), t); } },
  build: { dur: 2, set() { document.body.classList.add('side'); start(at(1, 11)); S.money = 3500; S.ch = 0; const [b, m] = S.pandas; b.x = -1.4; b.z = 2.4; stay(b, 'sit', [2, 4]); m.x = -2; m.z = 4; stay(m, 'sit', [2, 4]); startPlace('den'); Object.assign(placing, { i: 15, j: 21 }); V.moveGhost(); },
    run(t) {
      cam(1.2, .4, 3, 17.5, .3 + t * .04, .72, { w: 14, dy: TALL ? .09 : 0, dx: TALL ? 0 : -.2 }); caption(L10('Postav jim domov.', 'Build them a home.', 'おうちを|建てよう', '给它们|建个家'), t);
      const k = ease(t / .8); if (placing) { placing.i = Math.round(lerp(15, 16, k)); placing.j = Math.round(lerp(21, 17, k)); V.moveGhost(); }
      if (!this.ok) { const [x, y] = mid('#place [data-a=ok]'), q = ease((t - .55) / .45); tapAt(lerp(innerWidth * (TALL ? .55 : .3), x, q), lerp(innerHeight * .5, y, q), t > 1.02 ? 2 : 1); if (t >= 1.17) { this.ok = 1; const g = { ...placing }; placing = null; V.setGhost(null); $('#place').hidden = true; const d = build('den', g.i, g.j, 0); d.lvl = 0; snd1('build'); FX.pop(d, 'spark'); } } else tapAt(0, 0, 0);
    } },
  grow: { dur: 4, set() { start(at(1, 12)); find('den').lvl = 1; refreshB(find('den')); put('den', 16, 17, 0, 0, 1); const [b, m] = S.pandas; b.x = -.6; b.z = 3.4; stay(b, 'sit', [2, 12]); m.x = -.2; m.z = 6.4; stay(m, 'sit', [1, 12]); for (const o of S.buildings.filter(o => ['rock', 'maple'].includes(o.type) && o.j > 19)) demolish(o); V.reset();
        this.q = [...[[10, 14], [11, 14], [10, 15], [11, 15], [12, 14]].map((a, k) => [k * .09, 'arrow', ...a, 'plant']), [.5, 'pond', 11, 18, 'plant'], [1, 'swing', 15, 21, 'build'], [1.5, 'slide', 12, 22, 'plant'], ...[[13, 17], [13, 21], [15, 17], [15, 19], [15, 20], [13, 23], [15, 23], [13, 24]].map((a, k) => [2 + k * .06, 'flowers', ...a, 'plant']), [2.5, 'plum', 16, 23, 'plant'], [2.62, 'plum', 11, 26, 'plant'], [2.74, 'lantern', 15, 25, 'plant'], [2.86, 'lantern', 13, 25, 'plant'], [3, 'UP']]; },
    run(t) {
      cam(.2, .4, 4.6, lerp(18, 21, ease(t / 4)), .32 - t * .13, .7, { w: lerp(13, 16, ease(t / 4)) }); caption(L10('Zasaď bambus. Vykopej jezírko.', 'Plant bamboo. Dig a pond.', '竹を植えて、|池を掘って', '种下竹子，|挖个池塘'), t);
      while (this.q.length && this.q[0][0] <= t + .001) { const [, ty, i, j, s] = this.q.shift(); if (ty === 'UP') { for (const d of S.buildings.filter(b => b.type === 'den')) { d.lvl = d.lvl + 1; FX.refresh(d); V.repop(d); FX.pop(d, 'spark'); } snd1('good'); continue; } put(ty, i, j); snd1(s); }
      if (Math.abs(t - 3) < .02) for (const p of S.pandas) FX.pop(p, 'heart');
    } },
  slide: { dur: 2, set() { play(); const s = find('slide'), p = use(pd('Tofu', 0, 0, 'black', 14, 'm', { chub: .9 }), s); act(p).t = (SLIDE.wait + 1.95) / HOUR; },
    pre: 0, run(t) { const s = find('slide'), [x, z] = local(s, 0, .3); cam(x, 1.2, z, lerp(9, 8, t / 2), s.r * 1.57 + .62 - t * .1, .24, { w: 5.7 }); caption(L10('Budou se klouzat.', 'They slide.', 'すべって', '滑滑梯'), t); if (Math.abs(t - .8) < .01) snd1('pet'); } },
  swing: { dur: 2, set() { play(); use(pd('Lotos', 0, 0, 'brown', 14, 'f', { chub: .8 }), find('swing')); },
    run(t) { const s = find('swing'), [x, z] = local(s, 0, 0); cam(x, 1.1, z, lerp(6.6, 6.1, t / 2), s.r * 1.57 - .55 + t * .12, .14, { w: 5 }); caption(L10('Houpat.', 'They swing.', 'ゆられて', '荡秋千'), t); } },
  fight: { dur: 2, set() { play(); const a = pd('Sezam', -.6, 8.6, 'black', 14, 'm'), b = pd('Mandle', .72, 8.6, 'white', 14, 'f'); for (const [p, q] of [[a, b], [b, a]]) { stay(p, 'fight', [q.x, q.z], 'wrestle'); } const c = pd('Rosa', -1.2, 7.1, 'caramel', 3.2); stay(c, 'sit', [0, 8.6]); },
    run(t) { cam(.05, .72, 8.4, lerp(7, 6.5, t / 2), .3 - t * .12, .18, { w: 4.9 }); caption(L10('Prát.', 'They wrestle.', 'じゃれあって', '打打闹闹'), t); if (Math.abs(t - 1) < .01) { FX.pop(S.pandas[0], 'heart'); FX.pop(S.pandas[1], 'heart'); snd1('pet'); } } },
  splash: { dur: 2, set() { play(); const b = find('pond'); use(pd('Perla', 0, 0, 'caramel', 14), b, 0, 'bathe'); use(pd('Kapka', 0, 0, 'black', 6), b, 1, 'bathe'); const w = pd('Mrak', 0, 0, 'white', 4); [w.x, w.z] = local(b, -1.3, -1.7); stay(w, 'sit', local(b, 0, 0)); },
    run(t, dt) { const b = find('pond'), [x, z] = local(b, 0, 0); cam(x, .35, z, lerp(6.6, 6, t / 2), .45 + t * .12, .42, { w: 5 }); caption(L10('A cákat.', 'And splash.', '水あそび！', '泼水玩！'), t); for (const p of S.pandas.slice(0, 2)) if (rand() < .3) V.puff('drop', p.x + rand(-.6, .6), .35, p.z + rand(-.6, .6), { vy: rand(1.4, 2.6), g: 5, L: .8, s: rand(.12, .22), vx: rand(-1, 1) }); } },
  pet: { dur: 2, set() { document.body.classList.add('side'); play(); S.money = 4820; const p = pd('Tofu', .1, 10.2, 'black', 14, 'm', { chub: 1, patch: .6 }); p.mood = 88; Object.assign(p.needs, { food: 82, energy: 74, fun: 58, clean: 90, peace: 80, home: 86 }); this.p = p; stay(p, 'sit', [2, 16]); KEEP = 0; p.poop = 99; sheet = 'panda'; arg = p.id; from = null; render(true); $('#sheet').style.maxHeight = TALL ? '284px' : ''; document.head.insertAdjacentHTML('beforeend', '<style>#sheet [data-a=tree]{display:none}</style>'); },
    run(t) {
      const p = this.p; cam(p.x, .6, p.z, lerp(8, 6.9, ease(t / 2)), .35, .5, { w: 5.2, dy: TALL ? .13 : 0, dx: TALL ? 0 : -.2 }); caption(L10('Podrbej je.', 'Give belly rubs.', 'おなかを|なでなで', '揉揉|小肚皮'), t); const [x, y] = mid('#sheet [data-a=pet]'), q = ease(t / .7);
      tapAt(lerp(innerWidth * (TALL ? .7 : .3), x, q), lerp(innerHeight * .45, y, q), t < 1.25 ? (t > .74 && t < .92 ? 2 : 1) : 0);
      if (t >= .9 && !this.ok) { this.ok = 1; setAct(p, { k: 'petted', pose: 'back', dur: 99, rotTo: 2.6 }); p.needs.fun = 78; p.mood = 94; FX.pop(p, 'heart'); snd1('pet'); } if (this.ok && Math.abs((t * 30) % 14) < .5) FX.pop(p, 'heart'); isDirty = false; live(); $('#plab').textContent = tr(label(p));
    } },
  cubs: { dur: 3, set() { play(); const m = pd('Bao', -.5, 4.2, 'black', 16, 'f', { chub: .9 }); this.L = [m]; go(m, [[-.5, 15]]); [['black', 2.6], ['brown', 2.3], ['white', 2.4], ['caramel', 2.1]].forEach(([f, a], i) => { const c = pd('Čaj' + i, (i % 2 ? -.72 : -.28), 2.95 - i * .86, f, a, i % 2 ? 'm' : 'f'); c.m = m.id; go(c, [[(i % 2 ? -.72 : -.28), 13.7 - i * .86]]); this.L.push(c); }); this.L.forEach(p => { p.rot = 0; }); },
    run(t) { const z = this.L[0].z; cam(-.4, .45, z - 1.5, lerp(8, 9, t / 3), lerp(.5, -.3, ease(t / 3)), .36, { w: 6.6 }); caption(L10('Vychovej mláďata všech barev.', 'Raise cubs of every colour.', 'いろんな色の|赤ちゃんを|育てよう', '养育各种毛色的|熊猫宝宝'), t); if (Math.abs(t - 1.5) < .01) for (const p of this.L) FX.pop(p, 'heart'); } },
  feed: { dur: 3, set() {
      document.body.classList.add('side', 'hi'); grand(at(5, 14)); crowd(); S.stat.adopted = 4; const P = S.pandas, day0 = S.t;
      S.feed = []; const g = f => P.find(p => fur(p) === f && stage(p) === 'adult');
      const real = (key, u, p, sc, likes, h, rep) => { const [T, i] = key; S.feed.push({ id: S.next++, key: 'r' + S.feed.length, k: T.k, u, h: day0 - h, sc, raw: T.t[i], f: p?.sex === 'f' ? 1 : 0, v: { n: p?.name }, tags: T.h.slice(0, 2), p: p?.id ?? 0, n: p?.name ?? '', g: p?.genes, s: p ? +sizeOf(p).toFixed(2) : 1, q: 0, se: 1, likes, c: rep }); };
      const T0 = q => { const T = TPL.find(T => T.t.some(x => x.startsWith(q))); return [T, T.t.findIndex(x => x.startsWith(q))]; };
      real(T0('Zlatá socha pandy'), 'ota.kritik', null, 'land:statue', 512, 9, []); real(T0('Horké prameny pro pandy'), 'simca.kresli', g('white'), 'toy:onsen', 1180, 6, []); real(T0('Seděli jsme u jezírka'), 'foti_to_mobilem', g('brown'), 'toy:pond', 934, 4, []); real(T0('Plyšák v karamelové'), 'vikend_v_horach', g('caramel'), 'toy:swing', 2048, 2, []); real(T0('Šla jsem si koupit magnet'), 'matcha.madla', g('black'), 'self', 1427, 1, []);
      S.feed.forEach(o => V.photo(o)); feedTop = 1e9; sheet = 'feed'; arg = null; render(true); document.querySelectorAll('.ph').forEach(e => { const o = S.feed.find(q => q.id === +e.dataset.ph); e.src = V.photo(o); }); $('#sheet').style.cssText = TALL ? 'max-height:none;height:535px;bottom:46px!important' : 'max-height:620px;height:620px;width:430px'; },
    run(t) { cam(0, .5, 4, 30, .4 + t * .04, .6, { w: 20, dx: TALL ? 0 : -.18 }); caption(L10('Proslav je na Pandagramu.', 'Go viral on Pandagram.', 'パンダグラムで|人気者に', '在熊猫圈|人气爆棚'), t); const b = $('.feed'), arts = [...document.querySelectorAll('.post')], y = n => arts[n] ? arts[n].offsetTop - arts[0].offsetTop : 0; let s = 0; for (const [n, T] of [[1, 1], [2, 2]]) s += (y(n) - y(n - 1)) * out((t - T) / .45); b.scrollTop = s; const k = [1, 2].find(T => t > T - .12 && t < T + .22); tapAt(...(k ? [mid('#sheet')[0] + 60, innerHeight * lerp(.66, .5, sat((t - k + .12) / .34))] : [0, 0]), k ? 2 : 0); } },
  lapse: { dur: 6, set() { start(at(1, 13)); find('den').color = 0; this.q = GRAND.map((o, k) => o); const n = this.q.length; this.when = k => .5 + Math.pow(k / n, .82) * 4.5; this.k = 0; this.wait = []; this.par = [[.5, 3], [.5, 5], [1, 6], [1, 8], [2.5, 1], [3, 0], [3, 2]]; for (const o of S.buildings.filter(o => !['den', 'path'].includes(o.type))) demolish(o); V.reset(); [[1.7, 1.9], [-.8, 3.6]].forEach(([x, z], i) => { const p = S.pandas[i]; p.x = x; p.z = z; stay(p, 'sit', [2, 14]); }); this.pop = 0; this.home = find('den'); this.day = 0; },
    run(t) {
      const k = ease(t / 5.6); cam(lerp(.3, 0, k), .4, lerp(1.6, .3, k), lerp(15, 60, k), lerp(.75, -.3, k), lerp(.5, .82, k), { w: lerp(11, 36, k), dy: TALL ? lerp(-.05, -.08, k) : .02 }); caption(t < 3 ? L10('Z jednoho doupěte…', 'From one little den…', '小さな|ねぐらから…', '从一个小窝…') : L10('…celá rezervace.', '…to a whole sanctuary.', '…大きな|保護区へ', '…到一整片|保护区'), t < 3 ? t : t - 3, .1);
      const d = Math.min(8.4, 1 + t * 1.35); S.t = at(Math.floor(d), 13.5); // spring, summer and autumn pass by at the same hour of the day
      while (this.par.length && this.par[0][0] <= t) { S.parcels[this.par.shift()[1]] = 1; V.lotsSync(); V.paint(); V.tuftSync(); }
      let made = 0; while (this.k < this.q.length && this.when(this.k) <= t) { const o = this.q[this.k++]; if (canPlace(o[0], o[1], o[2], o[3] || 0)) put(...o); else if (t < 5) { this.wait.push(o); } made++; } this.wait = this.wait.filter(o => !canPlace(o[0], o[1], o[2], o[3] || 0) || !put(...o)); if (made && (this.n = (this.n || 0) + 1) % 3 === 0) snd1('plant');
      for (const [T, l] of [[1.5, 1], [2.5, 2], [4, 3]]) if (t >= T && this.home.lvl < l) { this.home.lvl = l; FX.refresh(this.home); V.repop(this.home); snd1('build'); }
      if (t > 1 && this.pop < Math.floor((t - 1) * 4.5) && this.pop < 18) { this.pop++; const p = pd(NM[this.pop % 12] + this.pop, 0, 0, ['black', 'black', 'brown', 'black', 'caramel', 'white'][this.pop % 6], this.pop % 4 === 3 ? 3.5 : 14); placeFree(p); wander(p, 4); }
    } },
  winter: { dur: 2, set() { grand(at(11, 12.5)); season01(1, .8); const b = find('onsen');['black', 'brown', 'white', 'caramel'].forEach((f, i) => use(pd(NM[i], 0, 0, f, i === 2 ? 7 : 14), b, i, 'bathe')); },
    run(t) { const b = find('onsen'), [x, z] = local(b, 0, 0); cam(x, .4, z, lerp(9.6, 8.6, t / 2), .25 - t * .1, .42, { w: 6 }); caption(L10('V zimě do horkých pramenů.', 'Hot springs in the snow.', '雪の日は|温泉へ', '下雪天|泡温泉'), t); for (let i = 0; i < 2; i++) if (rand() < .3) V.puff('steam', x + rand(-1.6, 1.6), .25, z + rand(-1, 1), { s: rand(.5, 1.1), vy: .5, L: 2.4, o: .3 }); } },
  fest: { dur: 3, set() { grand(at(5, 21.6)); S.buildings.filter(b => ['lookout', 'tea', 'hedge'].includes(b.type)).forEach(demolish); S.fest = { s: S.t - .1, on: 1 }; [['black', -1.1, 7], ['brown', .1, 6.3], ['white', 1.3, 7.1], ['caramel', .55, 8]].forEach(([f, x, z], i) => { const p = pd(NM[i], x, z, f, i === 3 ? 3 : 14); stay(p, 'sit', [x * .4, -6]); }); },
    run(t) { const k = ease(t / 3); cam(0, lerp(1.1, 1.7, k), lerp(5.6, 4, k), lerp(8.6, 10.6, k), lerp(-.12, .05, k), lerp(.16, .22, k), { w: lerp(8, 10.6, k), fov: 45, dy: TALL ? -.06 : .1 }); caption(L10('V noci rozsviť lampiony.', 'Light up the night.', '夜は|ちょうちんを|灯そう', '夜里|点亮灯笼'), t); for (let i = 0; i < 2; i++) if (rand() < .33) V.puff('lamp', rand(-8, 8), rand(.4, 1.5), rand(-12, 7), { s: rand(.45, .8), vy: rand(.7, 1.3), vx: rand(-.15, .15), L: 9 }); } },
  release: { dur: 3, set() { fresh(at(2, 17.3)); clearing(); for (const [i, j] of [[10, 3], [19, 4], [11, 7], [18, 8]]) put('plum', i, j); for (const [i, j] of [[12, 6], [17, 6], [12, 3], [17, 2], [13, 8], [16, 9]]) put('flowers', i, j); for (let j = 0; j < 14; j++) put('path', 14, j); const p = this.p = pd('Moči', -.45, -8.2, 'black', 14, 'm'); p.rot = Math.PI; go(p, [[-.45, -17]]); const q = pd('Bao', -1.5, -5.6, 'black', 16); stay(q, 'sit', [-.9, -20]); },
    run(t) { const k = ease(t / 3); cam(-.3, lerp(1.1, 2.2, k), lerp(-7.2, -9, k), lerp(8.2, 9.4, k), .16 - k * .2, .1, { w: 7, fov: 38 }); caption(L10('A jednou je pusť domů do hor.', 'And one day, set them free.', 'いつか、|山へ帰そう', '终有一天，|送它们回山林'), t); $('#white').style.opacity = ease((t - 2.6) / .4); } },
  end: { dur: 4, set() { grand(at(2, 10.5)); S.buildings.filter(b => ['lookout', 'tea'].includes(b.type) || b.type === 'lantern' && b.j > 21 || b.type === 'flowers' && b.j > 22).forEach(demolish); crowd(); S.pandas = S.pandas.filter(p => !act(p).path); [['black', -1.75, 6.6], ['caramel', -.5, 7.6], ['brown', .55, 6.4], ['white', 1.75, 6.9]].forEach(([f, x, z], i) => { const p = pd('Q' + i, x, z, f, i === 1 ? 3.4 : 14); stay(p, i === 3 ? 'eat' : 'sit', [x * .6, 30]); }); $('#end').innerHTML = `<h1>${L10('Pandí<br>údolí', 'Panda<br>Valley', 'パンダの谷', '熊猫谷')}</h1><p>${L10('Zdarma v prohlížeči,<br>na telefonu i počítači', 'Free in your browser,<br>on phone and computer', 'ブラウザで無料<br>スマホでもPCでも', '浏览器免费畅玩<br>手机电脑都可以')}</p><div><b>jechtom.github.io/panda-valley</b></div>`; if (!TALL) { $('#end h1').innerHTML = L10('Pandí údolí', 'Panda Valley', 'パンダの谷', '熊猫谷'); $('#end p').innerHTML = $('#end p').innerHTML.replace('<br>', ' '); } $('#end').style.display = 'block'; },
    run(t) { cam(-.1, 1.2, 6.5, lerp(8.7, 8.1, out(t / 4.5)), .06 - t * .02, .16, { w: 8.6, fov: TALL ? 52 : 44, dy: TALL ? -.2 : -.17 }); visitors = []; caption('', t); $('#white').style.opacity = 1 - ease(t / .4); const [h, p, d] = $('#end').children, pop = (e, T) => { const k = (t - T) / .35, q = k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2); e.style.opacity = sat(k * 3); e.style.transform = `scale(${.5 + .5 * q})`; }; pop(h, .2); pop(p, .7); pop(d, 1.2); if (t > 1.6) d.style.transform = `scale(${1 + Math.max(0, Math.sin((t - 1.5) * Math.PI * 2)) * .045})`; } },
};
function placeFree(p) { for (let k = 0; k < 60; k++) { const x = rand(-13, 13), z = rand(-13, 13), [i, j] = tileOf(x, z); if (open(i, j) && !occ[idx(i, j)] && Math.hypot(x, z) < 6 + S.parcels.filter(Boolean).length * 1.4) { p.x = x; p.z = z; return; } } }
function crowd() { const F = ['black', 'brown', 'black', 'white', 'black', 'caramel']; let n = 0; for (const [t, s] of [['slide', 0], ['swing', 0], ['ball', 0], ['hammock', 0], ['pond', 0], ['pond', 1], ['tower', 0], ['log', 0]]) use(pd(NM[n], 0, 0, F[n++ % 6], 14), find(t), s, t === 'pond' ? 'bathe' : 'play'); for (let i = 0; i < 6; i++) { const p = pd('V' + i, 0, 0, F[i], i % 3 ? 14 : 3.5); placeFree(p); wander(p, 5); } }
// a summer playground for close-ups
function play() {
  fresh(at(4, 10.5)); clearing(); for (let j = 12; j < 29; j++) put('path', 14, j); put('den', 9, 11, 0, 1, 1); put('den', 17, 11, 0, 2, 0); put('den', 5, 12, 0, 1, 2);
  put('slide', 11, 18); put('swing', 17, 18); put('pond', 7, 18); put('log', 18, 24); put('ball', 10, 24); put('tower', 20, 20); put('hammock', 6, 24);
  for (const [i, j] of [[9, 15], [10, 15], [11, 15], [18, 15], [19, 15], [20, 15], [21, 16], [8, 16]]) put(i % 2 ? 'arrow' : 'umbrella', i, j);
  for (const [i, j] of [[13, 17], [15, 17], [13, 20], [15, 21], [12, 22], [16, 24], [13, 26], [16, 16], [12, 16], [10, 21], [6, 21], [6, 17], [20, 18], [9, 17], [15, 26], [17, 22]]) put('flowers', i, j);
  for (const [i, j] of [[12, 14], [16, 15], [22, 19], [5, 19], [23, 22]]) put('plum', i, j); for (const [i, j] of [[13, 15], [15, 15], [13, 23], [15, 23]]) put('lantern', i, j); put('maple', 3, 24); put('maple', 21, 24); put('feeder', 14, 11);
  S.pandas = []; S.t = at(4, 10.5);
}

/* ---------- driver ---------- */
let shot = null;
function prepare(name) { shot = SHOTS[name]; window.SEAS = null; shot.set(); V.reset(); if (shot.pre !== 0) for (let i = 0; i < 45; i++) tick(1 / 30, 0, true); else for (let i = 0; i < 3; i++) tick(1 / 30, 0, true, true); return shot.dur; }
const care = () => { if (KEEP) for (const p of S.pandas) { Object.assign(p.needs, { food: 90, energy: 95, fun: 90, clean: 90, peace: 90, home: 90 }); p.sick = 0; p.poop = 99; p.home ||= 1; p.tried = day(); } S.poops = []; }; // nobody asks for anything on camera
function tick(dt, t, warm, still, skip) {
  window.NOW += dt * 1000; CLOCK = t; window.SKIP = warm || skip; const keep = warm && ['release', 'cubs', 'slide'].includes(Object.keys(SHOTS).find(k => SHOTS[k] === shot));
  care();
  if (!keep && !still) { if (!warm) { const n = 2; for (let i = 0; i < n; i++) step(dt / n); } else step(dt); }
  if (!warm) shot.run(t, dt); care(); if (window.SEAS) V.seas(...window.SEAS); V.frame(dt, dt); if (window.SEAS) V.seas(...window.SEAS);
  for (const a of document.getAnimations()) { a.pause(); a.currentTime = 1e5; }
}
