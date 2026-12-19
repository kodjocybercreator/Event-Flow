// Records the real EventFlow site, frame by frame, at phone size.
// Needs the dev server on :5173.   node record.mjs outDir
// The listings are placeholders that exist only in this throwaway browser
// profile: plain descriptions and no prices, not real or invented businesses.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

const out = process.argv[2], SITE = 'http://localhost:5173';
const chrome = process.env.CHROME || path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe');
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'rec-'));
const browser = spawn(chrome, ['--headless', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=9377', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try { target = (await (await fetch('http://127.0.0.1:9377/json')).json()).find((t) => t.type === 'page'); } catch { /* browser still starting */ }
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });
let id = 0; const waiting = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } };
const send = (method, params = {}) => new Promise((resolve, reject) => {
  id += 1; waiting.set(id, (d) => (d.error ? reject(new Error(`${method}: ${d.error.message}`)) : resolve(d.result))); ws.send(JSON.stringify({ id, method, params }));
});
const run = async (expression) => {
  const r = await send('Runtime.evaluate', { expression: `(async()=>{${expression}})()`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'page error');
  return r.result.value;
};
const go = async (url) => { await send('Page.navigate', { url: SITE + url }); await sleep(2500); await run(`for(let i=0;i<60&&!document.querySelector('main');i++)await new Promise(r=>setTimeout(r,200));await document.fonts.ready;document.documentElement.style.scrollBehavior='auto'`); };

await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 780, deviceScaleFactor: 2.5, mobile: true });

const img = (photo) => `https://images.unsplash.com/photo-${photo}?auto=format&fit=crop&w=1000&q=80`;
const LIST = [
  ['DJ for weddings', 'DJ & Music', 'Osu, Accra', '1541126274323-dbac58d14741', 'Highlife, afrobeats and gospel'],
  ['Wedding catering', 'Catering', 'Kaneshie, Accra', '1555244162-803834f70033', 'Full buffet and small chops'],
  ['Stage decoration', 'Decoration', 'East Legon, Accra', '1745573674471-e057af420757', 'Draping, florals and lighting'],
  ['Birthday decoration', 'Decoration', 'Madina, Accra', '1741969494307-55394e3e4071', 'Balloons, backdrop and table'],
];
await go('/');
await run(`const L=${JSON.stringify(LIST.map(([n, c, l, p, d], i) => ({ n, c, l, d, image: img(p), i })))};
  localStorage.setItem('eventflowAccounts',JSON.stringify(L.map(x=>({id:'v'+x.i,accountType:'vendor',email:'v'+x.i+'@example.test',businessName:x.n,vendorType:x.c,location:x.l,status:'approved',createdAt:new Date().toISOString()}))));
  L.forEach(x=>localStorage.setItem('eventflowServices_v'+x.i+'@example.test',JSON.stringify([{id:'s'+x.i,name:x.n,serviceName:x.n,category:x.c,description:x.d,location:x.l,image:x.image,status:'approved',visibility:'published',available:true}])));
  localStorage.setItem('eventflowUser',JSON.stringify({firstName:'Ama',lastName:'',email:'ama@example.test',accountType:'organizer',phone:'0200000000'}));localStorage.setItem('eventflowLoggedIn','true');`);

let dir, n;
const start = (name) => { dir = path.join(out, name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); n = 0; };
const shot = async (times = 1) => {
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 93 });
  for (let i = 0; i < times; i++) { fs.writeFileSync(path.join(dir, `${String(n).padStart(4, '0')}.jpg`), Buffer.from(data, 'base64')); n += 1; }
};
const ease = (u) => (u < .5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);
const scroll = async (to, frames) => { const from = await run('return scrollY'); for (let i = 1; i <= frames; i++) { await run(`scrollTo(0,${from + (to - from) * ease(i / frames)});await new Promise(r=>requestAnimationFrame(r))`); await shot(); } };
const topOf = (sel, gap = 90) => run(`const e=${sel};return e?scrollY+e.getBoundingClientRect().top-${gap}:-1`);
const focus = (sel) => run(`${sel}.focus()`);
const type = async (text, hold = 2) => { for (const ch of text) { await send('Input.insertText', { text: ch }); await sleep(30); await shot(hold); } };
const setValue = async (name, value) => { await run(`const e=document.querySelector('[name=${name}]');const p=e.tagName==='SELECT'?HTMLSelectElement.prototype:e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));`); await sleep(60); };
const q = (s) => `document.querySelector(${JSON.stringify(s)})`;

// 1. Search from the home page, land on the results.
start('search'); await go('/'); await shot(8); await scroll(await topOf(q('form[role=search]'), 330), 12);
await focus(q('form[role=search] input')); await shot(3); await type('DJ', 5);
await focus(q('form[role=search] input[list]')); await shot(3); await type('Accra', 3); await shot(5);
await run(`${q('form[role=search] button')}.click()`); await sleep(1800); await run('scrollTo(0,0)');
await run(`document.documentElement.style.scrollBehavior='auto'`);
await shot(2); await scroll(await topOf(`[...document.querySelectorAll('img')].find(i=>i.src.includes('1541126274323'))`, 170), 24); await sleep(900); await shot(40);
console.log('search', n, await run('return location.href'));

// 2. Swipe the occasions, scroll the services.
start('home'); await go('/'); const occ = await topOf(`[...document.querySelectorAll('h2')].find(h=>h.textContent.includes('planning'))`); await run(`scrollTo(0,${occ})`); await sleep(1500); await shot(8);
for (let i = 1; i <= 45; i++) { await run(`const r=document.querySelector('a h3').closest('a').parentElement;r.style.scrollSnapType='none';r.scrollLeft=${560 * ease(i / 45)};await new Promise(r=>requestAnimationFrame(r))`); await shot(); }
await shot(30); console.log('home', n);

// 3. All providers.
start('browse'); await go('/discover'); const first = await topOf(`[...document.querySelectorAll('img')].find(i=>i.src.includes('unsplash'))`, 120);
for (let y = 0; y < first + 2600; y += 500) { await run(`scrollTo(0,${y})`); await sleep(250); } // let lazy photos load
await run(`scrollTo(0,${first})`); await sleep(500); await shot(8); await scroll(first + 1500, 80); await shot(20); console.log('browse', n, first);

// 4. Fill in and send a real booking request.
start('request'); await go('/booking-request?vendorId=v0&service=s0'); await run(`scrollTo(0,${await topOf(q('[name=eventType]'), 150)})`); await shot(5);
for (const [name, value] of [['eventType', 'Wedding'], ['eventDate', '2027-02-13'], ['eventTime', '14:00']]) { await setValue(name, value); await shot(6); }
await scroll(await topOf(q('[name=eventLocation]'), 260), 8); await focus(q('[name=eventLocation]')); await type('East Legon', 1); await focus(q('[name=guests]')); await type('250', 3);
await scroll(await topOf(q('button[type=submit]'), 560), 10); await shot(4); await run(`${q('button[type=submit]')}.click()`); await sleep(2500); await shot(45);
console.log('request', n, await run('return location.pathname+" | "+document.body.innerText.slice(0,200)'));
ws.close(); browser.kill();
