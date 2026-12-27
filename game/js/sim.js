// Simulation: time, needs, panda decisions, economy, breeding, story. Knows nothing about rendering;
// talks to the rest of the game through FX (filled in by view.js) and UI (filled in by ui.js).
let S = null;
const FX = { pop() { }, sound() { }, refresh() { }, rain() { }, remove() { }, ground() { } };
const UI = { toast() { }, letter() { }, dirty() { } };
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const day = () => Math.floor(S.t / 24) + 1, hour = () => S.t % 24, dayf = () => S.t / 24;
const season = () => Math.floor(((day() - 1) % YEAR) / SEASON_DAYS), year = () => Math.floor((day() - 1) / YEAR) + 1;
const isNight = () => hour() < 6 || hour() >= 21;
const panda = id => S.pandas.find(p => p.id === id);
const avgMood = () => S.pandas.length ? S.pandas.reduce((a, p) => a + p.mood, 0) / S.pandas.length : 0;
const ageOf = p => dayf() - p.born;
const stage = p => { const a = ageOf(p); return a < AGE.infant ? 'infant' : a < AGE.cub ? 'cub' : a < AGE.young ? 'young' : 'adult'; };
const STAGE = { infant: 'Novorozeně', cub: 'Mládě', young: 'Dospívající', adult: 'Dospělá panda' };
const sizeOf = p => { const a = ageOf(p); return a < AGE.infant ? .36 + a / AGE.infant * .1 : a < AGE.young ? .46 + (a - AGE.infant) / (AGE.young - AGE.infant) * .54 : 1; };
const fur = p => { const g = p.genes.c.slice().sort().join(''); return g === 'bb' ? 'brown' : g === 'ww' ? 'white' : g === 'bw' ? 'caramel' : 'black'; };
const has = (p, t) => p.trait.includes(t);
const earn = (v, k) => { S.money += v; if (S.post && k !== 'build' && k !== 'grant') S.post.earned += v; S.led[k] = (S.led[k] || 0) + v; UI.dirty(); };
const spend = (v, k) => { S.money -= v; S.led[k] = (S.led[k] || 0) - v; UI.dirty(); };
const bySex = (p, f, m) => p.sex === 'f' ? f : m;

/* ---------- pandas ---------- */
function mkPanda(o = {}) {
  const sex = o.sex ?? pick(['f', 'm']), used = new Set(S.pandas.map(p => p.name)), free = NAMES[sex].filter(n => !used.has(n));
  const tr = Object.keys(TRAITS), t1 = pick(tr); let t2 = pick(tr); while (t2 === t1 || (t1 + t2).match(/samotardruzny|druznysamotar/)) t2 = pick(tr);
  const al = () => { const r = Math.random(); return r < .66 ? 'N' : r < .87 ? 'b' : 'w'; };
  return { id: S.next++, name: o.name ?? (free.length ? pick(free) : 'Panda ' + S.next), sex, born: dayf() - (o.age ?? 14), m: o.m ?? 0, f: o.f ?? 0,
    genes: o.genes ?? { c: [al(), al()], patch: Math.random(), ear: Math.random(), chub: Math.random() }, trait: o.trait ?? [t1, t2],
    needs: { food: 75, energy: 80, fun: 60, clean: 80, peace: 70, home: 40 }, fav: o.fav ?? pick(FAV), mood: 62, aff: {}, home: 0, sick: 0, frail: 0, preg: null, lastCub: -99, tried: 0, low: 0, pet: -99, x: 0, z: 0, rot: 0, poop: rand(4, 14), last: '' };
}
function addPanda(p, x, z) { p.x = x; p.z = z; S.pandas.push(p); S.tree[p.id] = { n: p.name, m: p.m, f: p.f, s: p.sex, b: p.born, g: p.genes, d: day(), o: p.m ? '' : p.from }; if (!S.furs.includes(fur(p))) { S.furs.push(fur(p)); if (S.furs.length > 1) log('star', `V údolí se poprvé objevila nová barva srsti: ${FURS[fur(p)].name.toLowerCase()}. Nositel: ${p.name}.`, p.id); } assignHomes(); UI.dirty(); return p; }
const gone = (p, x) => Object.assign(S.tree[p.id], { x, xd: day() }); // x: 'wild' in the mountains, 'away' at another station
const POST0 = { earned: 0, vis: 0, born: 0, loaned: 0, fest: 0 }; // counted only after the story is finished
function defaults() { // fields unknown to older saves
  S.feed ??= []; S.feedSeen ??= 0; S.lsort ??= 0; S.fest ??= null; S.lastFest ??= 0; S.away ??= []; S.spUsed ??= []; S.epi ??= null; S.epiLast ??= -9999; if (S.ch >= STORY) S.post ??= { ...POST0 };
  for (const p of [...S.pandas, ...S.offers]) p.fav ??= FAV[p.id * 7 % FAV.length];
  if (!S.log) { S.log = []; if (S.t > 24) { for (const p of S.pandas) if (p.m) S.log.push({ d: Math.max(1, Math.floor(p.born) + 1), k: 'cub', t: `Narození: ${p.name}.`, p: p.id }); S.log.sort((a, b) => a.d - b.d); log('book', 'Stanice si začala psát deník. Starší události už si pamatují jen pandy.'); } }
}
// the game used to have another name; older entries and posts take over the new one
const RENAMED = [['Stojíte uprostřed bambusu, fouká vítr a najednou víte, proč se to tu jmenuje Údolí šepotu.', 'Stojíte uprostřed bambusu, fouká vítr a najednou nikam nespěcháte.'], ['údolí šepotu,', 'Pandí údolí,'], ['z Údolí šepotu', 'z Pandího údolí'], ['Údolí šepotu', 'Pandí údolí'], ['údolíšepotu', 'pandíúdolí']];
function migrate() { defaults(); for (const k of ['log', 'feed']) S[k] = JSON.parse(RENAMED.reduce((s, [a, b]) => s.replaceAll(a, b), JSON.stringify(S[k]))); for (const p of S.pandas.filter(p => p.loan)) toAway(p); S.pandas = S.pandas.filter(p => S.tree[p.id]?.x !== 'wild'); S.feed = S.feed.filter(o => !/zvuk/.test(o.txt || '')); // saves from an older version: fill in whatever can be worked out
  const first = Math.min(...Object.keys(S.tree)); if (S.tree[first] && !S.tree[first].o) S.tree[first].o = 'původní stanice'; // Bao
  for (const id in S.tree) { const T = S.tree[id], p = panda(+id); if (!T.g && p) { T.g = p.genes; T.b = p.born; } if (!p && !T.x && !S.away.some(q => q.id === +id)) T.x = S.wild.includes(T.n) ? 'wild' : 'away'; }
}
function kin(a, b) { // coefficient of kinship from the family tree
  if (!a || !b) return 0; const T = S.tree;
  if (a === b) return .5 * (1 + (T[a] ? kin(T[a].m, T[a].f) : 0));
  if (a < b) [a, b] = [b, a]; const n = T[a]; return n ? .5 * (kin(n.m, b) + kin(n.f, b)) : 0;
}
const kinName = k => k >= .2 ? 'blízcí příbuzní' : k >= .06 ? 'vzdálení příbuzní' : 'nepříbuzní';
function assignHomes() {
  const dens = S.buildings.filter(b => b.type === 'den'), used = {}; for (const p of S.away) { if (!dens.some(d => d.id === p.home)) p.home = 0; if (p.home) used[p.home] = (used[p.home] || 0) + 1; } // pandas on loan keep their place
  const minor = p => { const s = stage(p); return (s === 'infant' || s === 'cub') && panda(p.m); };
  for (const p of S.pandas) { if (minor(p)) { p.home = panda(p.m).home; continue; } if (!dens.some(d => d.id === p.home) || (used[p.home] || 0) >= DEN[dens.find(d => d.id === p.home).lvl].cap) p.home = 0; if (p.home) used[p.home] = (used[p.home] || 0) + 1; }
  for (const p of S.pandas) if (!p.home && !minor(p)) { const d = dens.find(d => (used[d.id] || 0) < DEN[d.lvl].cap); if (d) { p.home = d.id; used[d.id] = (used[d.id] || 0) + 1; } }
  for (const p of S.pandas) if (minor(p)) p.home = panda(p.m).home;
}

/* ---------- map ---------- */
const occ = new Int32Array(N * N);
const idx = (i, j) => j * N + i, inMap = (i, j) => i >= 0 && j >= 0 && i < N && j < N;
const parcelOf = (i, j) => Math.floor(j / PARCEL) * 3 + Math.floor(i / PARCEL);
const open = (i, j) => inMap(i, j) && S.parcels[parcelOf(i, j)];
const dims = (t, r) => r % 2 ? [B[t].h, B[t].w] : [B[t].w, B[t].h];
const center = b => { const [w, h] = dims(b.type, b.r); return [b.i + w / 2 - HALF, b.j + h / 2 - HALF]; };
const local = (b, x, z) => { const [cx, cz] = center(b), a = b.r * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return [cx + x * c + z * s, cz - x * s + z * c]; };
const bld = id => S.buildings.find(b => b.id === id);
const tileOf = (x, z) => [clamp(Math.floor(x + HALF), 0, N - 1), clamp(Math.floor(z + HALF), 0, N - 1)];
function rebuildOcc() { occ.fill(0); for (const b of S.buildings) { const [w, h] = dims(b.type, b.r); for (let a = 0; a < w; a++) for (let c = 0; c < h; c++) occ[idx(b.i + a, b.j + c)] = b.id; } solid.fill(0); for (const b of S.buildings) { const [w, h] = dims(b.type, b.r); for (let a = 0; a < w; a++) for (let c = 0; c < h; c++) solid[idx(b.i + a, b.j + c)] = B[b.type].solid ? 2 : b.type === 'path' ? 1 : 0; } FX.ground(); }
const solid = new Uint8Array(N * N);
function canPlace(t, i, j, r, ignore = 0) { const [w, h] = dims(t, r); for (let a = 0; a < w; a++) for (let c = 0; c < h; c++) { const x = i + a, y = j + c; if (!open(x, y)) return false; const o = occ[idx(x, y)]; if (o && o !== ignore) return false; if (y === N - 1 && (x === 14 || x === 15)) return false; } return true; }
function build(t, i, j, r = 0, free) {
  const b = { id: S.next++, type: t, i, j, r }; if (t === 'den') { b.lvl = 0; b.color = Math.floor(rand(5)); } if (B[t].grow) b.stock = free ? 4 : 2; if (t === 'feeder') b.stock = 12;
  S.buildings.push(b); if (!free) { spend(B[t].cost, 'build'); if (['work', 'lux', 'home'].includes(B[t].cat) || t === 'pond') log('hammer', `Nová stavba: ${b.type === 'den' ? 'doupě pro další pandu' : B[t].name.toLowerCase()}.`); } rebuildOcc(); clearOut(b); if (t === 'den') assignHomes(); refreshB(b); UI.dirty(); return b;
}
function clearOut(b) { // nobody may stay walled in; planned routes are recalculated
  if (!B[b.type].solid) return; for (const p of S.pandas) { const [i, j] = tileOf(p.x, p.z), a = act(p); if (a.end && !a.path) continue; if (occ[idx(i, j)] === b.id) { const e = edgeSpot(b, p.x, p.z); if (e) [p.x, p.z] = e; stop(p); } else if (a.path && a.k !== 'leave' && a.path.some(([x, z]) => { const [u, v] = tileOf(x, z); return occ[idx(u, v)] === b.id && a.b !== b.id; })) stop(p); }
}
const refund = b => Math.round((B[b.type].cost + (b.type === 'den' ? DEN.slice(1, b.lvl + 1).reduce((a, d) => a + d.cost, 0) : b.lvl ? UP[b.type].cost : 0)) * .6);
const nextUp = b => b.type === 'den' ? DEN[b.lvl + 1] : b.lvl ? null : UP[b.type];
const low = s => s[0].toLowerCase() + s.slice(1);
const bName = b => b.type === 'den' ? DEN[b.lvl].name : b.lvl ? UP[b.type].name : B[b.type].name;
function demolish(b) { S.buildings = S.buildings.filter(q => q !== b); earn(refund(b), 'build'); FX.remove(b); rebuildOcc(); assignHomes(); S.pandas.forEach(p => { const a = act(p); if (a.b === b.id) stop(p); }); UI.dirty(); }
const refreshB = b => FX.refresh(b);
function bloomKill() { S.buildings.forEach(b => { if (b.type === S.bloom) { b.stock = 0; b.dead = S.t + 60; refreshB(b); } }); }
function rain(h) { S.rain = S.t + h; }

// A* over tiles; returns world points. If there is no route, walk straight.
function route(x0, z0, x1, z1) {
  const [si, sj] = tileOf(x0, z0), [ei, ej] = tileOf(x1, z1), s = idx(si, sj), e = idx(ei, ej); if (s === e) return [[x1, z1]];
  const cost = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), openL = [[0, s]]; cost[s] = 0; let found = false, guard = 0;
  while (openL.length && guard++ < 2500) {
    let bi = 0; for (let k = 1; k < openL.length; k++) if (openL[k][0] < openL[bi][0]) bi = k; const [, u] = openL.splice(bi, 1)[0]; if (u === e) { found = true; break; }
    const ui = u % N, uj = (u / N) | 0;
    for (let d = 0; d < 8; d++) {
      const di = [1, -1, 0, 0, 1, 1, -1, -1][d], dj = [0, 0, 1, -1, 1, -1, 1, -1][d], i = ui + di, j = uj + dj; if (!inMap(i, j)) continue; const v = idx(i, j);
      if (v !== e && (solid[v] === 2 && occ[v] !== occ[s] || !open(i, j))) continue; if (d > 3 && (solid[idx(ui + di, uj)] === 2 || solid[idx(ui, uj + dj)] === 2)) continue;
      const c = cost[u] + (d > 3 ? 1.41 : 1) * (solid[v] === 1 ? .6 : occ[v] ? 1.8 : 1); if (c < cost[v]) { cost[v] = c; from[v] = u; openL.push([c + Math.hypot(i - ei, j - ej) * .6, v]); }
    }
  }
  if (!found) return [[x1, z1]]; const P = []; let u = e; while (u !== s && u >= 0) { P.push([u % N - HALF + .5, ((u / N) | 0) - HALF + .5]); u = from[u]; } P.reverse(); P[P.length - 1] = [x1, z1]; return P;
}
function edgeSpot(b, x, z) { // free spot next to a building, closest to (x,z)
  const [w, h] = dims(b.type, b.r); let best = null, bd = 1e9;
  for (let a = -1; a <= w; a++) for (let c = -1; c <= h; c++) { if (a >= 0 && a < w && c >= 0 && c < h) continue; const i = b.i + a, j = b.j + c; if (!open(i, j) || solid[idx(i, j)] === 2) continue; const X = i - HALF + .5, Z = j - HALF + .5, d = Math.hypot(X - x, Z - z); if (d < bd) { bd = d; best = [X, Z]; } }
  return best;
}

/* ---------- what a panda does ---------- */
const ACT = new Map(); // not needed in saves
const act = p => { let a = ACT.get(p.id); if (!a) ACT.set(p.id, a = { k: 'idle', pose: 'stand', t: 0, dur: 1 }); return a; };
const setAct = (p, o) => ACT.set(p.id, { t: 0, dur: 1, pose: 'stand', ...o });
const stop = p => setAct(p, { k: 'idle', pose: 'stand', dur: rand(.05, .3) });
const usersOf = (bid, skip) => S.pandas.filter(q => q !== skip && act(q).b === bid);
const label = p => { const a = act(p), w = a.path ? 'Míří ' : ''; return a.path ? w + ({ eat: 'za jídlem', sleep: 'spát', play: 'si hrát', bathe: 'do jezírka', wrestle: 'za kamarádem', court: 'na schůzku', leave: 'do hor', loan: 'na cestu do zoo', follow: 'za mámou' }[a.k] ?? 'na průzkum') : ({ eat: 'Žvýká', sleep: 'Spí', play: 'Hraje si', bathe: 'Užívá si koupel', wrestle: 'Pere se s kamarádem', court: 'Namlouvá si', roll: 'Válí sudy', infant: 'Spinká u mámy', petted: 'Drbe se', sick: 'Je jí špatně', treat: 'Mlsá' }[a.k] ?? 'Rozhlíží se'); };
const SLOT = {
  ball: [{ at: [0, 0, 0], pose: 'juggle' }], log: [{ at: [0, .5, 0], rot: 1.57, pose: 'drape' }], swing: [{ at: [0, .42, 0], pose: 'sit' }], hammock: [{ at: [0, .4, 0], rot: 1.57, pose: 'back' }],
  slide: [{ at: [0, 0, -1.6], pose: 'climb' }], tower: [{ at: [0, 1.4, -.3], pose: 'sit' }, { at: [0, .77, .4], pose: 'sit' }],  onsen: [[-1.05, .3, .5], [-.35, -.45, .1], [.45, .4, -.2], [1.1, -.25, -.6]].map(([x, z, r]) => ({ at: [x, -.3, z], rot: r, pose: 'soak' })), pond: [{ at: [-.4, -.02, .35], rot: .6, pose: 'swim' }, { at: [.45, -.02, -.25], rot: -2.2, pose: 'swim' }],
};
const SLIDE = { wait: 1.2, ride: 3.5, lap: 7.5 }; // seconds: walking up to the ladder, the ride, the ride plus walking back round
SLIDE.dur = SLIDE.wait + SLIDE.lap + SLIDE.ride; // always ends at the bottom
const ENTRY = { slide: [0, -2.2], tower: [0, 1.7], swing: [0, 1.2] };
function goTo(p, x, z, o) { setAct(p, { ...o, path: route(p.x, p.z, x, z), tx: x, tz: z }); }
function tryEat(p) {
  let best = null, bs = -1e9; const [px, pz] = [p.x, p.z];
  for (const b of S.buildings) { const d = B[b.type]; if (!d.food || b.stock < 1) continue; const u = usersOf(b.id, p).length; if (u >= (d.grow ? 1 : 2)) continue; const [x, z] = center(b), s = d.food + Math.min(b.stock, 3) * 4 - Math.hypot(x - px, z - pz) * 2.2 + rand(6); if (s > bs) { bs = s; best = b; } }
  if (!best) { p.want = 'food'; return false; } const [x, z] = center(best); let a = Math.atan2(px - x, pz - z);
  let sx, sz; if (best.type === 'feeder') { const e = edgeSpot(best, px, pz); if (!e) return false;[sx, sz] = e; } else { for (let k = 0; k < 8; k++) { sx = x + Math.sin(a) * .78; sz = z + Math.cos(a) * .78; const [i, j] = tileOf(sx, sz); if (open(i, j) && solid[idx(i, j)] !== 2) break; a += .8; } }
  goTo(p, sx, sz, { k: 'eat', b: best.id, face: [x, z], dur: 1.1 }); return true;
}
const BED = [[-.84, .3], [.84, .3], [0, -.55], [0, .5], [-.37, 1.3], [.37, 1.3], [0, .6]]; // places in the home side by side, cubs in front
function trySleep(p) {
  const h = bld(p.home); if (h) { const tk = usersOf(h.id, p).filter(q => act(q).k === 'sleep').map(q => act(q).slot), small = stage(p) === 'cub', si = (small ? [4, 5, 6, 0, 1, 2, 3] : [0, 1, 2, 3, 4, 5, 6]).find(i => !tk.includes(i)) ?? 0, [x, z] = local(h, ...BED[si]), e = edgeSpot(h, ...local(h, 0, 2)); if (e) { goTo(p, e[0], e[1], { k: 'sleep', b: h.id, slot: si, end: [x, z], y: h.lvl > 1 ? .4 : h.lvl ? .28 : .1, rotTo: h.r * Math.PI / 2 + rand(-.15, .15), pose: Math.random() < .6 ? 'sleep' : 'curl', dur: 99 }); return true; } }
  setAct(p, { k: 'sleep', pose: 'curl', dur: 99, rough: 1 }); if (!h) p.want = 'home'; return true;
}
function tryToy(p, bath) {
  const L = S.buildings.filter(b => (bath ? B[b.type].bath : B[b.type].fun) && usersOf(b.id, p).length < B[b.type].slots); if (!L.length) return false;
  L.sort((a, b) => sc(b) - sc(a)); function sc(b) { const [x, z] = center(b); b._s ??= 0; return (B[b.type].fun || B[b.type].bath || 0) * (b.type === p.last ? .4 : 1) - Math.hypot(x - p.x, z - p.z) * 1.3; }
  const b = L[Math.random() < .7 ? 0 : Math.min(1, L.length - 1)], taken = usersOf(b.id, p).map(q => act(q).slot), si = SLOT[b.type].findIndex((_, i) => !taken.includes(i)), sl = SLOT[b.type][si], end = local(b, sl.at[0], sl.at[2]);
  const e = edgeSpot(b, ...(ENTRY[b.type] ? local(b, ...ENTRY[b.type]) : [p.x, p.z])); if (!e) return false; goTo(p, e[0], e[1], { k: bath ? 'bathe' : 'play', b: b.id, slot: si, end, y: sl.at[1], rotTo: b.r * Math.PI / 2 + (sl.rot || 0), pose: sl.pose, dur: bath ? 1.3 : b.type === 'slide' ? SLIDE.dur / HOUR : 1.6 }); return true;
}
function tryFriend(p) {
  if (has(p, 'samotar') && Math.random() < .6) return false;
  const L = S.pandas.filter(q => q !== p && stage(q) !== 'infant' && !q.sick && ['idle', 'look', 'wander'].includes(act(q).k) && Math.hypot(q.x - p.x, q.z - p.z) < 11); if (!L.length) return false;
  L.sort((a, b) => (p.aff[b.id] || 0) - (p.aff[a.id] || 0) + rand(-20, 20)); meet(p, L[0], 'wrestle', 1.1); return true;
}
function meet(p, q, k, dur) {
  const a = Math.atan2(p.x - q.x, p.z - q.z), sp = sizeOf(p), sq = sizeOf(q), size = (sp + sq) / 2;
  const gap = Math.min(sp, sq) / Math.max(sp, sq) > .7 ? size * (k === 'wrestle' ? 1.35 : 1.2) : .62 * size + .25; // pandas of similar size only touch noses, a cub may cling to an adult
  let x = q.x + Math.sin(a) * gap, z = q.z + Math.cos(a) * gap; const [i, j] = tileOf(x, z); if (solid[idx(i, j)] === 2) { x = q.x + .3; z = q.z + gap; }
  setAct(q, { k, wait: p.id, pose: 'sit', dur, mate: p.id }); goTo(p, x, z, { k, mate: q.id, face: [q.x, q.z], dur });
}
function wander(p, r = 5) { for (let k = 0; k < 12; k++) { const x = clamp(p.x + rand(-r, r), -14.5, 14.5), z = clamp(p.z + rand(-r, r), -14.5, 14.5), [i, j] = tileOf(x, z); if (open(i, j) && !occ[idx(i, j)]) { goTo(p, x, z, { k: 'wander', dur: rand(.2, .7), pose: pick(['sit', 'stand', 'sit']) }); return; } } stop(p); }

// Only a really tired panda goes to bed; the gap between falling asleep and waking is wide on purpose.
const sleepy = p => p.needs.energy < (isNight() ? 72 : 38) + (has(p, 'lenoch') ? 12 : 0);
function wakes(p, a, dh) {
  const n = p.needs; if (n.food < 12 && n.energy > 40 && a.t > 2) return true; // hunger
  if (isNight()) return n.energy >= 99 && n.food < 45; // at night sleeps on until morning
  return n.energy >= 99 || (n.energy > 85 && a.t > 1 && rand() < dh * .5);
}
function think(p) {
  const n = p.needs, st = stage(p); p.want = '';
  if (st === 'infant') { const h = bld(p.home); if (h) { const sib = S.pandas.filter(q => q.home === p.home && stage(q) === 'infant').indexOf(p), W = [[-.22, .85], [.22, .85], [-.22, 1.3], [.22, 1.3], [.66, 1.35]][sib % 5]; [p.x, p.z] = local(h, ...W); setAct(p, { k: 'infant', b: 0, y: h.lvl > 1 ? .4 : h.lvl ? .28 : .1, rotTo: h.r * 1.57 + (p.id % 2 ? .5 : -.5), pose: 'curl', dur: 2 }); } else { const near = () => S.pandas.some(q => q !== p && (stage(q) !== 'infant' || q.id < p.id) && Math.hypot(q.x - p.x, q.z - p.z) < .62); for (let i = 0; i < 6 && near(); i++) p.x += p.x > 0 ? -.35 : .35; setAct(p, { k: 'infant', pose: 'curl', dur: 1 }); } return; }
  if (p.sick) { if (n.food < 30 && tryEat(p)) return; setAct(p, { k: 'sick', pose: 'sick', dur: .8 }); return; }
  const nt = isNight(), O = [
    [(100 - n.food) * 1.15 + (n.food < 25 ? 40 : 0), () => tryEat(p)],
    [sleepy(p) ? (100 - n.energy) * (has(p, 'lenoch') ? 1.1 : .95) + (nt ? 38 : 0) : -99, () => sleepy(p) && trySleep(p)],
    [(100 - n.fun) * .95 - (nt ? 40 : 0) + (st !== 'adult' ? 12 : 0), () => Math.random() < .28 && tryFriend(p) || tryToy(p) || tryFriend(p) || (Math.random() < .5 && (setAct(p, { k: 'roll', pose: 'roll', dur: .6, dir: rand(6.28) }), true))],
    [(100 - n.clean) * .85 - (nt ? 40 : 0), () => tryToy(p, true)],
    [22, () => { const m = panda(p.m); if (st === 'cub' && m && Math.random() < .6 && Math.hypot(m.x - p.x, m.z - p.z) > 2) { goTo(p, m.x + rand(-1, 1), m.z + rand(-1, 1), { k: 'follow', pose: 'sit', dur: .3 }); return true; } const r = Math.random(); if (r < .35) setAct(p, { k: 'look', pose: 'sit', dur: rand(.3, .8) }); else if (r < .45) setAct(p, { k: 'roll', pose: pick(['roll', 'back']), dur: .5, dir: rand(6.28) }); else wander(p); return true; }],
  ].map(([s, f]) => [s + rand(14), f]).sort((a, b) => b[0] - a[0]);
  for (const [, f] of O) if (f()) return; wander(p);
}
function finish(p, a) {
  const n = p.needs, b = bld(a.b);
  if (a.k === 'eat' && b) { const d = B[b.type]; b.stock = Math.max(0, b.stock - 1); refreshB(b); n.food = clamp(n.food + d.food * (stage(p) === 'cub' ? 1.6 : 1)); if (has(p, 'jedlik')) n.fun = clamp(n.fun + 5); if (n.food < 84 && b.stock >= 1) { a.t = 0; return; } }
  if (a.k === 'play' && b) { const d = B[b.type], c = d.fun * (b.type === p.last ? .55 : 1) * (has(p, 'hravy') ? 1.25 : 1); n.fun = clamp(n.fun + c); if (d.rest) n.energy = clamp(n.energy + d.rest); p.last = b.type; FX.pop(p, 'heart'); }
  if (a.k === 'bathe') { n.clean = clamp(n.clean + 68); n.fun = clamp(n.fun + 12); if (b && B[b.type].rest) { n.energy = clamp(n.energy + B[b.type].rest); n.fun = clamp(n.fun + 14); } }
  if (a.k === 'roll') n.fun = clamp(n.fun + 7);
  if (a.k === 'wrestle' && a.mate) { const q = panda(a.mate); if (q) { n.fun = clamp(n.fun + 24); p.aff[q.id] = clamp((p.aff[q.id] || 0) + (has(p, 'druzny') ? 15 : 9)); FX.pop(p, 'heart'); } }
  if (a.k === 'court' && a.lead) courtEnd(p, panda(a.mate));
  if (a.k === 'loan') { toAway(p); return; }
  if (a.k === 'leave') { S.pandas = S.pandas.filter(q => q !== p); ACT.delete(p.id); assignHomes(); UI.dirty(); return; }
  if (a.end) { const e = b && edgeSpot(b, ...(b.type === 'slide' || b.type === 'den' ? local(b, 0, 2.2) : [p.x, p.z])); // leave the slide and the bed through the front, not sideways through the model
    if (e) { p.x = e[0]; p.z = e[1]; } }
  stop(p);
}
function stepPanda(p, dt, dh) {
  let a = act(p); const n = p.needs, st = stage(p), inf = st === 'infant';
  if (a.path) {
    let mv = dt * (st === 'cub' ? 1.25 : 1.15) * (p.sick ? .6 : 1); const [ti, tj] = tileOf(p.x, p.z); if (solid[idx(ti, tj)] === 1) mv *= 1.35; if (a.k === 'leave') mv *= .9;
    while (mv > 0 && a.path.length) { const [x, z] = a.path[0], dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d > .01) p.rot = turn(p.rot, Math.atan2(dx, dz), dt * 7); if (d <= mv) { p.x = x; p.z = z; a.path.shift(); mv -= d; } else { p.x += dx / d * mv; p.z += dz / d * mv; mv = 0; } }
    if (!a.path.length) { delete a.path; a.t = 0; if (a.b && !bld(a.b)) stop(p); if (a.end) { p.x = a.end[0]; p.z = a.end[1]; } if (a.k === 'eat') a.pose = 'eat'; if (a.k === 'wrestle') a.pose = 'fight'; if (a.k === 'court') a.pose = 'sit'; if (a.mate) { const q = panda(a.mate), qa = q && act(q); if (qa && qa.wait === p.id) { delete qa.wait; qa.t = 0; qa.pose = a.pose; qa.face = [p.x, p.z]; } else if (!a.lead) stop(p); } }
  } else {
    if (a.wait) { a.t += dh * .15; const q = panda(a.wait); if (!q || act(q).mate !== p.id) stop(p); }
    else a.t += dh;
    if (a.face) p.rot = turn(p.rot, Math.atan2(a.face[0] - p.x, a.face[1] - p.z), dt * 8); else if (a.rotTo !== undefined) p.rot = turn(p.rot, a.rotTo, dt * 8);
    if (a.k === 'roll' && a.pose === 'roll') { p.rot = turn(p.rot, a.dir, dt * 9); const x = p.x + Math.sin(p.rot) * dt * .9, z = p.z + Math.cos(p.rot) * dt * .9, [i, j] = tileOf(x, z); if (Math.abs(x) < 14.5 && Math.abs(z) < 14.5 && open(i, j) && solid[idx(i, j)] !== 2) { p.x = x; p.z = z; } else a.dir += 2; }
    if (a.k === 'sleep') { n.energy = clamp(n.energy + dh * (a.rough ? 7 : 11)); if (wakes(p, a, dh)) finish(p, a); }
    else if (a.t >= a.dur) { if (['idle', 'look', 'wander', 'sick', 'infant', 'petted', 'treat', 'follow'].includes(a.k)) think(p); else finish(p, a); }
  }
  // needs
  if (inf) { const m = panda(p.m); n.food = n.clean = n.energy = m ? clamp(m.mood + 25) : 70; n.fun = 80; }
  else {
    const sl = act(p).k === 'sleep' ? .35 : 1;
    n.food = clamp(n.food - dh * 4.2 * sl * (has(p, 'jedlik') ? 1.25 : 1) * (st === 'cub' ? .7 : 1) * (p.preg ? 1.25 : 1)); if (!(sl < 1)) n.energy = clamp(n.energy - dh * 4.1);
    n.fun = clamp(n.fun - dh * 3.5 * sl * (has(p, 'hravy') ? 1.3 : has(p, 'lenoch') ? .65 : 1)); n.clean = clamp(n.clean - dh * 2 * (S.rain > S.t ? 1.5 : 1));
    p.poop -= dh; if (p.poop < 0 && !act(p).b && !act(p).path) { p.poop = rand(11, 20); if (S.poops.length < 60) S.poops.push({ x: p.x - Math.sin(p.rot) * .6 + rand(-.2, .2), z: p.z - Math.cos(p.rot) * .6 + rand(-.2, .2), id: S.next++ }); }
  }
}
const turn = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * Math.min(1, k); };
function decorAt(x, z) { let s = 0; for (const b of S.buildings) { const d = B[b.type].decor; if (!d) continue; const [cx, cz] = center(b), q = Math.hypot(cx - x, cz - z); if (q < 5) s += d * (1 - q / 6); } for (const o of S.poops) if (Math.hypot(o.x - x, o.z - z) < 4) s -= 4; return s; }
const cozy = b => { const [x, z] = center(b); return Math.round(clamp(DEN[b.lvl].base + clamp(decorAt(x, z) * .8, -30, 34))); };
function slow(p) { // once per in-game half hour
  const n = p.needs, st = stage(p), h = bld(p.home); let t = 100;
  const near = S.pandas.filter(q => q !== p && stage(q) === 'adult' && q.id !== p.m && p.id !== q.m && Math.hypot(q.x - p.x, q.z - p.z) < 4 && (p.aff[q.id] || 0) < 45).length;
  if (st === 'adult' || st === 'young') t -= near * (has(p, 'samotar') ? 30 : has(p, 'druzny') ? 0 : 13);
  const par = S.parcels.filter(Boolean).length, over = S.pandas.length - par * 3; if (over > 0) t -= over * 9 * (has(p, 'samotar') ? 1.5 : 1);
  if (hour() > 8 && hour() < 18) for (const b of S.buildings) if (b.type === 'lookout') { const [x, z] = center(b); if (Math.hypot(x - p.x, z - p.z) < 4.6) t -= (has(p, 'plachy') ? 40 : 20) * (b.lvl ? .5 : 1); }
  n.peace = clamp(n.peace + (clamp(t) - n.peace) * .07);
  const hv = h ? cozy(h) + (cnt('nursery') && (st === 'cub' || st === 'infant') ? 20 : 0) : 12; n.home = clamp(n.home + (Math.min(100, hv) - n.home) * .12);
  let m = 0; for (const q of NEEDS) { let v = n[q.k]; if (q.k === 'clean' && has(p, 'cistotny')) v *= .8; m += v * q.w; } if (n.food < 15) m -= 18; if (p.sick) m -= 22; p.mood += (clamp(m * 1.02) - p.mood) * .07;
  if (!p.sick && st !== 'infant') { let r = .0004; if (n.clean < 25) r += .005; if (n.food < 10) r += .008; if (has(p, 'odolny')) r *= .2; if (p.frail) r *= 2.5; if (Math.random() < r) { p.sick = 1; stop(p); UI.toast(`${p.name} se necítí dobře. Zavolej veterináře.`, 'bad', p.id); log('cross', `${p.name}: nemoc.`, p.id); } }
  p.low = p.mood < 22 ? p.low + .5 : 0;
  if (p.low > 40 && S.pandas.length > 2) { S.pandas = S.pandas.filter(q => q !== p); ACT.delete(p.id); gone(p, 'away'); log('house', `${p.name} se stěhuje do jiné stanice, kde jí bude líp.`, p.id); S.rep = clamp(S.rep - 12); assignHomes(); UI.letter({ title: `${p.name} odjíždí`, p, text: `Nadace rozhodla, že se pandě ${p.name} bude dařit lépe jinde. Je to správné rozhodnutí a nepříjemné ráno. Pověst stanice klesla.`, a: { t: 'Rozumím' } }); }
}

/* ---------- breeding ---------- */
const canMate = p => stage(p) === 'adult' && !p.sick;
const inHeat = p => p.sex === 'f' && canMate(p) && season() === 0 && !p.preg && dayf() - p.lastCub > YEAR * .8;
function mateChance(f, m) { const a = ((f.aff[m.id] || 0) + (m.aff[f.id] || 0)) / 2, k = kin(f.id, m.id); return Math.round(clamp(18 + a * .45 + (f.mood + m.mood - 110) * .4 + (cnt('clinic') ? 15 : 0) - (k > .06 ? 12 : 0), 3, 95)); }
function court(f, m) { f.tried = day(); m.tried = day(); if (act(f).end) finish(f, act(f)); if (act(m).end) finish(m, act(m)); meet(m, f, 'court', 1.6); act(m).lead = 1; UI.dirty(); }
function courtEnd(m, f) {
  if (!f) return; if (act(f).k === 'court') stop(f); for (const [a, b] of [[f, m], [m, f]]) a.aff[b.id] = clamp((a.aff[b.id] || 0) + 14); FX.pop(f, 'heart'); FX.pop(m, 'heart');
  if (Math.random() * 100 < mateChance(f, m)) { f.preg = { f: m.id, genes: m.genes, due: dayf() + 3.5 }; S.stat.mated++; log('preg', `${f.name} čeká mládě. Otcem je ${m.name}.`, f.id); UI.toast(`${f.name} čeká mládě! Přibližně za tři dny.`, 'good', f.id); FX.sound('win'); }
  else UI.toast(`${f.name} a ${m.name}: dnes to nejiskřilo. Zítra to jde zkusit znovu.`, '', f.id);
}
function birth(p) {
  const f = p.preg, k = kin(p.id, f.f), two = Math.random() < (cnt('nursery') ? .5 : .18), kids = []; p.preg = null; p.lastCub = dayf();
  for (let i = 0; i < (two ? 2 : 1); i++) {
    const mix = q => clamp((p.genes[q] + f.genes[q]) / 2 + rand(-.2, .2), 0, 1), dad = panda(f.f), inh = [...new Set([pick(p.trait), dad ? pick(dad.trait) : pick(Object.keys(TRAITS))])];
    const c = mkPanda({ age: 0, m: p.id, f: f.f, trait: inh, genes: { c: [pick(p.genes.c), pick(f.genes.c)], patch: mix('patch'), ear: mix('ear'), chub: mix('chub') } }); c.frail = k > .06 ? 1 : 0; c.mood = 80; c.home = p.home; addPanda(c, p.x, p.z); kids.push(c); S.stat.born++; if (S.post) S.post.born++;
  }
  for (const q of kids) log('cub', `Narození: ${q.name}, ${bySex(q, 'holka', 'kluk')}. Rodiče: ${p.name}${panda(f.f) ? ` a ${panda(f.f).name}` : ''}.`, q.id); S.rep = clamp(S.rep + 5); FX.sound('win'); const c = kids[0], odd = kids.find(q => fur(q) !== 'black');
  UI.letter({ title: two ? 'Dvojčata!' : 'V údolí je mládě', p: c, kids, text: `${p.name} dnes v noci porodila. ${two ? 'Dvě stogramová růžová nic, která křičí' : 'Stogramové růžové nic, které křičí'} hlasitěji než celá stanice.${odd ? ` A pozor: ${FURS[fur(odd)].name.toLowerCase()} srst. To se v přírodě skoro nevidí.` : ''} Jak se budou jmenovat, je na tobě.`.replace('Jak se budou jmenovat', two ? 'Jak se budou jmenovat' : 'Jak se bude jmenovat'), a: { t: 'Vítej na světě' } });
}
/* ---------- loans to other zoos ---------- */
const canLoan = p => S.ch < LOAN.chapter ? 'Zápůjčky se otevřou ve čtvrté kapitole.' : S.away.length + S.pandas.filter(q => q.loan).length >= LOAN.max ? 'Najednou mohou být zapůjčené nejvýš dvě pandy.' : stage(p) !== 'adult' ? 'Cestovat smí jen dospělé pandy.' : p.preg ? 'Čeká mládě, cestovat nemůže.' : p.sick ? 'Nejdřív se musí uzdravit.' : S.pandas.some(q => (q.m === p.id) && ageOf(q) < AGE.cub) ? 'Stará se o mládě.' : p.mood < 50 ? 'Na cestu musí mít spokojenost aspoň 50 %.' : S.pandas.length <= 2 ? 'V údolí by zůstalo příliš málo pand.' : '';
const loanPay = p => Math.round((170 + p.mood * 1.2 + (fur(p) === 'black' ? 0 : 160)) / 10) * 10;
function loanPanda(p, zoo) { if (canLoan(p)) return; p.loan = { zoo, pay: loanPay(p), end: 0 }; if (act(p).end) finish(p, act(p)); setAct(p, { k: 'loan', path: [...route(p.x, p.z, 0, 14.4), [0, 17], [0, 20]], dur: .1 }); if (S.post) S.post.loaned++; log('plane', `${p.name} odjíždí na rok do zoo: ${zoo}.`, p.id); FX.sound('win'); UI.dirty(); }
function toAway(p) { S.pandas = S.pandas.filter(q => q !== p); ACT.delete(p.id); p.loan.end = Math.floor(dayf()) + YEAR; S.away.push(p); assignHomes(); UI.dirty(); }
function loansTick() {
  for (const p of [...S.away]) { earn(p.loan.pay, 'loan'); if (dayf() >= p.loan.end - .01) { S.away = S.away.filter(q => q !== p); const z = p.loan.zoo; p.loan = null; Object.assign(p.needs, { food: 70, energy: 60, fun: 60, clean: 70, peace: 70 }); p.sick = 0; p.mood = Math.max(p.mood, 65); p.x = .5; p.z = 14.2; S.pandas.push(p); assignHomes(); goTo(p, rand(-2, 2), 9, { k: 'wander', dur: .5, pose: 'sit' }); log('plane', `${p.name} je zpátky doma ze zoo: ${z}.`, p.id); UI.toast(`${p.name} je zpátky doma!`, 'good', p.id); FX.sound('win'); } }
}
function epiTick() { // without quarantine the infection keeps spreading
  if (!S.epi) return; if (S.t > S.epi.end) { S.epi = null; return; } if (S.epi.free || !S.pandas.some(p => p.sick)) return;
  const L = S.pandas.filter(p => !p.sick && stage(p) !== 'infant'); if (L.length && Math.random() < .009 * S.pandas.filter(p => p.sick).length) { const p = pick(L); p.sick = 1; stop(p); UI.toast(`Nákaza se šíří: ${p.name}.`, 'bad', p.id); log('cross', `${p.name}: nemoc.`, p.id); }
}
function releasePanda(p) { if (canRelease(p)) return; S.stat.released++; S.wild.push(p.name); gone(p, 'wild'); log('leaf', `${p.name} se vrací do hor. Brána zůstala chvíli otevřená, kdyby si to rozmyslela. Nerozmyslela.`, p.id); S.rep = clamp(S.rep + 14); earn(2500, 'grant'); if (act(p).end) finish(p, act(p)); setAct(p, { k: 'leave', path: [...route(p.x, p.z, 0, -14.5).slice(0, -1), [0, -14.5], [1, -20], [-1, -25]], dur: .1 }); FX.sound('win'); UI.dirty(); }
const canRelease = p => !cnt('release') ? 'Nejdřív postav stanici návratu.' : stage(p) !== 'adult' ? 'Do hor smí jen dospělé pandy.' : !S.tree[p.id]?.m ? 'Do hor jdou jen pandy narozené v údolí.' : p.preg ? 'Čeká mládě, teď ne.' : p.mood < 65 || p.sick ? 'Musí být zdravá a mít spokojenost aspoň 65 %.' : S.pandas.some(q => q.m === p.id && ageOf(q) < AGE.cub) ? 'Stará se o mládě.' : '';

/* ---------- day, money, story ---------- */
const demand = () => { const T = TICKETS[S.ticket], d = S.pandas.reduce((a, p) => a + 11 * p.mood / 70 * ({ infant: 1.6, cub: 2.2, young: 1.3, adult: 1 }[stage(p)]) * (fur(p) === 'black' ? 1 : 1.7), 0) * (.55 + S.rep / 65) * T.dem * [1.1, 1.2, 1, .7][season()] * (cnt('edu') ? 1.2 : 1); return d < 70 ? d : 70 + (d - 70) * .42; }; // interest grows more and more slowly
const capacity = () => S.buildings.reduce((a, b) => a + (b.type !== 'lookout' ? 0 : b.lvl ? UP.lookout.cap : B.lookout.cap), 0);
const visitorsDay = () => Math.round(Math.min(demand(), capacity()));
const extra = t => { const b = S.buildings.find(q => q.type === t); return !b ? 0 : b.lvl ? UP[t].spend : B[t].spend; }; // extra spending per visitor
const upkeep = () => S.buildings.reduce((a, b) => a + B[b.type].up + (b.lvl || 0) * 10, 0) + S.pandas.length * 24;
const parcelCost = () => 1400 + (S.parcels.filter(Boolean).length - 2) * 900;
function hourTick() {
  const h = Math.floor(hour());
  if (h >= 9 && h < 18 && cnt('lookout')) { const v = visitorsDay() / 9, L = S.buildings.filter(b => b.type === 'lookout'), inc = Math.round(v * TICKETS[S.ticket].price), tea = Math.round(v * extra('tea')), shop = Math.round(v * extra('shop')), edu = Math.round(v * extra('edu')); if (inc) { earn(inc, 'tickets'); if (tea) earn(tea, 'tea'); if (shop) earn(shop, 'shop'); if (edu) earn(edu, 'edu'); if (S.post) S.post.vis += v; S.led.vis = (S.led.vis || 0) + v; L.forEach(b => FX.pop(b, 'coin', '+' + Math.round((inc + tea + shop + edu) / L.length))); } }
  const wf = season() === 3, sg = [1.15, 1, .75][season()];
  for (const b of S.buildings) { const d = B[b.type]; if (!d.grow) continue; if (b.dead > S.t) continue; const o = Math.ceil(b.stock - .15); b.stock = Math.min(4, b.stock + d.grow * (wf ? d.winter : sg) * (S.rain > S.t ? 1.6 : 1)); if (Math.ceil(b.stock - .15) !== o) refreshB(b); }
  for (const p of [...S.pandas]) if (p.preg && dayf() > p.preg.due) birth(p);
  const T = clamp(avgMood() * .75 + S.stat.released * 5 + S.furs.length * 2 + TICKETS[S.ticket].rep + Math.min(12, S.pandas.length) - 8); S.rep = clamp(S.rep + (T - S.rep) * .011);
  if (S.fest) { if (!S.fest.on && S.t >= S.fest.s) { S.fest.on = 1; S.lastFest = S.t; if (S.post) S.post.fest++; S.rep = clamp(S.rep + 4); S.pandas.forEach(p => { p.needs.fun = clamp(p.needs.fun + 30); p.needs.peace = clamp(p.needs.peace + 10); }); log('star', 'Slavnost lampionů. K nebi stoupaly desítky světel a celé údolí ztichlo.'); UI.toast('Slavnost lampionů začíná!', 'good'); FX.sound('win'); } else if (S.t > S.fest.s + 4) S.fest = null; }
  epiTick(); feedTick(h); if (h === 0) newDay(); checkGoals();
}
function newDay() {
  spend(upkeep(), 'upkeep'); loansTick(); S.last = S.led; S.led = {}; S.hist.push(Math.round(S.money)); if (S.hist.length > 24) S.hist.shift(); assignHomes(); if (day() % 2 === 1 || !S.offers.length) newOffers();
  if (S.day0 !== season()) { S.day0 = season(); UI.toast(['Přišlo jaro. Pandy mají období námluv.', 'Začíná léto. Návštěvníků přibude.', 'Podzim. Zásob bambusu se teď vyplatí víc než peněz.', 'První sníh. Šípový bambus skoro neroste.'][season()], 'good'); log('leaf', `Začíná ${SEASONS[season()].toLowerCase()}, ${year()}. rok v údolí.`); }
  if (S.money < -800 && !S.loan) { S.loan = 1; S.rep = clamp(S.rep - 10); earn(3000, 'grant'); UI.letter({ title: 'Účet je v mínusu', text: 'Nadace naposledy vyrovnala dluh a přidala 3 000 ¥. Paní Čou k tomu připsala jedinou větu: „Údržba se platí každý den.“ Zvaž levnější provoz nebo jiné vstupné.', a: { t: 'Dostanu to do pořádku' } }); } else if (S.money < -3000) S.loan = 0;
  S.evIn--; if (S.evIn <= 0) { const L = EVENTS.filter(e => e.when() && !S.evs.includes(e.id)); if (L.length) { const bl = !S.bloom && day() > 15 && L.find(e => e.id === 'bloom'), e = bl || pick(L); S.evs.push(e.id); if (S.evs.length > 5) S.evs.shift(); S.evIn = Math.round(rand(2, 3.6)); UI.letter({ title: e.title, text: e.text(), a: e.a, b: e.b, ev: 1 }); } }
  else if (S.wild.length && Math.random() < .22) { const w = pick(WILD)(pick(S.wild)); log('flag', w); UI.toast(w, 'good'); }
}
const festWhy = () => S.fest ? (S.fest.on ? 'Slavnost právě probíhá.' : 'Slavnost začne ve 20 h.') : S.lastFest && S.t - S.lastFest < FEST.gap ? `Další slavnost půjde uspořádat za ${daysTxt(Math.ceil((FEST.gap - S.t + S.lastFest) / 24))}.` : '';
function festival() { if (festWhy() || S.money < FEST.cost) return; spend(FEST.cost, 'other'); const h = hour(); S.fest = { s: h >= 19 ? S.t : Math.floor(S.t / 24) * 24 + 20, on: 0 }; if (h > 23) S.fest.s = Math.floor(S.t / 24) * 24 + 44; UI.toast(h >= 19 && h <= 23 ? 'Lampiony se rozsvěcejí, za chvíli to začne.' : 'Slavnost lampionů začne ve 20 h.', 'good'); }
function newOffers() { S.offers = [0, 1, 2].map(i => { const p = mkPanda({ age: rand(9, 18), sex: i === 0 ? 'm' : i === 1 ? 'f' : undefined }); if (S.stat.adopted === 0 && i === 0) p.trait = ['druzny', pick(['hravy', 'jedlik', 'lenoch'])]; const n = S.pandas.length; p.from = fur(p) === 'brown' ? ORIGIN_BROWN : pick(ORIGINS); p.price = Math.round((S.stat.adopted === 0 ? 500 : 800 + n * 110) * (fur(p) === 'black' ? 1 : 1.9) / 10) * 10; return p; }); }
function adopt(p) { spend(p.price, 'pandas'); S.offers = S.offers.filter(q => q !== p); delete p.price; p.mood = 55; addPanda(p, .5, 14.2); S.stat.adopted++; log('plus', `${p.name} přijíždí${p.from ? ` ze stanice ${p.from}` : ''}.`, p.id); goTo(p, rand(-2, 2), 9, { k: 'wander', dur: .5, pose: 'sit' }); FX.sound('win'); UI.toast(`${p.name} vystupuje z dodávky a hned něco očichává.`, 'good', p.id); checkGoals(); }
function checkGoals() {
  const c = CHAPTERS[S.ch]; if (!c || S.pend) return; c.goals.forEach((g, i) => { if (!S.done[i]) { const [a, b] = g.test(); if (a >= b) { S.done[i] = 1; UI.toast('Splněno: ' + g.t, 'good'); FX.sound('good'); UI.dirty(); } } });
  if (c.goals.every((g, i) => S.done[i])) {
    S.pend = 1; log('flag', `Dokončená kapitola: ${c.name}.`); earn(c.reward, 'grant'); S.ch++; S.done = []; S.pend = 0; const n = CHAPTERS[S.ch]; if (S.ch === STORY) S.post = { ...POST0 };
    if (S.ch > STORY) { S.award = 1; S.rep = 100; log('trophy', 'Pandí údolí získalo ocenění Nejoblíbenější pandí rezervace.'); UI.dirty(); }
    UI.letter(S.ch > STORY ? { title: 'Nejoblíbenější pandí rezervace', trophy: 1, end: 1, reward: c.reward, text: `Paní Čou z nadace přijela ještě jednou, tentokrát bez desek. V náručí nesla zlatý pohár: Pandí údolí získalo ocenění Nejoblíbenější pandí rezervace.\n\nTeď pohár stojí u brány, aby ho viděl každý, kdo přijde. Údolí je tvoje, stav a zdob, jak dlouho budeš chtít.`, a: { t: 'Děkuju' } } : n && S.ch < STORY ? { title: n.name, chap: S.ch + 1, reward: c.reward, text: n.text, goals: n.goals.map(g => g.t), a: { t: 'Jdeme na to' } } : { title: 'Pandí údolí žije', end: 1, reward: c.reward, text: `Tři pandy žijí v horách a ty máš v kanceláři tři prázdné rámečky na fotky z fotopastí. Trvalo to ${day()} dní. Narodilo se tu ${S.stat.born} mláďat. Bao sedí před svým doupětem a žvýká, jako by to celou dobu věděla.\n\nHra pokračuje a nadace má pro tebe ještě pár přání.`, goals: n.goals.map(g => g.t), a: { t: 'Zůstávám v údolí' } }); UI.dirty();
  }
}
const vetCost = () => S.epi?.free ? 0 : cnt('clinic') ? 80 : 420;
function treat(p) { const c = vetCost(); if (S.money < c) return UI.toast('Na veterináře teď nejsou peníze.', 'bad'); spend(c, 'care'); p.sick = 0; log('heart', `${p.name} se uzdravuje.`, p.id); p.needs.energy = clamp(p.needs.energy + 30); p.needs.clean = clamp(p.needs.clean + 25); stop(p); FX.pop(p, 'spark'); FX.sound('good'); UI.toast(`${p.name} se cítí líp.`, 'good'); }

/* ---------- keepers and visitors (agents) ---------- */
let keepers = [], visitors = [];
function walk(o, dt, sp) { let mv = dt * sp; while (mv > 0 && o.path?.length) { const [x, z] = o.path[0], dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz); if (d > .01) o.rot = turn(o.rot, Math.atan2(dx, dz), dt * 9); if (d <= mv) { o.x = x; o.z = z; o.path.shift(); mv -= d; } else { o.x += dx / d * mv; o.z += dz / d * mv; mv = 0; } } return !o.path?.length; }
function stepPeople(dt, dh) {
  const huts = S.buildings.filter(b => b.type === 'hut'); keepers = keepers.filter(k => huts.some(h => h.id === k.hut)); huts.forEach(h => { if (!keepers.some(k => k.hut === h.id)) { const e = edgeSpot(h, ...local(h, 0, 2)) ?? center(h); keepers.push({ hut: h.id, x: e[0], z: e[1], rot: 0, w: 1 }); } });
  for (const k of keepers) {
    if (k.path?.length) { k.moving = 1; walk(k, dt, 1.7); continue; } k.moving = 0; k.w -= dh; if (k.w > 0) continue;
    if (k.job) { const j = k.job; k.job = null; if (j.poop) { S.poops = S.poops.filter(o => o.id !== j.poop); } else { const b = bld(j.b); if (b?.type === 'feeder') { const n = 12 - b.stock, c = Math.round(n * B.feeder.refill); if (S.money > c) { spend(c, 'food'); b.stock = 12; refreshB(b); } } else if (b) { b.stock = Math.min(4, b.stock + 1); refreshB(b); FX.pop(b, 'drop'); } } k.w = .15; continue; }
    if (hour() < 6 || hour() > 20) { k.w = .5; continue; } const busy = keepers.map(q => q.job?.poop ?? q.job?.b), near = L => L.sort((a, b) => Math.hypot(a.x - k.x, a.z - k.z) - Math.hypot(b.x - k.x, b.z - k.z))[0];
    const o = near(S.poops.filter(q => !busy.includes(q.id))); if (o) { k.job = { poop: o.id }; k.path = route(k.x, k.z, o.x, o.z); k.w = .25; continue; }
    const fb = S.buildings.filter(b => !busy.includes(b.id) && (b.type === 'feeder' ? b.stock < 5 : B[b.type].grow && b.stock < 2.4 && !(b.dead > S.t))).map(b => { const c = center(b); return { b, x: c[0], z: c[1] }; }), f = fb.find(q => q.b.type === 'feeder') ?? near(fb);
    if (f) { const e = edgeSpot(f.b, k.x, k.z); k.job = { b: f.b.id }; k.path = route(k.x, k.z, ...(e ?? [f.x, f.z])); k.w = .4; } else k.w = .5;
  }
  const L = S.buildings.filter(b => b.type === 'lookout'), want = hour() > 8.5 && hour() < 17 && L.length ? Math.min(16, Math.ceil(visitorsDay() / 8)) : 0; S.vt = (S.vt || 0) - dh;
  if (visitors.length < want && S.vt < 0) { S.vt = .25; const b = pick(L), n = Math.floor(rand(5)); visitors.push({ b: b.id, x: rand(-.4, .4), z: 15.8, rot: Math.PI, v: Math.floor(rand(6)), path: [[0, 14.6], ...route(0, 14.6, ...(edgeSpot(b, ...local(b, 0, -2)) ?? center(b)))], end: [-.65 + n * .32, .6 - (n % 2) * .3], y: 0, stay: rand(1.5, 3.5) }); }
  visitors = visitors.filter(v => { if (v.path?.length) { v.moving = 1; walk(v, dt, 1.3); return true; } if (v.out) return false; v.moving = 0; const b = bld(v.b); if (!b) { v.y = 0; v.out = 1; v.path = [...route(v.x, v.z, 0, 14.6), [0, 16.5]]; return true; } if (!v.y) { [v.x, v.z] = local(b, ...v.end); v.y = 1; } v.rot = turn(v.rot, b.r * Math.PI / 2, dt * 6); v.stay -= dh; if (v.stay < 0 || hour() > 18.5) { const e = edgeSpot(b, ...local(b, 0, -2)) ?? center(b);[v.x, v.z] = e; v.y = 0; v.out = 1; v.path = [...route(v.x, v.z, 0, 14.6), [0, 16.5]]; } return true; });
}
let half = 0;
function step(dt) { // dt = game seconds
  const dh = dt / HOUR, h0 = Math.floor(S.t); S.t += dh; for (const p of [...S.pandas]) stepPanda(p, dt, dh); stepPeople(dt, dh);
  half += dh; if (half > .5) { half = 0; for (const p of [...S.pandas]) slow(p); UI.dirty(1); } if (Math.floor(S.t) !== h0) hourTick();
}

/* ---------- new game and saving ---------- */
const KEY = 'udoli-septu-1';
function newGame() {
  S = { v: 1, t: 8.5, money: 3500, rep: 18, next: 1, pandas: [], buildings: [], poops: [], tree: {}, furs: [], parcels: [0, 0, 0, 0, 1, 0, 0, 1, 0], offers: [], ticket: 1, led: {}, last: null, hist: [], stat: { pet: 0, adopted: 0, born: 0, released: 0, mated: 0 }, wild: [], ch: 0, done: [], evIn: 3, evs: [], day0: 0, rain: 0, saved: 0, intro: 0 }; defaults(); log('flag', 'Brána stanice se po sedmi letech znovu otevřela.'); ACT.clear(); keepers = []; visitors = [];
  build('den', 13, 12, 0, 1).color = 0; for (const [i, j] of [[17, 15], [18, 15], [19, 15], [18, 16], [19, 16]]) build('arrow', i, j, 0, 1);
  build('log', 11, 17, 0, 1); for (const [t, i, j] of [['plum', 12, 11], ['pine', 17, 11], ['rock', 18, 12], ['flowers', 12, 15], ['flowers', 16, 12], ['rock', 10, 20], ['maple', 18, 21]]) build(t, i, j, 0, 1);
  for (let j = 16; j < 30; j++) build('path', 14, j, 0, 1);
  const bao = mkPanda({ name: 'Bao', sex: 'f', age: 17, genes: { c: ['N', 'b'], patch: .8, ear: .5, chub: .8 }, trait: ['jedlik', 'druzny'] }); bao.from = 'původní stanice'; addPanda(bao, 2.2, 1.9);
  const mo = mkPanda({ name: 'Moči', sex: 'm', age: 7, m: bao.id, genes: { c: ['b', 'N'], patch: .5, ear: .9, chub: .4 }, trait: ['hravy', 'odolny'] }); mo.needs.fun = 45; addPanda(mo, -.6, 3.3); bao.needs.food = 45; bao.aff[mo.id] = mo.aff[bao.id] = 80; newOffers();
}
const saveGame = () => { S.saved = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } return S; };
function loadGame(d) { if (!d || d.v !== 1 || !d.pandas) return false; S = d; migrate(); ACT.clear(); keepers = []; visitors = []; rebuildOcc(); assignHomes(); return true; }
