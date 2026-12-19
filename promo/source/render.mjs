// Renders film.js frame by frame in headless Chromium and pipes it to ffmpeg.
// node render.mjs out.mp4 music.wav logo.png assetDir        full film
// node render.mjs --stills dir logo.png assetDir 3 12.5 ...  single frames, given in beats
// assetDir holds media/*.jpg (the site's photos) and rec/<clip>/0000.jpg (recordings and the Accra video).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const stills = args[0] === '--stills';
const [out, wav, logo, assets] = stills ? [args[1], null, args[2], args[3]] : args;
const FPS = 30, SECONDS = 40.9, BEAT = 60 / 108;
const times = stills
  ? args.slice(4).map((b) => b * BEAT)
  : Array.from({ length: Math.round(FPS * SECONDS) }, (_, i) => i / FPS);
const chrome = process.env.CHROME || path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-win64/chrome-headless-shell.exe');
const files = { '/': ['ad.html', 'text/html'], '/film.js': ['film.js', 'text/javascript'] };

let ff, browser, n = 0;
const started = Date.now();
if (stills) fs.mkdirSync(out, { recursive: true });
else {
  ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', FPS, '-i', '-', '-i', wav,
    '-vf', 'scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-maxrate', '7M', '-bufsize', '14M', '-af', 'volume=-3dB,aresample=192000,alimiter=limit=0.56:attack=3:release=60:level=false,aresample=48000', '-c:a', 'aac', '-b:a', '320k',
    '-t', SECONDS, '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  ff.on('close', (code) => { browser.kill(); console.log('ffmpeg exit', code, `${(Date.now() - started) / 1000}s`); process.exit(code); });
}

function takeFrame(body, res) {
  const done = () => {
    res.end();
    n += 1;
    if (n % 200 === 0) console.log(n, '/', times.length);
    if (n < times.length) return;
    if (stills) { browser.kill(); process.exit(0); }
    ff.stdin.end();
  };
  if (stills) { fs.writeFileSync(path.join(out, `b${args[4 + n]}.jpg`), body); done(); }
  else if (ff.stdin.write(body)) done();
  else ff.stdin.once('drain', done);
}

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (req.method === 'POST') {
    const parts = [];
    req.on('data', (d) => parts.push(d));
    req.on('end', () => {
      const body = Buffer.concat(parts);
      if (url === '/error') { console.error('PAGE ERROR', body.toString()); browser.kill(); process.exit(1); }
      takeFrame(body, res);
    });
    return;
  }
  if (url === '/times') return res.end(JSON.stringify(times));
  if (url === '/logo') return res.end(fs.readFileSync(logo));
  if (/^\/(media|rec)\/[\w/]+\.jpg$/.test(url)) {
    const file = path.join(assets, url);
    if (fs.existsSync(file)) return res.end(fs.readFileSync(file));
  }
  if (files[url]) { res.setHeader('content-type', files[url][1]); return res.end(fs.readFileSync(path.join(here, files[url][0]))); }
  res.statusCode = 404;
  res.end();
}).listen(0, '127.0.0.1', () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ad-'));
  browser = spawn(chrome, ['--headless', '--no-first-run', '--disable-gpu', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
});
