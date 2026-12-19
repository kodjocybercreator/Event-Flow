/*
 * EventFlow advert, cut from the site's own photos, its Accra video and real
 * recordings of the site (record.mjs). Nothing is illustrated. Every frame is
 * a function of time; `b` is the beat of the song as fitted by song.sh (108 bpm).
 */
const cv = document.getElementById('cv'), g = cv.getContext('2d'), W = 1080, H = 1920, BEAT = 60 / 108, FPS = 30;
const NAVY = '#142b4a', ORANGE = '#ff7a30', WHITE = '#ffffff';
const clamp = (x) => Math.min(1, Math.max(0, x)), lerp = (a, c, u) => a + (c - a) * u, prog = (x, a, c) => clamp((x - a) / (c - a));
const out = (u) => 1 - (1 - u) ** 4, io = (u) => (u < .5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);

const photo = {}, soft = {};
const grab = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`missing ${url}`); return createImageBitmap(await r.blob()); };

/* Cover the box with a photo, centred on focal point (fx, fy) at zoom z. */
function cover(img, fx, fy, z = 1, x = 0, y = 0, w = W, h = H) {
  const s = Math.max(w / img.width, h / img.height) * z, sw = w / s, sh = h / s;
  const sx = Math.min(img.width - sw, Math.max(0, fx * img.width - sw / 2)), sy = Math.min(img.height - sh, Math.max(0, fy * img.height - sh / 2));
  g.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}
function shade(y0, y1, a) { const k = g.createLinearGradient(0, y0, 0, y1); k.addColorStop(0, 'rgba(8,18,34,0)'); k.addColorStop(1, `rgba(8,18,34,${a})`); g.fillStyle = k; g.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); }

/* Headline: each line rises out of a clean mask. */
function type(b, from, lines, o = {}) {
  const { x = 72, y = 1500, size = 168, fill = WHITE, align = 'left', step = .35, weight = 800 } = o;
  g.font = `${weight} ${size}px Inter`; g.letterSpacing = `${-size * .045}px`; g.textAlign = align; g.textBaseline = 'alphabetic';
  lines.forEach((t, i) => {
    const u = out(prog(b, from + i * step, from + i * step + .7)); if (u <= 0) return;
    const base = y + i * size * 1.02; g.save(); g.beginPath(); g.rect(0, base - size * 1.0, W, size * 1.28); g.clip();
    g.fillStyle = Array.isArray(fill) ? fill[i] : fill; g.fillText(t, x, base + (1 - u) * size * 1.2); g.restore();
  });
  g.letterSpacing = '0px';
}

/* A photo shot. The camera drifts all the time and lands with a small push on the cut. */
function shot(name, [x0, y0, z0], [x1, y1, z1], o = {}) {
  return (b, u, t) => {
    const land = .1 * (1 - out(prog(t, 0, 1))), pulse = o.pulse ? .018 * Math.max(0, 1 - (b % 1) * 2.5) : 0;
    cover(photo[name], lerp(x0, x1, u), lerp(y0, y1, u), lerp(z0, z1, u) + land + pulse);
    if (!o.bare) { shade(1050, H, .78); shade(330, 0, .3); }
  };
}

/* The real site, as recorded, over a soft photo of the same subject. */
const reel = {};
function screen(clip, back, lines, o = {}) {
  return (b, u, t) => {
    g.drawImage(soft[back], 0, 0, W, H);
    type(b, o.from ?? b - t, lines, { y: 190, size: 112, step: .5 });
    const w = 748, h = 1496, x = (W - w) / 2, y = 372 + (1 - out(prog(t, 0, 1))) * 500;
    g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 70; g.shadowOffsetY = 30; g.fillStyle = WHITE; g.beginPath(); g.roundRect(x, y, w, h, 54); g.fill(); g.restore();
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, 54); g.clip(); if (reel[clip]) {
      const z = o.push ? 1 + .3 * io(prog(b, ...o.push)) : 1; // slow push towards the result
      g.drawImage(reel[clip], x - w * (z - 1) / 2, y - h * (z - 1) * .3, w * z, h * z);
    }
    g.restore();
  };
}

function opening(b) {
  g.fillStyle = NAVY; g.fillRect(0, 0, W, H);
  type(b + 1, 0, ['The wedding', 'is today.'], { y: 270, size: 158, fill: [WHITE, ORANGE] });
  const y = 530, h = 610; if (reel.accra) { const z = lerp(1, 1.06, b / 8); cover(reel.accra, .5, .5, z, 0, y, W, h); }
  const rows = [[0, 'DJ, where are you?', '9:02', 1], [2, 'I dey come', '9:03'], [3.5, 'I dey come', '12:47'], [5, 'I dey come', '16:15']];
  rows.forEach(([from, t, time, me], i) => {
    const u = out(prog(b + (i ? 0 : 1), from, from + .6)); if (u <= 0) return; const Y = 1290 + i * 148;
    g.globalAlpha = u; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.letterSpacing = '-2px'; g.font = `${me ? 500 : 800} 78px Inter`; g.fillStyle = me ? 'rgba(255,255,255,.62)' : WHITE; g.fillText(t, 72, Y + (1 - u) * 40);
    g.textAlign = 'right'; g.letterSpacing = '0px'; g.font = '500 44px Inter'; g.fillStyle = i === 3 ? ORANGE : 'rgba(255,255,255,.62)'; g.fillText(time, W - 72, Y + (1 - u) * 40); g.globalAlpha = 1;
  });
}

let logo;
function signoff(b) {
  g.fillStyle = WHITE; g.fillRect(0, 0, W, H);
  const u = out(prog(b, 64, 65)), w = 600, h = w * logo.height / logo.width; g.globalAlpha = u; g.drawImage(logo, (W - w) / 2, 210 + (1 - u) * 50, w, h); g.globalAlpha = 1;
  const word = (t, y, size, sp, col, from) => { g.globalAlpha = out(prog(b, from, from + .8)); g.font = `600 ${size}px Inter`; g.letterSpacing = `${sp}px`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = col; g.fillText(t, W / 2 + sp / 2, y); g.letterSpacing = '0px'; g.globalAlpha = 1; };
  word('EVENT FLOW', 580, 76, 22, '#1d3a80', 64.4); word('GHANA', 652, 40, 24, '#4a90d9', 64.7);
  [['Find them.', 65.5, NAVY], ['Talk price.', 66.5, NAVY], ['Book.', 67.5, ORANGE]].forEach(([t, f, c], i) => type(b, f, [t], { x: W / 2, align: 'center', y: 890 + i * 150, size: 136, fill: c }));
  // the music licence (CC BY 4.0) requires this credit
  g.font = '500 25px Inter'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#64748b'; g.fillText('Music: “Afrobeast” by Joseph Sacco, CC BY 4.0, edited', W / 2, 1888);
  // the same photos people see on the site, rolling past
  const names = ['kente', 'dj', 'stage', 'bride', 'food', 'party', 'beach'], pw = 330, gap = 20, total = names.length * (pw + gap), slide = out(prog(b, 64, 66));
  names.forEach((n, i) => { const x = ((i * (pw + gap) - (b - 64) * 46) % total + total) % total - pw; if (x < W) { g.save(); g.beginPath(); g.roundRect(x, 1400 + (1 - slide) * 560, pw, 440, 30); g.clip(); cover(photo[n], ...FOCUS[n], 1.02, x, 1400 + (1 - slide) * 560, pw, 440); g.restore(); } });
}
const FOCUS = { kente: [.5, .3], dj: [.5, .62], stage: [.5, .5], bride: [.43, .5], food: [.35, .5], party: [.5, .5], beach: [.5, .4], accraArch: [.5, .5] };

/* from, to, draw, headline(s) laid over it */
const CUTS = [
  [0, 7.5, opening],
  [7.5, 16, screen('search', 'accraArch', ['Stop chasing.', 'Start searching.'], { push: [11.6, 16.6] })],
  [16, 19, shot('dj', [.5, .55, 1], [.5, .6, 1.12]), (b) => type(b, 16, ['The DJ.'])],
  [19, 21, shot('dj', [.42, .62, 1.75], [.58, .64, 1.6]), (b) => type(b, 10, ['The DJ.'])],
  [21, 24, screen('request', 'dj', ['Send your', 'request.'])],
  [24, 27, shot('food', [.2, .5, 1], [.36, .5, 1.04]), (b) => type(b, 24, ['The food.'])],
  [27, 29.5, shot('food', [.6, .34, 1.55], [.5, .36, 1.4]), (b) => type(b, 10, ['The food.'])],
  [29.5, 32, shot('food', [.12, .36, 1.5], [.2, .36, 1.35]), (b) => type(b, 10, ['The food.'])],
  [32, 35, shot('beach', [.62, .5, 1], [.5, .5, 1]), (b) => type(b, 32, ['The venue.'])],
  [35, 37, shot('beach', [.14, .72, 1.6], [.22, .7, 1.5]), (b) => type(b, 10, ['The venue.'])],
  [37, 40, screen('browse', 'beach', ['Compare.', 'Then choose.'])],
  [40, 43, shot('stage', [.4, .5, 1], [.54, .5, 1.03]), (b) => type(b, 40, ['The décor.'])],
  [43, 45.5, shot('party', [.6, .5, 1.12], [.48, .45, 1]), (b) => type(b, 10, ['The décor.'])],
  [45.5, 48, screen('home', 'stage', ['Every kind', 'of event.'])],
  [48, 51, shot('bride', [.4, .5, 1.04], [.4, .5, 1], { pulse: 1 }), (b) => type(b, 48.4, ['Everybody', 'came.'], { y: 1530 })],
  [51, 54, shot('kente', [.47, .4, 1.02], [.47, .34, 1.16], { pulse: 1 }), (b) => type(b, 10, ['Everybody', 'came.'], { y: 1530 })],
  [54, 57, shot('dj', [.5, .64, 1.5], [.5, .58, 1.2], { pulse: 1 }), (b) => type(b, 54, ['Even', 'the DJ.'], { y: 1530, fill: [WHITE, ORANGE], step: .5 })],
  [57, 60, shot('bride', [.82, .45, 1.15], [.72, .48, 1.05], { pulse: 1 }), (b) => type(b, 10, ['Even', 'the DJ.'], { y: 1530, fill: [WHITE, ORANGE] })],
  [60, 64, shot('accraArch', [.55, .5, 1.02], [.55, .46, 1.16]), (b) => { type(b, 60, ['The right people.'], { y: 1600, size: 118 }); type(b, 61.5, ['Every occasion.'], { y: 1735, size: 118, fill: ORANGE }); }],
  [64, 99, signoff],
];
/* Which recorded frame each clip shows: [clip, start beat, end beat, speed, frames, first frame] */
const REELS = [['accra', 0, 7.5, 1, 305], ['search', 7.5, 16, .85, 122, 12], ['request', 21, 24, 1.75, 109], ['browse', 37, 40, 1.5, 108], ['home', 45.5, 48, 1.7, 83]];

async function frame(t) {
  const b = t / BEAT; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  for (const [clip, from, to, speed, count, first = 0] of REELS) if (b >= from - 1e-6 && b < to) { reel[clip]?.close(); reel[clip] = await grab(`/rec/${clip}/${String(Math.min(count - 1, first + Math.floor((b - from) * BEAT * FPS * speed + 1e-6))).padStart(4, '0')}.jpg`); }
  const [from, to, draw, over] = CUTS.find(([a, z]) => b >= a - 1e-6 && b < z);
  g.imageSmoothingQuality = 'high'; draw(b, prog(b, from, Math.min(to, 74)), b - from); over?.(b);
  // camera flashes sit on the shutter sounds
  for (const x of [50, 54.5, 57]) if (b >= x && b < x + .35) { g.globalAlpha = (1 - (b - x) / .35) * .75; g.fillStyle = WHITE; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
}

(async () => {
  try {
    await Promise.all([500, 600, 800].map((w) => document.fonts.load(`${w} 40px Inter`, 'Aé'))); if (!document.fonts.check('800 40px Inter')) throw new Error('Inter did not load');
    logo = await grab('/logo');
    for (const n of Object.keys(FOCUS)) {
      photo[n] = await grab(`/media/${n}.jpg`); const c = document.createElement('canvas'); c.width = 270; c.height = 480; const k = c.getContext('2d'), p = photo[n], s = Math.max(270 / p.width, 480 / p.height) * 1.1;
      k.filter = 'blur(12px) brightness(.5) saturate(1.1)'; k.drawImage(p, (270 - p.width * s) / 2, (480 - p.height * s) / 2, p.width * s, p.height * s); soft[n] = c;
    }
    for (const t of await (await fetch('/times')).json()) { await frame(t); const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', .95)); await fetch('/frame', { method: 'POST', body: blob }); }
  } catch (e) { await fetch('/error', { method: 'POST', body: e.stack }); }
})();
