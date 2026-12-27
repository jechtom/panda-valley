"""Original trailer music, synthesised from scratch: plucked strings, marimba, bass and light drums. 120 BPM, one bar = 2 s.
Usage: python3 music.py out.wav"""
import sys, wave, numpy as np
SR, BEAT, DUR = 48000, .5, 44.0
rng = np.random.default_rng(7); mix = np.zeros((int(SR * (DUR + 3)), 2)); wet = np.zeros_like(mix)
f = lambda m: 440 * 2 ** ((m - 69) / 12)
def add(sig, t, v=1., pan=0., rev=.25):
    i = int(t * SR); n = min(len(sig), len(mix) - i); s = sig[:n, None] * v * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.41
    mix[i:i + n] += s; wet[i:i + n] += s * rev
cache = {}
def pluck(m, L=1.8, bright=.5):
    k = ('p', m, L, bright)
    if k not in cache:
        N = int(round(SR / f(m))); y = rng.uniform(-1, 1, N); y = np.convolve(np.r_[y, y], np.ones(5) / 5 if bright < .6 else np.ones(2) / 2, 'same')[:N]; y -= y.mean()
        n = int(L * SR); o = np.zeros(n + N); o[:N] = y; d = .996 if m < 72 else .992
        for a in range(N, n, N): p = o[a - N:a]; o[a:a + N] = d * (.5 * p + .5 * np.roll(p, 1))
        o = o[:n]; o *= np.minimum(1, np.arange(n) / 60) * np.linspace(1, 0, n) ** .7; cache[k] = o / abs(o).max()
    return cache[k]
def mar(m, L=.5):
    t = np.arange(int(L * SR)) / SR; return (np.sin(2 * np.pi * f(m) * t) * np.exp(-t * 9) + .28 * np.sin(2 * np.pi * f(m) * 3.93 * t) * np.exp(-t * 28)) * np.minimum(1, t * 900)
def bass(m, L=.42):
    t = np.arange(int(L * SR)) / SR; p = 2 * np.pi * f(m) * t; return np.tanh(1.5 * np.sin(p) + .35 * np.sin(2 * p)) * np.minimum(1, t * 300) * np.minimum(1, (L - t) * 25) * np.exp(-t * 2)
def pad(ms, L):
    t = np.arange(int(L * SR)) / SR; s = sum(np.sin(2 * np.pi * f(m) * (1 + d) * t + d * 999) * a for m in ms for d, a in ((-.0015, .5), (.0017, .5))) + .15 * sum(np.sin(4 * np.pi * f(m) * t) for m in ms); return s / len(ms) * np.minimum(1, t * 3) * np.minimum(1, (L - t) * 3)
def hp(x, k=.75): return x - np.convolve(x, np.ones(9) / 9, 'same') * k * 1.3
t_ = np.arange(int(.3 * SR)) / SR
KICK = np.sin(2 * np.pi * (46 * t_ + 95 / 32 * (1 - np.exp(-32 * t_)))) * np.exp(-t_ * 13)
CLAP = hp(rng.normal(0, 1, len(t_))) * (np.exp(-t_ * 26) + .6 * np.exp(-((t_ - .012) * 300) ** 2)) * .35
SHK = hp(rng.normal(0, 1, int(.07 * SR))) * np.hanning(int(.07 * SR)) * .35
WOOD = lambda q: np.sin(2 * np.pi * q * t_[:6000]) * np.exp(-t_[:6000] * 60)
def cym(L, up=False):
    n = int(L * SR); e = np.linspace(0, 1, n) ** 3 if up else np.exp(-np.arange(n) / SR * 2.6); return hp(rng.normal(0, 1, n)) * e * .4
# chords: D major pentatonic world, one bar each
C = {'D': (38, [62, 66, 69]), 'A': (45, [61, 64, 69]), 'Bm': (47, [62, 66, 71]), 'G': (43, [62, 67, 71]), 'Em': (40, [59, 64, 67])}
SONG = 'D G | D G A | D Bm G A | D A | G A | D G Bm G A D | G Bm | G A D D'.replace('|', '').split(); SONG = (SONG + ['D'] * 22)[:22]
MEL = [[74, None, 78, 81, None, 78, 76, 74], [79, None, 78, 76, None, 74, 71, None], [81, None, 78, 81, 83, None, 81, 78], [76, None, 78, 76, 74, None, 73, None]]
for b, c in enumerate(SONG):
    T = b * 2.; root, ch = C[c]; low = b < 2; soft = b in (16, 17, 18); last = b >= 20; full = 5 <= b < 16
    add(pad([x for x in ch] + [ch[0] + 12], 2.25), T, .10 if not soft else .15, 0, .5)
    arp = [ch[0], ch[1], ch[2], ch[1] + 12, ch[0] + 12, ch[1] + 12, ch[2], ch[1]]
    for k in range(8):
        if low and k % 2: continue
        add(pluck(arp[k] + (0 if low else 0)), T + k * .25 + (.012 if k % 2 else 0), .30 if k % 4 == 0 else .2, -.35, .35)
    if b >= 1:
        m = MEL[b % 4]; allowed = {(x % 12) for x in ch} | {2, 4, 6, 9, 11}
        for k, n in enumerate(m):
            if n is None or (soft and k % 4): continue
            while n % 12 not in allowed: n -= 1
            if k in (0, 4) and n % 12 not in {x % 12 for x in ch}: n = min((x + 12 * o for x in ch for o in (0, 1, 2)), key=lambda q: abs(q - n))
            if last and b == 21: continue
            add(mar(n + (12 if 13 <= b < 16 else 0), .6), T + k * .25, .22, .3, .4); add(pluck(n, 1.4, .8), T + k * .25, .17, .15, .4)
    if b >= 2 and not soft and b != 21:
        for k, n in ((0, root), (1.5, root), (2, root + 7 if root + 7 < 52 else root), (3, root), (3.5, root + 12 if root < 41 else root)): add(bass(n), T + k * BEAT, .30, 0, .03)
    elif soft: add(bass(root, 1.8), T, .2, 0, .05)
    if b >= 2 and not soft and b != 21:
        for k in range(4): add(KICK, T + k * BEAT, .55 if (full or b >= 19) else (.5 if k % 2 == 0 else 0), 0, .02)
        for k in (1, 3): add(CLAP, T + k * BEAT, .34 if full or last else .2, .05, .3)
        for k in range(16 if full else 8): add(SHK, T + k * (.125 if full else .25), .16 if k % 2 else .09, .45, .1)
    if b >= 3 and not soft and b != 21:
        for k, q in ((.75, 900), (1.75, 1180), (2.5, 900), (3.25, 1180)): add(WOOD(q), T + k * BEAT, .10, -.5, .4)
add(cym(1.9, True), 2.1, .16, 0, .3); add(cym(1.9), 4, .16, 0, .4)
add(cym(1), 10, .13, 0, .4); add(cym(1.9, True), 24.1, .2, 0, .3); add(cym(2.2), 26, .2, 0, .4)
for i, m in enumerate([62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98]): add(pluck(m, 1.2, .8), 26 + 5 * (i / 16) ** .9 + .5, .16, -.6 + i * .075, .5) # rising run while the sanctuary grows
add(cym(1.6, True), 38.4, .18, 0, .3); add(cym(2.5), 40, .22, 0, .4)
for i, m in enumerate([50, 57, 62, 66, 69, 74, 81]): add(pluck(m, 3, .7), 42 + i * .035, .3, -.4 + i * .13, .5)
add(KICK, 42, .5); add(bass(38, 1.6), 42, .3)
# reverb
n = int(1.7 * SR); ir = rng.normal(0, 1, (n, 2)) * np.exp(-np.arange(n) / SR * 4.2)[:, None]; ir = (ir + np.roll(ir, 1, 0) + np.roll(ir, 2, 0)) / 3; N = len(mix) + n
for ch in (0, 1): mix[:, ch] += np.fft.irfft(np.fft.rfft(wet[:, ch], N) * np.fft.rfft(ir[:, ch], N), N)[:len(mix)] * .035
mix = mix[:int(DUR * SR)]; mix[-int(.8 * SR):] *= np.linspace(1, 0, int(.8 * SR))[:, None] ** 1.5
mix = np.tanh(mix / abs(mix).max() * 1.7) / np.tanh(1.7) * .8
with wave.open(sys.argv[1], 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
