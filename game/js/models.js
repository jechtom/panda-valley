// All models are made in code. G merges shapes into one geometry with vertex colours (one draw call).
const U = { uT: { value: 0 }, uSnow: { value: 0 }, uAut: { value: 0 }, uNight: { value: 0 } };
const _c = new THREE.Color(), _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

class G {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  add(geo, col, o = {}) {
    const s = o.s ?? 1, sc = Array.isArray(s) ? s : [s, s, s], r = o.r ?? [0, 0, 0], at = o.at ?? [0, 0, 0];
    if (o.n) { // organic wobble
      const P = geo.attributes.position, k = o.n;
      for (let i = 0; i < P.count; i++) {
        _v.fromBufferAttribute(P, i);
        const w = 1 + k * (Math.sin(_v.x * 7 + at[0] * 3) + Math.sin(_v.y * 6 + at[2] * 5) + Math.sin(_v.z * 8 + 1)) / 3;
        P.setXYZ(i, _v.x * w, _v.y * w, _v.z * w);
      }
      geo.computeVertexNormals();
    }
    _m.compose(new THREE.Vector3(...at), _q.setFromEuler(_e.set(r[0], r[1], r[2], r[3] ?? 'XYZ')), new THREE.Vector3(...sc));
    geo.applyMatrix4(_m); geo.computeBoundingBox();
    const P = geo.attributes.position, Q = geo.attributes.normal, bb = geo.boundingBox, h = bb.max.y - bb.min.y || 1, g = o.g ?? .22, base = this.p.length / 3;
    const c1 = new THREE.Color(col), c2 = o.top ? new THREE.Color(o.top) : c1;
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(Q.getX(i), Q.getY(i), Q.getZ(i));
      const t = (P.getY(i) - bb.min.y) / h; _c.copy(c1).lerp(c2, t).multiplyScalar(1 - g + g * t);
      this.c.push(_c.r, _c.g, _c.b);
    }
    if (geo.index) for (const k of geo.index.array) this.i.push(k + base); else for (let k = 0; k < P.count; k++) this.i.push(base + k);
    return this;
  }
  ball(r, col, at, o = {}) { return this.add(new THREE.SphereGeometry(r, o.seg ?? 14, Math.round((o.seg ?? 14) * .7)), col, { ...o, at }); }
  blob(r, col, at, o = {}) { return this.add(new THREE.SphereGeometry(r, o.seg ?? 10, o.seg ? 5 : 7), col, { n: .16, ...o, at }); }
  box(w, h, d, col, at, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d), col, { ...o, at }); }
  cyl(r1, r2, h, col, at, o = {}) { return this.add(new THREE.CylinderGeometry(r1, r2, h, o.seg ?? 8), col, { ...o, at }); }
  tor(R, r, col, at, o = {}) { return this.add(new THREE.TorusGeometry(R, r, 7, o.seg ?? 18, o.arc ?? Math.PI * 2), col, { ...o, at }); }
  bar(a, b, r, col, o = {}) { // bar between two points
    const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b), L = A.distanceTo(D), mid = A.clone().add(D).multiplyScalar(.5);
    const g = new THREE.CylinderGeometry(o.r2 ?? r, r, L, o.seg ?? 7);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.sub(A).normalize()));
    return this.add(g, col, { ...o, at: mid.toArray() });
  }
  roof(w, d, h, col, at, o = {}) { // curved roof with raised corners
    const K = 20, P = [], C = [], I = [], lift = o.lift ?? .28, c1 = new THREE.Color(col), c2 = c1.clone().multiplyScalar(.72);
    for (let side = 0; side < 2; side++) for (let a = 0; a <= K; a++) for (let b = 0; b <= K; b++) {
      const u = a / K * 2 - 1, v = b / K * 2 - 1, ridge = o.ridge ?? .35, au = Math.max(0, (Math.abs(u) - ridge) / (1 - ridge)), m = Math.max(au, Math.abs(v));
      const y = h * Math.pow(1 - m, 1.45) + lift * Math.pow(Math.abs(u) * Math.abs(v), 3) - side * .05;
      P.push(u * w / 2 + at[0], y + at[1], v * d / 2 + at[2]);
      const k = side ? .5 : 1, q = (Math.abs(v) > au ? a : b) % 2 ? c1 : c2; C.push(q.r * k, q.g * k, q.b * k);
    }
    const W = K + 1;
    for (let side = 0; side < 2; side++) for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) {
      const q = side * W * W + a * W + b;
      side ? I.push(q, q + W, q + 1, q + 1, q + W, q + W + 1) : I.push(q, q + 1, q + W, q + 1, q + W + 1, q + W);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const base = this.p.length / 3; this.p.push(...P); this.n.push(...g.attributes.normal.array); this.c.push(...C); I.forEach(k => this.i.push(k + base));
    const trim = o.trim ?? '#f1d9a0', y = at[1] + h;
    this.bar([at[0] - w / 2 * (o.ridge ?? .35), y, at[2]], [at[0] + w / 2 * (o.ridge ?? .35), y, at[2]], .055, trim);
    return this;
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}

/* ---------- materials ---------- */
function worldMat(sway, extra = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...extra });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'uniform float uT,uSnow,uAut;\n' + s.vertexShader
      .replace('#include <color_vertex>', `#include <color_vertex>
        mat4 wm=modelMatrix;
        #ifdef USE_INSTANCING
          wm=modelMatrix*instanceMatrix;
        #endif
        vec4 wo=wm*vec4(0.,0.,0.,1.);
        ${sway ? `float gr=vColor.g-max(vColor.r,vColor.b);
        float rnd=fract(sin(dot(floor(wo.xz*2.),vec2(12.9,78.2)))*43758.5);
        vColor.rgb=mix(vColor.rgb,vec3(1.5,.62+rnd*.35,.12)*vColor.g*1.5,smoothstep(.01,.06,gr)*uAut*(.25+.55*rnd)*${extra.map ? '.35' : '1.'});` : ''}
        vec3 wn=normalize(mat3(wm)*normal);
        vColor.rgb=mix(vColor.rgb,vec3(.6,.7,.82),smoothstep(.25,.75,wn.y)*uSnow*${sway ? '.8' : '.68'});`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${sway ? 'float hh=min(position.y,3.);transformed.x+=sin(uT*1.5+wo.x*.8+wo.z*.6+position.y)*.016*hh*hh;transformed.z+=cos(uT*1.2+wo.x*.5)*.01*hh*hh;' : ''}`);
  };
  m.customProgramCacheKey = () => 'w' + sway; return m;
}
const MAT = {
  solid: worldMat(false), leaf: worldMat(true, { side: THREE.DoubleSide }),
  ghost: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .72 }),
  glow: new THREE.MeshBasicMaterial({ color: '#ffd58a' }),
};
MAT.panda = new THREE.MeshLambertMaterial({ vertexColors: true });
MAT.panda.onBeforeCompile = s => { // soft light rim on the fur
  Object.assign(s.uniforms, U);
  s.fragmentShader = 'uniform float uNight;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
    float rim=pow(1.-max(dot(normalize(normal),normalize(vViewPosition)),0.),2.6);gl_FragColor.rgb+=rim*mix(vec3(.3,.29,.26),vec3(.1,.13,.22),uNight);`);
};
MAT.water = new THREE.MeshLambertMaterial({ color: '#3f9fae', transparent: true, opacity: .88 });
MAT.water.onBeforeCompile = s => {
  Object.assign(s.uniforms, U);
  s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader = 'uniform float uT,uSnow;varying vec3 vW;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float a=sin(vW.x*5.+uT*1.3+sin(vW.z*4.+uT))+sin(vW.z*6.-uT*1.1+sin(vW.x*3.));
    diffuseColor.rgb+=smoothstep(1.35,1.9,a)*.35;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.86,.95),uSnow*.55);`);
};

MAT.warm = MAT.water.clone(); MAT.warm.color.set('#7cc7bd'); MAT.warm.onBeforeCompile = MAT.water.onBeforeCompile;
MAT.fall = new THREE.MeshLambertMaterial({ color: '#8fd3dc', transparent: true, opacity: .93, side: THREE.DoubleSide });
MAT.fall.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;'); s.fragmentShader = 'uniform float uT;varying vec3 vL;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float f=sin(vL.x*34.+sin(vL.y*3.)*1.5)+sin(vL.y*7.+uT*9.+sin(vL.x*15.)*2.);diffuseColor.rgb+=smoothstep(.5,1.7,f)*.4+smoothstep(-.7,-1.,vL.y)*.4;`); };

/* ---------- panda ---------- */
function pandaGeos(p) {
  const f = FURS[fur(p)], D = f.dark, L = f.light, ch = 1 + (p.genes.chub - .5) * .22, pt = .85 + p.genes.patch * .45, er = .85 + p.genes.ear * .35, pink = fur(p) === 'white';
  const body = new G().ball(.43, L, [0, 0, -.06], { s: [.95 * ch, .92 * ch, 1.2], seg: 20, g: .16 })
    .ball(.4, D, [0, .0, .25], { s: [.97 * ch, .93 * ch, .5], seg: 18, g: .1 }).ball(.1, L, [0, .1, -.57], { g: .1 }).done();
  const head = closed => {
    const g = new G().ball(.36, L, [0, .06, .14], { s: [1.08, .95, .92], seg: 22, g: .12 }).ball(.13, L, [.24, -.05, .24], { g: .08 }).ball(.13, L, [-.24, -.05, .24], { g: .08 });
    for (const s of [-1, 1]) {
      g.ball(.125 * er, D, [s * .275, .345, .08], { s: [1, 1, .6], g: .1 }).ball(.07 * er, pink ? '#f4b9b4' : D, [s * .275, .34, .13], { s: [1, 1, .5], g: 0 });
      g.ball(.1 * pt, pink ? '#e8cfc6' : D, [s * .15, .075, .4], { s: [.82, 1.12, .55], r: [-.1, s * .35, s * .55], g: 0 });
      if (closed) g.tor(.036, .011, pink ? '#8d5c55' : '#f6f2ea', [s * .145, .075, .468], { arc: Math.PI, r: [0, s * .3, Math.PI], seg: 8, g: 0 });
      else g.ball(.041, pink ? '#8a2f3c' : '#0b0c10', [s * .143, .088, .452], { g: 0, seg: 10 }).ball(.014, '#ffffff', [s * .143 + .014, .106, .487], { g: 0, seg: 6 });
    }
    return g.ball(.15, L, [0, -.06, .42], { s: [1.1, .8, .75], g: .06 }).ball(.047, pink ? '#d98d88' : '#17181c', [0, -.012, .53], { s: [1.25, .8, .8], g: 0, seg: 10 })
      .tor(.035, .009, pink ? '#b9726d' : '#33343a', [.033, -.075, .527], { arc: Math.PI, r: [.2, 0, Math.PI], seg: 7, g: 0 }).tor(.035, .009, pink ? '#b9726d' : '#33343a', [-.033, -.075, .527], { arc: Math.PI, r: [.2, 0, Math.PI], seg: 7, g: 0 }).done();
  };
  const leg = (r, l) => new G().add(new THREE.CapsuleGeometry(r, l, 5, 12), D, { at: [0, -l / 2, 0], g: .05 }).ball(r * 1.06, D, [0, -l - .02, .03], { s: [1, .75, 1.15], g: 0 })
    .ball(r * .5, '#c98f86', [0, -l - r * .72, .03], { s: [1.1, .35, 1], g: 0, seg: 8 }).done();
  return { body, head: head(false), sleep: head(true), arm: leg(.13, .25), leg: leg(.145, .22) };
}
// A bamboo stalk in two parts: the stem ends at the mouth and gets shorter with every bite, the leaves stay at its far end
const stemGeo = new G().bar([0, 0, 0], [1, 0, 0], .024, '#7fa83f').bar([.3, 0, 0], [.33, 0, 0], .029, '#a9c96a').bar([.68, 0, 0], [.71, 0, 0], .029, '#a9c96a').done();
const leavesGeo = new G().add(new THREE.ConeGeometry(.05, .24, 4), '#5f9a3a', { at: [.09, .06, 0], r: [0, 0, -1.1], s: [1, 1, .3] })
  .add(new THREE.ConeGeometry(.05, .24, 4), '#74b044', { at: [.07, -.05, .03], r: [0, 0, -2], s: [1, 1, .3] }).add(new THREE.ConeGeometry(.045, .2, 4), '#74b044', { at: [-.03, .09, 0], r: [0, 0, -.4], s: [1, 1, .3] }).done();
const STALK = .46, EAT = { up: .7, bite: .7, n: 6, chew: 1.5 }; EAT.end = EAT.up + EAT.bite * EAT.n; EAT.all = EAT.end + EAT.chew; // one stalk in seconds: pick it up, bite by bite, finish chewing
const MOUTH = new THREE.Vector3(.035, -.1, .545);

// how high the rolled-up panda must be in each 1/24 of the somersault for its lowest part to touch the grass (measured on the model)
const ROLL = [.44, .51, .61, .71, .78, .79, .81, .82, .84, .82, .73, .61, .44, .46, .49, .57, .64, .67, .67, .62, .55, .52, .49, .46];
const P0 = { hz2: 0, y: .5, pitch: 0, roll: 0, hx: 0, hy: 0, hz: 0, hp: 0, a1: 0, a2: 0, l1: 0, l2: 0, az: 0, lz: 0 };
class PandaView {
  constructor(p) {
    this.root = new THREE.Group(); this.b = new THREE.Group(); this.root.add(this.b);
    const mk = (g, x, y, z, par = this.b) => { const m = new THREE.Mesh(g, MAT.panda); m.position.set(x, y, z); m.castShadow = true; par.add(m); return m; };
    this.g = pandaGeos(p);
    mk(this.g.body, 0, 0, 0); this.head = mk(this.g.head, 0, .12, .46);
    this.a1 = mk(this.g.arm, -.24, -.12, .28); this.a2 = mk(this.g.arm, .24, -.12, .28);
    this.l1 = mk(this.g.leg, -.24, -.13, -.32); this.l2 = mk(this.g.leg, .24, -.13, -.32);
    this.stick = new THREE.Group(); this.stem = new THREE.Mesh(stemGeo, MAT.solid); this.leaves = new THREE.Mesh(leavesGeo, MAT.solid); this.stick.add(this.stem, this.leaves); this.stick.visible = false; this.root.add(this.stick); this.bites = 0;
    this.cur = { ...P0 }; this.ph = Math.random() * 9; this.blink = 2;
  }
  // act = pose name, t = time, sp = walking pace
  pose(act, t, dt, o = {}) {
    const T = { ...P0 }, s = Math.sin, ph = t + this.ph; let direct = false, closed = false, stick = false; if (act !== 'eat') this.e0 = null;
    if (act === 'walk') { const k = ph * 7.5; T.y = .5 + Math.abs(s(k)) * .025; T.a1 = s(k) * .55; T.l2 = s(k) * .5; T.a2 = -s(k) * .55; T.l1 = -s(k) * .5; T.roll = s(k) * .06; T.hz = -s(k) * .05; T.hx = .12; }
    else if (act === 'stand') { T.hx = s(ph * .7) * .12; T.hy = s(ph * .45) * .5; }
    else if (act === 'eat' || act === 'sit' || act === 'munch') {
      T.y = .47; T.pitch = -1.2 + s(ph * .9) * .02; T.l1 = T.l2 = -.33; T.lz = .42; T.hx = 1.05; T.az = -.2; T.a1 = T.a2 = -.3;
      if (act !== 'sit') { T.a1 = -.98 + s(ph * 1.6) * .1; T.a2 = -.98 + s(ph * 1.6 + .5) * .1; T.az = -.34; T.hx = 1.12 + s(ph * 9) * .045; T.hz = s(ph * 1.3) * .12;
        if (act === 'eat') { // k = seconds since this stalk was picked up, left = how much of it remains
          this.e0 ??= t; const k = o.eat ?? (t - this.e0) % EAT.all, u = Math.min(1, k / EAT.up), q = Math.max(0, k - EAT.up) / EAT.bite, i = Math.min(EAT.n, Math.floor(q)), f = q - i, snap = i < EAT.n ? Math.min(1, f / .16) : 0;
          this.left = 1 - Math.min(EAT.n, i + snap) / EAT.n; stick = this.left > .001; this.up = u * u * (3 - 2 * u); if (i < EAT.n && k > EAT.up && i !== this.bi) { this.bi = i; this.bites++; } if (k < EAT.up) this.bi = -1;
          const hold = stick ? this.up : Math.max(0, 1 - (k - EAT.end) / .5); T.a1 = -.62 + s(ph * 1.6) * .06; T.a2 = .1 - hold * (.8 + (1 - this.left) * .14); T.az = -.3 - (1 - this.left) * .1;
          T.hx = 1.14 - (1 - this.up) * .1 + (k > EAT.up ? s(k * 13) * .035 : 0) - (stick && k > EAT.up && f < .3 ? s(f / .3 * Math.PI) * .13 : 0); T.hz = .05 + s(ph * 1.3) * .05; T.hy = .1 * hold;
        } }
      else { T.hy = s(ph * .5) * .55; T.hz = s(ph * .37) * .15; }
    }
    else if (act === 'back' || act === 'juggle') { T.y = .42; T.pitch = -2.95; T.roll = s(ph * 1.8) * .16; T.hx = 1.25; T.lz = .3; T.az = .1; T.l1 = -.3 + s(ph * 5) * .4; T.l2 = -.3 - s(ph * 5) * .4; T.a1 = -.2 + s(ph * 4) * .5; T.a2 = -.2 - s(ph * 4) * .5;
      if (act === 'juggle') { T.a1 = T.a2 = .05 + s(ph * 5) * .2; T.l1 = T.l2 = .1 + s(ph * 5) * .2; T.roll = 0; } }
    else if (act === 'sleep') { closed = true; T.y = .33 + s(ph * 1.3) * .012; T.a1 = -1.5; T.a2 = -1.35; T.l1 = 1.45; T.l2 = 1.55; T.az = .25; T.lz = .35; T.hp = -.13; T.hx = .12; T.hz = .18; }
    else if (act === 'curl') { closed = true; T.y = .4 + s(ph * 1.3) * .01; T.roll = 1.35; T.a1 = T.a2 = -.75; T.l1 = T.l2 = -.6; T.hx = .5; T.pitch = 0; }
    else if (act === 'soak') { T.y = .47 + s(ph * 1.1) * .015; T.pitch = -1.15; T.l1 = T.l2 = -.3; T.lz = .4; T.hx = .95; T.hz = .1 + s(ph * .6) * .1; T.a1 = T.a2 = -.75; T.az = .5; closed = ph % 9 < 6; }
    else if (act === 'swim') { T.y = .22 + s(ph * 2) * .04; T.pitch = -.35; T.hx = .1; T.hz = s(ph * 1.5) * .12; T.a1 = -.9 + s(ph * 6) * .7; T.a2 = -.9 - s(ph * 6) * .7; T.l1 = .6; T.l2 = .6; }
    else if (act === 'fight') { T.y = .6 + Math.abs(s(ph * 4)) * .05; T.pitch = -1.05 + s(ph * 3) * .12; T.l1 = .75; T.l2 = .75; T.hx = .85; T.a1 = -.9 + s(ph * 8) * .6; T.a2 = -.9 - s(ph * 8) * .6; T.az = .15; T.roll = s(ph * 2.5) * .15; }
    else if (act === 'roll') { // somersault: chin tucked in, and the body is lifted so that the lowest part just touches the grass
      const k = (ph * .55) % 1, r = k * Math.PI * 2; direct = true; closed = true; T.pitch = r; T.hx = .75; T.hz2 = -.13; T.a1 = T.a2 = -.95; T.l1 = T.l2 = -1.25;
      const i = Math.floor(k * 24), q = k * 24 - i; T.y = ROLL[i] * (1 - q) + ROLL[(i + 1) % 24] * q;
    }
    else if (act === 'climb') { T.y = .62; T.pitch = -1.45; T.a1 = -.9 + s(ph * 7) * .5; T.a2 = -.9 - s(ph * 7) * .5; T.l1 = -.2 - s(ph * 7) * .4; T.l2 = -.2 + s(ph * 7) * .4; T.hx = .5; }
    else if (act === 'hop') { const k = ph * 9; T.y = .5; T.pitch = -.12 + s(k) * .22; T.a1 = T.a2 = -.35 + s(k) * .6; T.l1 = T.l2 = .3 - s(k) * .6; T.hx = .1; }
    else if (act === 'belly') { T.y = .36; T.a1 = -1.9; T.a2 = -1.9; T.l1 = 1.4; T.l2 = 1.4; T.az = .4; T.lz = .3; T.hx = -.25; }
    else if (act === 'drape') { T.y = .45; T.roll = s(ph * 2) * .22; T.a1 = .1 + s(ph * 3) * .2; T.a2 = -.1 + s(ph * 3) * .2; T.l1 = .1; T.l2 = -.1; T.az = .55; T.lz = .5; T.hz = -s(ph * 2) * .3; T.hx = .1; }
    else if (act === 'sick') { T.y = .33; T.a1 = -1.5; T.a2 = -1.4; T.l1 = 1.3; T.l2 = 1.4; T.az = .3; T.lz = .3; T.hp = -.12; T.hx = .25 + s(ph) * .03; }
    if (o.head) { T.hy = o.head[1]; T.hx += o.head[0]; }
    const C = this.cur, k = 1 - Math.exp(-dt * 7);
    if (!direct && C.pitch > Math.PI) C.pitch -= Math.PI * 2;
    for (const q in T) C[q] += (T[q] - C[q]) * k;
    if (direct) { C.pitch = T.pitch; C.y = T.y; }
    this.b.position.y = C.y; this.b.rotation.set(C.pitch, 0, C.roll);
    this.head.position.y = .12 + C.hp; this.head.position.z = .46 + C.hz2; this.head.rotation.set(C.hx, C.hy, C.hz);
    this.a1.rotation.set(C.a1, 0, -C.az); this.a2.rotation.set(C.a2, 0, C.az); this.l1.rotation.set(C.l1, 0, -C.lz); this.l2.rotation.set(C.l2, 0, C.lz);
    this.blink -= dt; if (this.blink < -.13) this.blink = 1.5 + Math.random() * 4;
    this.head.geometry = closed || this.blink < 0 ? this.g.sleep : this.g.head;
    this.stick.visible = stick;
    if (stick) { // the bitten end always touches the mouth, wherever the head is right now; the rest points sideways across the left paw
      this.b.updateMatrix(); this.head.updateMatrix(); this.stick.position.copy(MOUTH).applyMatrix4(this.head.matrix).applyMatrix4(this.b.matrix); const L = STALK * this.left, w = 1 - this.up;
      this.stick.position.x += .1 * w; this.stick.position.y -= .26 * w; this.stick.position.z += .03 * w; this.stick.rotation.set(0, -.3, -.2 + s(ph * 1.6) * .05 - .25 * w); this.stick.scale.setScalar(Math.min(1, .01 + this.up * 5));
      this.stem.scale.set(Math.max(.001, L), 1, 1); this.leaves.position.x = L; this.leaves.scale.setScalar(Math.min(1, this.left * EAT.n));
    }
  }
  free() { Object.values(this.g).forEach(g => g.dispose()); }
}

/* ---------- nature ---------- */
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const geoCache = {};
const cached = (k, f) => geoCache[k] ??= f();
function bambooGeo(type, stage) {
  return cached(type + stage, () => {
    const g = new G(), r = rng(type === 'arrow' ? 71 : 137), um = type === 'umbrella', n = um ? 6 : 8, st = um ? '#5d8f7c' : '#8fae3e', lf = um ? ['#2f7a58', '#3f9168'] : ['#6aa334', '#8cc04a'];
    g.cyl(.44, .5, .06, '#6d5a3c', [0, .02, 0], { seg: 9, top: '#7f8a45' });
    for (let k = 0; k < n; k++) {
      const a = k / n * 6.28 + r(), d = .14 + r() * .24, x = Math.cos(a) * d, z = Math.sin(a) * d, H = ([.16, .7, 1.2, 1.7, 2.15][stage]) * (.75 + r() * .4) * (um ? 1.08 : 1), tx = x * 1.5, tz = z * 1.5;
      g.bar([x, 0, z], [tx, H, tz], um ? .042 : .034, st, { r2: .024, top: um ? '#7fb09a' : '#b7cc62', seg: 6 });
      for (let q = 1; q < H / .32; q++) { const t = q * .32 / H; g.cyl(.043, .043, .022, '#dbe0a4', [x + (tx - x) * t, q * .32, z + (tz - z) * t], { seg: 6 }); }
      if (stage) for (let q = 0; q < 3 + stage * 2; q++) {
        const t = .45 + .58 * r(), b = r() * 6.28, L = (um ? .34 : .28) + r() * .14;
        const cone = new THREE.ConeGeometry(.055, L, 4); cone.translate(0, L / 2, 0);
        g.add(cone, lf[0], { at: [x + (tx - x) * t, H * t, z + (tz - z) * t], r: [1.25 + r() * .7, b, 0, 'YXZ'], s: [1.3, 1, .35], top: lf[1], g: 0 });
      }
    }
    return g.done();
  });
}
const NATURE = {
  pine: () => { const g = new G().bar([0, 0, 0], [.12, 1, 0], .11, '#6b4630', { r2: .08 }).bar([.12, 1, 0], [-.05, 1.9, .05], .08, '#7a5238', { r2: .05 }).bar([.1, .95, 0], [.5, 1.25, .1], .05, '#7a5238');
    [[.55, 1.32, .1, .42], [-.32, 1.55, -.1, .45], [.1, 1.95, .05, .55], [.2, 1.6, -.35, .36]].forEach(([x, y, z, r]) => g.blob(r, '#24594a', [x, y, z], { s: [1.15, .42, 1.1], top: '#4b8d64', g: .1 })); return g.done(); },
  maple: () => { const g = new G().bar([0, 0, 0], [0, .9, 0], .1, '#6a4a3a', { r2: .07 }).bar([0, .8, 0], [.35, 1.3, .1], .05, '#6a4a3a').bar([0, .8, 0], [-.3, 1.35, -.1], .05, '#6a4a3a');
    [[0, 1.55, 0, .56], [.42, 1.35, .15, .38], [-.4, 1.4, -.12, .4], [.05, 1.4, -.4, .36], [-.05, 1.35, .42, .36], [.1, 1.95, 0, .36]].forEach(([x, y, z, r]) => g.blob(r, '#4c8c35', [x, y, z], { top: '#9cc653', g: .1 })); return g.done(); },
  plum: () => { const g = new G().bar([0, 0, 0], [.1, .7, 0], .1, '#4f3a38', { r2: .075 }).bar([.1, .7, 0], [-.35, 1.35, .1], .06, '#4f3a38').bar([.1, .7, 0], [.5, 1.3, -.1], .055, '#4f3a38').bar([.1, .7, 0], [.1, 1.5, -.2], .05, '#4f3a38');
    [[-.42, 1.45, .12, .4], [.55, 1.4, -.1, .36], [.1, 1.75, -.15, .45], [.15, 1.4, .3, .32], [-.1, 1.5, -.45, .3]].forEach(([x, y, z, r]) => g.blob(r, '#d9568a', [x, y, z], { top: '#ffc4d6', g: .06, s: [1, .8, 1] })); return g.done(); },
  rock: () => new G().blob(.36, '#7d8580', [0, .16, 0], { s: [1.1, .85, .9], top: '#a9b0a6' }).blob(.22, '#727a78', [.28, .1, .22], { top: '#9aa29c' }).blob(.16, '#858d88', [-.3, .06, .22], {}).blob(.2, '#5d8a45', [-.05, .36, -.02], { s: [1.2, .4, 1], top: '#83ad55' }).done(),
  flowers: () => { const g = new G(), r = rng(9), C = ['#e85d8b', '#ffffff', '#f7b733', '#8f6bd1', '#ff8a5c']; for (let i = 0; i < 13; i++) { const x = r() * .84 - .42, z = r() * .84 - .42, h = .14 + r() * .16; g.bar([x, 0, z], [x, h, z], .012, '#4e8a3a', { seg: 4 }); g.ball(.062, C[i % 5], [x, h, z], { s: [1, .5, 1], seg: 7, g: 0 }).ball(.024, '#ffe9a0', [x, h + .03, z], { seg: 5, g: 0 }); } for (let i = 0; i < 9; i++) g.blob(.09, '#4e8a3a', [r() * .8 - .4, .04, r() * .8 - .4], { s: [1, .6, 1], top: '#7cb04b' }); return g.done(); },
  lantern: () => new G().cyl(.2, .25, .12, '#8d948f', [0, .06, 0], { seg: 6 }).cyl(.08, .1, .5, '#a1a8a2', [0, .35, 0]).cyl(.22, .14, .1, '#8d948f', [0, .63, 0], { seg: 6 }).cyl(.11, .11, .2, '#ffdf9a', [0, .78, 0], { seg: 6, g: 0 }).cyl(.04, .33, .18, '#7f8783', [0, .96, 0], { seg: 6 }).ball(.05, '#a1a8a2', [0, 1.08, 0], {}).done(),
  path: () => { const g = new G(), r = rng(33);[[-.25, -.25, .22], [.24, -.27, .21], [-.02, .02, .19], [-.29, .24, .2], [.26, .23, .22], [.02, -.42, .1], [.42, 0, .1], [-.43, 0, .1], [0, .43, .1]].forEach(([x, z, s]) => g.cyl(s, s * 1.05, .06, '#a8a596', [x, .02, z], { seg: 7, r: [0, r() * 3, 0], s: [1, 1, .85], top: '#cdc9b8' })); return g.done(); },
  tuft: () => { const g = new G(); for (let i = 0; i < 5; i++) { const c = new THREE.ConeGeometry(.025, .22, 3); c.translate(0, .11, 0); g.add(c, '#5c9440', { r: [.35, i * 1.26, 0, 'YXZ'], top: '#a5cd63', g: 0 }); } return g.done(); },
  tree1: () => new G().cyl(.06, .1, .7, '#5b4334', [0, .35, 0], { seg: 5 }).blob(.55, '#2f6b45', [0, 1.05, 0], { seg: 7, top: '#5d9a58' }).blob(.4, '#2f6b45', [.3, 1.4, .1], { seg: 7, top: '#6da862' }).blob(.36, '#2b6342', [-.32, 1.3, -.1], { seg: 7, top: '#5d9a58' }).done(),
  wildbam: () => { const g = new G(), r = rng(52); for (let k = 0; k < 4; k++) { const a = k * 1.7, x = Math.cos(a) * .25, z = Math.sin(a) * .25, H = 1.7 + r() * .7; g.bar([x, 0, z], [x * 1.6, H, z * 1.6], .035, '#5d8f7c', { r2: .025, seg: 4, top: '#8fbd9a' }); for (let q = 0; q < 6; q++) { const y = .5 + r() * .55, c = new THREE.ConeGeometry(.08, .5, 3, 1, true); c.translate(0, .25, 0); g.add(c, '#2f7a58', { at: [x * (1 + .6 * y), H * y, z * (1 + .6 * y)], r: [1.25 + r() * .6, r() * 6.28, 0, 'YXZ'], s: [1.4, 1, .4], top: '#4f9f70', g: 0 }); } } return g.done(); },
  tree2: () => new G().cyl(.05, .09, .5, '#5b4334', [0, .25, 0], { seg: 5 }).add(new THREE.ConeGeometry(.62, 1, 8), '#1f5a48', { at: [0, .85, 0], top: '#3f8466' }).add(new THREE.ConeGeometry(.47, .9, 8), '#1f5a48', { at: [0, 1.35, 0], top: '#4e9572' }).add(new THREE.ConeGeometry(.3, .7, 8), '#24634d', { at: [0, 1.85, 0], top: '#61a67d' }).done(),
};
const LEAFY = { pine: 1, maple: 1, plum: 1, flowers: 1, arrow: 1, umbrella: 1 };

/* ---------- buildings ---------- */
const WOOD = '#9a6a42', WOOD2 = '#c08d5a', RED = '#a83a34', STONE = '#9aa09b', PLAS = '#f2ead9', BAM = '#c9b45e';
function house(g, w, d, h, roof, o = {}) {
  g.box(w + .3, .16, d + .3, STONE, [0, .08, o.z ?? 0], { top: '#bcc1ba' }); const z = o.z ?? 0;
  g.box(w, h, d, o.wall ?? PLAS, [0, .16 + h / 2, z], { g: .12 });
  for (const x of [-1, 1]) for (const q of [-1, 1]) g.cyl(.06, .06, h, o.post ?? RED, [x * w / 2, .16 + h / 2, z + q * d / 2]);
  g.box(.5, h * .72, .04, '#6b3f2b', [o.door ?? 0, .16 + h * .36, z + d / 2 + .02]).box(.04, h * .72, .05, '#d9b46a', [o.door ?? 0, .16 + h * .36, z + d / 2 + .025]);
  for (const x of o.win ?? [-w * .32, w * .32]) { g.box(.42, .36, .04, '#ffe2a1', [x, .16 + h * .58, z + d / 2 + .02], { g: 0 }); for (const q of [-.1, .1]) g.box(.025, .36, .05, '#6b3f2b', [x + q, .16 + h * .58, z + d / 2 + .025]); g.box(.46, .03, .06, '#6b3f2b', [x, .16 + h * .58, z + d / 2 + .025]); }
  g.roof(w + .9, d + .9, h * .75, roof, [0, .16 + h, z], { ridge: .45 });
}
const BUILD = {
  den(b) {
    const g = new G(), col = ROOFS[b.color ?? 0], l = b.lvl ?? 0;
    if (l === 0) {
      [[-.75, .45, -.55, .72], [.7, .5, -.6, .76], [0, .72, -.75, .85], [-1.05, .25, .1, .45], [1.05, .25, .1, .46], [-.4, 1, -.55, .55], [.45, 1.02, -.6, .5]].forEach(([x, y, z, r]) => g.blob(r, '#77807b', [x, y, z], { top: '#a6ada2' }));
      g.ball(.62, '#22201f', [0, .42, -.12], { s: [1.05, 1.05, .55], g: 0 });
      g.blob(.8, '#5f8f42', [0, 1.28, -.72], { s: [1.35, .36, .85], top: '#94bd5b' }).blob(.4, '#5f8f42', [-.85, .98, -.62], { s: [1, .4, 1], top: '#94bd5b' });
      g.cyl(.95, 1.05, .07, '#cfae62', [0, .035, .6], { seg: 14, top: '#ecd58e' }); const r = rng(5); for (let i = 0; i < 16; i++) { const a = r() * 6.28; g.bar([Math.cos(a) * .8, .07, .6 + Math.sin(a) * .75], [Math.cos(a) * .8 + r() * .4 - .2, .1, .6 + Math.sin(a) * .75 + r() * .4 - .2], .018, '#f0dfa0', { seg: 4 }); }
      g.box(.34, .22, .05, col, [.98, .72, .62], { r: [0, -.25, 0] }).bar([1, 0, .6], [1, .65, .6], .03, WOOD);
    } else {
      const big = l > 1, pal = l === 3, y = big ? .32 : .2;
      if (big) g.box(2.86, .32, 2.86, STONE, [0, .16, 0], { top: '#c4c8c0' }).box(1, .16, .24, STONE, [0, .08, 1.48]);
      else for (let i = 0; i < 9; i++) g.cyl(.155, .155, 2.7, BAM, [-1.24 + i * .31, .1, 0], { r: [Math.PI / 2, 0, 0], g: .1 });
      g.box(2.4, .05, 2.2, big ? '#c98f5e' : '#e3cb82', [0, y + .02, .1], { g: 0 });
      const H = big ? 1.55 : 1.25, pc = big ? RED : BAM;
      for (const x of [-1.15, 1.15]) for (const z of [-1.15, .2]) g.cyl(.075, .085, H, pc, [x, y + H / 2, z]);
      g.box(2.3, H * .85, .08, big ? PLAS : '#b79a4c', [0, y + H * .43, -1.15]); if (!big) for (let i = 0; i < 12; i++) g.cyl(.095, .095, H * .85, BAM, [-1.05 + i * .19, y + H * .43, -1.12], { seg: 6 });
      for (const x of [-1.15, 1.15]) g.box(.07, H * .5, 1.3, big ? PLAS : BAM, [x, y + H * .25, -.48]);
      g.roof(3.1, 2.3, big ? .85 : .7, col, [0, y + H, -.5], { ridge: .45, lift: big ? .4 : .22 });
      if (big) { g.box(1.7, .5, 1, PLAS, [0, y + H + .62, -.5]); g.roof(2.3, 1.65, .7, col, [0, y + H + .85, -.5], { ridge: .5, lift: .32 }); for (const x of [-1.05, 1.05]) g.ball(.14, '#e23d3d', [x, y + H - .22, .42], { s: [1, 1.15, 1], g: .1, top: '#ff8a5c' }).cyl(.05, .05, .04, '#f1d9a0', [x, y + H - .04, .42]); }
      if (pal) { g.box(1.05, .4, .6, PLAS, [0, y + H + 1.65, -.5]); g.roof(1.55, 1.15, .55, col, [0, y + H + 1.82, -.5], { ridge: .5, lift: .28 }); g.ball(.12, '#ffd95e', [0, y + H + 2.46, -.5]); for (const x of [-1.25, 1.25]) { g.box(.34, .3, .34, STONE, [x, .15, 1.62 - .4]).ball(.17, '#d9a32a', [x, .55, 1.2], { top: '#ffd95e' }).ball(.13, '#d9a32a', [x, .78, 1.24], { top: '#ffd95e' }); for (const s of [-1, 1]) g.ball(.05, '#a8761a', [x + s * .1, .9, 1.2], { g: 0, seg: 7 }); } }
      g.ball(.9, big ? '#d95a7e' : '#7fa6a0', [0, y + .06, .55], { s: [1.15, .12, .82], g: .1 });
      g.ball(.18, '#f7f1e2', [-.75, y + .16, .2], { s: [1.4, .6, .9] });
    }
    return [[g.done(), 'solid']];
  },
  hedge() { const g = new G(), c = '#3f7f3a', t = '#86bf56', d = '#24513a'; g.box(.8, .18, .8, STONE, [0, .09, 0]).blob(.32, c, [0, .46, 0], { top: t, s: [1.05, 1, .95] }).blob(.27, c, [0, .95, .02], { top: t }); for (const s of [-1, 1]) g.blob(.1, d, [s * .2, 1.17, 0], {}).blob(.07, d, [s * .1, .98, .24], { s: [1, 1.2, .6] }).blob(.13, d, [s * .29, .58, .14], {}).blob(.14, d, [s * .2, .27, .26], {}); g.ball(.035, '#17241c', [0, .9, .3], { g: 0 }); return [[g.done(), 'leaf']]; },
  gazebo() { const g = new G(); g.cyl(.95, 1, .16, STONE, [0, .08, 0], { seg: 6, top: '#c4c8c0' }); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, x = Math.sin(a) * .8, z = Math.cos(a) * .8; g.cyl(.055, .06, 1.35, RED, [x, .83, z]); if (i) { const b = (i + 1) / 6 * 6.283; if (i < 5) g.bar([x, .5, z], [Math.sin(b) * .8, .5, Math.cos(b) * .8], .035, WOOD2); } } g.cyl(.03, 1.2, .5, '#2f7a6f', [0, 1.75, 0], { seg: 6, top: '#58a896' }).cyl(.02, .5, .35, '#2f7a6f', [0, 2.12, 0], { seg: 6, top: '#58a896' }).ball(.09, '#f1c75a', [0, 2.34, 0]).cyl(.28, .28, .05, WOOD2, [0, .5, 0], { seg: 12 }).cyl(.05, .06, .34, WOOD, [0, .32, 0]); return [[g.done(), 'solid']]; },
  lampions() { const g = new G(), C = ['#e23d3d', '#f29a2e', '#d8336b', '#f7c948', '#e2603d']; for (const x of [-1.35, 1.35]) g.cyl(.07, .09, 2, WOOD, [x, 1, 0]).ball(.1, '#f1c75a', [x, 2.05, 0]).box(.3, .12, .3, STONE, [x, .06, 0]); const P = i => [-1.35 + i * .45, 1.95 - Math.sin(i / 6 * Math.PI) * .32, 0]; for (let i = 0; i < 6; i++) g.bar(P(i), P(i + 1), .014, '#e9dcb8'); for (let i = 1; i < 6; i++) { const [x, y] = P(i); g.ball(.16, C[i - 1], [x, y - .24, 0], { s: [1, 1.15, 1], g: 0, top: '#ffd98a' }).cyl(.06, .06, .04, '#f1d9a0', [x, y - .06, 0]).cyl(.05, .02, .12, '#f1c75a', [x, y - .47, 0]); } for (let i = 0; i < 7; i++) g.blob(.14, '#4e8a3a', [-1.1 + i * .37, .06, i % 2 * .16 - .08], { top: '#7cb04b' }).ball(.05, i % 2 ? '#e85d8b' : '#fff', [-1.1 + i * .37, .2, i % 2 * .16], { g: 0, seg: 7 }); return [[g.done(), 'solid']]; },
  statue() { const g = new G(), c = '#c98a1a', t = '#ffd95e', o = { g: .3, top: t }; g.box(1.7, .22, 1.7, STONE, [0, .11, 0], { top: '#c4c8c0' }).box(1.25, .4, 1.25, '#7c4038', [0, .42, 0]).box(1.35, .08, 1.35, c, [0, .64, 0], o); g.ball(.46, c, [0, 1.1, 0], { ...o, s: [1, 1.02, .9] }).ball(.38, c, [0, 1.75, .04], { ...o, s: [1.1, .95, .95] }); for (const s of [-1, 1]) g.ball(.13, c, [s * .3, 2.08, 0], o).ball(.09, '#8a5a10', [s * .14, 1.78, .34], { s: [.8, 1.1, .5], g: 0 }).ball(.17, c, [s * .3, .84, .32], o).bar([s * .38, 1.35, .1], [s * .16, 1.2, .46], .12, c, o); g.ball(.05, '#8a5a10', [0, 1.68, .42], { g: 0 }).bar([-.3, 1.22, .55], [.34, 1.42, .52], .035, '#5fa03a'); return [[g.done(), 'solid']]; },
  waterfall() { const g = new G(), r = rng(61); [[-.85, .7, -.8, .85], [.85, .75, -.8, .85], [0, 1.15, -1, .9], [-.55, 1.6, -1, .55], [.6, 1.65, -1, .55], [-1.15, .3, .1, .45], [1.15, .3, .1, .45]].forEach(([x, y, z, s]) => g.blob(s, '#6f7a76', [x, y, z], { top: '#a6ada2' })); for (let i = 0; i < 15; i++) { const a = -.35 + i / 14 * 3.84; g.blob(.17 + r() * .1, '#828a85', [Math.cos(a) * 1.2, .06, .45 + Math.sin(a) * .85], { top: '#b4bab2' }); } g.cyl(1.15, 1.1, .04, '#2e6f78', [0, .02, .4], { seg: 22, s: [1, 1, .85], g: 0 }).blob(.4, '#4c8c35', [-.75, 2, -.95], { s: [1.2, .5, 1], top: '#94bd5b' }).blob(.42, '#4c8c35', [.8, 2.08, -.95], { s: [1.2, .5, 1], top: '#94bd5b' }).blob(.25, '#d9568a', [-1.2, .95, -.35], { top: '#ffc4d6' });
    return [[g.done(), 'solid'], [cached('fallw', () => new THREE.CircleGeometry(1.1, 24).rotateX(-Math.PI / 2).scale(1, 1, .85)), 'water', [0, .12, .4]], [cached('fall', () => { const p = new THREE.PlaneGeometry(.72, 2, 6, 12), P = p.attributes.position; for (let i = 0; i < P.count; i++) { const y = (P.getY(i) + 1) / 2; P.setZ(i, .34 * (1 - y * y) - .06 * Math.abs(P.getX(i))); P.setX(i, P.getX(i) * (1.25 - y * .35)); } p.computeVertexNormals(); return p; }), 'fall', [0, 1.1, -.12]]]; },
  onsen() { const g = new G(), r = rng(83); for (let i = 0; i < 30; i++) { const a = i / 30 * 6.283; g.blob(.19 + r() * .13, '#7a746c', [Math.cos(a) * 1.72, .07, Math.sin(a) * 1.18], { top: '#b7b0a2' }); } g.cyl(1.7, 1.65, .04, '#3a7f7a', [0, .02, 0], { seg: 30, s: [1, 1, .68], g: 0 }); [[-1.5, .4, -1.05, .42], [-.95, .3, -1.2, .32], [1.5, .3, -1, .36]].forEach(([x, y, z, s]) => g.blob(s, '#7a746c', [x, y, z], { top: '#b7b0a2' })); for (const [x, z] of [[1.72, 1.15], [-1.72, 1.15]]) g.cyl(.05, .07, .75, WOOD, [x, .38, z]).box(.24, .26, .24, '#ffdf9a', [x, .86, z], { g: 0 }).cyl(.02, .24, .14, '#4a3a30', [x, 1.05, z], { seg: 4, r: [0, .78, 0] }); g.bar([-1.5, .75, -1], [-.95, .5, -.75], .05, BAM); return [[g.done(), 'solid'], [cached('onw', () => new THREE.CircleGeometry(1.66, 30).rotateX(-Math.PI / 2).scale(1, 1, .68)), 'warm', [0, .15, 0]]]; },
  pagoda() { const g = new G(); g.box(2.8, .3, 2.8, STONE, [0, .15, 0], { top: '#c4c8c0' }).box(.9, .16, .24, STONE, [0, .08, 1.45]); let y = .3; for (let i = 0; i < 5; i++) { const w = 1.75 - i * .26, h = .78 - i * .06; g.box(w, h, w, PLAS, [0, y + h / 2, 0], { g: .12 }); for (const x of [-1, 1]) for (const z of [-1, 1]) g.cyl(.05, .05, h, RED, [x * w / 2, y + h / 2, z * w / 2]); for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2; g.box(i ? w * .4 : .5, h * (i ? .42 : .75), .04, i ? '#ffe2a1' : '#6b3f2b', [Math.sin(a) * (w / 2 + .01), y + h * (i ? .5 : .38), Math.cos(a) * (w / 2 + .01)], { r: [0, a, 0], g: 0 }); } y += h; g.roof(w + .95, w + .95, .42, i % 2 ? '#2f6f73' : '#2b6470', [0, y, 0], { ridge: .02, lift: .26 }); y += .24; } g.cyl(.03, .1, .6, '#f1c75a', [0, y + .4, 0]).ball(.11, '#ffd95e', [0, y + .35, 0]).ball(.07, '#ffd95e', [0, y + .6, 0]); return [[g.done(), 'solid']]; },
  nursery(b) { const g = new G(); house(g, 2.1, 1.3, 1.05, '#d9789b', { z: -.55, wall: '#fbeee6', post: '#e5a24a' }); g.cyl(1, 1, .06, '#f6d7a8', [0, .03, .75], { s: [1.25, 1, .62], seg: 18 }); for (let i = 0; i < 5; i++) g.ball(.13, ['#e85d8b', '#5fb0c9', '#f7b733', '#7cb04b', '#8f6bd1'][i], [-.8 + i * .4, .16, .95 + (i % 2) * .16], {}); return [[g.done(), 'solid']]; },
  feeder(b) { const g = new G(); g.box(.8, .1, .5, WOOD, [0, .22, 0]).box(.86, .2, .06, WOOD2, [0, .32, .25]).box(.86, .2, .06, WOOD2, [0, .32, -.25]).box(.06, .2, .5, WOOD2, [.42, .32, 0]).box(.06, .2, .5, WOOD2, [-.42, .32, 0]); for (const x of [-.32, .32]) for (const z of [-.18, .18]) g.cyl(.04, .04, .22, WOOD, [x, .1, z]); const n = Math.ceil((b.stock ?? 12) / 2), r = rng(4); for (let i = 0; i < n * 2; i++) g.ball(.085, i % 3 ? '#d8423c' : '#e8bd6a', [-.3 + (i % 6) * .12, .34 + (i > 5 ? .07 : 0), (r() - .5) * .3], { seg: 7 }); return [[g.done(), 'solid']]; },
  pond() { const g = new G(), r = rng(21); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28; g.blob(.17 + r() * .11, '#828a85', [Math.cos(a) * 1.28, .05, Math.sin(a) * 1.28], { s: [1.1, .8, 1], top: '#b4bab2' }); } g.cyl(1.25, 1.2, .04, '#2e6f78', [0, .02, 0], { seg: 26, g: 0 });
    for (const [x, z, s] of [[-.75, -.6, .2], [-.45, -.85, .15], [.85, .5, .17]]) g.cyl(s, s, .02, '#4f9a4c', [x, .13, z], { seg: 10 }); g.ball(.09, '#f58fb1', [-.75, .19, -.6], { s: [1, .8, 1], top: '#ffe1ea' }); for (let i = 0; i < 6; i++) g.bar([1.05 + r() * .15, 0, -.7 - r() * .2], [1.1 + r() * .2, .6 + r() * .4, -.8 - r() * .2], .018, '#5d9446', { seg: 4 }); return [[g.done(), 'solid'], [cached('water', () => new THREE.CircleGeometry(1.24, 26).rotateX(-Math.PI / 2)), 'water', [0, .12, 0]]]; },
  ball() { return [[cached('mat', () => new G().cyl(.42, .45, .05, '#d9c07a', [0, .025, 0], { seg: 14, top: '#ecd994' }).done()), 'solid'], [cached('bal', () => { const g = new G(); const s = new THREE.SphereGeometry(.24, 18, 12); g.add(s, '#e23d6d', { g: 0 }); for (let i = 0; i < g.c.length / 3; i++) { const a = Math.atan2(g.p[i * 3 + 2], g.p[i * 3]); if (Math.floor((a + Math.PI) / (Math.PI / 3)) % 2) { g.c[i * 3] = .98; g.c[i * 3 + 1] = .9; g.c[i * 3 + 2] = .72; } } return g.done(); }), 'solid', [0, .28, 0], 'ball']]; },
  log() { return [[new G().cyl(.24, .27, 1.7, '#7a5539', [0, .33, 0], { r: [0, 0, Math.PI / 2], seg: 12, top: '#a87b52' }).cyl(.2, .2, 1.72, '#e0bd86', [0, .33, 0], { r: [0, 0, Math.PI / 2], seg: 12, g: 0 }).bar([.3, .45, 0], [.5, .85, .1], .06, '#7a5539').blob(.1, '#6da349', [.52, .9, .1], {}).box(.14, .24, .66, WOOD, [-.6, .1, 0]).box(.14, .24, .66, WOOD, [.6, .1, 0]).blob(.16, '#6da349', [-.3, .52, 0], { s: [1.6, .4, 1] }).done(), 'solid']]; },
  swing() { const g = new G(); for (const x of [-.92, .92]) g.bar([x, 0, -.4], [x * .96, 1.95, 0], .06, WOOD2).bar([x, 0, .4], [x * .96, 1.95, 0], .06, WOOD2); g.bar([-1, 1.95, 0], [1, 1.95, 0], .075, RED); return [[g.done(), 'solid'], [cached('tire', () => new G().bar([-.3, 0, 0], [-.3, -1.4, 0], .018, '#e9dcb8').bar([.3, 0, 0], [.3, -1.4, 0], .018, '#e9dcb8').tor(.34, .13, '#33363b', [0, -1.5, .04], { r: [Math.PI / 2, 0, 0] }).done()), 'solid', [0, 1.95, 0], 'tire']]; },
  hammock() { const g = new G(); for (const x of [-.92, .92]) g.bar([x * .8, 0, 0], [x, 1.15, 0], .07, WOOD, { r2: .05 }); return [[g.done(), 'solid'], [cached('net', () => { const g = new G(), geo = new THREE.PlaneGeometry(1.7, .8, 14, 6); geo.rotateX(-Math.PI / 2); const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / .85, z = P.getZ(i) / .4; P.setXYZ(i, P.getX(i), -.62 * (1 - x * x) + .13 * z * z, P.getZ(i) * (1 - .8 * x ** 4)); } geo.computeVertexNormals(); g.add(geo, '#e07a4f', { g: 0 }); for (let i = 0; i < g.c.length / 3; i++) if (Math.floor(i / 1) % 15 % 4 < 2) { g.c[i * 3] = .95; g.c[i * 3 + 1] = .83; g.c[i * 3 + 2] = .6; } return g.done(); }), 'leaf2', [0, 1.1, 0], 'net']]; },
  slide() { const g = new G(); g.box(.8, .08, .7, WOOD2, [0, 1.3, -1]); for (const x of [-.36, .36]) { g.cyl(.05, .05, 1.75, WOOD, [x, .87, -1.3]).cyl(.05, .05, 1.75, WOOD, [x, .87, -.7]).bar([x, 1.72, -1.3], [x, 1.72, -.7], .035, RED); g.bar([x, 1.36, -.66], [x, .22, 1.2], .045, '#c93b55'); } for (let i = 1; i < 5; i++) g.bar([-.34, i * .27, -1.36], [.34, i * .27, -1.36], .035, WOOD2); g.box(.68, .05, 2.2, '#f06a7f', [0, .76, .25], { r: [.55, 0, 0], g: 0 }).box(.68, .05, .4, '#f06a7f', [0, .19, 1.3], { g: 0 }); return [[g.done(), 'solid']]; },
  tower() { const g = new G(); for (const x of [-.75, .75]) for (const z of [-.75, .75]) g.cyl(.075, .09, 1.9, WOOD, [x, .95, z]); g.box(1.6, .09, .8, WOOD2, [0, .72, .38]).box(1.6, .09, .85, WOOD2, [0, 1.35, -.36]); for (const x of [-.75, .75]) g.bar([x, 1.85, -.75], [x, 1.85, .75], .045, RED); g.bar([-.75, 1.85, -.75], [.75, 1.85, -.75], .045, RED).bar([-.4, 0, 1.05], [-.4, .72, .75], .05, BAM).bar([.4, 0, 1.05], [.4, .72, .75], .05, BAM); for (let i = 1; i < 4; i++) g.bar([-.4, i * .2, 1.05 - i * .08], [.4, i * .2, 1.05 - i * .08], .035, BAM); return [[g.done(), 'solid']]; },
  lookout(b) { const g = new G(), up = b.lvl; for (const x of [-.85, .85]) for (const z of [-.85, .85]) g.cyl(.07, .08, 2.2, WOOD, [x, 1.1, z]); g.box(2, .1, 2, WOOD2, [0, .95, 0]); for (const [a, c] of [[[-.9, 1.35, .9], [.9, 1.35, .9]], [[-.9, 1.35, -.9], [-.9, 1.35, .9]], [[.9, 1.35, -.9], [.9, 1.35, .9]]]) { g.bar(a, c, .035, RED); g.bar([a[0], 1.15, a[2]], [c[0], 1.15, c[2]], .025, RED); } for (let i = 0; i < 4; i++) g.box(.7, .08, .2, WOOD2, [0, .2 + i * .22, -1.4 + i * .13]); g.roof(2.5, 2.5, .75, up ? '#5a4a86' : '#2f6f73', [0, 2.15, 0], { ridge: .1, lift: .3 }); if (up) { g.roof(1.5, 1.5, .55, '#5a4a86', [0, 2.75, 0], { ridge: .1, lift: .24 }).ball(.1, '#ffd95e', [0, 3.38, 0]); for (const s of [-1, 1]) g.box(.05, .62, 1.9, '#cfe6e4', [s * .95, 1.35, 0], { g: .05 }).ball(.12, '#e23d3d', [s * .8, 1.95, .95], { top: '#ff8a5c' }); } return [[g.done(), 'solid']]; },
  hut() { const g = new G(); house(g, 1.25, 1, .85, '#b58a45', { z: -.25, wall: '#d8c79c', post: WOOD, win: [-.38], door: .2 }); g.box(.5, .3, .3, WOOD2, [-.6, .15, .7]).cyl(.13, .1, .24, '#6e8fa3', [.62, .12, .72]).bar([.85, 0, .45], [.8, 1, .3], .022, WOOD2); return [[g.done(), 'solid']]; },
  clinic() { const g = new G(); house(g, 2.2, 1.6, 1.1, '#8fc0b6', { z: -.3, wall: '#ffffff', post: '#3f8f88' }); g.cyl(.24, .24, .05, '#ffffff', [0, 1.5, .62], { r: [Math.PI / 2, 0, 0], seg: 18, g: 0 }).box(.3, .1, .04, '#d8336b', [0, 1.5, .66], { g: 0 }).box(.1, .3, .04, '#d8336b', [0, 1.5, .66], { g: 0 }); g.box(1, .06, .5, '#c9cfc8', [0, .03, .95]); return [[g.done(), 'solid']]; },
  tea(b) { const g = new G(); house(g, 2.1, 1.3, 1, '#2f6f73', { z: -.6 }); if (b.lvl) { g.box(1.3, .5, .75, PLAS, [0, 1.75, -.6]).box(.8, .26, .04, '#ffe2a1', [0, 1.78, -.21], { g: 0 }); g.roof(1.95, 1.4, .55, '#2f6f73', [0, 1.98, -.6], { ridge: .45 }); for (const x of [-1.2, 1.2]) g.ball(.13, '#e23d3d', [x, 1.02, .2], { top: '#ff8a5c' }); } for (const x of [-.75, .75]) { g.cyl(.3, .3, .05, WOOD2, [x, .42, .85], { seg: 14 }).cyl(.05, .07, .4, WOOD, [x, .2, .85]).ball(.07, '#fff', [x + .08, .49, .85], { s: [1, .7, 1] }); for (const q of [-.42, .42]) g.cyl(.11, .13, .22, RED, [x + q, .11, .85]); } g.cyl(.02, .75, .3, '#d8336b', [.75, 1.45, .85], { seg: 8, top: '#f27a9d' }).cyl(.025, .025, 1.3, WOOD, [.75, .8, .85]); return [[g.done(), 'solid']]; },
  shop(b) { const g = new G(); if (b.lvl) { g.box(1.5, .5, .75, '#fbeee6', [0, 1.8, -.6]); g.roof(2.1, 1.4, .55, '#b8332f', [0, 2.03, -.6], { ridge: .45 }); g.ball(.34, '#f6f2ea', [0, 2.75, -.45], { g: .06 }); for (const s of [-1, 1]) g.ball(.12, '#23252b', [s * .26, 3.02, -.48], { g: 0 }).ball(.09, '#23252b', [s * .13, 2.78, -.16], { s: [.8, 1.1, .5], g: 0 }); g.ball(.04, '#23252b', [0, 2.68, -.1], { g: 0 }); } house(g, 2.3, 1.3, 1.05, '#b8332f', { z: -.6, wall: '#fbeee6', post: '#2f7a58', win: [-.7], door: .75 });
    for (let i = 0; i < 6; i++) g.box(.26, .04, .62, i % 2 ? '#ffffff' : '#d8336b', [-1.02 + i * .26, 1.02, .32], { r: [.42, 0, 0], g: 0 });
    g.box(1.6, .4, .42, WOOD2, [-.38, .2, .72]).box(1.7, .06, .5, WOOD, [-.38, .43, .72]);
    const plush = (x, y, z, s, d) => { g.ball(.13 * s, '#f6f2ea', [x, y + .1 * s, z], { g: .05, seg: 10 }).ball(.12 * s, '#fffaf0', [x, y + .3 * s, z], { s: [1.1, 1, 1], g: 0, seg: 10 }); for (const q of [-1, 1]) g.ball(.045 * s, d, [x + q * .1 * s, y + .4 * s, z], { g: 0, seg: 7 }).ball(.034 * s, d, [x + q * .048 * s, y + .31 * s, z + .1 * s], { s: [1, 1.2, .5], g: 0, seg: 7 }).ball(.05 * s, d, [x + q * .11 * s, y + .12 * s, z + .05 * s], { g: 0, seg: 7 }).ball(.055 * s, d, [x + q * .08 * s, y + .02 * s, z + .1 * s], { g: 0, seg: 7 }); g.ball(.018 * s, d, [x, y + .28 * s, z + .12 * s], { g: 0, seg: 6 }); };
    plush(-.95, .46, .72, .85, '#23252b'); plush(-.55, .46, .72, .85, '#6d4128'); plush(-.15, .46, .72, .85, '#b9743c'); g.cyl(.07, .06, .14, '#4aa8d8', [.2, .53, .72]).cyl(.07, .06, .14, '#f7b733', [.2, .53, .9]);
    plush(1.12, 0, 1.02, 2, '#23252b'); return [[g.done(), 'solid']]; },
  edu(b) { const g = new G(); house(g, 3, 1.5, 1.15, '#2b5d8a', { z: -.55, wall: '#f4efe4', post: '#8a5a3a', win: [-1.05, 1.05] }); // paw print and a book by the entrance
    if (b.lvl) { g.box(1.9, .62, 1, '#f4efe4', [0, 1.92, -.55]); for (const x of [-.6, 0, .6]) g.box(.42, .36, .04, '#ffe2a1', [x, 1.94, -.04], { g: 0 }); g.roof(2.7, 1.8, .6, '#2b5d8a', [0, 2.22, -.55], { ridge: .5 }).ball(.1, '#ffd95e', [0, 2.9, -.55]); for (const x of [-.75, .75]) g.cyl(.035, .035, .5, '#e0b44a', [x, .25, .75]).ball(.05, '#ffd95e', [x, .52, .75]).bar([x, .44, .75], [x * 1.15, .42, 1.25], .025, '#c2362f'); g.box(1.3, .03, 1.1, '#c2362f', [0, .03, .75], { g: 0 }); }
    g.box(.9, .06, .5, WOOD, [-1.25, .5, .95], { r: [.5, 0, 0] }).bar([-1.25, 0, .95], [-1.25, .48, .95], .05, WOOD).box(.78, .02, .4, '#ffffff', [-1.25, .54, .96], { r: [.5, 0, 0], g: 0 });
    for (const [x, z, r] of [[0, 0, .1], [-.11, -.1, .05], [0, -.14, .05], [.11, -.1, .05]]) g.cyl(r, r, .02, '#23252b', [-1.25 + x, .56 - z * .45, .97 + z], { r: [.5, 0, 0], seg: 10, g: 0 });
    g.ball(.3, '#f6f2ea', [1.3, .3, .95], { g: .05 }).ball(.26, '#fffaf0', [1.3, .74, .98], { g: 0 }); for (const s of [-1, 1]) g.ball(.09, '#23252b', [1.3 + s * .19, .95, .95], { g: 0 }).ball(.065, '#23252b', [1.3 + s * .1, .76, 1.2], { s: [.8, 1.1, .5], g: 0 }).ball(.1, '#23252b', [1.3 + s * .24, .36, 1.1], { g: 0 }); g.ball(.035, '#23252b', [1.3, .68, 1.24], { g: 0 }); return [[g.done(), 'solid']]; },
  release() { const g = new G(); house(g, 1.3, 1.2, .95, '#3d5a46', { z: -.6, wall: '#bfa77a', post: WOOD, win: [-.42], door: .25 }); for (const x of [-1.25, 1.25]) g.cyl(.08, .09, 1.9, WOOD, [x, .95, 1.1]); g.bar([-1.45, 1.9, 1.1], [1.45, 1.9, 1.1], .09, WOOD).bar([-1.25, 1.55, 1.1], [1.25, 1.55, 1.1], .05, WOOD); g.box(.9, .32, .06, '#2f6b45', [0, 1.55, 1.16]).blob(.2, '#4c8c35', [-1.25, 2, 1.1], {}).blob(.17, '#4c8c35', [1.28, 1.98, 1.1], {}); g.bar([.95, .1, -1], [.95, 2.4, -1], .03, '#6b7570').tor(.18, .02, '#6b7570', [.95, 2.35, -1], {}); return [[g.done(), 'solid']]; },
};
MAT.leaf2 = worldMat(false, { side: THREE.DoubleSide });
// Returns a group; moving parts are in userData.parts
function makeModel(b, mat) {
  const grp = new THREE.Group(), t = b.type; grp.userData.parts = {};
  const parts = B[t].grow ? [[bambooGeo(t, Math.max(0, Math.min(4, Math.ceil((b.stock ?? 4) - .15)))), 'leaf']] : NATURE[t] ? [[cached(t, NATURE[t]), LEAFY[t] ? 'leaf' : 'solid']] : BUILD[t](b);
  for (const [geo, m, at, name] of parts) { const e = new THREE.Mesh(geo, mat ?? MAT[m]); if (at) e.position.set(...at); e.castShadow = !['water', 'warm', 'fall'].includes(m) && t !== 'path'; e.receiveShadow = m !== 'leaf'; grp.add(e); if (name) grp.userData.parts[name] = e; }
  return grp;
}
// Cup for the most beloved panda reserve: stands by the gate
const trophyGeo = () => { const g = new G(), c = '#d9a32a', o = { top: '#ffe07a', g: .15 }; g.box(.9, .5, .9, STONE, [0, .25, 0], { top: '#c4c8c0' }).box(.5, .22, .5, '#7c4038', [0, .61, 0]).cyl(.07, .2, .22, c, [0, .82, 0], o).cyl(.36, .12, .5, c, [0, 1.17, 0], o); for (const s of [-1, 1]) g.tor(.15, .035, c, [s * .36, 1.2, 0], { seg: 12 }); g.ball(.24, c, [0, 1.6, 0], o); for (const s of [-1, 1]) g.ball(.09, c, [s * .18, 1.79, 0], o).ball(.05, '#8a5a10', [s * .09, 1.62, .2], { g: 0 }); return g.done(); };
// Souvenirs for the shop photos
const itemGeo = k => { const g = new G(), P = '#d8336b'; g.box(3, .12, 1.5, WOOD, [0, .55, 0]).box(.14, .5, .14, WOOD, [-1.2, .25, 0]).box(.14, .5, .14, WOOD, [1.2, .25, 0]); const y = .61, face = (x, h, z, r) => { g.ball(r, '#f6f2ea', [x, h, z], { g: .05 }); for (const s of [-1, 1]) g.ball(r * .32, '#23252b', [x + s * r * .72, h + r * .72, z], { g: 0 }).ball(r * .24, '#23252b', [x + s * r * .36, h + r * .1, z + r * .86], { s: [.8, 1.1, .5], g: 0 }); g.ball(r * .13, '#23252b', [x, h - r * .16, z + r * .97], { g: 0 }); };
  if (k === 'mug') { for (const [x, c] of [[-.45, P], [.4, '#2f7fb5']]) { g.cyl(.3, .27, .62, c, [x, y + .31, 0], { seg: 20, g: .05 }).cyl(.25, .25, .02, '#5a3a22', [x, y + .62, 0], { seg: 20, g: 0 }).tor(.15, .045, c, [x + .33, y + .32, 0], { seg: 12 }); face(x, y + .32, .16, .16); } }
  else if (k === 'hat') { g.cyl(.2, .5, .06, '#23252b', [0, y + .03, 0], { seg: 20 }); face(0, y + .32, 0, .44); g.tor(.42, .06, P, [0, y + .12, 0], { r: [Math.PI / 2, 0, 0], seg: 20 }); }
  else if (k === 'cookies') { g.cyl(.7, .6, .06, '#e8eef0', [0, y + .03, 0], { seg: 24 }); for (let i = 0; i < 7; i++) { const a = i * 1.05, r = i ? .42 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r; g.cyl(.17, .17, .05, '#e2b06a', [x, y + .1, z], { seg: 14, top: '#f4d29a' }); for (const s of [-1, 1]) g.cyl(.06, .06, .05, '#5a3522', [x + s * .12, y + .1, z - .13], { seg: 9 }).ball(.03, '#5a3522', [x + s * .06, y + .13, z], { g: 0 }); g.ball(.02, '#5a3522', [x, y + .13, z + .06], { g: 0 }); } }
  else if (k === 'umbrella') { g.cyl(.03, .03, 1.5, WOOD2, [0, y + .75, 0]).cyl(.05, .95, .42, '#f6f2ea', [0, y + 1.5, 0], { seg: 10 }); for (const s of [-1, 1]) g.ball(.17, '#23252b', [s * .42, y + 1.72, .1], { g: 0 }).ball(.11, '#23252b', [s * .26, y + 1.48, .62], { g: 0, s: [1, 1, .5] }); g.ball(.06, '#23252b', [0, y + 1.4, .76], { g: 0 }).cyl(.3, .34, .1, STONE, [0, y + .05, 0]); }
  else for (const [x, r, c] of [[-.75, .27, '#23252b'], [.05, .38, '#23252b'], [.85, .27, '#b9743c']]) { g.ball(r, '#f6f2ea', [x, y + r, 0], { g: .05 }).ball(r * .85, '#f6f2ea', [x, y + r * 2.2, .02], { g: .05 }); for (const s of [-1, 1]) g.ball(r * .3, c, [x + s * r * .65, y + r * 2.9, 0], { g: 0 }).ball(r * .2, c, [x + s * r * .32, y + r * 2.28, r * .76], { s: [.8, 1.1, .5], g: 0 }).ball(r * .34, c, [x + s * r * .85, y + r * 1.25, r * .3], { g: 0 }).ball(r * .36, c, [x + s * r * .6, y + r * .32, r * .75], { g: 0 }); g.ball(r * .1, '#23252b', [x, y + r * 2.02, r * .87], { g: 0 }); }
  return g.done(); };
const gateGeo = () => { const g = new G(); for (const x of [-2, -.95, .95, 2]) g.cyl(.12, .13, x * x > 2 ? 2.1 : 2.7, RED, [x, x * x > 2 ? 1.05 : 1.35, 0], { seg: 10 }).cyl(.2, .24, .3, STONE, [x, .15, 0]); g.box(2, .45, .1, '#1f4d42', [0, 2.35, 0]).box(1.5, .06, .12, '#f1d9a0', [0, 2.35, .02]).box(4.2, .14, .16, RED, [0, 1.95, 0]); g.roof(2.7, 1.2, .5, '#2f6f73', [0, 2.72, 0], { ridge: .6, lift: .35 }).roof(1.5, 1, .35, '#2f6f73', [-1.65, 2.1, 0], { ridge: .6, lift: .2 }).roof(1.5, 1, .35, '#2f6f73', [1.65, 2.1, 0], { ridge: .6, lift: .2 }); return g.done(); };
const personGeo = (top, pants, hair, hat) => { const g = new G().add(new THREE.CapsuleGeometry(.13, .26, 4, 10), top, { at: [0, .46, 0] }).cyl(.055, .05, .3, pants, [-.065, .14, 0]).cyl(.055, .05, .3, pants, [.065, .14, 0]).ball(.125, '#eec29c', [0, .8, 0], { g: .05 }).ball(.132, hair, [0, .835, -.025], { s: [1, .9, 1], g: 0 }).bar([-.15, .58, 0], [-.2, .33, .05], .04, top).bar([.15, .58, 0], [.2, .33, .05], .04, top); for (const s of [-1, 1]) g.ball(.015, '#2a2020', [s * .045, .815, .118], { g: 0, seg: 6 }); g.tor(.035, .008, '#a8483f', [0, .775, .115], { arc: Math.PI, r: [0, 0, Math.PI], seg: 7, g: 0 }); if (hat) g.cyl(.03, .27, .14, '#e6cd84', [0, .95, 0], { seg: 14 }); return g.done(); };
