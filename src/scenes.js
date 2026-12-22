import * as THREE from 'three';
import D from './data.js';
import { N, rng } from './engine.js';

// ---------- colour: neutral = a company, blue = selector, red = warning, gold = chosen ----------
const C = h => new THREE.Color(h);
export const LIGHT = { ink: C('#4A5672'), pale: C('#A3AABA'), blue: C('#2456B0'), red: C('#C22F1B'), gold: C('#E5A50A') };
export const DARK = { ink: C('#39407A'), pale: C('#252A52'), blue: C('#5B8CFF'), red: C('#FF5A36'), gold: C('#F2B632') };
const BG = { stone: '#E3E4E0', lavender: '#E1DEEC', blue: '#D8E5EE', lime: '#E5E9D1', mint: '#D6E7DF', rose: '#EDDCE4', uv: '#0B0C20' };

// ---------- helpers ----------
const TAU = Math.PI * 2, GA = Math.PI * (3 - Math.sqrt(5));
const perm = (() => { const r = rng(5), a = [...Array(N).keys()]; for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; })();
const rnd = (() => { const r = rng(23); return Array.from({ length: N }, r); })();
const mix = (a, b, t) => a.clone().lerp(b, t);
function ball(o, k, n, R) { const r = R * Math.cbrt((k + .5) / n), y = 1 - 2 * ((k * .618034) % 1), q = Math.sqrt(1 - y * y), a = k * GA * 1.7; o.x += r * q * Math.cos(a); o.y += r * y; o.z += r * q * Math.sin(a); }
const ballR = (n, s) => s * Math.cbrt(n / .6);
function stack(o, k, w, sp, dir = 1) { const l = w * w; o.x += (k % w - (w - 1) / 2) * sp; o.z += (Math.floor(k / w) % w - (w - 1) / 2) * sp; o.y += dir * (Math.floor(k / l) + .5) * sp; }
// split N beads between groups in proportion to a value
function share(vals, total = N) { const s = vals.reduce((a, b) => a + b, 0), raw = vals.map(v => v / s * total), n = raw.map(Math.floor); let left = total - n.reduce((a, b) => a + b, 0); raw.map((v, i) => [v - n[i], i]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach(x => n[x[1]]++); return n; }
function assign(n) { const g = new Int16Array(N).fill(-1), k = new Int16Array(N); let c = 0; n.forEach((m, j) => { for (let q = 0; q < m; q++) { const b = perm[c++]; g[b] = j; k[b] = q; } }); return { g, k, n }; }
const fmt = (v, d = 1) => +Math.abs(v).toFixed(d) === 0 ? '0.0' : (v < 0 ? '−' : '+') + Math.abs(v).toFixed(d);

// ---------- props (thin geometry that is not beads) ----------
export function buildProps(S) {
  const line = (pts, c, op = 1) => new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color: c, opacity: op }));
  const plane = (w, h, c, op) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, opacity: op, side: THREE.DoubleSide, depthWrite: false }));
  const G = o => { const g = new THREE.Group(); o.forEach(x => g.add(x)); return g; };
  // six gates of the pipeline
  S.prop('gates', G(GATES.map(([x, r]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, .028, 10, 90), new THREE.MeshStandardMaterial({ color: '#1B2440', roughness: .4 })); m.rotation.y = Math.PI / 2; m.position.x = x; return m; })));
  // the hidden period: an empty frame
  const w = 2.45, fr = (x, c) => { const g = line([[-w, -w, 0], [w, -w, 0], [w, -w, 0], [w, w, 0], [w, w, 0], [-w, w, 0], [-w, w, 0], [-w, -w, 0]], c); g.position.set(x, 0, 0); g.rotation.y = -.38; return g; };
  S.prop('hidden', G([fr(5.5, '#1B2440'), (() => { const p = plane(w * 2, w * 2, '#1B2440', .06); p.position.x = 5.5; p.rotation.y = -.38; return p; })()]));
  // glass floor at Rs 100 Cr
  const fl = plane(11.4, 4.6, '#7C6CFF', .2); fl.rotation.x = -Math.PI / 2; const gl = []; for (let i = 0; i <= 12; i++) gl.push([i * .95 - 5.7, 0, -2.3], [i * .95 - 5.7, 0, 2.3]); for (let i = 0; i <= 4; i++) gl.push([-5.7, 0, i * 1.15 - 2.3], [5.7, 0, i * 1.15 - 2.3]);
  const floor = G([fl, line(gl, '#9C90FF', .5)]); floor.position.y = Y(2) - .09; S.prop('floor', floor);
  // Rs 300 Cr gate
  const gp = plane(4.6, 7.6, '#2456B0', .16); gp.rotation.y = Math.PI / 2; const ge = line([[0, -3.8, -2.3], [0, 3.8, -2.3], [0, 3.8, -2.3], [0, 3.8, 2.3], [0, 3.8, 2.3], [0, -3.8, 2.3], [0, -3.8, 2.3], [0, -3.8, -2.3]], '#2456B0', .7);
  const gate = G([gp, ge]); gate.position.set(X(Math.log10(300)), .1, 0); S.prop('gate', gate);
  // score cube
  const cb = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(5.4, 5.4, 5.4)), new THREE.LineBasicMaterial({ color: '#1B2440', opacity: .55 })); S.prop('cube', G([cb]));
  // funnel trays
  S.prop('trays', G(TRAYS.map(t => { const m = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r, .05, 96), new THREE.MeshStandardMaterial({ color: '#F4F8F5', roughness: .5, opacity: .82 })); m.position.y = t.y - .11; m.receiveShadow = true; return m; })));
  // beta = 1
  const bp = plane(4.2, 7.4, '#2456B0', .15); bp.rotation.y = Math.PI / 2; const be = line([[0, -3.7, 2.1], [0, 3.7, 2.1], [0, 3.7, 2.1], [0, 3.7, -2.1], [0, 3.7, -2.1], [0, -3.7, -2.1], [0, -3.7, -2.1], [0, -3.7, 2.1]], '#2456B0', .7);
  const beta = G([bp, be]); beta.position.x = BX(1); S.prop('beta', beta);
  S.prop('base', line([[-9.3, 0, .5], [9.3, 0, .5]], '#1B2440', .5));
  S.prop('axis', line([[HX(-4.6), -2.72, 0], [HX(18.6), -2.72, 0], [HX(0), -2.72, 0], [HX(0), 3, 0]], '#1B2440', .55));
  const cut = plane(17.4, 3, '#2456B0', .13); cut.rotation.x = -Math.PI / 2; cut.position.set(0, RY(79.96), -.6); S.prop('cut', G([cut]));
}

// ---------- scales ----------
const X = la => (la - 3.7) * 2.02, Y = lb => (lb - 3.95) * 1.6; // log10 market cap, Period A across, Period B up
const BX = b => (b - 1.4) * 3, BY = s => (s - 58) * .092;       // beta, confidence
const HX = r => (r - 7) * .415;                                     // sample return %
const RY = s => (s - 80) * .19;                                    // confidence, ranked
const GATES = [0, 1, 2, 3, 4, 5].map(i => { const u = .06 + i * .172; return [-8 + 16 * u, horn(u) + .16]; });
function horn(u) { return .2 + 1.55 * Math.pow(1 - u, 1.5); }

// ---------- formations ----------
const rosette = (i, o, c, gold = 1) => { const j = (i * 83) % N, s = j % 12, th = Math.floor(j / 12) / (N / 12) * TAU, ph = 5 * th + s * TAU / 12, r = 3.05 + 1.2 * Math.cos(ph); o.x = r * Math.cos(th); o.y = r * Math.sin(th); o.z = 1.2 * Math.sin(ph); o.s = .088; o.c = c.ink; if (i < 24 && gold) { o.c = c.gold; o.s = .15; o.m = .55; } };
const GW = 62, grid = (i, o) => { const p = perm[i], c = p % GW, r = Math.floor(p / GW); o.x = (c - (GW - 1) / 2) * .33; o.z = (r - 16) * .33; o.y = .3 * Math.sin(c * .22 + r * .1) + .22 * Math.cos(r * .32 - c * .08); };

// 22 metrics -> 19 -> 6
const M22 = ['Near 52W high', 'Latest-quarter sales', 'Cash conversion', 'Book / price', '12M return', 'Margin stability', '6M return', 'EBITDA / EV', 'Low 3M volatility', 'P/E', 'PEG', 'ROCE', 'FCF yield', 'Debt / equity', 'Promoter holding', 'Market cap', 'Piotroski F', '3Y sales CAGR', 'ROE', 'Dividend yield', 'Altman Z', 'Beneish M'];
const slot = m => [(m % 11 - 5) * 1.62, m < 11 ? 1.25 : -1.65], mg = assign(share(M22.map(() => 1)));
const merged = m => m === 4 || m === 6 ? 0 : m === 7 ? 3 : m;
const SIX = [0, 1, 2, 5, 3, 8], SIXN = ['Momentum', 'Sales growth', 'Cash conversion', 'Margin stability', 'Valuation', 'Low volatility'], VETO = [1, 0, 1, 0, 0, 1];
const REST = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
const sixAt = k => [(k - 2.5) * 2.75, .75], restAt = k => [(k - 6) * 1.36, -2.75];
const countIn = m => (m === 0 ? 3 : m === 3 ? 2 : 1);

// spread bars
const KN = ['Momentum', 'Sales growth', 'Cash conversion', 'Margin stability', 'Valuation', 'Low volatility', 'P/E', 'PEG', 'ROCE', 'FCF yield', 'Debt / equity', 'Promoter holding', 'Market cap', 'Piotroski', '3Y sales CAGR', 'ROE', 'Dividend yield', 'Altman Z', 'Beneish M'];
const kb = assign(share(D.K.map(k => Math.abs(k.s)))), kx = k => (k - 9) * .93, KSP = .145;
const barTop = (n, w, sp) => Math.ceil(n / (w * w)) * sp;
const TEXTBOOK = [13, 17, 18];

// tails: selectors first, then vetoes
const TO = [1, 3, 4, 0, 2, 5], tv = TO.flatMap(k => [D.K[k].b, D.K[k].t]), tb = assign(share(tv.map(Math.abs))), tx = j => (Math.floor(j / 2) - 2.5) * 2.75 + (j % 2 ? .5 : -.5) + (j > 5 ? .35 : -.35), TSP = .118;

// funnel trays, beads stay where they were removed
const TRAYS = [{ st: 0, y: 3.6, r: 2.2, n: 429 }, { st: 1, y: 2.3, r: 2.5, n: 570 }, { st: 2, y: 1.15, r: .95, n: 44 }, { st: 3, y: .3, r: .6, n: 7 }, { st: 4, y: -.95, r: 3.05, n: 922 }, { st: 5, y: -3.1, r: 1.25, n: 40 }];
const within = (() => { const c = {}, a = []; for (let i = 0; i < N; i++) { const s = Math.min(D.st[i], 5); a[i] = c[s] = (c[s] ?? -1) + 1; } return a; })();

// 40 columns by optimiser weight
const cw = D.H.map((h, i) => [h.cw, i]).sort((a, b) => b[0] - a[0]), cityA = assign(share(cw.map(x => x[0])));
// 60 random samples
const HB = (() => { const c = {}; return [...D.C].sort((a, b) => a - b).map(r => { const b = Math.floor(r / 2) * 2 + 1; c[b] = (c[b] ?? -1) + 1; return [HX(b), c[b], r]; }); })(), ha = assign(Array(60).fill(33));
// Akul: 40 ranked by confidence
const RK = D.H.map((h, i) => [h.s, i]).sort((a, b) => b[0] - a[0]), ra = assign(share(RK.map(() => 1))), rx = k => (k - 19.5) * .43, rz = k => -Math.pow((k - 19.5) / 19.5, 2) * 1.4;
// weights before and after
const FW = D.H.slice(0, 24).sort((a, b) => b.w - a.w), before = assign([...share([...FW.map(h => h.cw), 100 - FW.reduce((a, h) => a + h.cw, 0)])]), after = assign(share(FW.map(h => h.w))), fx = k => (k - 11.5) * .71, FSP = .137;
// ball clusters
function cluster(ws, total, s, seed) {
  const n = share(ws, total), R = n.map(k => ballR(k, s)), r = rng(seed), p = n.map((_, i) => { const y = 1 - 2 * ((i * .618) % 1), q = Math.sqrt(1 - y * y), a = i * GA; const d = .3 + i * .2; return [Math.cos(a) * d, Math.sin(a) * d, 0]; });
  for (let it = 0; it < 500; it++) { for (let a = 0; a < p.length; a++) { for (let k = 0; k < 3; k++) p[a][k] *= .985; for (let b = 0; b < a; b++) { const d = [0, 1, 2].map(k => p[a][k] - p[b][k]), L = Math.hypot(...d) || .01, m = R[a] + R[b] + s * 1.6 - L; if (m > 0) for (let k = 0; k < 3; k++) { p[a][k] += d[k] / L * m / 2; p[b][k] -= d[k] / L * m / 2; } } } }
  p.forEach((q, i) => { q[2] = R[i] * .4; }); return { n, R, p, a: assign(n) };
}
const fin = cluster(FW.map(h => h.w), N, .094, 3), c40 = cluster(cw.map(x => x[0]), N, .066, 4), c24 = cluster(FW.map(h => h.w), N, .066, 6);
const clust = (K, i, o, x, s, c, m) => { const g = K.a.g[i]; o.x = x + K.p[g][0]; o.y = K.p[g][1]; o.z = K.p[g][2]; ball(o, K.a.k[i], K.n[g], K.R[g]); o.s = s; o.c = c; o.m = m; };

const L = LIGHT, U = DARK, lcr = Math.log10(300);
const f = (id, step, bg, o) => ({ id, step, bg: BG[bg], theme: bg, dark: bg === 'uv', colors: bg === 'uv' ? U : L, ...o });
const scatterLabels = st => [[2, '₹100 Cr'], [3, '₹1,000 Cr'], ...(st ? [] : [[4, '₹10,000 Cr'], [5, '₹1 lakh Cr']])].map(([v, t]) => ({ p: [X(v), Y(2) - .35, 2.4], t, c: 'tick' }));
const metricLabels = (list, at, name) => list.map((m, k) => { const [x, y] = at(m, k); return { p: [x, y - .72, 0], t: name(m, k), c: 'mini' }; });

export const FRAMES = [
  // ---- Sumit
  f('cover', 0, 'stone', { form: (i, o) => rosette(i, o, L), cam: [-7, 4, 22], shift: .235, axis: 'z', spin: .07 }),
  f('cover', 1, 'stone', { form: (i, o) => rosette(i, o, L), cam: [6, 3.4, 20.5], at: [0, -.35, 0], shift: .235, axis: 'z', spin: .07, dur: 2.2 }),
  f('brief', 0, 'stone', { form: (i, o) => { grid(i, o); o.s = .055 + Math.max(0, D.lb[i] - 2) * .028; }, cam: [0, 6.2, 17], at: [0, 1.9, 0], ground: -1.1, dur: 2 }),
  f('team', 0, 'stone', {
    form: (i, o) => { const u = i < 24 ? .955 + i / 24 * .06 : Math.pow(perm[i] / N, 1.25) * .95, a = i * GA, r = i < 24 ? .13 : horn(u); o.x = -8 + 16 * u; o.y = r * Math.cos(a); o.z = r * Math.sin(a); o.s = .078; o.c = L.ink; if (i < 24) { o.c = L.gold; o.s = .12; o.m = .55; } },
    cam: [-1, 3, 23.6], at: [0, .55, 0], props: ['gates'], axis: 'x', spin: .12,
    labels: [['Aakarsh', 'Data audit'], ['Kashan', 'Metrics'], ['Nachiket', 'Signals'], ['Aaryan', 'Portfolio'], ['Akul', 'Review'], ['Sumit', 'Risk and submission']].map(([a, b], i) => ({ p: [GATES[i][0], 0, 0], t: `<b>${a}</b><i>${b}</i>`, c: 'gate' }))
  }),
  // ---- Aakarsh
  f('split', 0, 'lavender', (() => {
    const slab = (i, o, x) => { const p = perm[i], c = p % 46 - 22.5, r = Math.floor(p / 46) - 21.5, a = -.38, d = c * .106; o.x = x + d * Math.cos(a); o.z = -d * Math.sin(a); o.y = r * .106; o.s = .05; };
    return { form: (i, o) => { slab(i, o, -5.5); o.c = L.blue; }, twin: (i, o) => { slab(i, o, 0); o.c = L.ink; }, cam: [0, 1.4, 23], at: [0, .95, 0], ground: -2.6, props: ['hidden'], labels: [{ p: [-5.5, -2.95, 0], t: '<b>Period A</b><i>We learn here</i>', c: 'cap' }, { p: [0, -2.95, 0], t: '<b>Period B</b><i>We buy here</i>', c: 'cap' }, { p: [5.5, -2.95, 0], t: '<b>Hidden date</b><i>We are scored here</i>', c: 'cap' }, { p: [5.5, .1, 0], t: 'No data', c: 'ghost' }] };
  })()),
  ...[0, 1].map(st => f('trap', st, 'uv', {
    form: (i, o) => { if (D.la[i] == null) { o.s = 0; o.x = X(2); return; } o.x = X(D.la[i]); o.y = Y(D.lb[i]); o.z = (D.sec[i] / 21 - .5) * 3.8; o.s = .07; const lim = st ? 2 : lcr; if (D.la[i] < lim) { o.c = U.red; o.g = st ? .85 : .5; o.s = st ? .1 : .08; } else { o.c = U.ink; o.g = .12; } },
    cam: st ? [-1.5, 2.4, 21.5] : [-1.5, 2, 23], at: [0, -.55, 0], shift: st ? .36 : .215, props: ['floor'], dur: st ? 1.2 : 2.1,
    labels: [...scatterLabels(st), { p: [st ? -1.6 : .6, Y(2) - .85, 2.4], t: 'Company size at Period A', c: 'axis' }, { p: [st ? -2.2 : -.9, Y(st ? 5.2 : 5.55), 0], t: 'Up: larger at Period B', c: 'axis' }]
  })),
  f('floor', 0, 'lavender', {
    form: (i, o) => { const la = D.la[i], out = la == null || la < lcr; o.x = X(la ?? 2); o.z = (D.sec[i] / 21 - .5) * 3.8; o.y = out ? -4.3 + rnd[i] * .25 : Y(D.lb[i]); o.s = out ? .055 : .072; o.c = out ? L.pale : L.blue; },
    cam: [-3.4, 2.4, 23], at: [0, -.4, 0], shift: .215, ground: -4.45, props: ['gate'], labels: [{ p: [X(lcr), 4.25, 0], t: '₹300 Cr', c: 'big' }]
  }),
  // ---- Kashan
  ...[0, 1, 2].map(st => f('metrics', st, 'blue', {
    form: (i, o) => {
      let m = mg.g[i], k = mg.k[i], n = mg.n[m]; o.s = .083; const t = st ? merged(m) : m, mult = st ? countIn(t) : 1, part = m === 4 || m === 7 ? 1 : m === 6 ? 2 : 0; if (st) { k = k * mult + part; n *= mult; }
      if (st < 2) { [o.x, o.y] = slot(t); if (st && (t === 0 || t === 3)) o.c = L.blue; else if (!st && [0, 4, 6, 3, 7].includes(m)) o.c = L.blue; ball(o, k, n, ballR(n, o.s)); return; }
      const s = SIX.indexOf(t); if (s >= 0) { [o.x, o.y] = sixAt(s); o.s = .1; o.c = VETO[s] ? L.red : L.blue; ball(o, k, n, ballR(n, o.s)); } else { const r = REST.indexOf(t);[o.x, o.y] = restAt(r); o.s = .05; o.c = L.pale; ball(o, k, n, ballR(n, o.s)); }
    },
    cam: [0, 1.2, 23], at: [0, .85, 0], arc: .4, dur: 1.5,
    labels: st === 0 ? metricLabels(M22.map((_, i) => i), m => slot(m), m => M22[m]) : st === 1 ? metricLabels(M22.map((_, i) => i).filter(m => merged(m) === m), m => slot(m), m => m === 0 ? '<b>Momentum</b>' : m === 3 ? '<b>Valuation</b>' : M22[m])
      : [...SIXN.map((n, k) => ({ p: [sixAt(k)[0], sixAt(k)[1] - 1.05, 0], t: `<b>${n}</b><i>${VETO[k] ? 'Veto' : 'Selector'}</i>`, c: 'cap ' + (VETO[k] ? 'r' : 'b') })), ...REST.map((m, k) => ({ p: [restAt(k)[0], restAt(k)[1] - .42, 0], t: M22[m], c: 'mini dim' }))]
  })),
  ...[0, 1].map(st => f('spread', st, 'blue', {
    form: (i, o) => { const g = kb.g[i], v = D.K[g].s; o.x = kx(g); o.s = .071; stack(o, kb.k[i], 3, KSP, Math.sign(v)); const r = D.K[g].role; o.c = r === 'Veto' ? L.red : r ? L.blue : L.pale; if (st) { o.c = TEXTBOOK.includes(g) ? L.gold : mix(o.c, C(BG.blue), r ? .62 : .35); if (TEXTBOOK.includes(g)) o.m = .4; } },
    cam: [-1.5, 3.2, 24.5], at: [0, 1.55, 0], props: ['base'], dur: st ? .9 : 1.8,
    labels: D.K.flatMap((k, g) => { const h = barTop(kb.n[g], 3, KSP), up = k.s >= 0, hide = st && !TEXTBOOK.includes(g); return [{ p: [kx(g), up ? h + .22 : -h - .25, .3], t: fmt(k.s, 1), c: 'val' + (hide ? ' dim' : '') }, { p: [kx(g), up ? -.36 : .55, .4], t: KN[g], c: 'mini thin' + (hide ? ' dim' : '') }]; })
  })),
  // ---- Nachiket
  f('roles', 0, 'lime', {
    form: (i, o) => { const j = tb.g[i], v = tv[j], sel = j < 6, key = sel ? j % 2 === 1 : j % 2 === 0; o.x = tx(j); o.s = .059; stack(o, tb.k[i], 4, TSP, Math.sign(v)); o.c = key ? (sel ? L.blue : L.red) : L.pale; },
    cam: [-1, 2.8, 23.5], at: [0, 1.25, 0], props: ['base'],
    labels: [...tv.map((v, j) => { const h = barTop(tb.n[j], 4, TSP), key = (j < 6) === (j % 2 === 1); return { p: [tx(j), v > 0 ? h + .24 : -h - .27, .3], t: fmt(v, 1), c: 'val' + (key ? '' : ' dim') }; }), ...TO.map((k, q) => ({ p: [(tx(q * 2) + tx(q * 2 + 1)) / 2, -2.7, 0], t: `<b>${SIXN[k]}</b>`, c: 'cap ' + (q < 3 ? 'b' : 'r') }))]
  }),
  f('score', 0, 'lime', {
    form: (i, o) => { if (D.s[i] == null) { o.s = 0; return; } o.x = (D.g[i] / 100 - .5) * 5.4; o.y = (D.q[i] / 100 - .5) * 5.4; o.z = (D.v[i] / 100 - .5) * 5.4; const t = Math.max(0, (D.s[i] - 25) / 65); o.s = .06 + t * .03; o.c = mix(L.pale, L.blue, Math.min(1, t * t * 1.5)); if (i === D.ex) { o.c = L.gold; o.s = .2; o.m = .5; } },
    cam: [9, 6, 19], shift: .2, at: [0, -.1, 0], ground: -3.1, props: ['cube'], spin: .05,
    labels: [{ p: [0, -3, 2.7], t: 'Growth', c: 'axis' }, { p: [-2.7, 0, 2.7], t: 'Quality', c: 'axis' }, { p: [2.7, -3, 0], t: 'Value', c: 'axis' }, { p: [(D.g[D.ex] / 100 - .5) * 5.4, (D.q[D.ex] / 100 - .5) * 5.4 + .42, (D.v[D.ex] / 100 - .5) * 5.4], t: 'AM-1087', c: 'tag' }]
  }),
  ...[0, 1].map(st => f('flags', st, 'uv', {
    form: (i, o) => { grid(i, o); const k = D.fa[i]; if (k == null) { o.s = 0; return; } o.s = .1; o.c = U.ink; o.g = .1; if (k === 1) { o.c = mix(U.red, U.ink, st ? .8 : .45); o.g = st ? .1 : .22; } if (k >= 2) { o.c = U.red; o.g = .8; o.s = .13; if (st) o.y += k === 3 ? 2 : 1; } if (k === 3 && st) { o.s = .2; o.c = U.gold; } },
    cam: [0, 7.2, 18.5], at: [0, 2.35, 0], dur: st ? 1.5 : 2.1, arc: st ? 0 : .6
  })),
  // ---- Aaryan
  f('funnel', 0, 'mint', {
    form: (i, o) => { const s = Math.min(D.st[i], 5), t = TRAYS[s], k = within[i], r = (s === 5 ? .15 : .092) * Math.sqrt(k + .5), a = k * GA; o.x = r * Math.cos(a); o.z = r * Math.sin(a); o.y = t.y + (s === 5 ? .04 : 0); o.s = s === 5 ? .125 : .072; o.c = s === 5 ? L.gold : L.ink; o.m = s === 5 ? .55 : 0; },
    cam: [0, 5.4, 23.5], at: [0, .1, 0], shift: .055, ground: -3.6, props: ['trays'],
    labels: [[3.6, '1,583', 'worth ₹300 Cr or more'], [2.3, '1,013', 'complete scores, at most one flag'], [1.15, '969', 'trade ₹0.25 Cr or more a day'], [.3, '962', 'priced at ₹25,000 or less'], [-3.1, '40', 'best scores with beta 1 in reach']].map(([y, n, t]) => ({ p: [3.2, y, 0], t: `<b>${n}</b><i>${t}</i>`, c: 'row' }))
  }),
  f('beta', 0, 'mint', {
    form: (i, o) => { if (D.st[i] < 4) { o.s = 0; o.x = 0; o.y = -3; return; } const ours = D.st[i] >= 5, nv = D.nv[i]; o.x = BX(D.b[i]); o.y = BY(D.s[i]); o.z = (D.sec[i] / 21 - .5) * 3.6; o.s = ours || nv ? .125 : .058; o.c = ours && nv ? L.gold : ours ? L.blue : nv ? L.red : L.pale; if (ours && nv) o.m = .5; },
    cam: [-3.2, 1.4, 23], at: [.2, 0, 0], shift: .19, props: ['beta'],
    labels: [{ p: [BX(1), 4.05, 0], t: 'Beta 1', c: 'big' }, { p: [BX(.2), -4.2, 0], t: 'Calmer than the market', c: 'axis' }, { p: [BX(2.3), -4.2, 0], t: 'Swings more', c: 'axis' }]
  }),
  f('optimise', 0, 'mint', {
    form: (i, o) => { const g = cityA.g[i]; o.x = (g % 8 - 3.5) * 1.02; o.z = (Math.floor(g / 8) - 2) * 1.02; o.y = -2.2; o.s = .077; stack(o, cityA.k[i], 2, .152); o.c = L.gold; o.m = .5; },
    cam: [-10, 8.5, 19], at: [0, -.7, 0], shift: .2, ground: -2.2
  }),
  f('history', 0, 'mint', {
    form: (i, o) => { const g = ha.g[i]; if (g < 0) { o.s = 0; o.y = -2.7; return; } const [x, k, r] = HB[g]; o.x = x; o.y = -2.45 + k * .5; o.s = .055; o.c = r < 0 ? L.red : L.blue; ball(o, ha.k[i], 33, .19); },
    cam: [-1, 1.4, 21], at: [0, -.3, 0], shift: .205, props: ['axis'],
    labels: [...[-4, 0, 6, 12, 18].map(v => ({ p: [HX(v), -3.05, 0], t: v === 0 ? '0%' : fmt(v, 0) + '%', c: 'tick' })), { p: [HX(7), -3.6, 0], t: 'Return of each random sample, Period A to B', c: 'axis' }]
  }),
  // ---- Akul
  ...[0, 1].map(st => f('shortlist', st, 'rose', {
    form: (i, o) => { const g = ra.g[i], out = g > 23; o.x = rx(g); o.z = rz(g); o.y = RY(RK[g][0]) + (st && out ? -1.1 : 0); o.s = st && out ? .042 : .058; o.c = out && st ? L.pale : out ? L.ink : st ? L.gold : L.ink; if (!out && st) o.m = .5; ball(o, ra.k[i], ra.n[g], ballR(ra.n[g], o.s)); },
    cam: [-2, 2.2, 23], at: [0, .55, 0], dur: 1.4, props: ['cut'], arc: st ? .2 : .6,
    labels: [{ p: [rx(0), RY(RK[0][0]) + .5, rz(0)], t: '94.7', c: 'val' }, { p: [rx(39), RY(RK[39][0]) - .45 - (st ? 1.1 : 0), rz(39)], t: '65.6', c: 'val' }, { p: [rx(35), RY(80) + .28, 0], t: 'Confidence 80', c: 'axis' }]
  })),
  ...[0, 1].map(st => f('reweight', st, 'rose', {
    form: (i, o) => { const A = st ? after : before, g = A.g[i]; o.s = .068; if (g === 24) { o.x = 5; o.y = 2.4; ball(o, A.k[i], A.n[24], ballR(A.n[24], .075)); o.s = .075; o.c = L.ink; return; } o.x = fx(g); o.y = -3; stack(o, A.k[i], 3, FSP); o.c = L.gold; o.m = .5; },
    cam: [-2, 2.2, 23], at: [0, .55, 0], ground: -3, dur: 2, arc: 1,
    labels: [...FW.map((h, k) => ({ p: [fx(k), -3 + barTop((st ? after : before).n[k], 3, FSP) + .22, 0], t: (st ? h.w : h.cw).toFixed(1), c: 'val' })), ...FW.slice(0, 6).map((h, k) => ({ p: [fx(k), -3.3, .4], t: h.id.slice(3), c: 'tick' })), { p: [fx(14.5), -3.3, .4], t: '18 smaller positions', c: 'tick' }, ...(st ? [] : [{ p: [5, .75, 0], t: '<b>62%</b><i>freed by the 16 cuts</i>', c: 'cap' }])]
  })),
  // ---- Sumit
  f('final', 0, 'stone', {
    form: (i, o) => clust(fin, i, o, 0, .094, L.gold, .5), cam: [-3, 1.6, 17], shift: .21, ground: -3.5,
    labels: FW.slice(0, 6).map((h, k) => ({ p: [fin.p[k][0] * 1.0, fin.p[k][1] + .12, fin.p[k][2] + fin.R[k] + .1], t: h.id, c: 'tag' }))
  }),
  f('tradeoff', 0, 'stone', {
    form: (i, o) => clust(c40, i, o, -6.3, .066, L.ink, 0), twin: (i, o) => clust(c24, i, o, 6.5, .066, L.gold, .5), cam: [0, 1.5, 23], at: [0, .5, 0], ground: -2.9,
    labels: [{ p: [-6.2, -3.1, 1], t: '<b>40-stock candidate</b>', c: 'cap' }, { p: [6.5, -3.1, 1], t: '<b>Final 24</b>', c: 'cap' }]
  }),
  f('ai', 0, 'stone', {
    form: (i, o) => { const s = i % 2, u = Math.floor(i / 2) / (N / 2), a = u * TAU * 2.6 + s * Math.PI, w = i * GA, R = 1.15; o.x = (u - .5) * 23; o.y = R * Math.cos(a) + .23 * Math.cos(w); o.z = R * Math.sin(a) + .23 * Math.sin(w); o.s = .085; o.c = s ? L.gold : L.blue; o.m = s ? .5 : 0; },
    cam: [0, 3.4, 22], at: [0, 2.45, 0], axis: 'x', spin: .16
  }),
  f('claims', 0, 'uv', {
    form: (i, o) => { grid(i, o); o.s = .07; o.c = U.ink; o.g = .1; if (i < 24) { o.y += .9 + rnd[i] * .5; o.s = .2; o.c = U.gold; o.g = .6; } }, cam: [0, 6.6, 18], at: [0, 3.1, 0], dur: 2
  }),
  f('end', 0, 'stone', { form: (i, o) => rosette(i, o, L), cam: [-6, 3.4, 20.5], at: [0, -.35, 0], shift: .235, axis: 'z', spin: .07, dur: 2.2 }),
  f('b1', 0, 'stone', { form: (i, o) => { grid(i, o); o.y -= 6; o.s = 0; }, cam: [0, 4, 22] }),
  f('b2', 0, 'stone', { form: (i, o) => { grid(i, o); o.y -= 6; o.s = 0; }, cam: [0, 4, 22] })
];
