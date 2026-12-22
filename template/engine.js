import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const W = 1080, H = 1920, FPS = 30;
await document.fonts.load('900 40px Heebo', 'אבג 2K');
await document.fonts.load('700 40px Heebo', 'אבג 2K');
await document.fonts.ready;
const TL = await (await fetch('timeline.json')).json();
const CFG = { channel: 'MY CHANNEL', handle: '@mychannel', sign: '2K CLUB', banner: 'מסיבה!', goal: 2000, ...(await (await fetch('script.json')).json()).config };
const TOTAL = TL.total;
const L = {}; TL.lines.forEach(l => (L[l.id] = l));
const ws = (id, i) => L[id].words[Math.min(i, L[id].words.length - 1)].s;
window.TOTAL = TOTAL; window.FPS = FPS;

// ---------- utils
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, x) => a + (b - a) * x;
const eOut = x => 1 - Math.pow(1 - clamp(x), 3);
const eIO = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eBack = x => { x = clamp(x); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const nz = (t, s) => Math.sin(t * 1.3 + s) * .5 + Math.sin(t * 2.7 + s * 2.1) * .3 + Math.sin(t * 4.3 + s * .7) * .2;
function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rng(1337);
const fmt = n => n.toLocaleString('en-US');

// ---------- renderer
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 600);
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.6, 0.5, 1.35);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------- materials / helpers
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, metalness: 0, ...o });
const glow = (c, s = 2) => { const m = new THREE.MeshBasicMaterial({ color: c, toneMapped: false }); m.color.multiplyScalar(s); return m; };
function mesh(geo, mat, x = 0, y = 0, z = 0, parent, sh = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = sh; m.receiveShadow = true; if (parent) parent.add(m); return m;
}
const rb = (w, h, d, r = .06) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001));
const bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function cTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.canvas = c; return t;
}
function gradTex(stops, stars = 0) {
  return cTex(512, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([p, c]) => gr.addColorStop(p, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(7); for (let i = 0; i < stars; i++) { const y = r() * h * .55; g.fillStyle = `rgba(255,255,255,${.3 + r() * .7 * (1 - y / h)})`; const s = r() < .1 ? 2.2 : 1.2; g.beginPath(); g.arc(r() * w, y, s, 0, 7); g.fill(); }
  });
}
function rope(a, b, sag, mat, parent) {
  const mid = a.clone().lerp(b, .5); mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
  return mesh(new THREE.TubeGeometry(curve, 20, .045, 8), mat, 0, 0, 0, parent);
}

const SET = {}, BG = {}, FOG = {}, ENVI = {};
function newSet(name, bg, fog, envI) { const g = new THREE.Group(); g.visible = false; scene.add(g); SET[name] = g; BG[name] = bg; FOG[name] = fog; ENVI[name] = envI; return g; }
function dirLight(g, col, int, pos, tgt, size = 22) {
  const d = new THREE.DirectionalLight(col, int); d.position.copy(pos); d.target.position.copy(tgt); g.add(d, d.target);
  d.castShadow = true; d.shadow.mapSize.set(2048, 2048); const c = d.shadow.camera; c.left = c.bottom = -size; c.right = c.top = size; c.near = 1; c.far = 120;
  d.shadow.bias = -0.0004; d.shadow.normalBias = .03; return d;
}
const pl = (g, col, int, dist, x, y, z) => { const p = new THREE.PointLight(col, int, dist, 1.6); p.position.set(x, y, z); g.add(p); return p; };

// ---------- textures
const tileTex = cTex(256, 256, (g) => { g.fillStyle = '#8a86a2'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#6c6884'; g.lineWidth = 6;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(256, i * 64); g.stroke(); }
  const r = rng(3); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${r() * .08})`; g.fillRect(r() * 256, r() * 256, 2, 2); } });
tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
const woodTex = cTex(512, 512, (g) => { const r = rng(11); for (let i = 0; i < 8; i++) { const b = 120 + r() * 40; g.fillStyle = `rgb(${b + 40},${b - 10},${b - 60})`; g.fillRect(0, i * 64, 512, 64);
  for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(80,40,10,${r() * .15})`; g.lineWidth = 1 + r() * 2; g.beginPath(); const y = i * 64 + r() * 64; g.moveTo(0, y); g.bezierCurveTo(170, y + r() * 6 - 3, 340, y + r() * 6 - 3, 512, y); g.stroke(); }
  g.fillStyle = 'rgba(60,30,10,.55)'; g.fillRect(0, i * 64, 512, 3); g.fillRect(((i * 197) % 512), i * 64, 3, 64); } });
woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;

// ======================= CITY =======================
const FZ = -6.5; // club front
const city = newSet('city', gradTex([[0, '#070720'], [.45, '#1d1757'], [.75, '#47307f'], [1, '#6a3f8f']], 260), new THREE.Fog('#2a2060', 35, 120), .25);
{
  const g = city;
  const hemi = new THREE.HemisphereLight('#7f82ff', '#1c1236', 1.25); g.add(hemi);
  dirLight(g, '#a9b6ff', 1.6, V(-18, 26, 20), V(0, 0, -3), 26);
  mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), M('#24502f'), 0, -.01, 0, g, false);
  tileTex.repeat.set(40, 2.5);
  const sw = mesh(bx(160, .12, 7.4), M('#ffffff', { map: tileTex, roughness: .85 }), 0, .06, -2.8, g);
  mesh(bx(160, .2, .35), M('#a6a3b8'), 0, .1, .7, g);
  mesh(bx(160, .05, 9.4), M('#2a2935', { roughness: .55 }), 0, .025, 5.4, g);
  const dash = M('#f2c230', { emissive: '#f2c230', emissiveIntensity: .15 });
  for (let x = -70; x < 70; x += 4) mesh(bx(2, .02, .18), dash, x, .055, 5.4, g, false);
  for (const z of [1.2, 9.6]) mesh(bx(160, .02, .14), M('#dddde8'), 0, .055, z, g, false);
  for (let x = -14.4; x <= -9.6; x += 1.1) mesh(bx(.55, .02, 7.4), M('#ecebf3'), x, .056, 5.4, g, false);
  mesh(bx(160, .12, 4), M('#ffffff', { map: tileTex, roughness: .85 }), 0, .06, 12.1, g);
  mesh(bx(160, .2, .35), M('#a6a3b8'), 0, .1, 10.1, g);

  // ---- club
  const club = new THREE.Group(); g.add(club);
  mesh(rb(8.4, 7.4, 5, .08), M('#1c1338', { roughness: .75 }), 0, 3.7, FZ - 2.5, club);
  mesh(rb(8.8, .35, 5.4, .05), M('#120c24'), 0, 7.45, FZ - 2.5, club);
  const neonP = glow('#ff3fd0', 3.2);
  mesh(bx(8.5, .2, .2), neonP, 0, 7.05, FZ + .12, club, false);
  mesh(bx(8.5, .14, .14), neonP, 0, 3.55, FZ + .1, club, false);
  for (const s of [-1, 1]) mesh(bx(.16, 7, .16), glow('#9b5bff', 2.6), s * 4.25, 3.6, FZ + .1, club, false);
  const signTex = cTex(1024, 320, (c, w, h) => {
    c.font = '900 190px Heebo'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = '#ff2ad4'; c.shadowBlur = 40; c.fillStyle = '#ff4fd8'; c.fillText(CFG.sign, w / 2, 130); c.shadowBlur = 8; c.fillStyle = '#ff9be9'; c.fillText(CFG.sign, w / 2, 130);
    c.font = '900 70px Heebo'; c.fillStyle = '#ffd21f'; c.shadowColor = '#ffb000'; c.shadowBlur = 20; c.fillText('★  ★  ★', w / 2, 262);
  });
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, transparent: true, toneMapped: false }); signMat.color.setScalar(2.2);
  const sign = mesh(new THREE.PlaneGeometry(7, 2.19), signMat, 0, 5.3, FZ + .05, club, false); city.userData.signMat = signMat;
  mesh(rb(2.3, 3.2, .3, .05), M('#e2a448', { metalness: .7, roughness: .3 }), 0, 1.6, FZ + .05, club);
  const doorTex = cTex(64, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ff8af2'); gr.addColorStop(1, '#8a2bff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const doorM = new THREE.MeshBasicMaterial({ map: doorTex, toneMapped: false }); doorM.color.setScalar(1.6);
  city.userData.door = mesh(new THREE.PlaneGeometry(1.8, 2.8), doorM, 0, 1.52, FZ + .21, club, false);
  { const gm = new THREE.MeshBasicMaterial({ color: '#ffe8ff', toneMapped: false }); city.userData.doorGlow = mesh(new THREE.PlaneGeometry(1.8, 2.8), gm, 0, 1.52, FZ + .205, club, false); city.userData.doorGlow.visible = false; }
  pl(g, '#c64bff', 22, 14, 0, 2.2, FZ + 1.6);
  pl(g, '#ff4fc8', 25, 16, 0, 5.4, FZ + 2.4);
  mesh(bx(1.9, .04, 5.5), M('#c9112a', { roughness: .95 }), 0, .14, FZ + 2.75, g);
  const gold = M('#f0b43c', { metalness: .85, roughness: .28 }), velvet = M('#c0102a', { roughness: .8 });
  const posts = [];
  for (const s of [-1, 1]) for (const dz of [1, 2.75, 4.5]) {
    const x = s * 1.35, z = FZ + dz;
    mesh(new THREE.CylinderGeometry(.27, .3, .07, 24), gold, x, .155, z, g);
    mesh(new THREE.CylinderGeometry(.075, .075, 1.0, 16), gold, x, .65, z, g);
    mesh(new THREE.SphereGeometry(.14, 20, 14), gold, x, 1.2, z, g);
    posts.push(V(x, 1.05, z));
  }
  rope(posts[0], posts[1], .28, velvet, g); rope(posts[1], posts[2], .28, velvet, g);
  rope(posts[3], posts[4], .28, velvet, g); rope(posts[4], posts[5], .28, velvet, g);

  // ---- houses
  const win = glow('#ffcf7a', 1.25);
  function house(x, zc, w, col, roof, rot = 0, awning) {
    const h = new THREE.Group(); h.position.set(x, 0, zc); h.rotation.y = rot; g.add(h);
    mesh(bx(w, 4.4, 6), M(col, { roughness: .8 }), 0, 2.2, 0, h);
    const sh = new THREE.Shape(); sh.moveTo(-w / 2 - .4, 0); sh.lineTo(w / 2 + .4, 0); sh.lineTo(0, 1.9); sh.lineTo(-w / 2 - .4, 0);
    const rg = new THREE.ExtrudeGeometry(sh, { depth: 6.6, bevelEnabled: false }); rg.translate(0, 0, -3.3);
    mesh(rg, M(roof, { roughness: .6 }), 0, 4.4, 0, h);
    mesh(bx(w + .1, .18, 6.1), M('#f4efe6'), 0, 4.35, 0, h);
    mesh(bx(w + .1, .18, 6.1), M('#f4efe6'), 0, 2.25, 0, h);
    mesh(rb(1.1, 2.0, .15, .04), M('#5a3524'), -w / 4, 1.0, 3.03, h);
    for (const [wx, wy] of [[w / 4, 1.3], [-w / 4, 3.3], [w / 4, 3.3]]) {
      mesh(bx(1.25, 1.05, .12), M('#f4efe6'), wx, wy, 3.02, h);
      mesh(new THREE.PlaneGeometry(1.0, .82), win, wx, wy, 3.09, h, false);
    }
    if (awning) {
      const at = cTex(256, 64, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : awning; c.fillRect(i * 32, 0, 32, 64); } });
      const a = mesh(new THREE.PlaneGeometry(w * .8, 1.0), M('#fff', { map: at, side: THREE.DoubleSide }), 0, 2.5, 3.45, h); a.rotation.x = -1.0;
    }
  }
  const row = [[-10.5, '#ec8a4f', '#d9532f', '#e33a3a'], [-17.5, '#3fb7a5', '#2c6f8f'], [-24.5, '#f2e7d6', '#c9473a', '#2b8cd9'], [10.5, '#e8c35a', '#c0392b', '#e33a3a'], [17.5, '#5f8fd9', '#2b4a8a'], [24.5, '#e07b8f', '#8a3a6a', '#3aa06a']];
  row.forEach(([x, c, r, a]) => house(x, FZ - 3, 6.2, c, r, 0, a));
  [[-18, '#7ec0e8', '#3b6fa8'], [-10, '#f0a35a', '#b8452f', '#3aa06a'], [-2, '#e6e0cf', '#5a7a3a'], [6, '#d86a6a', '#7a2f3a', '#ffcc33'], [14, '#9a7ad8', '#4a3a8a'], [22, '#7ad8a0', '#2f7a5a']].forEach(([x, c, r, a]) => house(x, 17.2, 6.4, c, r, Math.PI, a));

  // ---- lamps
  const pole = M('#1d1c2a', { metalness: .6, roughness: .4 });
  const bulb = glow('#fff1c4', 3.5);
  function lamp(x, z, light) {
    mesh(new THREE.CylinderGeometry(.08, .12, 4.2, 12), pole, x, 2.1, z, g);
    mesh(new THREE.CylinderGeometry(.2, .32, .35, 12, 1, true), pole, x, 4.2, z, g);
    mesh(new THREE.SphereGeometry(.2, 16, 12), bulb, x, 4.0, z, g, false);
    if (light) pl(g, '#ffc98a', 32, 13, x, 3.8, z);
  }
  lamp(7, .3, true); lamp(-7, .3, true); lamp(15, .3, true); lamp(-15, .3, false); lamp(-23, .3, false); lamp(23, .3, false);
  const fest = [-20, -12, -4, 4, 12, 20];
  fest.forEach(x => lamp(x, 12.6, false));
  const cols = ['#ff4f6a', '#ffd23f', '#3fe0ff', '#7cff6a', '#ff7af2'];
  for (let i = 0; i < fest.length - 1; i++) {
    for (let k = 1; k < 12; k++) {
      const u = k / 12, x = lerp(fest[i], fest[i + 1], u), y = 3.9 - Math.sin(u * Math.PI) * .7;
      mesh(new THREE.SphereGeometry(.09, 10, 8), glow(cols[(i * 11 + k) % 5], 3), x, y, 12.6, g, false);
    }
  }
  // trees
  const leaf = M('#3d9a4a', { flatShading: true, roughness: .8 }), trunk = M('#6a4428');
  function tree(x, z, s = 1) {
    mesh(new THREE.CylinderGeometry(.14 * s, .2 * s, 1.6 * s, 8), trunk, x, .8 * s, z, g);
    mesh(new THREE.IcosahedronGeometry(1.15 * s, 1), leaf, x, 2.2 * s, z, g);
  }
  [-26, -14, -6.2, 2, 9.8, 19, 27].forEach((x, i) => tree(x + .8, 13.4, .9 + (i % 3) * .12));
  tree(-13.9, -4.8, .85); tree(13.9, -4.8, .85); tree(-21, -4.8, .8); tree(21, -4.8, .8);

  // cars
  function car(col) {
    const c = new THREE.Group(); g.add(c);
    mesh(rb(3.8, .8, 1.8, .25), M(col, { metalness: .4, roughness: .35 }), 0, .62, 0, c);
    mesh(rb(2.1, .7, 1.6, .2), M('#1c2236', { metalness: .3, roughness: .2 }), -.2, 1.3, 0, c);
    for (const [x, z] of [[1.2, .9], [-1.2, .9], [1.2, -.9], [-1.2, -.9]]) { const w = mesh(new THREE.CylinderGeometry(.36, .36, .26, 18), M('#111'), x, .36, z, c); w.rotation.x = Math.PI / 2; }
    for (const z of [.6, -.6]) mesh(bx(.08, .18, .35), glow('#fff7d0', 4), 1.92, .72, z, c, false);
    for (const z of [.6, -.6]) mesh(bx(.08, .16, .35), glow('#ff2020', 3), -1.92, .72, z, c, false);
    return c;
  }
  city.userData.cars = [car('#e8413a'), car('#3a8ff0'), car('#f2c230')];
  // rain
  const N = 1400, rp = new Float32Array(N * 6); const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#b8c6ff', transparent: true, opacity: .45 }));
  rain.frustumCulled = false; rain.visible = false; g.add(rain); city.userData.rain = rain;
  const rr = rng(99); city.userData.rainSeed = Array.from({ length: N }, () => [rr() * 18 - 9, rr() * 16 - 8, rr()]);
}
function updCity(t) {
  const [c1, c2, c3] = city.userData.cars;
  c1.position.set(((t * 7 + 10) % 90) - 45, .03, 3.2); c1.rotation.y = 0;
  c2.position.set(45 - ((t * 6 + 40) % 90), .03, 7.6); c2.rotation.y = Math.PI;
  c3.position.set(((t * 8 + 60) % 90) - 45, .03, 3.2); c3.rotation.y = 0;
}
function updRain(t, cx, cz) {
  const r = city.userData.rain; r.visible = true; const p = r.geometry.attributes.position.array;
  city.userData.rainSeed.forEach(([x, z, o], i) => {
    const y = 9 - ((t * 14 + o * 10) % 10);
    p.set([cx + x, y, cz + z, cx + x + .03, y - .45, cz + z], i * 6);
  });
  r.geometry.attributes.position.needsUpdate = true;
}

// ======================= INSIDE =======================
const IX = 200;
const inside = newSet('inside', new THREE.Color('#0d0618'), null, .35);
{
  const g = inside;
  g.add(new THREE.HemisphereLight('#a070ff', '#200a30', .75));
  inside.userData.key = dirLight(g, '#ffe6ff', 1.0, V(IX + 3, 9, 7), V(IX, 0, -1), 10);
  inside.userData.pinkL = pl(g, '#ff3fc0', 12, 14, IX - 4.5, 3.2, 1);
  inside.userData.cyanL = pl(g, '#3fd8ff', 10, 14, IX + 4.5, 3.2, 1);
  inside.userData.under = pl(g, '#a040ff', 0, 6, IX, .6, .6);
  mesh(new THREE.PlaneGeometry(18, 16).rotateX(-Math.PI / 2), M('#1b0f33', { roughness: .3, metalness: .3 }), IX, 0, 0, g, false);
  const grid = new THREE.GridHelper(18, 18, '#ff3fd0', '#7a3cff'); grid.position.set(IX, .01, 0); grid.material.toneMapped = false; g.add(grid);
  mesh(bx(18, 7.5, .3), M('#2b1552', { roughness: .8 }), IX, 3.75, -5, g);
  for (const s of [-1, 1]) mesh(bx(.3, 7.5, 16), M('#24124a', { roughness: .8 }), IX + s * 9, 3.75, 2, g);
  const np = glow('#ff3fd0', 3);
  mesh(bx(18, .12, .12), np, IX, 2.55, -4.8, g, false);
  mesh(bx(18, .12, .12), glow('#7a5cff', 3), IX, 6.6, -4.8, g, false);
  for (const s of [-1, 1]) mesh(bx(.12, .12, 16), np, IX + s * 8.8, 2.55, 2, g, false);
  const ban = cTex(1024, 200, (c, w, h) => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(8, 8, w - 16, h - 16, 60); c.fill();
    c.font = '900 120px Heebo'; c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; const gr = c.createLinearGradient(200, 0, 820, 0); gr.addColorStop(0, '#ff2fa8'); gr.addColorStop(1, '#7a2cff'); c.fillStyle = gr; c.fillText(CFG.banner, w / 2, h / 2 + 6); });
  mesh(new THREE.PlaneGeometry(5.2, 1.02), M('#fff', { map: ban, roughness: .6 }), IX + 1.2, 5.3, -4.83, g, false);
  const fc = ['#ff4f6a', '#ffd23f', '#3fe0ff', '#7cff6a', '#ff7af2', '#a070ff'];
  for (let i = 0; i < 26; i++) {
    const u = i / 25, x = IX - 7 + u * 14, y = 4.6 - Math.sin(u * Math.PI * 2) ** 2 * .35;
    const tri = new THREE.Shape(); tri.moveTo(-.2, 0); tri.lineTo(.2, 0); tri.lineTo(0, -.42); tri.lineTo(-.2, 0);
    mesh(new THREE.ShapeGeometry(tri), M(fc[i % 6], { side: THREE.DoubleSide, emissive: fc[i % 6], emissiveIntensity: .25 }), x, y, -4.78, g, false);
  }
  // game screen
  mesh(rb(5.4, 3.2, .2, .08), M('#0b0b10', { metalness: .4, roughness: .3 }), IX - 3.2, 2.9, -4.75, g);
  const scr = new THREE.MeshBasicMaterial({ color: '#2be26f', toneMapped: false }); scr.color.multiplyScalar(1.1);
  mesh(new THREE.PlaneGeometry(5.0, 2.8), scr, IX - 3.2, 2.9, -4.63, g, false);
  inside.userData.sq = [mesh(bx(.55, .55, .05), glow('#ff2a3a', 1.3), IX - 4.2, 2.6, -4.58, g, false), mesh(bx(.55, .55, .05), glow('#2a5bff', 1.3), IX - 2.2, 3.2, -4.58, g, false)];
  // picture
  const pic = cTex(256, 256, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#7ec8ff'; c.fillRect(14, 14, 228, 160); c.fillStyle = '#4fc24a'; c.fillRect(14, 174, 228, 68);
    c.fillStyle = '#e8508a'; c.fillRect(50, 120, 70, 100); c.fillStyle = '#f2c8a0'; c.fillRect(58, 70, 54, 52); c.fillStyle = '#6a3d22'; c.fillRect(54, 62, 62, 18);
    c.fillStyle = '#3fb7e8'; c.fillRect(140, 140, 60, 80); c.fillStyle = '#f2c8a0'; c.fillRect(146, 98, 48, 44); c.fillStyle = '#222'; c.fillRect(142, 90, 56, 14); });
  mesh(bx(1.6, 1.6, .08), M('#f0f0f0'), IX + 4.2, 3.4, -4.82, g);
  mesh(new THREE.PlaneGeometry(1.4, 1.4), M('#fff', { map: pic }), IX + 4.2, 3.4, -4.77, g, false);
  // disco
  const disco = mesh(new THREE.SphereGeometry(.65, 28, 18), M('#ffffff', { metalness: 1, roughness: .12, flatShading: true }), IX, 6.1, -.8, g);
  mesh(new THREE.CylinderGeometry(.02, .02, 1.2), M('#888'), IX, 7.0, -.8, g);
  inside.userData.disco = disco;
  const spots = [];
  ['#ff3fd0', '#3fd8ff', '#ffd23f'].forEach((c, i) => { const s = new THREE.SpotLight(c, 45, 18, .3, .6, 1.4); s.position.set(IX - 3 + i * 3, 7, 1); g.add(s, s.target); spots.push(s); });
  inside.userData.spots = spots;
  // table + burgers
  const tbl = new THREE.Group(); tbl.position.set(IX, 0, -.4); g.add(tbl); inside.userData.table = tbl;
  mesh(rb(3.2, .14, 1.4, .05), M('#f2f2f8', { roughness: .4 }), 0, 1.0, 0, tbl);
  for (const [x, z] of [[1.4, .5], [-1.4, .5], [1.4, -.5], [-1.4, -.5]]) mesh(new THREE.CylinderGeometry(.05, .05, 1), M('#c0c0cc', { metalness: .8, roughness: .3 }), x, .5, z, tbl);
  function burger() {
    const b = new THREE.Group();
    mesh(new THREE.CylinderGeometry(.5, .46, .2, 32), M('#d98b3a', { roughness: .6 }), 0, .1, 0, b);
    mesh(new THREE.CylinderGeometry(.54, .54, .17, 32), M('#5a2e18', { roughness: .9 }), 0, .28, 0, b);
    const ch = mesh(bx(.92, .04, .92), M('#ffc21a', { roughness: .5 }), 0, .38, 0, b); ch.rotation.y = .5;
    mesh(new THREE.CylinderGeometry(.58, .56, .05, 32), M('#5fc23a', { roughness: .7 }), 0, .42, 0, b);
    mesh(new THREE.CylinderGeometry(.46, .46, .06, 32), M('#e2382a', { roughness: .4 }), 0, .47, 0, b);
    const top = mesh(new THREE.SphereGeometry(.52, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M('#e39a45', { roughness: .5 }), 0, .5, 0, b); top.scale.y = .78;
    const r = rng(5), sm = M('#fff8e8');
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, el = .25 + r() * 1.1, rr = .52; const s = mesh(new THREE.SphereGeometry(.035, 8, 6), sm, Math.cos(a) * Math.cos(el) * rr, .5 + Math.sin(el) * rr * .78, Math.sin(a) * Math.cos(el) * rr, b, false); s.scale.set(1, .6, 1.6); s.rotation.y = a; }
    return b;
  }
  inside.userData.burgers = [burger(), burger()]; inside.userData.burgers.forEach(b => tbl.add(b));
}

// ======================= ROOM =======================
const RX = -200;
const room = newSet('room', new THREE.Color('#d7dff0'), null, .7);
{
  const g = room;
  g.add(new THREE.HemisphereLight('#ffffff', '#b07a50', 1.25));
  dirLight(g, '#fff1dc', 2.4, V(RX - 5, 9, 8), V(RX, 0, -1), 10);
  pl(g, '#ffd9b0', 8, 10, RX + 2, 3.2, 3);
  woodTex.repeat.set(3, 3);
  mesh(new THREE.PlaneGeometry(16, 14).rotateX(-Math.PI / 2), M('#fff', { map: woodTex, roughness: .55 }), RX, 0, 0, g, false);
  const orange = M('#ee6a22', { roughness: .75 }), upper = M('#c8d2e6', { roughness: .9 }), trim = M('#f8f6f2');
  mesh(bx(16, 1.6, .2), orange, RX, .8, -4, g); mesh(bx(16, 3.8, .2), upper, RX, 3.5, -4, g); mesh(bx(16, .14, .3), trim, RX, 1.62, -4, g);
  mesh(bx(.2, 1.6, 14), orange, RX - 7, .8, 3, g); mesh(bx(.2, 3.8, 14), upper, RX - 7, 3.5, 3, g); mesh(bx(.3, .14, 14), trim, RX - 7, 1.62, 3, g);
  mesh(bx(16, .14, .26), trim, RX, .07, -3.9, g);
  // window
  const sky = cTex(256, 256, (c) => { const gr = c.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#5fb0ff'); gr.addColorStop(1, '#bfe4ff'); c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
    c.fillStyle = 'rgba(255,255,255,.9)'; [[60, 80, 30], [90, 72, 38], [125, 84, 26], [180, 150, 22], [205, 144, 30]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }); });
  mesh(bx(2.6, 2.2, .16), trim, RX - 3.6, 3.3, -3.88, g);
  const wm = new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }); wm.color.setScalar(1.15);
  mesh(new THREE.PlaneGeometry(2.3, 1.9), wm, RX - 3.6, 3.3, -3.79, g, false);
  mesh(bx(.08, 1.9, .05), trim, RX - 3.6, 3.3, -3.76, g); mesh(bx(2.3, .08, .05), trim, RX - 3.6, 3.3, -3.76, g);
  // poster
  const post = cTex(256, 360, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1a0b3a'); gr.addColorStop(1, '#3a0b2a'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.font = '900 52px Heebo'; c.textAlign = 'center'; c.fillStyle = '#ff4fd8'; c.shadowColor = '#ff2ad4'; c.shadowBlur = 18; c.fillText(CFG.channel, w / 2, 90, w - 24);
    c.fillStyle = '#3fd8ff'; c.shadowColor = '#3fd8ff'; c.font = '900 120px Heebo'; c.fillText('▶', w / 2, 250); });
  mesh(new THREE.PlaneGeometry(1.3, 1.83), M('#fff', { map: post, roughness: .5 }), RX + 1.2, 3.4, -3.88, g, false);
  // shelf + plant
  mesh(bx(2.2, .1, .5), trim, RX + 5, 3.0, -3.65, g);
  [['#ff4f6a', .3], ['#3fb7e8', .4], ['#ffd23f', .35]].forEach(([c, h], i) => mesh(bx(.22, h, .38), M(c), RX + 4.3 + i * .3, 3.05 + h / 2, -3.65, g));
  mesh(new THREE.CylinderGeometry(.32, .25, .6, 16), M('#e8e2d8'), RX - 5.8, .3, -3.2, g);
  mesh(new THREE.IcosahedronGeometry(.6, 1), M('#3d9a4a', { flatShading: true }), RX - 5.8, 1.1, -3.2, g);
  // bed
  mesh(rb(3.0, .6, 2.2, .1), M('#ffffff', { roughness: .9 }), RX - 5.2, .45, -1.8, g);
  mesh(rb(3.1, .2, 2.3, .08), M('#3a6ad9', { roughness: .95 }), RX - 5.2, .8, -1.6, g);
  // desk + ring light
  mesh(rb(2.6, .1, 1.1, .03), M('#7a5235'), RX + 5.2, 1.3, -2.9, g);
  for (const x of [-1.2, 1.2]) mesh(bx(.08, 1.3, 1), M('#5a3a25'), RX + 5.2 + x, .65, -2.9, g);
  mesh(rb(1.4, .85, .08, .03), M('#111'), RX + 5.2, 2.05, -3.2, g);
  mesh(new THREE.PlaneGeometry(1.3, .75), glow('#4f7cff', 1.1), RX + 5.2, 2.05, -3.15, g, false);
  // tripod with phone (montage) + ring light
  const tri = new THREE.Group(); tri.position.set(RX - 2, 0, 1.3); g.add(tri); room.userData.tripod = tri;
  for (let i = 0; i < 3; i++) { const l = mesh(new THREE.CylinderGeometry(.025, .025, 1.6), M('#222', { metalness: .6 }), 0, .78, 0, tri); l.rotation.set(.25 * Math.cos(i * 2.09), 0, .25 * Math.sin(i * 2.09)); }
  mesh(new THREE.CylinderGeometry(.025, .025, .6), M('#222'), 0, 1.8, 0, tri);
  mesh(rb(.34, .66, .05, .04), M('#111'), 0, 2.2, 0, tri);
  mesh(new THREE.TorusGeometry(.55, .06, 12, 48), glow('#fff6e8', 1.5), 0, 2.2, -.05, tri, false);
  // big phone
  const ph = new THREE.Group(); g.add(ph); room.userData.phone = ph; ph.position.set(RX + 3.2, 1.95, -2.4);
  mesh(rb(1.76, 3.4, .16, .16), M('#101014', { metalness: .5, roughness: .25 }), 0, 0, 0, ph);
  const pc = document.createElement('canvas'); pc.width = 512; pc.height = 1024;
  const ptex = new THREE.CanvasTexture(pc); ptex.colorSpace = THREE.SRGBColorSpace; ptex.anisotropy = 8;
  const pm = new THREE.MeshBasicMaterial({ map: ptex, toneMapped: false });
  mesh(new THREE.PlaneGeometry(1.6, 3.2), pm, 0, 0, .085, ph, false);
  mesh(rb(.4, .09, .02, .04), M('#000'), 0, 1.5, .1, ph, false);
  mesh(bx(.9, .08, .9), M('#333', { metalness: .6 }), 0, -1.95, -.2, ph);
  room.userData.pc = pc; room.userData.ptex = ptex;
}
let phoneKey = ''; let GOAL = CFG.goal;
function drawPhone(n, glitch = 0, done = false) {
  const key = n + '|' + glitch.toFixed(2) + '|' + done + '|' + GOAL; if (key === phoneKey) return; phoneKey = key;
  const c = room.userData.pc.getContext('2d'), w = 512, h = 1024;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#f6f6f9'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#e8172b'; c.fillRect(0, 0, w, 150);
  c.font = '900 66px Heebo'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(CFG.channel, w / 2, 88, w - 40);
  const gr = c.createLinearGradient(0, 200, 0, 380); gr.addColorStop(0, '#ff8a2a'); gr.addColorStop(1, '#ff3a5a');
  c.fillStyle = gr; c.beginPath(); c.arc(w / 2, 290, 88, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '900 100px Heebo'; c.fillText([...CFG.channel][0], w / 2, 296);
  c.fillStyle = '#666'; c.font = '700 40px Heebo'; c.fillText(CFG.handle, w / 2, 425);
  c.fillStyle = '#fff'; c.beginPath(); c.roundRect(36, 470, w - 72, 340, 34); c.fill();
  const s = fmt(n);
  c.font = '900 150px Heebo';
  if (glitch > 0) { c.globalCompositeOperation = 'multiply'; c.fillStyle = '#00e5ff'; c.fillText(s, w / 2 - 12 * glitch, 590); c.fillStyle = '#ff00aa'; c.fillText(s, w / 2 + 12 * glitch, 590); c.globalCompositeOperation = 'source-over'; }
  c.fillStyle = '#e8172b'; c.fillText(s, w / 2, 590);
  c.direction = 'rtl'; c.fillStyle = '#777'; c.font = '700 46px Heebo'; c.fillText('סאבים', w / 2, 680); c.direction = 'ltr';
  c.fillStyle = '#e5e5ea'; c.beginPath(); c.roundRect(70, 730, w - 140, 30, 15); c.fill();
  c.fillStyle = '#e8172b'; c.beginPath(); c.roundRect(70, 730, (w - 140) * Math.min(1, n / GOAL), 30, 15); c.fill();
  c.fillStyle = '#999'; c.font = '700 30px Heebo'; c.fillText(`${s} / ${fmt(GOAL)}`, w / 2, 786);
  c.fillStyle = done ? '#9a9aa4' : '#e8172b'; c.beginPath(); c.roundRect(80, 850, w - 160, 110, 55); c.fill();
  c.fillStyle = '#fff'; c.font = '900 56px Heebo'; c.direction = 'rtl'; c.fillText(done ? 'נרשמת ✓' : 'הירשמו', w / 2, 908); c.direction = 'ltr';
  room.userData.ptex.needsUpdate = true;
}

// ======================= PARK =======================
const PZ = 400;
const park = newSet('park', gradTex([[0, '#4a2f9a'], [.35, '#b24fa0'], [.62, '#ff8a8a'], [.8, '#ffb978'], [1, '#ffd2a0']]), new THREE.Fog('#f5a890', 45, 170), .6);
{
  const g = park;
  g.add(new THREE.HemisphereLight('#ffd6ea', '#3f7a3a', 1.2));
  dirLight(g, '#ffc89a', 2.8, V(-12, 14, PZ - 22), V(0, 0, PZ), 16);
  mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), M('#5cbf48', { roughness: .95 }), 0, 0, PZ, g, false);
  mesh(bx(4.2, .04, 300), M('#ebcb8e', { roughness: .95 }), 0, .02, PZ, g, false);
  const sun = new THREE.MeshBasicMaterial({ color: '#fff0c8', toneMapped: false, fog: false }); sun.color.multiplyScalar(2.2);
  mesh(new THREE.SphereGeometry(9, 32, 16), sun, 18, 22, PZ - 170, g, false);
  const leaf = M('#3fae4a', { flatShading: true, roughness: .8 }), leaf2 = M('#62c94a', { flatShading: true }), trunk = M('#7a4c2a');
  const r = rng(21);
  for (let i = 0; i < 90; i++) {
    let x = (r() * 2 - 1) * 40; if (Math.abs(x) < 3.8) x += Math.sign(x || 1) * 4;
    const z = PZ - r() * 140 + 20, s = .8 + r() * .8;
    if (r() < .75) { mesh(new THREE.CylinderGeometry(.15 * s, .22 * s, 1.8 * s, 7), trunk, x, .9 * s, z, g); mesh(new THREE.IcosahedronGeometry(1.25 * s, 1), i % 2 ? leaf : leaf2, x, 2.4 * s, z, g); }
    else { // palm
      const p = new THREE.Group(); p.position.set(x, 0, z); g.add(p);
      for (let k = 0; k < 6; k++) mesh(new THREE.CylinderGeometry(.14, .17, .62, 7), trunk, Math.sin(k * .25) * .3, .31 + k * .6, 0, p);
      for (let k = 0; k < 6; k++) { const f = mesh(new THREE.ConeGeometry(.35, 2.2, 4), leaf, Math.sin(1.5) * .3, 3.6, 0, p); f.rotation.set(Math.PI / 2 - .5, k * 1.05, 0); f.geometry.translate(0, 1.1, 0); }
    }
  }
  for (let i = 0; i < 60; i++) { let x = (r() * 2 - 1) * 20; if (Math.abs(x) < 2.6) x += Math.sign(x || 1) * 2.8; mesh(new THREE.SphereGeometry(.35 + r() * .3, 12, 8), leaf2, x, .2, PZ - r() * 120 + 20, g); }
  for (let i = 0; i < 7; i++) { const h = mesh(new THREE.SphereGeometry(30 + r() * 20, 24, 12), M(i % 2 ? '#4aa83c' : '#5bb34a', { roughness: 1 }), (i - 3) * 40, -18, PZ - 150 - r() * 20, g, false); h.scale.y = .5; }
  const bt = cTex(256, 128, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#111'; [[40, 40], [128, 30], [210, 50], [80, 100], [170, 95]].forEach(([x, y]) => { c.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566; c.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18); } c.fill(); }); });
  park.userData.ball = mesh(new THREE.SphereGeometry(.3, 24, 16), M('#fff', { map: bt, roughness: .4 }), 0, .3, PZ, g);
}

// ======================= CONFETTI =======================
const CN = 260;
const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(.09, .16), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .5, emissiveIntensity: .3 }), CN);
conf.frustumCulled = false; scene.add(conf); conf.visible = false;
const confD = []; { const r = rng(77); const cc = ['#ff4f6a', '#ffd23f', '#3fe0ff', '#7cff6a', '#ff7af2', '#ffffff'].map(c => new THREE.Color(c));
  for (let i = 0; i < CN; i++) { confD.push([r() * 8 - 4, r() * 6 - 3, r(), r() * 6.28, .6 + r()]); conf.setColorAt(i, cc[i % 6]); } }
const _m = new THREE.Object3D();
function updConf(t, cx, cy, cz, t0) {
  conf.visible = true;
  confD.forEach(([x, z, o, a, sp], i) => {
    const k = t - t0 + o * 3; const y = cy + 4 - ((k * 1.3 * sp) % 6);
    _m.position.set(cx + x + Math.sin(k * 2 + a) * .3, y, cz + z); _m.rotation.set(k * 3 * sp + a, k * 2 + a, k * 4); _m.updateMatrix(); conf.setMatrixAt(i, _m.matrix);
  });
  conf.instanceMatrix.needsUpdate = true;
}

// ======================= CHARACTERS =======================
const EXPR = {
  neutral: { eyes: 'open', brows: 'neutral', mouth: 'soft' },
  happy: { eyes: 'open', brows: 'raised', mouth: 'open', blush: 1 },
  joy: { eyes: 'happy', brows: 'raised', mouth: 'big', blush: 1 },
  sad: { eyes: 'open', brows: 'sad', mouth: 'frown', look: [0, .7] },
  worried: { eyes: 'open', brows: 'sad', mouth: 'flat' },
  determined: { eyes: 'open', brows: 'angry', mouth: 'flat' },
  angry: { eyes: 'open', brows: 'angry', mouth: 'grit' },
  smirk: { eyes: 'half', brows: 'smug', mouth: 'smirk' },
  shocked: { eyes: 'wide', brows: 'raised', mouth: 'o' },
  curious: { eyes: 'open', brows: 'raised', mouth: 'soft' },
};
const faceCache = {};
function faceTex(o, expr, blink, look) {
  const e = EXPR[expr]; const lk = look || e.look || [0, 0];
  const key = `${o.id}|${expr}|${blink}|${lk[0].toFixed(1)}|${lk[1].toFixed(1)}`;
  if (faceCache[key]) return faceCache[key];
  const t = cTex(256, 256, (c) => {
    c.lineCap = 'round'; c.lineJoin = 'round';
    const ink = '#2a1a12';
    if (e.blush || o.blush) { c.fillStyle = 'rgba(255,105,130,.45)'; for (const x of [54, 202]) { c.beginPath(); c.ellipse(x, 160, 22, 13, 0, 0, 7); c.fill(); } }
    for (const [cx, side] of [[84, -1], [172, 1]]) {
      const cy = 120;
      let type = e.eyes; if (blink && type !== 'happy') type = 'closed';
      c.strokeStyle = ink; c.lineWidth = 6;
      if (type === 'happy') { c.beginPath(); c.arc(cx, cy + 10, 17, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
      else if (type === 'closed') { c.beginPath(); c.arc(cx, cy - 4, 17, Math.PI * .18, Math.PI * .82); c.stroke(); }
      else {
        const rx = type === 'wide' ? 23 : 19, ry = type === 'wide' ? 28 : 23;
        c.fillStyle = '#fff'; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 7); c.fill();
        c.save(); c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 7); c.clip();
        const ix = cx + lk[0] * 6, iy = cy + 3 + lk[1] * 6, ir = type === 'wide' ? 10 : 13.5;
        c.fillStyle = o.iris || '#5a3a1a'; c.beginPath(); c.arc(ix, iy, ir, 0, 7); c.fill();
        c.fillStyle = '#0d0806'; c.beginPath(); c.arc(ix, iy, ir * .52, 0, 7); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(ix - 4, iy - 5, 4.6, 0, 7); c.fill(); c.beginPath(); c.arc(ix + 4, iy + 4, 2, 0, 7); c.fill();
        if (type === 'half') { c.fillStyle = o.skin; c.fillRect(cx - 30, cy - 32, 60, 28); c.strokeStyle = ink; c.lineWidth = 5; c.beginPath(); c.moveTo(cx - rx, cy - 4); c.lineTo(cx + rx, cy - 4); c.stroke(); }
        c.restore();
        c.strokeStyle = ink; c.lineWidth = 3.5; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 7); c.stroke();
        if (o.lashes) { c.lineWidth = 4; c.beginPath(); c.moveTo(cx + side * rx * .8, cy - ry * .6); c.lineTo(cx + side * (rx + 9), cy - ry - 2); c.stroke(); }
      }
      // brows
      c.strokeStyle = o.browCol || '#3a2416'; c.lineWidth = 7.5; c.beginPath();
      const out = cx + side * 22, inn = cx - side * 18;
      const b = e.brows === 'smug' ? (side > 0 ? 'raised' : 'neutral') : e.brows;
      if (b === 'sad') { c.moveTo(out, 88); c.lineTo(inn, 74); }
      else if (b === 'angry') { c.moveTo(out, 76); c.lineTo(inn, 92); }
      else if (b === 'raised') { c.moveTo(out, 78); c.quadraticCurveTo(cx, 62, inn, 76); }
      else { c.moveTo(out, 86); c.quadraticCurveTo(cx, 78, inn, 86); }
      c.stroke();
    }
    if (o.glasses) { c.strokeStyle = '#1c1c22'; c.lineWidth = 5; for (const x of [84, 172]) { c.beginPath(); c.arc(x, 121, 31, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(115, 118); c.quadraticCurveTo(128, 110, 141, 118); c.stroke(); }
    c.strokeStyle = ink; c.lineWidth = 6.5; const m = e.mouth;
    const dark = '#5a1616';
    if (m === 'soft') { c.beginPath(); c.arc(128, 166, 20, Math.PI * .25, Math.PI * .75); c.stroke(); }
    else if (m === 'smile') { c.beginPath(); c.arc(128, 158, 30, Math.PI * .2, Math.PI * .8); c.stroke(); }
    else if (m === 'open' || m === 'big') {
      const hw = m === 'big' ? 40 : 30, dp = m === 'big' ? 62 : 46;
      c.save(); c.beginPath(); c.moveTo(128 - hw, 174); c.quadraticCurveTo(128, 174 + dp, 128 + hw, 174); c.closePath(); c.fillStyle = dark; c.fill(); c.clip();
      c.fillStyle = '#ff6b78'; c.beginPath(); c.ellipse(128, 174 + dp * .62, hw * .55, 13, 0, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.fillRect(128 - hw, 172, hw * 2, 8); c.restore();
      c.lineWidth = 4.5; c.beginPath(); c.moveTo(128 - hw, 174); c.quadraticCurveTo(128, 174 + dp, 128 + hw, 174); c.closePath(); c.stroke();
    }
    else if (m === 'frown') { c.beginPath(); c.arc(128, 208, 24, Math.PI * 1.22, Math.PI * 1.78); c.stroke(); }
    else if (m === 'flat') { c.beginPath(); c.moveTo(110, 186); c.lineTo(146, 186); c.stroke(); }
    else if (m === 'grit') { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(104, 176, 48, 20, 6); c.fill(); c.lineWidth = 4.5; c.stroke(); c.beginPath(); c.moveTo(104, 186); c.lineTo(152, 186); c.stroke(); }
    else if (m === 'smirk') { c.beginPath(); c.moveTo(106, 186); c.quadraticCurveTo(136, 194, 156, 172); c.stroke(); }
    else if (m === 'o') { c.fillStyle = dark; c.beginPath(); c.ellipse(128, 192, 13, 17, 0, 0, 7); c.fill(); c.lineWidth = 4.5; c.stroke(); }
  });
  faceCache[key] = t; return t;
}
function patternTex(kind, a, b) {
  return cTex(128, 128, (c) => {
    c.fillStyle = a; c.fillRect(0, 0, 128, 128);
    if (kind === 'stripes') { c.fillStyle = b; for (let y = 0; y < 128; y += 32) c.fillRect(0, y + 8, 128, 14); }
    if (kind === 'plaid') { c.fillStyle = b; c.globalAlpha = .55; for (let i = 0; i < 128; i += 32) { c.fillRect(i, 0, 12, 128); c.fillRect(0, i, 128, 12); } c.globalAlpha = .25; c.fillStyle = '#fff'; for (let i = 0; i < 128; i += 32) { c.fillRect(i + 20, 0, 3, 128); c.fillRect(0, i + 20, 128, 3); } }
  });
}
const CH = [];
function makeChar(o) {
  const root = new THREE.Group(); scene.add(root); root.visible = false;
  const body = new THREE.Group(); root.add(body);
  const skin = M(o.skin, { roughness: .6 }), pants = M(o.pants, { roughness: .8 }), hair = M(o.hair, { roughness: .75 }), shoe = M(o.shoes || '#f4f4f4', { roughness: .5 });
  let shirt;
  if (o.pattern) { const tx = patternTex(o.pattern, o.shirt, o.shirt2); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(1.5, 1.5); shirt = M('#fff', { map: tx, roughness: .8 }); }
  else shirt = M(o.shirt, { roughness: .75 });
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(s * .26, .84, 0); body.add(p);
    mesh(rb(.47, .74, .5, .06), pants, 0, -.36, 0, p);
    mesh(rb(.5, .16, .6, .06), shoe, 0, -.76, .05, p);
    legs.push(p);
  }
  mesh(rb(1.06, .94, .56, .08), shirt, 0, 1.3, 0, body);
  if (o.jacket) {
    const dt = cTex(256, 256, (c) => { c.fillStyle = '#f4f4f4'; c.fillRect(104, 0, 48, 256); c.fillStyle = '#e8b43a'; c.fillRect(96, 0, 8, 256); c.fillRect(152, 0, 8, 256); c.fillRect(0, 220, 256, 10);
      c.fillStyle = '#ffd24a'; [60, 120, 180].forEach(y => { c.beginPath(); c.arc(80, y, 7, 0, 7); c.fill(); c.beginPath(); c.arc(176, y, 7, 0, 7); c.fill(); }); });
    mesh(new THREE.PlaneGeometry(1.0, .9), M('#fff', { map: dt, transparent: true, roughness: .6 }), 0, 1.3, .284, body, false);
  }
  for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(s * .77, 1.7, 0); body.add(p);
    mesh(rb(.42, .58, .48, .07), shirt, 0, -.27, 0, p);
    if (o.jacket) mesh(bx(.43, .06, .49), M('#e8b43a', { metalness: .5, roughness: .4 }), 0, -.52, 0, p);
    mesh(rb(.38, .34, .44, .07), skin, 0, -.74, 0, p);
    arms.push(p);
  }
  const head = new THREE.Group(); head.position.set(0, 1.77, 0); body.add(head);
  mesh(rb(.88, .82, .84, .14), skin, 0, .42, 0, head);
  const faceMat = new THREE.MeshStandardMaterial({ transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 });
  mesh(new THREE.PlaneGeometry(.82, .78), faceMat, 0, .42, .424, head, false);
  const hs = o.hairStyle;
  mesh(rb(.95, .26, .9, .1), hair, 0, .82, -.01, head);
  mesh(rb(.95, .52, .22, .08), hair, 0, .62, -.35, head);
  if (hs === 'sweep') { for (const s of [-1, 1]) mesh(rb(.1, .3, .6, .04), hair, s * .46, .64, -.08, head); const f = mesh(rb(.62, .16, .16, .06), hair, .1, .78, .38, head); f.rotation.z = -.22; mesh(rb(.3, .14, .14, .05), hair, -.3, .76, .4, head); }
  if (hs === 'short') { const f = mesh(rb(.5, .14, .14, .05), hair, -.15, .78, .4, head); f.rotation.z = .15; }
  if (hs === 'spiky') { const r = rng(4); for (let i = 0; i < 7; i++) { const sp = mesh(new THREE.ConeGeometry(.13, .42, 5), hair, -.36 + i * .12, 1.04, .05 - (i % 2) * .18, head); sp.rotation.set((r() - .5) * .5, 0, (r() - .5) * .6 - (i - 3) * .06); } }
  if (hs === 'long') { mesh(rb(.98, 1.0, .24, .1), hair, 0, .38, -.37, head); for (const s of [-1, 1]) mesh(rb(.13, .86, .55, .06), hair, s * .48, .36, -.1, head); mesh(rb(.9, .15, .13, .05), hair, 0, .76, .4, head); }
  if (hs === 'curly') { const r = rng(9); for (let i = 0; i < 26; i++) { const a = r() * 6.28, el = r() * 1.2; mesh(new THREE.SphereGeometry(.15, 10, 8), hair, Math.cos(a) * .4 * Math.cos(el), .8 + Math.sin(el) * .2, Math.sin(a) * .38 * Math.cos(el) - .05, head); } }
  // small hand phone
  const hp = mesh(rb(.3, .56, .05, .04), M('#111', { metalness: .5, roughness: .3 }), 0, -.86, .2, arms[1]); hp.visible = false;
  mesh(new THREE.PlaneGeometry(.26, .5), glow('#f4f4f8', 1), 0, 0, .03, hp, false);
  const ch = { o, root, body, legs, arms, head, faceMat, hp, seed: CH.length * 1.37 };
  CH.push(ch); return ch;
}
const hero = makeChar({ id: 'hero', skin: '#f0c39a', shirt: '#f26a1b', pants: '#1f2747', hair: '#5b3420', hairStyle: 'sweep', iris: '#6a4020' });
const ido = makeChar({ id: 'ido', skin: '#f6d2b5', shirt: '#17171e', pants: '#17171e', hair: '#1b1b1f', hairStyle: 'spiky', glasses: true, jacket: true, iris: '#7a4ab0', shoes: '#fff' });
const noa = makeChar({ id: 'noa', skin: '#f7d0b8', shirt: '#ff4fae', pants: '#f6f6f6', hair: '#f3c65a', hairStyle: 'long', lashes: true, blush: true, iris: '#2f7ad0', shoes: '#ff4fae', browCol: '#b8862a' });
const ben = makeChar({ id: 'ben', skin: '#8b5a3a', shirt: '#ffffff', shirt2: '#2a5bd7', pattern: 'stripes', pants: '#1a1a22', hair: '#1a120c', hairStyle: 'curly', shoes: '#d23030', browCol: '#1a120c' });
const tom = makeChar({ id: 'tom', skin: '#f2c8a0', shirt: '#7a3cf0', pants: '#2a2a3a', hair: '#6a3d22', hairStyle: 'short' });
const by1 = makeChar({ id: 'by1', skin: '#e8b890', shirt: '#33c48a', pants: '#f0f0f0', hair: '#7a4a2a', hairStyle: 'long', lashes: true });
const by2 = makeChar({ id: 'by2', skin: '#c98e62', shirt: '#d33', shirt2: '#222', pattern: 'plaid', pants: '#2a3b6a', hair: '#222', hairStyle: 'spiky' });

function put(c, x, y, z, rotY = 0) { c.root.visible = true; c.root.position.set(x, y, z); c.root.rotation.set(0, rotY, 0); }
const faceTo = (c, x, z) => { c.root.rotation.y = Math.atan2(x - c.root.position.x, z - c.root.position.z); };
function pose(c, t, p = {}) {
  const { body, legs, arms, head } = c;
  body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
  legs.forEach(l => l.rotation.set(0, 0, 0)); arms.forEach(a => a.rotation.set(0, 0, 0)); head.rotation.set(0, 0, 0);
  const s = c.seed;
  body.position.y = Math.sin(t * 2.3 + s) * .012;
  arms[0].rotation.z = -.06 - Math.sin(t * 2.3 + s) * .03; arms[1].rotation.z = .06 + Math.sin(t * 2.3 + s) * .03;
  head.rotation.y = Math.sin(t * .9 + s) * .05; head.rotation.x = Math.sin(t * 1.3 + s) * .025;
  if (p.walk || p.run) {
    const amp = p.run ? 1.0 : (p.amp || .55), ph = (p.phase ?? t * (p.run ? 11 : 7)) + s;
    legs[0].rotation.x = Math.sin(ph) * amp; legs[1].rotation.x = -Math.sin(ph) * amp;
    arms[0].rotation.x = -Math.sin(ph) * amp * .9; arms[1].rotation.x = Math.sin(ph) * amp * .9;
    body.position.y = Math.abs(Math.cos(ph)) * (p.run ? .14 : .07);
    body.rotation.y = Math.sin(ph) * .06; if (p.run) body.rotation.x = .16;
  }
  if (p.crouch) { body.position.y -= .16; body.rotation.x = .22; arms[0].rotation.x = arms[1].rotation.x = -.75; head.rotation.x -= .22; }
  if (p.dance) {
    const k = t * 8.5;
    arms[0].rotation.z = -2.5 - Math.sin(k) * .45; arms[1].rotation.z = 2.5 - Math.sin(k + 1) * .45;
    arms[0].rotation.x = Math.sin(k) * .4; arms[1].rotation.x = -Math.sin(k) * .4;
    body.rotation.z = Math.sin(k * .5) * .16; body.position.y = Math.abs(Math.sin(k)) * .32; body.rotation.y = Math.sin(k * .25) * .5;
    legs[0].rotation.x = Math.max(0, Math.sin(k)) * -.7; legs[1].rotation.x = Math.max(0, -Math.sin(k)) * -.7;
  }
  if (p.cheer) { const k = t * 10 + s; arms[0].rotation.x = -1.9 + Math.sin(k) * .5; arms[1].rotation.x = -1.9 - Math.sin(k) * .5; body.position.y = Math.abs(Math.sin(k * .5)) * .2; }
  if (p.wave) { arms[1].rotation.z = 2.55 + Math.sin(t * 13) * .35; }
  if (p.talk) { arms[0].rotation.x = -.5 + Math.sin(t * 5) * .25; arms[1].rotation.x = -.6 + Math.sin(t * 4 + 1) * .3; arms[1].rotation.z = .3; }
  if (p.scheme) { arms[0].rotation.x = -1.0 + Math.sin(t * 9) * .08; arms[1].rotation.x = -1.0 - Math.sin(t * 9) * .08; arms[0].rotation.z = .45; arms[1].rotation.z = -.45; }
  if (p.laugh) { const k = t * 15 + s * 3; body.rotation.x = -.12 + Math.sin(k) * .05; body.position.y += Math.abs(Math.sin(k)) * .06; head.rotation.x -= .18; arms[0].rotation.x = -.5; arms[1].rotation.x = -.5; arms[0].rotation.z = .25; arms[1].rotation.z = -.25; }
  if (p.point) { arms[1].rotation.z = 1.25 + Math.sin(t * 3) * .05; arms[1].rotation.x = -.25; }
  if (p.holdPhone) { arms[1].rotation.x = -1.15; arms[1].rotation.z = -.25; c.hp.visible = true; }
  if (p.kick !== undefined) { const k = p.kick; legs[1].rotation.x = k < .45 ? lerp(0, .9, eOut(k / .45)) : lerp(.9, -1.4, eOut((k - .45) / .25)); arms[0].rotation.x = -legs[1].rotation.x * .6; body.rotation.x = -.05; }
  if (p.shake) { body.position.x = Math.sin(t * 70) * .02 * p.shake; }
  if (p.headYaw) head.rotation.y += p.headYaw;
  if (p.headPitch) head.rotation.x += p.headPitch;
  if (p.headRoll) head.rotation.z += p.headRoll;
  const ph = ((t + s * 1.7) % 3.4); const blink = ph < .11 && !p.noBlink;
  c.faceMat.map = faceTex(c.o, p.expr || 'neutral', blink, p.look); c.faceMat.needsUpdate = true;
}

// ======================= CAMERA / SETS =======================
let CAM = { fov: 45, punch: 5 }, CUT = 0;
function setCam(pos, tgt, fov = 45, t = 0, shake = 1) {
  camera.position.set(pos.x + nz(t, 1) * .035 * shake, pos.y + nz(t, 2) * .025 * shake, pos.z + nz(t, 3) * .02 * shake);
  camera.lookAt(tgt.x + nz(t, 4) * .02 * shake, tgt.y + nz(t, 5) * .02 * shake, tgt.z);
  CAM.fov = fov;
}
const vl = (a, b, x) => a.clone().lerp(b, x);
const BLOOM = { city: .65, inside: .55, room: .2, park: .35 };
function useSet(n) { bloom.strength = BLOOM[n]; SET[n].visible = true; scene.background = BG[n]; scene.fog = FOG[n]; scene.environmentIntensity = ENVI[n]; }
const $ = id => document.getElementById(id);
function headPos(c) { return V(c.root.position.x, c.root.position.y + 2.2, c.root.position.z); }

// ======================= SHOTS =======================
const SY = .12; // sidewalk height
// ===== helpers for shots.js =====
city.userData.signTex0 = city.userData.signMat.map;
function neonSign(top, big, col = '#ffd21f', glowC = '#ffb000', topC = '#ff4fd8') {
  return cTex(1024, 320, (c, w, h) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl';
    c.font = '900 70px Heebo'; c.shadowColor = topC; c.shadowBlur = 24; c.fillStyle = topC; c.fillText(top, w / 2, 62);
    c.font = '900 118px Heebo'; c.shadowColor = glowC; c.shadowBlur = 40; c.fillStyle = col; c.fillText(big, w / 2, 205); c.shadowBlur = 8; c.fillText(big, w / 2, 205);
  });
}
function setSign(tex, k = 2.2) { const m = city.userData.signMat; tex = tex || m.map; if (m.map !== tex) { m.map = tex; m.needsUpdate = true; } m.color.setScalar(k); }
function citySet(t, tex) { useSet('city'); updCity(t); setSign(tex || city.userData.signTex0); city.userData.door.position.x = 0; city.userData.doorGlow.visible = false; }
function pill(num, lbl, lt, bg) {
  $('counter').style.display = 'block'; $('cnum').textContent = num; $('clbl').textContent = lbl;
  $('counter').style.transform = `scale(${eBack(lt / .35)})`; $('counter').style.opacity = 1;
  $('counter').querySelector('.pill').style.background = bg || 'linear-gradient(180deg,#ff3b3b,#c40f1f)';
}
function recUI(lt) { $('rec').style.display = 'flex'; $('recframe').style.display = 'block'; $('rec').querySelector('.dot').style.opacity = (lt * 2 % 1) < .6 ? 1 : .2; $('rect').textContent = '00:0' + Math.min(9, Math.floor(lt + 1)); }
function subUI(t, s0, tapT, txt, doneTxt, bg) {
  if (t < s0) return false; const done = tapT != null && t > tapT;
  $('sub').style.display = 'block';
  const pulse = done ? 1 : 1 + Math.sin((t - s0) * 9) * .045, press = tapT != null && t > tapT - .08 && t < tapT + .1 ? .9 : 1;
  $('sub').style.transform = `scale(${eBack((t - s0) / .4) * pulse * press})`;
  $('sbtn').className = 'btn' + (done && !bg ? ' done' : ''); $('sbtn').style.background = bg || ''; $('stxt').textContent = done ? doneTxt : txt;
  if (tapT != null) { const hs = t - (tapT - .7); if (hs > 0 && hs < 1.5) { $('hand').style.display = 'block'; const hy = hs < .7 ? lerp(300, 0, eOut(hs / .7)) : 0; $('hand').style.transform = `translate(${hy * .6}px,${hy}px) scale(${hs > .62 && hs < .8 ? .88 : 1})`; $('hand').style.opacity = clamp(hs / .2) * clamp((1.5 - hs) / .3); } }
  return done;
}
const wsAt = (id, i) => ws(id, Math.min(i, L[id].words.length - 1)) - .05;
function pointCam(c) { c.arms[1].rotation.x = -1.55; c.arms[1].rotation.z = .12; }

/*__SHOTS__*/
const ORDER = TL.lines.map(l => l.id);
const SHOTS = ORDER.map((id, i) => ({ id, start: i ? L[id].start - .04 : 0, end: i < ORDER.length - 1 ? L[ORDER[i + 1]].start - .04 : TOTAL }));
window.CUTS = [];

// ======================= CAPTIONS =======================
const capEl = $('cap'); let capKey = '';
const clean = w => w.replace(/[.,](?!\d)|[!?:;״"']/g, ''); // keeps 1,700
const CHUNKS = TL.lines.map(l => {
  const out = []; let cur = [];
  l.words.forEach((w, i) => { cur.push(i); const end = /[,.!?]$/.test(w.w) || (l.text.split(/\s+/)[i] || '').match(/[,.!?]$/); if (cur.length >= 3 || end) { out.push(cur); cur = []; } });
  if (cur.length) out.push(cur); return out;
});
function captions(t) {
  let li = -1; TL.lines.forEach((l, i) => { if (t >= l.words[0].s - .05 && t < l.start + l.dur + .35) li = i; });
  if (li < 0) { capEl.innerHTML = ''; capKey = ''; return; }
  const l = TL.lines[li]; const ch = CHUNKS[li];
  let ci = 0; ch.forEach((c, i) => { if (t >= l.words[c[0]].s - .05) ci = i; });
  const idx = ch[ci]; const key = li + ':' + ci;
  if (key !== capKey) {
    capKey = key; capEl.innerHTML = idx.map(i => { const w = clean(l.words[i].w); const hl = l.hl.some(h => clean(h) === w); return `<span class="w${hl ? ' hl' : ''}${l.speaker === 'friend' ? ' fr' : ''}">${w}</span>`; }).join(' ');
  }
  [...capEl.children].forEach((el, k) => {
    const w = l.words[idx[k]]; const dt = t - w.s + .03;
    if (dt < 0) { el.style.visibility = 'hidden'; return; }
    el.style.visibility = 'visible';
    const active = t < w.s + Math.max(w.d, .12) + .02;
    const sc = eBack(dt / .16) * (active ? 1.12 : 1);
    el.style.transform = `scale(${sc}) rotate(${active ? -2 : 0}deg)`;
    el.style.filter = active ? 'drop-shadow(0 0 18px rgba(255,210,31,.45))' : 'none';
  });
  const end = l.start + l.dur + .35; capEl.style.opacity = clamp((end - t) / .12);
}

// ======================= GRAIN =======================
const gc = $('grain').getContext('2d'); const gimg = gc.createImageData(270, 480);
function grain(i) { const r = rng(i * 31 + 5); const d = gimg.data; for (let k = 0; k < d.length; k += 4) { const v = r() * 255; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; } gc.putImageData(gimg, 0, 0); }

// ======================= FRAME =======================
function hideAll() {
  Object.values(SET).forEach(s => (s.visible = false)); CH.forEach(c => { c.root.visible = false; c.hp.visible = false; });
  conf.visible = false; city.userData.rain.visible = false;
  ['counter', 'rec', 'recframe', 'bar', 'sub', 'hand', 'tint'].forEach(id => ($(id).style.display = 'none'));
  CH.forEach(c => c.root.scale.setScalar(1)); $('gl').style.filter = ''; $('tint').style.background = ''; $('redv').style.background = '';
  $('flash').style.opacity = 0; $('redv').style.opacity = 0;
}
window.renderFrame = function (i) {
  const t = i / FPS;
  hideAll();
  const sh = SHOTS.find(s => t >= s.start && t < s.end) || SHOTS[SHOTS.length - 1];
  CUT = sh.start;
  if (!FN[sh.id]) throw new Error('shots.js has no shot named "' + sh.id + '"');
  FN[sh.id](t, t - sh.start, sh.end - sh.start);
  const k = t - CUT; camera.fov = CAM.fov + (1 - eOut(k / .35)) * 6; camera.updateProjectionMatrix();
  captions(t); grain(i);
  composer.render();
};
window.getCut = () => CUT;
window.renderFrame(0);
window.ready = true;
