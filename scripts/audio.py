import json, wave, numpy as np
from scipy.signal import lfilter, butter, sosfilt

SR = 48000
TL = json.load(open('timeline.json', encoding='utf-8'))
L = {l['id']: l for l in TL['lines']}
T = TL['total']; N = int(T * SR) + SR
try: CUTS = json.load(open('cuts.json'))
except Exception: CUTS = [l['start'] - .04 for l in TL['lines']]
ws = lambda i, k: L[i]['words'][k]['s']
rng = np.random.default_rng(3)
mus = np.zeros((N, 2)); sfx = np.zeros((N, 2))
t_ = lambda n: np.arange(n) / SR

def add(buf, x, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if x.ndim == 1: x = np.stack([x * (1 - max(0, pan)), x * (1 + min(0, pan))], 1)
    j = min(N, i + len(x)); buf[i:j] += x[:j - i] * gain

def env(n, a=.005, r=.2, s=None):
    t = t_(n); e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / r); return e

def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
nf = lambda m: 440 * 2 ** ((m - 69) / 12)

# ---------------- MUSIC ----------------
BPM = 96; beat = 60 / BPM; bar = beat * 4
chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]  # Am F C G
bass = [45, 41, 36, 43]
def saw(f, n):
    t = t_(n); out = np.zeros(n)
    for d in (-.08, 0, .08):
        ph = (t * f * 2 ** (d / 12)) % 1; out += 2 * ph - 1
    return out / 3
def pad(ch, n):
    x = sum(saw(nf(m), n) + .5 * saw(nf(m + 12), n) for m in ch)
    x = lp(x, 1400); e = np.minimum(1, t_(n) / .35) * np.minimum(1, (n - np.arange(n)) / (.3 * SR)); return x * e * .09
def pluck(m, n=int(.5 * SR)):
    t = t_(n); x = (np.sin(2 * np.pi * nf(m) * t) + .35 * np.sin(4 * np.pi * nf(m) * t) + .12 * np.sin(6 * np.pi * nf(m) * t)) * env(n, .002, .18); return x
def kick():
    n = int(.4 * SR); t = t_(n); f = 50 + 120 * np.exp(-t * 30); ph = 2 * np.pi * np.cumsum(f) / SR; return np.sin(ph) * env(n, .001, .16) * 1.1
def clap():
    n = int(.25 * SR); x = bp(rng.standard_normal(n), 900, 4000) * env(n, .001, .07); return x * .9
def hat(o=False):
    n = int((.18 if o else .05) * SR); return hp(rng.standard_normal(n), 7000) * env(n, .001, .06 if o else .015) * .35

# music mood per line and sound effects come from script.json
SC = json.load(open('script.json', encoding='utf-8'))
MOOD = {l['id']: l.get('music', 'drive') for l in SC['lines']}
DROP = SC.get('drop'); PZ = L[DROP]['start'] if DROP else None
def sec(t):
    cur = TL['lines'][0]['id']
    for l in TL['lines']:
        if t >= l['start'] - .05: cur = l['id']
    return MOOD[cur]
nb = int(T / beat) + 1
for b in range(nb):
    t0 = b * beat; s = sec(t0); ci = (b // 4) % 4
    if s == 'none': continue
    if b % 4 == 0 and s not in ('tense', 'hit'):
        add(mus, pad(chords[ci], int(bar * SR)), t0, 1.0 if s != 'sad' else .8)
        add(mus, lp(saw(nf(bass[ci]), int(bar * SR)), 300) * .25 * np.minimum(1, (int(bar * SR) - np.arange(int(bar * SR))) / 2000), t0, 1 if s in ('drive', 'end') else .5)
    if s in ('intro', 'end', 'drive'):
        for k in range(2):
            m = chords[ci][(b * 2 + k) % 3] + 12 + (12 if k else 0)
            add(mus, pluck(m), t0 + k * beat / 2, .16, pan=(-.3 if k else .3))
    if s == 'sad' and b % 2 == 0:
        add(mus, pluck(chords[ci][(b // 2) % 3] + 12, int(1.2 * SR)) * 1.2, t0, .14)
    if s == 'drive':
        if b % 2 == 0: add(mus, kick(), t0, .9)
        if b % 4 == 1 or b % 4 == 3: add(mus, clap(), t0, .45)
        if b % 8 == 7: add(mus, kick(), t0 + beat / 2, .6)
        for k in range(4): add(mus, hat(k == 2), t0 + k * beat / 4, .5 if k % 2 else .8, pan=.2)
    if s == 'end':
        if b % 4 == 0: add(mus, kick(), t0, .6)
        add(mus, hat(), t0 + beat / 2, .6)
    if s == 'tense':
        n = int(beat * SR); tt = t_(n)
        add(mus, np.sin(2 * np.pi * 55 * tt) * .25 * (1 - .3 * np.cos(2 * np.pi * tt / beat)), t0, 1)
        add(mus, hat(), t0, 1.2); add(mus, hat(), t0 + beat / 2, .6)
        if b % 2 == 0: add(mus, pluck(69 + (b % 4 == 0) * 1, int(.4 * SR)), t0, .1)
if PZ and PZ > 1.3:  # riser into the drop
    rs = PZ - 1.3; n = int(1.3 * SR); tt = t_(n)
    add(mus, hp(rng.standard_normal(n), 2000) * (tt / 1.3) ** 2 * .25, rs)
    add(mus, np.sin(2 * np.pi * np.cumsum(200 + 600 * (tt / 1.3) ** 2) / SR) * (tt / 1.3) ** 2 * .08, rs)

# ---------------- SFX ----------------
def whoosh(d=.32, up=True):
    n = int(d * SR); x = rng.standard_normal(n); t = t_(n); u = t / d
    lo, mid, hi = bp(x, 200, 900), bp(x, 900, 3000), bp(x, 3000, 9000)
    out = lo * np.clip(1 - 2 * u, 0, 1) + mid * (1 - np.abs(2 * u - 1)) + hi * np.clip(2 * u - 1, 0, 1)
    e = np.sin(np.pi * np.minimum(1, u)) ** 2; return out * e * .9
def boom():
    n = int(2.2 * SR); t = t_(n); f = 38 + 90 * np.exp(-t * 9)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, .001, .7) + lp(rng.standard_normal(n), 600) * env(n, .001, .25) * .6
    return x * 1.0
def ding(f=1568, d=1.2):
    n = int(d * SR); t = t_(n); return (np.sin(2 * np.pi * f * t) + .4 * np.sin(2 * np.pi * f * 2.76 * t) + .2 * np.sin(2 * np.pi * f * 5.4 * t)) * env(n, .001, .35) * .35
def tick():
    n = int(.03 * SR); t = t_(n); return np.sin(2 * np.pi * 2600 * t) * env(n, .0005, .006) * .25
def glitch(d=.35):
    n = int(d * SR); t = t_(n); x = np.sign(np.sin(2 * np.pi * 120 * t)) * (rng.random(n) > .3) * .2
    x += hp(rng.standard_normal(n), 3000) * .15 * (np.sin(2 * np.pi * 30 * t) > 0); return x * env(n, .001, .25)
def thump():
    n = int(.25 * SR); t = t_(n); return np.sin(2 * np.pi * np.cumsum(90 + 80 * np.exp(-t * 40)) / SR) * env(n, .001, .06) + lp(rng.standard_normal(n), 2000) * env(n, .001, .02) * .5
def pop():
    n = int(.12 * SR); t = t_(n); return np.sin(2 * np.pi * np.cumsum(300 + 900 * np.exp(-t * 60)) / SR) * env(n, .001, .03) * .6

for c in CUTS[1:]:
    add(sfx, whoosh(), c - .2, .35, pan=float(rng.uniform(-.4, .4)))
def roar(d=2.5):
    n = int(d * SR); t = t_(n); x = bp(rng.standard_normal(n), 300, 2500) + .5 * bp(rng.standard_normal(n), 2500, 6000)
    return x * np.minimum(1, t / .15) * np.exp(-t / 1.4) * .5
def sparkle():
    x = np.zeros(int(2 * SR))
    for k, fq in enumerate([1568, 2093, 2637, 3136]):
        d = ding(fq, 1.6); i = int(k * .08 * SR); x[i:i + len(d)] += d
    return x
FX = {'boom': (boom, 1.0), 'crowd': (roar, .4), 'sparkle': (sparkle, .35), 'ding': (ding, .4), 'tick': (tick, 1.2),
      'pop': (pop, .8), 'thump': (thump, .8), 'glitch': (glitch, .6), 'whoosh': (whoosh, .5)}
for l in SC['lines']:
    for s in l.get('sfx', []):  # "boom" or {"name": "pop", "word": 3, "gain": 0.7}
        s = {'name': s} if isinstance(s, str) else s
        fn, g = FX[s['name']]; W = L[l['id']]['words']
        at = W[min(s['word'], len(W) - 1)]['s'] if 'word' in s else L[l['id']]['start']
        add(sfx, fn(), max(0, at - .03), s.get('gain', g))

# ---------------- MIX ----------------
w = wave.open('audio/voice.wav'); v = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, w.getnchannels()).astype(np.float64) / 32768
voice = np.zeros((N, 2)); voice[:len(v), :] = v[:N] if v.shape[1] == 2 else np.repeat(v[:N], 2, 1)
ve = np.abs(voice[:, 0]); ve = lfilter([1 - .9995], [1, -.9995], ve) * 8; duck = 1 - np.clip(ve, 0, 1) * .45
mus *= duck[:, None]
if PZ:  # duck the music for a moment at the drop
    bi = int((PZ - .04) * SR); mus[bi:bi + int(.3 * SR)] *= np.linspace(.3, 1, int(.3 * SR))[:, None]
# fade out
fo = int(1.2 * SR); end = int(T * SR); mus[end - fo:end] *= np.linspace(1, 0, fo)[:, None]; mus[end:] = 0; sfx[end:] = 0
mix = voice * 1.0 + mus * .55 + sfx * .7
mix = mix[:end]
mix /= max(1e-9, np.abs(mix).max()) / .95
with wave.open('audio/final.wav', 'wb') as o:
    o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((mix * 32767).astype(np.int16).tobytes())
print('ok', len(mix) / SR)
