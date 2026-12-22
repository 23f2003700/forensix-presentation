// node tools/shots.mjs <outdir> [w] [h] [from-to]   renders each state and reports text overflow and console errors
import p from 'puppeteer-core'; import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [, , out, w = 1600, h = 900, range] = process.argv; fs.mkdirSync(out, { recursive: true });
const b = await p.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--allow-file-access-from-files', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const url = process.env.URL_ || pathToFileURL(path.resolve('docs/index.html')).href, pg = await b.newPage(); await pg.setViewport({ width: +w, height: +h });
pg.on('pageerror', e => console.log('ERR', e.message)); pg.on('console', m => ['error', 'warn'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 400)));
await pg.goto(url + '?still', { waitUntil: 'load' }); await pg.waitForFunction('document.fonts.status=="loaded"&&window.__n'); const n = await pg.evaluate('window.__n');
console.log('states', n, await pg.evaluate(() => { const g = __stage.r.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
const [a, z] = range ? range.split('-').map(Number) : [1, n];
for (let i = a; i <= z; i++) {
  await pg.evaluate(k => __show(k, { instant: true }), i - 1); await new Promise(r => setTimeout(r, 1500));
  const bad = await pg.evaluate(() => { const o = [], W = innerWidth, H = innerHeight, f = document.querySelector('footer').getBoundingClientRect().top; const vis = [...document.querySelectorAll('section.on *')].filter(e => !e.children.length && e.textContent.trim() && getComputedStyle(e).visibility != 'hidden' && !e.closest('[data-only]:not(.show)')); for (const e of vis) { const r = e.getBoundingClientRect(); if (r.left < 0 || r.right > W || r.top < 0 || r.bottom > f + 4) o.push('text off: ' + e.textContent.slice(0, 30)); }
    const L = [...document.querySelectorAll('.lb.in span')].map(e => [e.getBoundingClientRect(), e.textContent]); for (let i = 0; i < L.length; i++) { const [r, t] = L[i]; if (r.left < 0 || r.right > W || r.top < 0 || r.bottom > f + 6) o.push('label off: ' + t); for (let j = 0; j < i; j++) { const q = L[j][0]; if (r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) o.push('labels touch: ' + t + ' | ' + L[j][1]); } for (const e of vis) { const g = document.createRange(); g.selectNodeContents(e); for (const q of g.getClientRects()) if (r.left < q.right && q.left < r.right && r.top < q.bottom - 2 && q.top < r.bottom - 2) { o.push('label over text: ' + t + ' | ' + e.textContent.slice(0, 25)); break; } } } return [...new Set(o)]; });
  if (bad.length) console.log(i, bad.slice(0, 8)); await pg.screenshot({ path: `${out}/${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 88 });
}
await b.close();
