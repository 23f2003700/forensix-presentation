import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const N = 2012, MAX = N * 2; // second half = twins, used when a company must appear twice
const FOV = 26, ASPECT = 16 / 9;
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;
export const rng = s => () => ((s = Math.imul(s ^ (s >>> 15), s | 1), s ^= s + Math.imul(s ^ (s >>> 7), s | 61)), ((s ^ (s >>> 14)) >>> 0) / 4294967296);

export class Stage {
  constructor(canvas, labelBox) {
    this.box = labelBox;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const s = this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    s.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
    s.fog = new THREE.Fog(0xffffff, 26, 60);
    this.cam = new THREE.PerspectiveCamera(FOV, ASPECT, .5, 120);
    this.at = new THREE.Vector3();
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8f95ad, .55); s.add(this.hemi);
    const k = this.key = new THREE.DirectionalLight(0xffffff, 2.1); k.position.set(-7, 14, 11); k.castShadow = true;
    k.shadow.mapSize.set(2048, 2048); k.shadow.radius = 5; k.shadow.bias = -.0006; k.shadow.normalBias = .03;
    Object.assign(k.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 45 }); s.add(k);
    this.world = new THREE.Group(); s.add(this.world);

    const g = new THREE.SphereGeometry(1, 16, 11);
    this.fx = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2); g.setAttribute('aFx', this.fx);
    const m = new THREE.MeshStandardMaterial({ roughness: .34, metalness: 0, envMapIntensity: .5 });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFx; varying vec2 vFx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx=aFx;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFx;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=vFx.y; roughnessFactor=mix(roughnessFactor,.26,vFx.y);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vFx.x;');
    };
    const b = this.beads = new THREE.InstancedMesh(g, m, MAX);
    b.castShadow = b.receiveShadow = true; b.frustumCulled = false;
    b.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    this.world.add(b);

    // soft halos for the UV scenes
    const hg = this.hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
    hg.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(MAX * 4), 4));
    this.hm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 900 } },
      vertexShader: 'attribute vec4 aC; varying vec4 vC; uniform float uH; void main(){ vC=aC; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=aC.a>0.01?uH*(1.1+aC.a*1.5)/-p.z:0.; }',
      fragmentShader: 'varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),2.1); gl_FragColor=vec4(vC.rgb,a*vC.a*1.5); }'
    });
    this.halo = new THREE.Points(hg, this.hm); this.halo.frustumCulled = false; this.halo.visible = false; this.world.add(this.halo);

    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ opacity: 0, color: 0x1a2036 }));
    this.ground.rotation.x = -Math.PI / 2; this.ground.receiveShadow = true; s.add(this.ground);

    this.props = {};
    const F = 9; // x y z scale r g b glow metal
    this.F = F; this.from = new Float32Array(MAX * F); this.cur = new Float32Array(MAX * F); this.to = new Float32Array(MAX * F);
    this.delay = new Float32Array(MAX); this.sw = new Float32Array(MAX);
    const R = rng(11); for (let i = 0; i < MAX; i++) { this.delay[i] = R(); this.sw[i] = R() * 2 - 1; }
    this.v = { cam: [0, 0, 24], at: [0, 0, 0], shift: 0, gy: -4, go: 0, dark: 0, rot: 0 };
    this.v0 = structuredClone(this.v); this.v1 = structuredClone(this.v);
    this.fog0 = new THREE.Color(); this.fog1 = new THREE.Color('#E3E4E0'); this.t = 1; this.dur = 1; this.spin = 0; this.axis = 'y'; this.labels = [];
    this.scale = 1; this.ft = []; this.first = true;
    addEventListener('resize', () => this.resize()); this.resize();
    this.last = performance.now(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
  }
  prop(name, obj) { obj.traverse(o => { if (o.material) { o.material.transparent = true; o.userData.op = o.material.opacity; o.material.opacity = 0; } }); obj.visible = false; obj.userData.o = 0; this.props[name] = obj; this.world.add(obj); }

  go(f, { instant = false, back = false } = {}) {
    this.from.set(this.cur);
    const o = { x: 0, y: 0, z: 0, s: .07, c: null, g: 0, m: 0 }, F = this.F, col = f.colors;
    for (let i = 0; i < MAX; i++) {
      o.x = o.y = o.z = o.g = o.m = 0; o.s = .07; o.c = col.ink;
      if (i < N) f.form(i, o); else if (f.twin) f.twin(i - N, o); else { // twins rest hidden inside their original
        const j = (i - N) * F; for (let k = 0; k < F; k++) this.to[i * F + k] = this.to[j + k]; this.to[i * F + 3] = 0; continue;
      }
      const j = i * F, c = o.c; this.to[j] = o.x; this.to[j + 1] = o.y; this.to[j + 2] = o.z; this.to[j + 3] = o.s;
      this.to[j + 4] = c.r; this.to[j + 5] = c.g; this.to[j + 6] = c.b; this.to[j + 7] = o.g; this.to[j + 8] = o.m;
    }
    this.v.rot = Math.atan2(Math.sin(this.v.rot), Math.cos(this.v.rot));
    this.v0 = structuredClone(this.v);
    this.v1 = { cam: f.cam, at: f.at || [0, 0, 0], shift: f.shift || 0, gy: f.ground ?? this.v.gy, go: f.ground == null ? 0 : f.dark ? 0 : .2, dark: f.dark ? 1 : 0, rot: 0 };
    this.fog0.copy(this.scene.fog.color); this.fog1.set(f.bg);
    this.axis = f.axis || 'y'; this.spin = f.spin || 0; this.on = new Set(f.props || []);
    this.dur = instant || this.first ? .001 : (back ? .7 : 1) * (f.dur || 1.7); this.first = false;
    this.arc = f.arc ?? .6; this.t = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; if (this.calm) this.dur = .001;
    for (const n in this.props) this.props[n].userData.o0 = this.props[n].userData.o;
    // labels
    const old = this.labels; old.forEach(l => { l.el.classList.remove('in'); setTimeout(() => l.el.remove(), 300); });
    this.labels = (f.labels || []).map((l, i) => {
      const el = document.createElement('div'); el.className = 'lb ' + (l.c || ''); el.innerHTML = '<span>' + l.t + '</span>'; this.box.append(el);
      return { el, p: new THREE.Vector3(...l.p), d: (l.d ?? .45) + i * .012 };
    });
    this.wake();
  }
  wake() { this.idle = false; }
  resize() {
    const w = this.w = innerWidth, h = this.h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio, 2) * this.scale); this.r.setSize(w, h, false);
    this.sw_ = Math.min(w, h * ASPECT); this.cam.aspect = w / h;
    this.cam.fov = w / h >= ASPECT ? FOV : 2 * Math.atan(Math.tan(FOV * Math.PI / 360) * ASPECT / (w / h)) * 180 / Math.PI;
    this.hm.uniforms.uH.value = this.r.domElement.height * 1.05; this.wake();
  }
  step(dt) {
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.dur); const F = this.F, D = .42, T = this.t * (1 + D), { from, to, cur } = this;
      for (let i = 0; i < MAX; i++) {
        const u = ease(Math.max(0, Math.min(1, T - this.delay[i] * D))), j = i * F;
        for (let k = 0; k < F; k++) cur[j + k] = from[j + k] + (to[j + k] - from[j + k]) * u;
        if (u > 0 && u < 1) {
          const dx = to[j] - from[j], dy = to[j + 1] - from[j + 1], dz = to[j + 2] - from[j + 2], L = Math.min(5, Math.hypot(dx, dy, dz)), a = Math.sin(u * Math.PI) * L * .16 * this.arc;
          cur[j + 1] += a * (.7 + .5 * this.sw[i]); cur[j + 2] += a * this.sw[i] * 1.3; cur[j] += a * .5 * this.sw[(i + 997) % MAX];
        }
      }
      const e = ease(this.t), a = this.v0, b = this.v1, v = this.v;
      for (let k = 0; k < 3; k++) { v.cam[k] = lerp(a.cam[k], b.cam[k], e); v.at[k] = lerp(a.at[k], b.at[k], e); }
      for (const k of ['shift', 'gy', 'go', 'dark']) v[k] = lerp(a[k], b[k], e);
      v.rot = lerp(a.rot, 0, e);
      this.scene.fog.color.copy(this.fog0).lerp(this.fog1, e);
      for (const n in this.props) { const p = this.props[n], q = lerp(p.userData.o0 || 0, this.on.has(n) ? 1 : 0, e); p.userData.o = q; p.visible = q > .005; p.traverse(o => { if (o.material) o.material.opacity = o.userData.op * q; }); }
      this.upload();
    } else if (this.spin && !this.calm) this.v.rot += this.spin * dt;
    const v = this.v; this.world.rotation.set(0, 0, 0); this.world.rotation[this.axis] = v.rot;
    this.ground.position.y = v.gy; this.ground.material.opacity = v.go; this.ground.visible = v.go > .004;
    this.key.intensity = lerp(2.1, .55, v.dark); this.hemi.intensity = lerp(.55, .45, v.dark); this.scene.environmentIntensity = lerp(1, .32, v.dark);
    this.key.color.setRGB(lerp(1, .55, v.dark), lerp(1, .5, v.dark), 1);
    this.cam.position.set(...v.cam); this.at.set(...v.at); this.cam.lookAt(this.at);
    this.cam.setViewOffset(this.w, this.h, -v.shift * this.sw_, 0, this.w, this.h); this.cam.updateMatrixWorld();
  }
  upload() {
    const F = this.F, c = this.cur, M = this.beads.instanceMatrix.array, C = this.beads.instanceColor.array, X = this.fx.array, P = this.hg.attributes.position.array, A = this.hg.attributes.aC.array;
    let glow = 0, n = N;
    for (let i = 0; i < MAX; i++) {
      const j = i * F, m = i * 16, s = c[j + 3]; M[m] = M[m + 5] = M[m + 10] = s; M[m + 15] = 1; M[m + 12] = c[j]; M[m + 13] = c[j + 1]; M[m + 14] = c[j + 2];
      C[i * 3] = c[j + 4]; C[i * 3 + 1] = c[j + 5]; C[i * 3 + 2] = c[j + 6]; X[i * 2] = c[j + 7]; X[i * 2 + 1] = c[j + 8];
      P[i * 3] = c[j]; P[i * 3 + 1] = c[j + 1]; P[i * 3 + 2] = c[j + 2]; A[i * 4] = c[j + 4]; A[i * 4 + 1] = c[j + 5]; A[i * 4 + 2] = c[j + 6]; A[i * 4 + 3] = s > .01 ? c[j + 7] * .55 * this.v.dark : 0; glow += A[i * 4 + 3];
      if (i >= N && s > .0005) n = MAX;
    }
    this.beads.count = n; this.beads.instanceMatrix.needsUpdate = this.beads.instanceColor.needsUpdate = this.fx.needsUpdate = true;
    this.halo.visible = glow > .5; if (this.halo.visible) this.hg.attributes.position.needsUpdate = this.hg.attributes.aC.needsUpdate = true;
  }
  project() {
    this.world.updateMatrixWorld(); const q = new THREE.Vector3();
    for (const l of this.labels) {
      q.copy(l.p).applyMatrix4(this.world.matrixWorld).project(this.cam);
      l.el.style.transform = `translate(${((q.x + 1) / 2 * this.w).toFixed(1)}px,${((1 - q.y) / 2 * this.h).toFixed(1)}px)`;
      if (this.t >= Math.min(.98, l.d)) l.el.classList.add('in');
    }
  }
  loop(now) {
    requestAnimationFrame(this.loop); const raw = now - this.last; this.last = now; if (this.idle) return;
    const moving = this.t < 1 || (this.spin && !this.calm);
    this.step(Math.min(raw / 1000, .05)); this.project(); this.r.render(this.scene, this.cam);
    if (!moving) { this.idle = true; return; }
    // keep motion smooth on weaker laptops: lower the render resolution when frames run long
    if (raw < 250) { this.ft.push(raw); if (this.ft.length > 40) { const a = this.ft.sort((x, y) => x - y)[20]; this.ft = []; if (a > 24 && this.scale > .55) { this.scale *= .82; this.resize(); } } }
  }
}
