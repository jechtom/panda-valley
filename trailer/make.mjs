// Builds one trailer. Usage: node make.mjs <tall|wide> <cs|en|ja|zh> <work dir> <out.mp4> [fps]   (needs ffmpeg, python3 with numpy, playwright)
// Shots already in the work dir are kept, delete their .json to film them again.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), [fmt, lang, work, out, fps = '60'] = process.argv.slice(2), dir = path.resolve(work, `${fmt}-${lang}`); fs.mkdirSync(dir, { recursive: true });
const run = (c, a) => new Promise((ok, no) => spawn(c, a, { stdio: 'inherit' }).on('close', k => k ? no(new Error(`${c} ${a.join(' ')} failed`)) : ok()));
const ORDER = ['hook', 'two', 'build', 'grow', 'slide', 'swing', 'fight', 'splash', 'pet', 'cubs', 'feed', 'lapse', 'winter', 'fest', 'release', 'end'], R = path.join(HERE, 'render.mjs');
await Promise.all([['lapse', 'hook'], ['grow', 'end', 'two', 'build'], ['feed', 'cubs', 'slide', 'swing', 'pet'], ['fest', 'release', 'fight', 'splash', 'winter']].map(g => g.filter(n => !fs.existsSync(path.join(dir, n + '.json')))).filter(g => g.length).map(g => run('node', [R, g.join(','), fmt, lang, dir, '--fps', fps])));
let T = 0; const snd = []; for (const n of ORDER) { const j = JSON.parse(fs.readFileSync(path.join(dir, n + '.json'))); for (const [t, k] of j.sounds) { const q = T + t, prev = snd.findLast(o => o[1] === k); if (!prev || q - prev[0] > .085) snd.push([q, k]); } T += j.dur; }
fs.writeFileSync(path.join(dir, 'sfx.json'), JSON.stringify([snd, T])); fs.writeFileSync(path.join(dir, 'list.txt'), ORDER.map(n => `file '${n}.mp4'`).join('\n'));
await Promise.all([run('node', [R, '-', fmt, lang, dir, '--sfx', path.join(dir, 'sfx.json')]), run('python3', [path.join(HERE, 'music.py'), path.join(dir, 'music.wav')])]);
await run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-i', path.join(dir, 'list.txt'), '-i', path.join(dir, 'music.wav'), '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', path.join(dir, 'sfx.f32'), '-filter_complex', '[1]volume=.8[m];[2]volume=.75[s];[m][s]amix=2:normalize=0,loudnorm=I=-14:TP=-1.2:LRA=9,aresample=48000,alimiter=limit=.84:level=0[a]',
  '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-preset', 'fast', '-crf', '19', '-maxrate', '14M', '-bufsize', '28M', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '192k', '-t', String(T), '-movflags', '+faststart', out]);
console.log(out, T, 's');
