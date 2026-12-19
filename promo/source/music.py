"""Original highlife / Afrobeats score for the EventFlow advert.

Everything is synthesised here (plucked-string model guitars, bell, shaker,
congas, log drum, horns), so there are no samples or licences to clear.
One instrument joins as each supplier appears.   usage: music.py out.wav
"""
import sys, wave
import numpy as np
from scipy.signal import lfilter, butter, sosfilt, fftconvolve

SR, BPM, BEATS = 44100, 108, 74
BEAT = 60 / BPM
N = int(SR * BEATS * BEAT)
rng = np.random.default_rng(57)
SWING = 0.035  # late off-16ths, in beats


def bus(): return np.zeros((N, 2))
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def tt(d): return np.arange(int(SR * d)) / SR
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)


def put(b, sig, beat, gain=1.0, pan=0.0, human=0.004):
    step = round(beat * 4)
    if abs(beat * 4 - step) < 1e-6 and step % 2: beat += SWING
    i = int((beat * BEAT + rng.normal(0, human)) * SR); i = max(i, 0)
    n = min(len(sig), N - i)
    if n <= 0: return
    a = (pan + 1) * np.pi / 4
    b[i:i+n, 0] += sig[:n] * gain * np.cos(a) * 1.3
    b[i:i+n, 1] += sig[:n] * gain * np.sin(a) * 1.3


def pluck(m, dur=1.2, bright=0.55, damp=0.994):
    """Karplus-Strong string with a pick-position comb: palm-wine guitar."""
    f = hz(m); period = SR / f - .5; L = int(period); fr = period - L
    ex = np.zeros(int(SR * dur)); burst = rng.uniform(-1, 1, L)
    burst = lfilter([bright], [1, bright - 1], burst); burst -= burst.mean()
    k = max(int(L * .18), 1); burst = burst - np.roll(burst, k)
    ex[:L] = burst
    a = np.zeros(L + 3); a[0] = 1
    h = np.convolve([.5, .5], [1 - fr, fr]) * damp
    a[L:L+3] = -h
    y = lfilter([1], a, ex)
    y = y / (np.abs(y).max() + 1e-9)
    y[-600:] *= np.linspace(1, 0, 600)
    return y


def bell(f, d=.32):
    t = tt(d); return (np.sin(2*np.pi*f*t) + .7*np.sin(2*np.pi*f*1.504*t) + .35*np.sin(2*np.pi*f*2.76*t)) * np.exp(-t*17)
def shaker(d=.07, a=.012):
    t = tt(d); return filt(rng.normal(0, 1, len(t)), 'bandpass', [5200, 12000]) * np.minimum(t/a, 1) * np.exp(-t*55)
def kick():
    t = tt(.34); f = 50 + 95*np.exp(-t*38); return np.tanh(1.7*np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*10)) + .25*np.exp(-t*600)
def rim():
    t = tt(.14); return (np.sin(2*np.pi*1720*t)*np.exp(-t*80) + .6*np.sin(2*np.pi*480*t)*np.exp(-t*45) + .5*filt(rng.normal(0,1,len(t)),'bandpass',[1500,7000])*np.exp(-t*40))
def clap():
    t = tt(.2); n = filt(rng.normal(0,1,len(t)),'bandpass',[900,4200]); e = sum(np.where(t>=o, np.exp(-(t-o)*(140 if o<.025 else 24)),0) for o in (0,.011,.022,.03)); return n*e*.8
def conga(f, d=.3, slap=False):
    t = tt(d); g = f*(1+.22*np.exp(-t*45)); y = np.sin(2*np.pi*np.cumsum(g)/SR)*np.exp(-t*(24 if slap else 12)); return y + (.5 if slap else .14)*filt(rng.normal(0,1,len(t)),'bandpass',[800,5000])*np.exp(-t*90)
def bass(m, d):
    t = tt(d); f = hz(m); s = np.sin(2*np.pi*f*t) + .45*np.sin(4*np.pi*f*t)*np.exp(-t*7) + .22*np.sin(6*np.pi*f*t)*np.exp(-t*12)
    return np.tanh(1.3*s)*np.minimum(t/.004,1)*np.exp(-t*2.2)*np.clip((d-t)/.03,0,1)
def logdrum(m, d=.5):
    t = tt(d); f = hz(m)*(1+.5*np.exp(-t*50)); ph = 2*np.pi*np.cumsum(f)/SR
    return np.tanh(2.4*np.sin(ph + 1.1*np.sin(ph)*np.exp(-t*16)))*np.exp(-t*6.5)*np.clip((d-t)/.03,0,1)
def horn(m, d):
    out = 0
    t = tt(d + .08); env = np.minimum(t/.028,1)*np.clip((d+.08-t)/.08,0,1)*(.75+.25*np.exp(-t*9))
    for det, tr in ((-5,0),(4,0),(0,-12)):
        f = hz(m+tr)*2**(det/1200)*(1-.025*np.exp(-t*45))*(1+.004*np.sin(2*np.pi*5.4*t)*np.clip((t-.18)*5,0,1))
        ph = np.cumsum(f)/SR; s = 0
        for h in range(1, 15): s = s + np.sin(2*np.pi*h*ph)/h**1.05*np.exp(-np.maximum(0,h-3)*(.16+.9*np.exp(-t*35)))
        out = out + s*(.5 if tr else .4)
    return np.tanh(out*env)

# --- arrangement: 4-bar I-IV-V-I in C, one chord a bar -------------------
CH = {'C': (48, [60, 64, 67, 72, 76]), 'F': (41, [60, 65, 69, 72, 77]), 'G': (43, [59, 62, 67, 71, 74]), 'Am': (45, [60, 64, 69, 72, 76])}
PROG = ['C', 'F', 'G', 'C', 'C', 'F', 'G', 'Am']
def chord(bar): return CH[PROG[bar % 8]]

gtr, lead, perc, drums, low, brass, fx = (bus() for _ in range(7))
END = 72

for bar in range(0, 18):
    B = bar * 4; root, tones = chord(bar); full = 12 <= bar < 16
    # Rhythm guitar: rolling palm-wine arpeggio. Alone, and held back, in the chat scene.
    pat = [0, 2, 3, 1, 4, 2, 3, 1] if bar % 2 == 0 else [0, 3, 2, 4, 1, 3, 2, 1]
    if bar < 2:
        for s, k in ((0, 0), (2, 2), (3, 3), (6, 4), (10, 3), (12, 2)):
            if B + s/4 < 7.4: put(gtr, pluck(tones[k], 1.5, .4), B + s/4, .5, -.1)
    else:
        for i, k in enumerate(pat):
            put(gtr, pluck(tones[k], .9, .6), B + i*.5, .42 if i % 2 else .55, -.45)
            if i in (1, 4, 6): put(gtr, pluck(tones[k]+(0 if k > 2 else 12), .5, .6), B + i*.5 + .25, .3, -.45)
    # Bell + shaker: the search begins.
    if 2 <= bar < 17:
        for s in (0, 3, 6, 10, 12): put(perc, bell(845), B + s/4, .2, .35)
        for s in (4, 14): put(perc, bell(610), B + s/4, .13, .35)
        for s in range(16): put(perc, shaker(), B + s/4, [.5, .2, .33, .24][s % 4], -.25)
    # The DJ: kick, rim, log drum.
    if bar >= 4 and bar < 17:
        if B + 3 >= 19:
            for s in (0, 4, 8, 12): put(drums, kick(), B + s/4, .85, 0, .001)
            for s in (3, 6, 11, 14): put(drums, rim(), B + s/4, .33, .12, .002)
            if bar % 2:
                for s, o in ((10, 0), (13, 7), (14, 0)): put(low, logdrum(root+o), B + s/4, .36, 0, .001)
        else:
            put(drums, kick(), B+3, .9)
    # The food: bass and congas.
    if 6 <= bar < 17 and B + 3 >= 27:
        fifth, third = root + 7, root + (3 if PROG[bar % 8] == 'Am' else 4)
        for s, m, d in ((0, root, .6), (3, root, .35), (6, fifth, .45), (8, root+12, .3), (10, fifth, .4), (12, third, .4), (14, root, .4)):
            put(low, bass(m, d), B + s/4, .6, 0, .002)
        for s, f, sl in ((0, 205, 0), (2, 310, 1), (4, 310, 1), (6, 205, 0), (7, 205, 0), (10, 310, 1), (12, 310, 1), (14, 205, 0), (15, 165, 0)):
            put(perc, conga(f, slap=bool(sl)), B + s/4, .3, .5)
    if full:
        for s in (4, 12): put(drums, clap(), B + s/4, .42, -.05)
        for s in range(2, 16, 4): put(drums, filt(shaker(.16), 'highpass', 7000), B + s/4, .5, .2)

# The venue: lead guitar in sixths, the highlife signature.
LICK = {0: [(0, 76, .5), (.5, 79, .5), (1, 76, .25), (1.5, 74, .5), (2, 72, .5), (2.75, 74, .25), (3, 76, .5), (3.5, 79, .5)],
        1: [(0, 81, .5), (.75, 79, .25), (1, 77, .5), (1.5, 81, .5), (2.25, 79, .25), (2.5, 77, .5), (3, 74, .5), (3.5, 77, .5)],
        2: [(0, 74, .5), (.5, 79, .5), (1, 83, .5), (1.75, 81, .25), (2, 79, .5), (2.5, 77, .5), (3, 74, .5), (3.5, 71, .5)],
        3: [(0, 72, .75), (.75, 76, .25), (1, 79, .5), (1.5, 76, .5), (2, 84, .75), (3, 79, .25), (3.25, 76, .25), (3.5, 74, .5)]}
SCALE = [0, 2, 4, 5, 7, 9, 11]
def sixth_below(m):
    deg = SCALE.index(m % 12); k = deg - 5; return (m // 12 + (k // 7)) * 12 + SCALE[k % 7]
for bar in range(8, 17):
    for o, m, d in LICK[bar % 4]:
        beat = bar*4 + o
        if beat < 35 or beat >= 68: continue
        g = .62 if bar < 12 else .5
        put(lead, pluck(m, .95, .85, .9955), beat, g, .4); put(lead, pluck(sixth_below(m), .95, .8, .9955), beat, g*.72, .4)

# The decor: horns.
STAB = [(0, .25), (.75, .25), (1.5, .6), (3, .2), (3.5, .4)]
for bar in range(10, 17):
    _, tones = chord(bar)
    pts = STAB if bar % 2 == 0 else [(0, .3), (.75, .3), (1.5, 1.2)]
    for o, d in pts:
        beat = bar*4 + o
        if beat < 43 or beat >= 68: continue
        for m in (tones[1], tones[2], tones[3]): put(brass, horn(m + (12 if bar >= 12 and bar % 4 == 3 else 0), d), beat, .115, -.2, .003)

# Last bar: run up, one hit, ring out.
for i, m in enumerate((67, 69, 71, 74)): put(lead, pluck(m, .6, .9), 70 + i*.25, .6, .4)
for m in (48, 60, 64, 67, 72, 76): put(gtr, pluck(m, 1.9, .7, .997), 71, .5, 0)
for m in (60, 64, 67, 72): put(brass, horn(m, .45), 71, .15)
put(drums, kick(), 71, 1); put(low, bass(36, 1.2), 71, .7); put(perc, bell(845, .6), 71, .3, .3)

# --- sound effects -------------------------------------------------------
def pop(f, d=.09):
    t = tt(d); return np.sin(2*np.pi*np.cumsum(f*(1+1.1*t/d))/SR)*np.exp(-t*32)
def honk(d):
    t = tt(d); s = sum(np.sign(np.sin(2*np.pi*f*t))*.5 + np.sin(2*np.pi*f*t) for f in (392, 494)); return filt(np.tanh(s), 'bandpass', [350, 3200])*np.minimum(t/.01,1)*np.clip((d-t)/.03,0,1)
def whoosh(d=.4, up=True):
    t = tt(d); n = rng.normal(0,1,len(t)); e = np.sin(np.pi*t/d)**2; return filt(n, 'bandpass', [700, 3800])*e
def shutter():
    t = tt(.16); n = filt(rng.normal(0,1,len(t)),'highpass',2200); return n*(np.exp(-t*190)+np.where(t>.07,np.exp(-(t-.07)*150),0)*.8)
for b, f in ((0.5, 620), (2, 880), (3.5, 880), (5, 880)): put(fx, pop(f), b, .5, 0, 0)
for b, d in ((7, .16), (7.5, .42)): put(fx, honk(d), b, .33, -.4, 0)
for i in range(4): put(fx, whoosh(), 18.1 + 8*i, .16, 0, 0)
for b in (50, 54.5, 57): put(fx, shutter(), b, .34, .2, 0)
put(fx, whoosh(.9), 46.6, .3, 0, 0); put(fx, whoosh(.5), 63.4, .22, 0, 0)

# --- mix -----------------------------------------------------------------
def delay(x, beats, fb, mix):
    d = int(beats*BEAT*SR); y = x.copy()
    for k in range(1, 4): y[d*k:] += x[:-d*k][:, ::(-1 if k % 2 else 1)]*mix*fb**(k-1)
    return y
def chorus(x):
    n = np.arange(N); out = x.copy()
    for ch, ph in ((0, 0), (1, 1.6)):
        idx = np.clip(n - (SR*(.011 + .0022*np.sin(2*np.pi*.7*n/SR + ph))), 0, N-1); out[:, ch] = .75*x[:, ch] + .45*np.interp(idx, n, x[:, ch])
    return out
hp = lambda x, f: sosfilt(butter(2, f, 'highpass', fs=SR, output='sos'), x, axis=0)
gtr, lead, brass = hp(chorus(gtr), 170), hp(delay(chorus(lead), .75, .4, .2), 250), hp(brass, 220)
send = .5*gtr + .65*lead + .7*brass + .35*perc + .22*drums + .2*fx
t = tt(1.5); ir = np.stack([rng.normal(0, 1, len(t))*np.exp(-t*4.8) for _ in 'LR'], 1); ir = hp(ir, 350); ir /= np.sqrt((ir**2).sum(0))
wet = np.stack([fftconvolve(send[:, c], ir[:, c])[:N] for c in (0, 1)], 1)
# Kick ducks the bass a little so both stay clear.
mix = 2.0*gtr + 2.1*lead + 1.15*perc + .6*drums + .46*low + 1.75*brass + 1.1*fx + .34*wet
mix = np.tanh(hp(mix, 32)*1.05)
mix[-int(.5*SR):] *= np.linspace(1, 0, int(.5*SR))[:, None]
mix *= .89/np.abs(mix).max()
for name, x in (('gtr',gtr),('lead',lead),('perc',perc),('drums',drums),('low',low),('brass',brass),('fx',fx)):
    nz = x[np.abs(x).max(1) > 1e-3]; print(name, 'rms %.3f peak %.2f' % (np.sqrt((nz**2).mean()), np.abs(x).max()))
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype('<i2').tobytes())
print('seconds', N/SR)
