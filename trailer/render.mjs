// Renders trailer shots frame by frame. Usage: node render.mjs <shots|all> <tall|wide> <cs|en|ja|zh> <out dir> [--fps 60] [--stills 0.5,1.5]
// Japanese and Chinese need their fonts first: npm install --prefix trailer
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), [names, fmt, lang, dir, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf('--' + k); return i < 0 ? d : rest[i + 1]; }, fps = +opt('fps', 30), stills = opt('stills', '')?.split(',').filter(Boolean).map(Number);
const FONT = { ja: 'm-plus-rounded-1c', zh: 'noto-sans-sc' }, MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg' };
fs.mkdirSync(dir, { recursive: true });
function patch(src, pairs) { for (const [a, b] of pairs) { if (!src.includes(a)) throw new Error('view.js changed, cannot find: ' + a); src = src.replace(a, () => b); } return src; }
const VIEW = [ // a free camera, full resolution and no automatic quality drop
  ['Math.min(devicePixelRatio || 1, 2)', 'devicePixelRatio'], ['slow_ / 90 > .03', 'false'], ['mapSize.set(2048, 2048)', 'mapSize.set(4096, 4096)'], ['tufts.frustumCulled = false; scene.add(tufts);', 'tufts.frustumCulled = false; scene.add(tufts); tg.computeVertexNormals();'],
  ['function camera(dt) {', `function camera(dt) { if (window.CAM) { const c = window.CAM; Object.assign(C, { x: c.t[0], z: c.t[2], tx: c.t[0], tz: c.t[2], dist: c.d, td: c.d }); cam.fov = c.fov; cam.near = .3; cam.updateProjectionMatrix(); cam.position.set(...c.p); cam.lookAt(...c.t); cam.setViewOffset(W, H, -c.dx * W, c.dy * H, W, H); scene.fog.near = c.d + 12; scene.fog.far = c.d + 78; return; }`],
  ['R.render(scene, cam);', 'if (!window.SKIP) R.render(scene, cam);'],
  ['return { photo,', 'return { seas: (a, b) => { U.uSnow.value = a; U.uAut.value = b; }, repop: b => { views.get(b.id).userData.born = performance.now(); }, photo,'],
];
const [W, H, DSF] = fmt === 'tall' ? [432, 768, 2.5] : [1280, 720, 1.5];
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function open() {
  const page = await br.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, colorScheme: 'light' });
  page.on('pageerror', e => console.error('ERR', e.message)); page.on('console', m => /error|NOPLACE/.test(m.type() + m.text()) && console.error(m.text()));
  await page.route('**/*', r => { const u = new URL(r.request().url()); if (u.host !== 'trailer.test') return r.abort(); if (u.pathname.startsWith('/@fontsource/')) return r.fulfill({ body: fs.readFileSync(path.join(HERE, 'node_modules', u.pathname)), contentType: MIME[u.pathname.split('.').pop()] }); const f = u.pathname === '/' ? '/index.html' : u.pathname; if (f === '/js/main.js') return r.fulfill({ body: '', contentType: MIME.js }); let b = fs.readFileSync(path.join(GAME, f)); if (f === '/js/view.js') b = patch(b.toString(), VIEW); return r.fulfill({ body: b, contentType: MIME[f.split('.').pop()] }); });
  await page.addInitScript(lang => { localStorage.setItem('udoli-jazyk', lang); localStorage.setItem('udoli-souhlas', '0'); window.NOW = 1e5; performance.now = () => window.NOW; let s = 12345; Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, lang);
  await page.goto('http://trailer.test/'); await page.addScriptTag({ path: path.join(HERE, 'scenes.js') }); await page.evaluate(() => Promise.all([400, 700, 800, 900].map(w => document.fonts.load(w + ' 40px Gabarito', 'Příšerně žluťoučký'))));
  if (FONT[lang]) { for (const w of [400, 500, 700, 800, 900]) await page.addStyleTag({ url: `/@fontsource/${FONT[lang]}/${w}.css` }); await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load()))); }
  return page;
}
const first = await open(), all = await first.evaluate(() => Object.keys(SHOTS)); await first.close();
for (const n of names === 'all' ? all : names.split(',').filter(n => n !== '-')) {
  const page = await open(), dur = await page.evaluate(n => prepare(n), n), total = Math.round(dur * fps), t0 = Date.now(), base = path.join(dir, n);
  const ff = stills.length ? null : spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', fps, '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '12', '-threads', '1', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', base + '.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
  const want = stills.map(s => Math.min(total - 1, Math.round(s * fps)));
  for (let i = 0; i < total; i++) {
    const need = ff || want.includes(i); await page.evaluate(([dt, t, skip]) => { tick(dt, t, false, false, skip); }, [1 / fps, i / fps, !need]);
    if (need) { const b = await page.screenshot({ type: 'jpeg', quality: ff ? 97 : 85 }); if (ff) { if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); } else fs.writeFileSync(`${base}-${(i / fps).toFixed(2)}.jpg`, b); }
  }
  if (ff) { ff.stdin.end(); await new Promise(r => ff.on('close', r)); } fs.writeFileSync(base + '.json', JSON.stringify({ name: n, dur, sounds: await page.evaluate(() => SOUNDS) })); console.log(n, total, 'frames', ((Date.now() - t0) / 1000 / total).toFixed(2), 's/frame'); await page.close();
}
if (opt('sfx')) { // the game's own sounds for a list of [time, name], as 32-bit float stereo PCM
  const page = await open(), b64 = await page.evaluate(async ([list, dur]) => {
    const ac = new OfflineAudioContext(2, 48000 * dur, 48000), fx = makeSound(ac); fx.master.gain.value = .9; for (const [t, k] of list) fx.FXS[k](t + .003);
    const b = await ac.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), o = new Float32Array(L.length * 2); L.forEach((v, i) => { o[i * 2] = v; o[i * 2 + 1] = R[i]; });
    const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);
  }, JSON.parse(fs.readFileSync(opt('sfx')))); fs.writeFileSync(path.join(dir, 'sfx.f32'), Buffer.from(b64, 'base64'));
}
await br.close();
