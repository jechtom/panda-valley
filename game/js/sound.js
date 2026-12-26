// Sound of the valley. Nothing is downloaded, everything is synthesised live: water, rain, birds and crickets,
// plus a short plucked melody now and then. Controls sound like things in the game (wood, bamboo), not like notifications.
const SCALE = [146.83, 164.81, 196, 220, 246.94, 293.66, 329.63, 392, 440, 493.88]; // D E G A B
const PHRASES = [[4, 5, 7, 5, 3], [7, 6, 5, 3, 5], [2, 3, 5, 6, 5, 3], [5, 7, 8, 7], [0, 3, 5, 4, 3], [8, 7, 5, 6, 3, 2], [3, 5, 3, 1]];
function makeSound(ac) {
  const rate = ac.sampleRate, R = (a, b) => a + Math.random() * (b - a);
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filt = (type, f, q, to) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(ac.destination);
  const master = gain(0, comp), dry = gain(1, master), room = ac.createConvolver();
  { const L = Math.floor(rate * 2), b = ac.createBuffer(2, L, rate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < L; i++) { y += ((Math.random() * 2 - 1) - y) * .35; d[i] = y * Math.pow(1 - i / L, 3.2); } } room.buffer = b; room.connect(gain(.5, master)); }
  const noise = ac.createBuffer(1, rate * 5, rate); { const d = noise.getChannelData(0); let a = 0, b = 0, c = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; a = .997 * a + w * .03; b = .96 * b + w * .1; c = .6 * c + w * .25; d[i] = (a + b + c) * .55; } const k = Math.floor(rate * .1); for (let i = 0; i < k; i++) d[i] = d[i] * i / k + d[d.length - k + i] * (1 - i / k); }
  const NL = 4.9; // loop without the last tenth, which is cross-faded into the start

  const bus = (pan, wet) => { const p = ac.createStereoPanner ? ac.createStereoPanner() : gain(1); if (p.pan) p.pan.value = pan; p.connect(dry); if (wet) p.connect(gain(wet, room)); return p; };
  const env = (t, a, v, L, to) => { const g = gain(0, to); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(0, t + a, L / 4); return g; };
  const tone = (t, f, v, L, to, a = .004, type = 'sine') => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(env(t, a, v, L, to)); o.start(t); o.stop(t + a + L * 1.6); return o; };
  const hiss = (t, v, L, type, f, q, to, a = .01) => { const s = ac.createBufferSource(); s.buffer = noise; s.connect(filt(type, f, q, env(t, a, v, L, to))); s.start(t, R(0, 4)); s.stop(t + a + L * 1.6); return s; };

  // wood and bamboo: short body, inharmonic overtone and a click
  const wood = (t, f, v, L = .16, to = bus(R(-.2, .2), .2)) => { tone(t, f * 1.25, v, L, to, .002).frequency.exponentialRampToValueAtTime(f, t + .018); tone(t, f * 2.71, v * .3, L * .45, to, .002); hiss(t, v * .9, .02, 'bandpass', f * 4, 1, to, .001); };
  const drop = (t, v, to) => { const f = R(420, 760); tone(t, f, v, .09, to, .004).frequency.exponentialRampToValueAtTime(f * R(1.6, 2.1), t + .07); };

  // plucked string (Karplus–Strong), each note is computed once
  const strings = {}; const string = f => strings[f] ??= (() => { const L = Math.floor(rate * 3), b = ac.createBuffer(1, L, rate), d = b.getChannelData(0), N = Math.round(rate / f); let y = 0; const seed = Array.from({ length: N }, () => y += ((Math.random() * 2 - 1) - y) * .32); const m = seed.reduce((a, x) => a + x, 0) / N; for (let i = 0; i < L; i++) d[i] = i < N ? seed[i] - m : (d[i - N] * .5 + d[i - N + (N > 1 ? 1 : 0)] * .5) * .9975; let top = 0; for (let i = 0; i < L; i++) top = Math.max(top, Math.abs(d[i])); const fade = rate * .4; for (let i = 0; i < L; i++) d[i] *= Math.min(1, i / (rate * .003), (L - i) / fade) / top; return b; })();
  const koto = (t, f, v, pan = 0) => { const s = ac.createBufferSource(); s.buffer = string(f); s.connect(filt('lowpass', 2100, .3, gain(v, bus(pan, .55)))); s.start(t); };

  // constant ambience: filtered noise loops with slowly changing volume
  const loop = (type, f, q) => { const g = gain(0, dry), s = ac.createBufferSource(); s.buffer = noise; s.loop = true; s.loopEnd = NL; s.playbackRate.value = R(.92, 1.08); const n = filt(type, f, q, g); s.connect(n); s.start(0, R(0, 4)); return { g, n }; };
  const A = { water: loop('bandpass', 850, .7), rain: loop('highpass', 1600, .3) };
  const bird = [
    (t, v, to) => { const n = 2 + Math.floor(R(0, 4)), f = R(2500, 3300); for (let i = 0; i < n; i++) { const q = t + i * R(.13, .17), o = tone(q, f * R(.95, 1.1), v, .07, to, .012); o.frequency.exponentialRampToValueAtTime(f * 1.35, q + .035); o.frequency.exponentialRampToValueAtTime(f * .85, q + .09); } },
    (t, v, to) => { const f = R(1900, 2500), o = tone(t, f, v, .5, to, .06); for (let i = 1; i < 9; i++) o.frequency.linearRampToValueAtTime(f * (i % 2 ? 1.12 : .96) * (1 + i * .012), t + i * .05); },
    (t, v, to) => { const f = R(2100, 2700); [[0, 1, .16], [.22, 1.26, .1], [.36, .94, .28]].forEach(([d, k, L]) => tone(t + d, f * k, v, L, to, .025).frequency.linearRampToValueAtTime(f * k * .94, t + d + L)); }];
  const cricket = (t, v, to) => { const f = R(3900, 4500), n = 3 + Math.floor(R(0, 3)); for (let j = 0; j < n; j++) for (let i = 0; i < 3; i++) tone(t + j * .42 + i * .045, f, v, .03, to, .008); };
  const owl = (t, v, to) => [[0, .22], [.42, .16], [.66, .5]].forEach(([d, L]) => tone(t + d, 340, v, L, to, .06, 'triangle').frequency.linearRampToValueAtTime(315, t + d + L));

  const FXS = {
    tap: t => wood(t, R(330, 370), .17, .07),
    plant: t => { tone(t, 130, .22, .1, bus(0, .1)).frequency.exponentialRampToValueAtTime(70, t + .09); wood(t + .05, 240, .09, .08); },
    build: t => { [[0, 290, .28], [.17, 325, .2], [.31, 290, .3], [.62, 215, .34]].forEach(([d, f, v]) => wood(t + d + R(0, .015), f, v, .2)); },
    good: t => { wood(t, 293.66, .22, .5); wood(t + .13, 440, .19, .6); },
    win: t => [[0, 2], [.11, 3], [.22, 5], [.36, 7], [.74, 5], [.92, 8]].forEach(([d, i], n) => koto(t + d, SCALE[i], .3, (n - 2.5) * .12)),
    crunch: t => { for (let i = 0; i < 5; i++) { const q = t + i * .17 + R(0, .03), to = bus(0, .05); for (let j = 0; j < 4; j++) hiss(q + j * .014, .7 * R(.4, 1), .03, 'bandpass', R(900, 2400), 1.4, to, .002); } },
    pet: t => { const to = filt('lowpass', 720, .6, bus(0, .25)); for (const [d, f, L] of [[0, 235, .2], [.27, 262, .34]]) { const o = tone(t + d, f, .3, L, to, .05, 'triangle'); o.frequency.linearRampToValueAtTime(f * 1.16, t + d + L * .4); o.frequency.linearRampToValueAtTime(f * .96, t + d + L); } },
    sweep: t => { wood(t, 392, .13, .12); wood(t + .09, 523.25, .11, .16); },
  };
  let nextBird = 0, nextNight = 0, nextTune = 0, last = {};
  const melody = (t, nt) => { let q = t; const P = PHRASES[Math.floor(R(0, PHRASES.length))]; P.forEach((i, n) => { koto(q, SCALE[i], (nt ? .13 : .17) * R(.95, 1.25), R(-.25, .25)); if (!n || n === P.length - 1) koto(q + .02, SCALE[i > 4 ? i - 5 : i], .1, 0); q += R(.42, .56) * (nt ? 1.5 : 1.15) * (n % 3 === 2 ? 1.6 : 1); }); return q; };
  return {
    master, FXS, melody,
    play(k, t = ac.currentTime + .005) { const f = FXS[k]; if (!f || t - (last[k] ?? -9) < (k === 'win' ? 2.5 : .09)) return; last[k] = t; f(t); },
    // e: night, winter, spring, rain (0/1), water (0–1)
    ambient(e, t = ac.currentTime) {
      const to = (n, v, s = 1.6) => n.gain.setTargetAtTime(v, t, s); // no wind and no bursts of noise: players found them disturbing
      to(A.water.g, .06 * e.water); to(A.rain.g, e.rain ? .11 : 0, 2.5);
      if (e.water > .3 && Math.random() < .3) drop(t + R(0, .4), .025 * e.water, bus(R(-.4, .4), .3));
      if (!e.night && t > nextBird) { if (nextBird && !e.rain) { const T = bird[Math.floor(R(0, 3))], v = R(.012, .03), o = bus(R(-.8, .8), .8); T(t + .02, v, o); if (Math.random() < .35) T(t + R(.9, 1.6), v * .7, bus(R(-.8, .8), 1)); } nextBird = t + R(3, 10) * (e.winter ? 3 : e.spring ? .7 : 1); }
      if (e.night && t > nextNight) { if (nextNight && !e.rain) { if (Math.random() < .1) owl(t + .02, .05, bus(R(-.7, .7), 1)); else if (!e.winter) cricket(t + .02, R(.005, .012), bus(R(-.8, .8), .3)); } nextNight = t + R(1.5, 4.5); }
      if (!nextTune) nextTune = t + 6; if (t > nextTune) nextTune = melody(t + .05, e.night) + R(16, 38);
    },
  };
}

let ac = null, snd = true, sfx = null; try { snd = localStorage.getItem('udoli-zvuk') !== '0'; } catch (e) { }
function initSound() {
  if (!snd) return; if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); sfx = makeSound(ac); sfx.master.gain.setTargetAtTime(.9, ac.currentTime, .5); } catch (e) { ac = sfx = null; }
  if (ac && ac.state !== 'running' && !document.hidden) ac.resume().catch(() => { });
}
function setSound(on) { snd = on; try { localStorage.setItem('udoli-zvuk', on ? 1 : 0); } catch (e) { } if (on) initSound(); if (!ac || !sfx) return; sfx.master.gain.cancelScheduledValues(ac.currentTime); sfx.master.gain.setTargetAtTime(on ? .9 : 0, ac.currentTime, .08); if (!on) setTimeout(() => { if (!snd) ac.suspend().catch(() => { }); }, 500); }
FX.sound = k => { if (!snd || document.hidden) return; initSound(); if (sfx) sfx.play(k); };
function ambience() {
  if (!sfx || !snd || ac.state !== 'running' || document.hidden) return; const c = V.C, near = clamp((30 - c.dist) / 18, 0, 1); let w = 0;
  for (const b of S.buildings) if (b.type === 'pond' || b.type === 'onsen' || b.type === 'waterfall') { const [x, z] = center(b); w = Math.max(w, (b.type === 'waterfall' ? 1 : .55) * clamp(1.15 - Math.hypot(x - c.x, z - c.z) / 11, 0, 1)); }
  sfx.ambient({ night: isNight(), winter: season() === 3, spring: season() === 0, rain: S.rain > S.t, water: w * (.35 + .65 * near) });
}
document.addEventListener('visibilitychange', () => { if (!ac || !snd) return; if (document.hidden) ac.suspend().catch(() => { }); else ac.resume().catch(() => { }); });
