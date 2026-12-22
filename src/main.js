import { Stage } from './engine.js';
import { FRAMES, buildProps } from './scenes.js';
import { SLIDES } from './slides.js';
const $ = (s, r = document) => r.querySelector(s), root = document.documentElement, still = new URLSearchParams(location.search).has('still');

const deck = $('#deck'); deck.innerHTML = SLIDES.map(([, id, , html, cls]) => `<section class="${cls}" id="s-${id}">${html}</section>`).join('');
const sec = SLIDES.map(s => $('#s-' + s[1]));
sec.forEach(s => [...s.children].forEach((e, i) => e.style.setProperty('--d', i)));
const chapters = []; SLIDES.forEach((s, i) => { const c = chapters.at(-1); if (c && c.n === s[0]) c.to = i; else chapters.push({ n: s[0], from: i, to: i }); });
const main = chapters.filter(c => c.n !== 'Backup'), total = main.at(-1).to + 1;
$('#prog').innerHTML = main.map(c => `<i style="flex:${c.to - c.from + 1}"><u></u></i>`).join('');
const JOB = { Aakarsh: 'Data audit', Kashan: 'Metric selection', Nachiket: 'Signals and score', Aaryan: 'Portfolio and validation', Akul: 'Shortlist and review' };

const size = () => root.style.fontSize = Math.min(innerWidth / 160, innerHeight / 90) + 'px'; size(); addEventListener('resize', size);
const stage = new Stage($('#gl'), $('#labels')); buildProps(stage); window.__stage = stage;

let cur = -1, who = '';
const slideOf = k => SLIDES.findIndex(s => s[1] === FRAMES[k].id);
function show(k, opt = {}) {
  k = Math.max(0, Math.min(FRAMES.length - 1, k)); if (k === cur) return;
  const f = FRAMES[k], i = slideOf(k), back = k < cur, same = cur >= 0 && slideOf(cur) === i; cur = k;
  document.body.dataset.theme = f.theme; document.body.classList.toggle('dark', f.dark);
  sec.forEach((s, j) => { s.classList.toggle('on', j === i); s.inert = j !== i; });
  sec[i].classList.toggle('quick', same || back);
  sec[i].querySelectorAll('[data-s]').forEach(e => e.classList.toggle('show', f.step >= +e.dataset.s));
  sec[i].querySelectorAll('[data-only]').forEach(e => e.classList.toggle('show', f.step === +e.dataset.only));
  const n = SLIDES[i][0], key = n + (i < 3), nm = $('#who');
  if (key !== who) { who = key; nm.classList.remove('in'); setTimeout(() => { nm.innerHTML = `<b>${n}</b>${JOB[n] || (n === 'Backup' ? 'Extra detail' : i < 3 ? 'Opening' : 'Risk and closing')}`; nm.classList.add('in'); }, still ? 0 : 260); }
  $('#num').textContent = i < total ? `${i + 1} / ${total}` : 'Backup';
  document.body.classList.toggle('gate', k === 0);
  [...$('#prog').children].forEach((e, j) => { const c = main[j]; e.firstChild.style.transform = `scaleX(${Math.max(0, Math.min(1, (i - c.from + 1) / (c.to - c.from + 1)))})`; });
  stage.go(f, { instant: still || opt.instant, back: back && !opt.jump });
  history.replaceState(null, '', '#' + (k + 1));
}
let lock; const full = async () => { try { if (!document.fullscreenElement) await root.requestFullscreen({ navigationUI: 'hide' }); lock = await navigator.wakeLock?.request('screen'); } catch { } };
document.addEventListener('visibilitychange', async () => { if (!document.hidden && lock) try { lock = await navigator.wakeLock.request('screen'); } catch { } });
const next = () => { if (cur === 0) full(); show(cur + 1); }, prev = () => show(cur - 1);

// overview, for jumping during questions
const ov = $('#ov'); ov.innerHTML = chapters.map(c => `<div><h3>${c.n}</h3>${SLIDES.slice(c.from, c.to + 1).map((s, j) => `<button data-i="${c.from + j}">${s[2]}</button>`).join('')}</div>`).join('');
const toggle = o => { const v = o ?? !ov.classList.contains('open'); ov.classList.toggle('open', v); ov.inert = !v; if (v) { ov.querySelectorAll('button').forEach(b => b.classList.toggle('here', +b.dataset.i === slideOf(cur))); $('.here', ov)?.focus(); } };
ov.inert = true; ov.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button'); if (b) show(FRAMES.findIndex(f => f.id === SLIDES[b.dataset.i][1]), { jump: 1 }); toggle(false); });

// timer: T starts, stops and hides
let t0 = 0; const tm = $('#timer'); setInterval(() => { if (t0) { const s = Math.floor((Date.now() - t0) / 1000); tm.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); } }, 500);

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key;
  if (ov.classList.contains('open')) { if (k === 'Escape' || k === 'o' || k === 'O') toggle(false); if (k === 'Enter' || k === 'Tab' || k === ' ') return; }
  else if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); next(); }
  else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); prev(); }
  else if (k === 'Home') show(1, { jump: 1 }); else if (k === 'End') show(FRAMES.findIndex(f => f.id === 'end'), { jump: 1 });
  else if (k === 'f' || k === 'F') document.fullscreenElement ? document.exitFullscreen() : full();
  else if (k === 'o' || k === 'O') toggle(true);
  else if (k === 't' || k === 'T') { t0 = t0 ? 0 : Date.now(); tm.textContent = t0 ? '0:00' : ''; }
});
let tx = 0, swiped = 0; addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - tx; if (Math.abs(d) > 45) { swiped = Date.now(); d < 0 ? next() : prev(); } });
document.addEventListener('click', e => { if (ov.classList.contains('open') || Date.now() - swiped < 500) return; if (cur === 0) return next(); e.clientX < innerWidth * .2 ? prev() : next(); });
let ht; addEventListener('mousemove', () => { root.classList.remove('nocur'); clearTimeout(ht); ht = setTimeout(() => root.classList.add('nocur'), 2200); });

show((parseInt(location.hash.slice(1)) || 1) - 1, { instant: true });
document.fonts.ready.then(() => document.body.classList.add('ready')); window.__show = show; window.__n = FRAMES.length; window.__cur = () => cur;
