// Il forno a legna in 3D, tutto in mattoni.
// All'apertura due braccia infilano la pala con la pizza cruda nella bocca del forno (la vista le segue),
// dopo un paio di secondi la riportano fuori cotta e la alzano verso di noi (succede una volta sola).
// Poi la pizza gira e a ogni giro completo cambia. Senza WebGL (o senza moduli JS) resta la foto che gira.
import * as THREE from './lib/three.module.min.js';

const spin = document.querySelector('.spin');
const oven = spin.querySelector('.oven');
const photo = spin.querySelector('.spin__pizza');
const caption = spin.querySelector('.spin__caption');
const pauseBtn = spin.querySelector('[data-pause]');
const thumbs = Array.from(spin.querySelectorAll('.spin__thumb'));
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const GIRO = 9;           // secondi per un giro completo della pizza
const CRUDA = 'foto/pizza-cruda.webp';

let current = 0;
let paused = false;
let canvas = null;

function label(i, annuncia = true) {
  const d = thumbs[i].dataset;
  caption.setAttribute('aria-live', annuncia ? 'polite' : 'off'); // il cambio automatico non si legge ad alta voce
  caption.textContent = d.caption;
  thumbs.forEach((t, k) => t.setAttribute('aria-pressed', String(k === i)));
  if (canvas) canvas.setAttribute('aria-label', d.alt);
  else { photo.src = d.src; photo.alt = d.alt; }
}

function setPaused(p) {
  paused = p;
  spin.classList.toggle('is-paused', p);
  pauseBtn.textContent = p ? 'Gira' : 'Ferma';
}

// ── se il 3D non parte, i comandi cambiano solo la foto ──
let choose = (i) => { current = i; label(i); setPaused(false); };
let onPause = () => setPaused(!paused);

thumbs.forEach((t, i) => t.addEventListener('click', () => choose(i)));
spin.querySelector('[data-next]').addEventListener('click', () => choose((current + 1) % thumbs.length));
pauseBtn.addEventListener('click', () => onPause());
spin.querySelector('.spin__controls').hidden = false;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
} catch (e) {
  renderer = null;
}
// senza 3D si torna alla foto della pizza che gira, al posto del forno fermo
if (renderer) start().catch(() => { oven.classList.remove('is-3d'); oven.classList.add('no-3d'); });
else oven.classList.add('no-3d');

async function start() {
  // ── piccoli aiuti ──
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const outBack = (t) => { const c = 1.3; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  function tela(w, h, draw, srgb = true) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  function granelli(g, w, h, n, colors, size = 1.5) {
    for (let i = 0; i < n; i++) {
      g.fillStyle = colors[Math.floor(rnd() * colors.length)];
      g.fillRect(rnd() * w, rnd() * h, size, size);
    }
  }
  function macchie(g, w, h, n, rgb, alpha, rMax) {
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h, r = 6 + rnd() * rMax;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${rgb},${alpha * (0.4 + rnd() * 0.6)})`);
      gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  // mattoni: una trama di colore e una di rilievo (malta incassata), file per file
  function mattoni(W, H, file, perFila, malta, gap) {
    const col = document.createElement('canvas'), bmp = document.createElement('canvas');
    col.width = bmp.width = W; col.height = bmp.height = H;
    const g = col.getContext('2d'), b = bmp.getContext('2d');
    g.fillStyle = malta; g.fillRect(0, 0, W, H);
    b.fillStyle = '#202020'; b.fillRect(0, 0, W, H);
    const ch = H / file;
    for (let i = 0; i < file; i++) {
      const n = perFila(i), bw = W / n, y = H - (i + 1) * ch, off = (i % 2) * bw * 0.5;
      for (let k = -1; k < n; k++) {
        const x = k * bw + off, l = 26 + rnd() * 18;
        g.fillStyle = `hsl(${9 + rnd() * 13}, ${42 + rnd() * 22}%, ${l}%)`;
        g.fillRect(x + gap, y + gap, bw - gap * 2, ch - gap * 2);
        // bordi un po' più scuri, come i mattoni cotti
        const e = g.createLinearGradient(0, y, 0, y + ch);
        e.addColorStop(0, 'rgba(40,15,5,.25)'); e.addColorStop(0.25, 'rgba(40,15,5,0)');
        e.addColorStop(0.75, 'rgba(40,15,5,0)'); e.addColorStop(1, 'rgba(40,15,5,.3)');
        g.fillStyle = e; g.fillRect(x + gap, y + gap, bw - gap * 2, ch - gap * 2);
        const v = 190 + rnd() * 50 | 0;
        b.fillStyle = `rgb(${v},${v},${v})`;
        b.fillRect(x + gap, y + gap, bw - gap * 2, ch - gap * 2);
      }
    }
    for (const c of [g, b]) {
      const w = c.canvas.width, h = c.canvas.height;
      granelli(c, w, h, w * h / 90, ['rgba(20,8,2,.28)', 'rgba(255,230,200,.18)'], 2);
    }
    macchie(g, W, H, 140, '240,225,200', 0.12, 40);   // un velo di calce
    const map = new THREE.CanvasTexture(col), bump = new THREE.CanvasTexture(bmp);
    map.colorSpace = THREE.SRGBColorSpace;
    for (const t of [map, bump]) { t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    return { map, bump };
  }

  const R = 3, ALTO = 0.72;                 // cupola: raggio e schiacciamento
  const BOCCA = 1.12, SPALLA = 0.32;        // bocca: mezza larghezza e altezza dei piedritti
  const ANELLO = 0.38, Z0 = 1.45, Z1 = 3.2; // spessore dell'arco e profondità della bocca
  const OUT = BOCCA + ANELLO + 0.02;
  const FUOCO = V(-1.0, 0.35, -1.75);   // la legna e il fuoco, a sinistra dentro il forno

  const cupolaTex = mattoni(2048, 1024, 26, (i) => Math.max(4, Math.round(54 * Math.cos(((i + 0.5) / 26) * Math.PI / 2))), '#d6c5a8', 3);
  const muroTex = mattoni(1024, 512, 16, () => 8, '#cbb999', 3);

  const legno = tela(512, 512, (g, w, h) => {
    g.fillStyle = '#c99660'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      const x = rnd() * w, a = 0.06 + rnd() * 0.14;
      g.strokeStyle = rnd() > 0.5 ? `rgba(110,62,28,${a})` : `rgba(240,200,150,${a})`;
      g.lineWidth = 1 + rnd() * 3;
      g.beginPath(); g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 32) g.lineTo(x + Math.sin(y / 70 + i) * 4, y);
      g.stroke();
    }
    macchie(g, w, h, 30, '60,30,10', 0.25, 40);      // bruciature del forno
  });
  legno.wrapS = legno.wrapT = THREE.RepeatWrapping;

  const cotto = tela(512, 512, (g, w, h) => {
    const n = 6, s = w / n;
    g.fillStyle = '#5a3a28'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 0.85 + rnd() * 0.3;
      g.fillStyle = `rgb(${150 * v | 0},${92 * v | 0},${62 * v | 0})`;
      g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
    }
    macchie(g, w, h, 70, '220,210,200', 0.35, 50);   // cenere
    granelli(g, w, h, 4000, ['rgba(30,15,8,.3)', 'rgba(255,240,220,.25)']);
  });
  cotto.wrapS = cotto.wrapT = THREE.RepeatWrapping;
  cotto.repeat.set(3, 3);

  const pietra = tela(512, 512, (g, w, h) => {
    g.fillStyle = '#e4d8c6'; g.fillRect(0, 0, w, h);
    macchie(g, w, h, 200, '180,160,135', 0.18, 60);
    macchie(g, w, h, 120, '255,252,245', 0.35, 40);
    granelli(g, w, h, 6000, ['rgba(90,70,50,.18)', 'rgba(255,255,255,.4)']);
  });
  const grana = tela(128, 128, (g, w, h) => {
    g.fillStyle = '#e9e1d8'; g.fillRect(0, 0, w, h);
    macchie(g, w, h, 30, '90,40,20', 0.25, 18);
    granelli(g, w, h, 900, ['rgba(60,25,10,.35)', 'rgba(255,230,200,.35)'], 2);
  });
  const fiammaTex = tela(128, 256, (g, w, h) => {      // una lingua di fuoco: chiara alla base, rossa e sottile in punta
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 18; i++) {
      const k = i / 17, y = h - 40 - k * (h - 70), r = 34 * (1 - k * 0.8) + 6;
      const x = w / 2 + Math.sin(k * 5.5) * 9 * k;
      const c = g.createRadialGradient(x, y, 0, x, y, r);
      c.addColorStop(0, k < 0.3 ? 'rgba(255,240,190,.45)' : `rgba(255,${170 - k * 90 | 0},40,.35)`);
      c.addColorStop(1, 'rgba(255,60,0,0)');
      g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  const alone = tela(128, 128, (g, w, h) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,150,60,1)'); r.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  // ── le foto: la pizza cruda e quelle cotte ──
  const loader = new THREE.TextureLoader();
  const cache = new Map();
  const foto = (src) => {
    if (!cache.has(src)) {
      cache.set(src, loader.loadAsync(src).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }));
    }
    return cache.get(src);
  };
  const cotta = (i) => foto(thumbs[i].dataset.src);
  const [texCruda] = await Promise.all([foto(CRUDA), cotta(current)]);

  // ── scena, luci e ombre ──
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 0.8, 0.1, 80);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvas = renderer.domElement;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', thumbs[current].dataset.alt);

  scene.add(new THREE.HemisphereLight(0xfff0dc, 0x5a3a28, 1.0));
  const sole = new THREE.DirectionalLight(0xfff0de, 2.6);
  sole.position.set(-6, 10, 9);
  sole.castShadow = true;
  sole.shadow.mapSize.set(2048, 2048);
  Object.assign(sole.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
  sole.shadow.bias = -0.0004;
  sole.shadow.normalBias = 0.03;
  scene.add(sole);
  const riflesso = new THREE.DirectionalLight(0xffc48a, 0.6);
  riflesso.position.set(7, 3, 5);
  scene.add(riflesso);
  const luceFuoco = new THREE.PointLight(0xff7a2a, 14, 9, 1.3);
  luceFuoco.position.set(-0.85, 0.85, -1.2);
  scene.add(luceFuoco);
  const luceBocca = new THREE.PointLight(0xff9040, 3, 5, 1.4);
  luceBocca.position.set(0, 0.55, Z1 + 0.4);
  scene.add(luceBocca);

  const ombre = (m, cast = true, receive = true) => { m.castShadow = cast; m.receiveShadow = receive; return m; };
  const nellaBocca = (x, y, m) => (Math.abs(x) < BOCCA + m && y < SPALLA) || (x * x + (y - SPALLA) ** 2 < (BOCCA + m) ** 2);

  // la cupola: mezza sfera schiacciata, con il buco della bocca davanti
  let cupola = new THREE.SphereGeometry(R, 160, 48, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed();
  cupola.scale(1, ALTO, 1);
  {
    const p = cupola.attributes.position, uv = cupola.attributes.uv, keep = [];
    for (let i = 0; i < p.count; i += 3) {
      const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
      const cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
      const cz = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
      if (!(cz > 0 && nellaBocca(cx, cy, 0.06))) keep.push(i, i + 1, i + 2);
    }
    const pos = new Float32Array(keep.length * 3), uvs = new Float32Array(keep.length * 2);
    keep.forEach((v, k) => {
      pos.set([p.getX(v), p.getY(v), p.getZ(v)], k * 3);
      uvs.set([uv.getX(v), (uv.getY(v) - 0.5) * 2], k * 2);   // la trama copre solo la mezza sfera
    });
    cupola = new THREE.BufferGeometry();
    cupola.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    cupola.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    cupola.computeVertexNormals();
  }
  // fuori: mattoni, anneriti dal fumo sopra la bocca
  const cupolaFuori = cupola.clone();
  {
    const p = cupolaFuori.attributes.position, col = new Float32Array(p.count * 3);
    const v = V(), nero = V(0, 1.75, 2.1);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const fumo = Math.max(0, 1 - v.distanceTo(nero) / 1.5) * 0.7;
      const k = (0.82 + 0.18 * smooth(0, 0.6, v.y)) * (1 - fumo);
      col.set([k, k * (1 - fumo * 0.1), k * (1 - fumo * 0.15)], i * 3);
    }
    cupolaFuori.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  scene.add(ombre(new THREE.Mesh(cupolaFuori, new THREE.MeshStandardMaterial({
    map: cupolaTex.map, bumpMap: cupolaTex.bump, bumpScale: 3, vertexColors: true, roughness: 0.92,
  }))));

  // dentro: gli stessi mattoni, neri di fuliggine e accesi dal fuoco (il sole qui non entra)
  function bagliore(geo) {
    const p = geo.attributes.position, col = new Float32Array(p.count * 3), v = V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const d = v.distanceTo(FUOCO), g = 1.6 / (1 + d * d * 0.55);
      col.set([0.07 + g * 0.95, 0.045 + g * 0.42, 0.035 + g * 0.15], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  }
  const dentroMat = new THREE.MeshBasicMaterial({ map: cupolaTex.map, vertexColors: true, side: THREE.BackSide });
  scene.add(new THREE.Mesh(bagliore(cupola.clone()), dentroMat));
  const pianoMat = new THREE.MeshBasicMaterial({ map: cotto, vertexColors: true });
  const piano = new THREE.Mesh(bagliore(new THREE.RingGeometry(0, R - 0.02, 96, 32).rotateX(-Math.PI / 2)), pianoMat);
  piano.position.y = 0.002;
  scene.add(piano);

  // la bocca: un arco di mattoni a coltello, uno per uno, su un letto di malta
  const malta = new THREE.Shape();
  malta.moveTo(-OUT, 0); malta.lineTo(-OUT, SPALLA);
  malta.absarc(0, SPALLA, OUT, Math.PI, 0, true);
  malta.lineTo(OUT, 0); malta.lineTo(BOCCA, 0); malta.lineTo(BOCCA, SPALLA);
  malta.absarc(0, SPALLA, BOCCA, 0, Math.PI, false);
  malta.lineTo(-BOCCA, 0); malta.closePath();
  const maltaMesh = ombre(new THREE.Mesh(
    new THREE.ExtrudeGeometry(malta, { depth: Z1 - Z0 - 0.04, bevelEnabled: false, curveSegments: 64 }),
    new THREE.MeshStandardMaterial({ color: 0xd6c5a8, roughness: 1 })
  ));
  maltaMesh.position.z = Z0;
  scene.add(maltaMesh);

  const pezzi = [];
  const N = 23, mid = BOCCA + ANELLO / 2;
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * Math.PI;
    pezzi.push({ x: Math.cos(a) * mid, y: SPALLA + Math.sin(a) * mid, rz: a, w: ANELLO, h: 0.165 });
  }
  for (const s of [-1, 1]) for (let r = 0; r < 2; r++) {
    pezzi.push({ x: s * mid, y: 0.08 + r * 0.16, rz: 0, w: ANELLO, h: 0.15 });
  }
  const arco = ombre(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, Z1 - Z0), new THREE.MeshStandardMaterial({ map: grana, roughness: 0.88 }), pezzi.length));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  pezzi.forEach((b, i) => {
    q.setFromEuler(e.set(0, 0, b.rz));
    m4.compose(V(b.x, b.y, (Z0 + Z1) / 2), q, V(b.w - 0.014, b.h - 0.024, 1));
    arco.setMatrixAt(i, m4);
    arco.setColorAt(i, c.setRGB(0.42 + rnd() * 0.14, 0.13 + rnd() * 0.05, 0.07 + rnd() * 0.03));
  });
  scene.add(arco);

  // il camino sopra la bocca
  const camTex = muroTex.map.clone(), camBump = muroTex.bump.clone();
  for (const t of [camTex, camBump]) { t.repeat.set(0.26, 0.6); t.needsUpdate = true; }
  const ZC = 2.45;
  const camino = ombre(new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.3, 0.7), new THREE.MeshStandardMaterial({ map: camTex, bumpMap: camBump, bumpScale: 2, roughness: 0.9 })));
  camino.position.set(0, SPALLA + OUT + 0.45, ZC);
  scene.add(camino);
  const cappello = ombre(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.92), new THREE.MeshStandardMaterial({ map: pietra, roughness: 0.7 })));
  cappello.position.set(0, camino.position.y + 0.7, ZC);
  scene.add(cappello);
  const CIMA = cappello.position.y + 0.08;

  // il basamento in mattoni, il bordo in pietra e il piano davanti alla bocca
  const baseTex = muroTex.map.clone(), baseBump = muroTex.bump.clone();
  for (const t of [baseTex, baseBump]) { t.repeat.set(7, 1.6); t.needsUpdate = true; }
  const base = ombre(new THREE.Mesh(
    new THREE.CylinderGeometry(R + 0.1, R + 0.1, 4, 96, 1, true),
    new THREE.MeshStandardMaterial({ map: baseTex, bumpMap: baseBump, bumpScale: 2, color: 0xd9c0ae, roughness: 0.9 })
  ), false, true);
  base.position.y = -2.15;
  scene.add(base);
  const cornice = ombre(new THREE.Mesh(new THREE.CylinderGeometry(R + 0.28, R + 0.24, 0.16, 96), new THREE.MeshStandardMaterial({ map: pietra, roughness: 0.6 })), false, true);
  cornice.position.y = -0.081;
  scene.add(cornice);
  const banco = ombre(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 1.7), new THREE.MeshStandardMaterial({ map: pietra, roughness: 0.45 })), false, true);
  banco.position.set(0, -0.025, Z1 + 0.6);
  scene.add(banco);

  // il fuoco a sinistra dentro il forno: una catasta di legna con la corteccia, la brace che pulsa
  // nelle crepe e sulle teste dei ciocchi, e le fiamme che salgono lungo la cupola
  const corteccia = tela(256, 512, (g, w, h) => {
    g.fillStyle = '#3b2619'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {                       // solchi lunghi della corteccia
      const x = rnd() * w;
      g.strokeStyle = rnd() > 0.5 ? 'rgba(15,8,4,.75)' : 'rgba(110,78,52,.45)';
      g.lineWidth = 1 + rnd() * 4;
      g.beginPath(); g.moveTo(x, 0);
      for (let y = 0; y <= h; y += 24) g.lineTo(x + Math.sin(y / 50 + i) * 5, y);
      g.stroke();
    }
    macchie(g, w, h, 40, '10,6,4', 0.6, 40);           // annerita dal fuoco
  });
  const brucia = tela(256, 512, (g, w, h) => {          // dove la legna è accesa (si illumina da sola)
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w, y = rnd() * h, l = 30 + rnd() * 110;
      g.strokeStyle = `rgba(255,${90 + rnd() * 80 | 0},20,${0.5 + rnd() * 0.5})`;
      g.lineWidth = 1 + rnd() * 3;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 12, y + l); g.stroke();
    }
    const fondo = g.createLinearGradient(0, 0, w, 0);   // il lato verso la brace è più acceso
    fondo.addColorStop(0, 'rgba(255,110,20,.55)'); fondo.addColorStop(0.35, 'rgba(255,90,10,0)');
    g.fillStyle = fondo; g.fillRect(0, 0, w, h);
  });
  const legnaMat = new THREE.MeshStandardMaterial({ map: corteccia, emissiveMap: brucia, emissive: 0xffffff, emissiveIntensity: 1.2, roughness: 0.95 });
  const testaMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a });   // le teste dei ciocchi, brace viva
  const legna = new THREE.Group();
  [  // x, y, z, girata, inclinazione, raggio, lunghezza
    [-0.1, 0.11, 0.2, 0.5, 0, 0.11, 0.85],
    [-0.05, 0.1, -0.2, -0.4, 0, 0.1, 0.85],
    [-0.05, 0.27, 0, 0.1, 0.12, 0.095, 0.8],
    [-0.3, 0.24, -0.3, 1.2, -0.1, 0.085, 0.7],
    [-0.55, 0.11, 0.05, 0.9, 0, 0.1, 0.8],      // altra legna: una seconda fila e qualche ciocco sopra
    [0.25, 0.11, -0.45, 0.2, 0, 0.1, 0.85],
    [-0.4, 0.3, -0.05, -0.7, 0.08, 0.09, 0.75],
    [0.15, 0.29, -0.2, 0.75, -0.1, 0.085, 0.8],
    [-0.2, 0.45, -0.15, 0.35, 0.05, 0.08, 0.7],
    [-0.8, 0.1, -0.35, 1.4, 0, 0.09, 0.7],
  ].map(([x, y, z, ...r]) => [FUOCO.x + x, y, FUOCO.z + z, ...r]).forEach(([x, y, z, ry, rz, r, l]) => {
    const ciocco = new THREE.Group();                  // il ciocco steso lungo x, poi girato e inclinato
    ciocco.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, l, 12, 1, true).rotateZ(Math.PI / 2), legnaMat));
    for (const e of [-1, 1]) {
      const t = new THREE.Mesh(new THREE.CircleGeometry(r * 0.98, 12), testaMat);
      t.rotation.y = e * Math.PI / 2;
      t.position.x = e * l / 2;
      ciocco.add(t);
    }
    ciocco.position.set(x, y, z);
    ciocco.rotation.set(0, ry, rz);
    legna.add(ciocco);
  });
  scene.add(legna);
  const brace = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.9), new THREE.MeshBasicMaterial({ map: alone, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  brace.rotation.x = -Math.PI / 2;
  brace.position.set(FUOCO.x, 0.012, FUOCO.z);
  scene.add(brace);
  const fiamme = [];
  for (let i = 0; i < 30; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fiammaTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 0.62;
    const f = { s, x: FUOCO.x + Math.cos(a) * d, z: FUOCO.z + Math.sin(a) * d * 0.75, w: 0.32 + rnd() * 0.3, h: 0.8 + rnd() * 0.9 * (1 - d * 0.8), ph: rnd() * 10, sp: 6 + rnd() * 6 };
    fiamme.push(f);
    scene.add(s);
  }
  const boccaLuce = new THREE.Sprite(new THREE.SpriteMaterial({ map: alone, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.2 }));
  boccaLuce.scale.set(3, 2, 1);
  boccaLuce.position.set(0, 0.6, Z0);
  scene.add(boccaLuce);

  // il fumo: esce dal camino e sale dietro le parole della copertina, su una tela a parte (.fumo)
  const cover = spin.closest('.cover');
  const fumoTela = document.createElement('canvas');
  fumoTela.className = 'fumo';
  fumoTela.setAttribute('aria-hidden', 'true');
  const fg = fumoTela.getContext('2d');
  const sbuffo = document.createElement('canvas');      // uno sbuffo morbido, disegnato una volta
  sbuffo.width = sbuffo.height = 128;
  {
    const g = sbuffo.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(126,114,106,.5)'); r.addColorStop(0.45, 'rgba(126,114,106,.22)'); r.addColorStop(1, 'rgba(126,114,106,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  }
  const sbuffi = [], camino3 = V();
  let scala = 1, nuovi = 0, rCover = null, rOven = null;
  function misuraFumo() {
    rCover = cover.getBoundingClientRect(); rOven = oven.getBoundingClientRect();
    fumoTela.width = Math.round(rCover.width);
    fumoTela.height = Math.round(rOven.top - rCover.top + rOven.height * 0.6);
    scala = rOven.width / 420;
    if (still) { sbuffi.length = 0; for (let i = 0; i < 90; i++) fumo(0.1); }
  }
  function fumo(dt) {
    if (!rOven) return;
    camino3.set(0, CIMA, ZC).project(camera);
    const ox = rOven.left - rCover.left + (camino3.x + 1) / 2 * rOven.width;
    const oy = rOven.top - rCover.top + (1 - camino3.y) / 2 * rOven.height;
    for (nuovi += dt * 5; nuovi >= 1; nuovi--) {
      sbuffi.push({ x: ox + (rnd() - 0.5) * 10 * scala, y: oy, t: 0, vita: 6 + rnd() * 3, vx: 5 + rnd() * 10, vy: 40 + rnd() * 18, r: 13 + rnd() * 8, ph: rnd() * 6 });
    }
    fg.clearRect(0, 0, fumoTela.width, fumoTela.height);
    for (let i = sbuffi.length - 1; i >= 0; i--) {
      const p = sbuffi[i];
      p.t += dt;
      if (p.t > p.vita) { sbuffi.splice(i, 1); continue; }
      const u = p.t / p.vita;
      p.x += (p.vx + Math.sin(p.t * 0.9 + p.ph) * 9) * dt * scala;   // il vento lo porta piano a destra
      p.y -= p.vy * (1 - u * 0.45) * dt * scala;
      const r = (p.r + u * 75) * scala;
      fg.globalAlpha = Math.min(1, p.t * 1.5) * Math.pow(1 - u, 1.6) * 0.85;
      fg.drawImage(sbuffo, p.x - r, p.y - r, r * 2, r * 2);
    }
  }

  // ── la pala: lama di legno con la punta tonda, più stretta della bocca, e il manico ──
  const pala = new THREE.Group();
  pala.rotation.order = 'ZXY';   // la storta finale gira nel piano dello schermo, dopo l'alzata
  const legnoMat = new THREE.MeshStandardMaterial({ map: legno, roughness: 0.7 });
  const forma = new THREE.Shape();
  forma.moveTo(-1.0, 0.7);
  forma.lineTo(-1.0, -0.55);
  forma.quadraticCurveTo(-1.0, -1.05, -0.5, -1.05);
  forma.lineTo(0.5, -1.05);
  forma.quadraticCurveTo(1.0, -1.05, 1.0, -0.55);
  forma.lineTo(1.0, 0.7);
  forma.quadraticCurveTo(1.0, 0.95, 0.55, 1.12);
  forma.lineTo(0.12, 1.42);
  forma.lineTo(-0.12, 1.42);
  forma.lineTo(-0.55, 1.12);
  forma.quadraticCurveTo(-1.0, 0.95, -1.0, 0.7);
  const lamaGeo = new THREE.ExtrudeGeometry(forma, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.012, bevelSegments: 2, curveSegments: 24 });
  lamaGeo.rotateX(Math.PI / 2);      // la forma va in piano: y della forma → verso il manico (+z)
  lamaGeo.translate(0, 0.045, 0);
  pala.add(ombre(new THREE.Mesh(lamaGeo, legnoMat)));
  const MANICO0 = 1.4, MANICO1 = 5.6, MY = 0.06;
  const manico = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.076, MANICO1 - MANICO0, 20), legnoMat));
  manico.rotation.x = Math.PI / 2;
  manico.position.set(0, MY, (MANICO0 + MANICO1) / 2);
  pala.add(manico);
  const giro = new THREE.Group();
  giro.position.set(0, 0.062, -0.12);
  pala.add(giro);
  // la pizza ha spessore: un disco basso con il cornicione rialzato e il bordo tondo;
  // la foto vista dall'alto ci va sopra in pianta, e il fianco è appena più scuro
  const pizzaGeo = (() => {
    const PR = [0, .2, .4, .58, .65, .7, .74, .77, .8, .82, .834, .842, .846];
    const PY = [.026, .027, .028, .03, .036, .05, .064, .07, .066, .055, .038, .018, 0];
    const N = 96, D = 0.86, pos = [], uv = [], col = [], idx = [];
    for (let i = 0; i < PR.length; i++) {
      const r = PR[i], ur = r < 0.78 ? r : 0.78 + (r - 0.78) * 0.035 / 0.066;   // il fianco prende il colore del bordo, non il trasparente
      const a = PY[Math.min(i + 1, PY.length - 1)] - PY[Math.max(i - 1, 0)], b = PR[Math.min(i + 1, PR.length - 1)] - PR[Math.max(i - 1, 0)];
      const ny = b / Math.hypot(a * 1.45, b);                                                // quanto guarda in su
      const sh = 0.62 + 0.38 * ny;
      for (let j = 0; j <= N; j++) {
        const t = (j / N) * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
        pos.push(r * c, PY[i] * 1.45, r * sn);
        uv.push(0.5 + (ur * c) / (2 * D), 0.5 - (ur * sn) / (2 * D));
        col.push(sh, sh, sh);
      }
    }
    for (let i = 0; i < PR.length - 1; i++) for (let j = 0; j < N; j++) {
      const a = i * (N + 1) + j, b = a + N + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  })();
  const disco = (tex, y, order) => {
    const sopra = order > 2;
    const m = new THREE.Mesh(
      pizzaGeo,
      new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, alphaTest: sopra ? 0 : 0.5, toneMapped: false, depthWrite: !sopra,
        polygonOffset: sopra, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })
    );
    m.position.y = y;
    m.renderOrder = order;
    giro.add(m);
    return m;
  };
  // l'ombra morbida della pizza sulla pala
  const ombraPizza = new THREE.Mesh(new THREE.CircleGeometry(0.95, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    map: tela(128, 128, (g, w, h) => {
      const gr = g.createRadialGradient(64, 64, 50, 64, 64, 64);
      gr.addColorStop(0, 'rgba(40,20,8,.55)'); gr.addColorStop(1, 'rgba(40,20,8,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }),
  }));
  ombraPizza.position.y = 0.0005;
  ombraPizza.renderOrder = 1;
  giro.add(ombraPizza);
  const sotto = disco(texCruda, 0.001, 2);
  const sopra = disco(null, 0.004, 3);
  sopra.visible = false;
  scene.add(pala);

  // ── le due braccia: mani chiuse sul manico (dita a falangi che lo avvolgono), avambracci
  //    affusolati e un po' ovali, maniche bianche della giacca arrotolate al gomito ──
  // pelle: un velo rosato ai bordi (sheen) per non sembrare plastica
  const pelleViva = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.55, sheen: 0.35, sheenColor: 0xff8f70, sheenRoughness: 0.45 });
  const unghiaMat = new THREE.MeshStandardMaterial({ color: 0xf0c9bb, roughness: 0.3 });
  const giacca = new THREE.MeshStandardMaterial({ color: 0xf3eee6, roughness: 0.92 });
  const SU_Y = V(0, 1, 0);
  // un pezzo tornito: profilo [altezza 0→1, raggio], con pieghe di stoffa se serve
  function tornito(profilo, pieghe = 0) {
    const g = new THREE.LatheGeometry(profilo.map(([y, r]) => new THREE.Vector2(r, y)), 32, 0, Math.PI * 2);
    if (pieghe) {
      const p = g.attributes.position, v = V();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        const a = Math.atan2(v.z, v.x);
        const k = 1 + pieghe * (0.5 * Math.sin(v.y * 19 + a * 2) + 0.35 * Math.sin(v.y * 37 - a * 3 + 1) + 0.25 * Math.sin(a * 7 + v.y * 5));
        p.setXYZ(i, v.x * k, v.y, v.z * k);
      }
    }
    g.computeVertexNormals();
    return g;
  }
  const geoRisvolto = tornito([[0, 0], [0.01, 0.16], [0.08, 0.2], [0.2, 0.215], [0.32, 0.205], [0.4, 0.17], [0.41, 0]], 0.05);
  const geoManica = tornito([[0, 0.19], [0.15, 0.205], [0.6, 0.23], [1, 0.26]], 0.04);
  function orienta(mesh, a, b, larghezza, sx = 1, sz = 1) {   // y da a verso b, x lungo «larghezza»
    const y = b.clone().sub(a), l = y.length();
    y.divideScalar(l);
    const x = larghezza.clone().addScaledVector(y, -larghezza.dot(y)).normalize();
    const z = V().crossVectors(x, y);
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    mesh.position.copy(a);
    mesh.scale.set(sx, l, sz);
  }

  // la mano, costruita una volta nel suo riferimento: z lungo il manico (verso chi lo tiene),
  // y il dorso, u dalle nocche al polso. Il manico passa per l'origine.
  // Non è fatta di pezzi: palmo, dita e pollice sono una pelle sola, fusa dove si toccano
  // (un campo di distanze trasformato in superficie, una volta sola all'avvio).
  const RM = 0.074;                                   // raggio del manico dove si impugna
  const DITA = [                                      // z, raggio, falangi (indice verso la lama)
    [-0.136, 0.04, [0.19, 0.12, 0.09]],
    [-0.046, 0.042, [0.21, 0.13, 0.1]],
    [0.044, 0.039, [0.2, 0.122, 0.094]],
    [0.126, 0.034, [0.15, 0.096, 0.08]],
  ];
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  function cono(a, b, ra, rb) {                        // capsula che si stringe da a (ra) a b (rb)
    const [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, bb = bx * bx + by * by + bz * bz;
    return (x, y, z) => {
      const px = x - ax, py = y - ay, pz = z - az;
      const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / bb));
      const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h;
      return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * h);
    };
  }
  // la superficie dove il campo vale zero (surface nets), con le normali prese dal campo stesso
  function pelleDa(campo, min, max, passo, tinta) {
    const nx = Math.ceil((max[0] - min[0]) / passo) + 1, ny = Math.ceil((max[1] - min[1]) / passo) + 1, nz = Math.ceil((max[2] - min[2]) / passo) + 1;
    const f = new Float32Array(nx * ny * nz);
    for (let k = 0, n = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, n++) f[n] = campo(min[0] + i * passo, min[1] + j * passo, min[2] + k * passo);
    const G = (i, j, k) => i + nx * (j + ny * k);
    const cx = nx - 1, cy = ny - 1, C = (i, j, k) => i + cx * (j + cy * k);
    const vid = new Int32Array(cx * cy * (nz - 1)).fill(-1);
    const pos = [], ind = [];
    const ANG = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
    const SPIG = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const v = new Float32Array(8);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
      let dentro = 0;
      for (let c = 0; c < 8; c++) { v[c] = f[G(i + ANG[c][0], j + ANG[c][1], k + ANG[c][2])]; if (v[c] < 0) dentro++; }
      if (dentro === 0 || dentro === 8) continue;
      let sx = 0, sy = 0, sz = 0, m = 0;
      for (const [a, b] of SPIG) {
        if ((v[a] < 0) === (v[b] < 0)) continue;
        const t = v[a] / (v[a] - v[b]);
        sx += ANG[a][0] + (ANG[b][0] - ANG[a][0]) * t; sy += ANG[a][1] + (ANG[b][1] - ANG[a][1]) * t; sz += ANG[a][2] + (ANG[b][2] - ANG[a][2]) * t; m++;
      }
      vid[C(i, j, k)] = pos.length / 3;
      pos.push(min[0] + (i + sx / m) * passo, min[1] + (j + sy / m) * passo, min[2] + (k + sz / m) * passo);
    }
    const quad = (a, b, c, d, giro) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (giro) ind.push(a, b, c, a, c, d); else ind.push(a, d, c, a, c, b);
    };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {     // spigoli lungo x
      const s0 = f[G(i, j, k)] < 0; if (s0 === (f[G(i + 1, j, k)] < 0)) continue;
      quad(vid[C(i, j - 1, k - 1)], vid[C(i, j, k - 1)], vid[C(i, j, k)], vid[C(i, j - 1, k)], s0);
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {     // lungo y
      const s0 = f[G(i, j, k)] < 0; if (s0 === (f[G(i, j + 1, k)] < 0)) continue;
      quad(vid[C(i - 1, j, k - 1)], vid[C(i - 1, j, k)], vid[C(i, j, k)], vid[C(i, j, k - 1)], s0);
    }
    for (let k = 0; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {     // lungo z
      const s0 = f[G(i, j, k)] < 0; if (s0 === (f[G(i, j, k + 1)] < 0)) continue;
      quad(vid[C(i - 1, j - 1, k)], vid[C(i, j - 1, k)], vid[C(i, j, k)], vid[C(i - 1, j, k)], s0);
    }
    const nor = new Float32Array(pos.length), col = new Float32Array(pos.length), e = passo * 0.5;
    for (let n = 0; n < pos.length; n += 3) {
      const [x, y, z] = [pos[n], pos[n + 1], pos[n + 2]];
      const gx = campo(x + e, y, z) - campo(x - e, y, z), gy = campo(x, y + e, z) - campo(x, y - e, z), gz = campo(x, y, z + e) - campo(x, y, z - e);
      const l = Math.hypot(gx, gy, gz) || 1;
      nor[n] = gx / l; nor[n + 1] = gy / l; nor[n + 2] = gz / l;
      tinta(x, y, z, col, n);
    }
    // il verso dei triangoli segue le normali del campo
    for (let t = 0; t < ind.length; t += 3) {
      const a = ind[t] * 3, b = ind[t + 1] * 3, c = ind[t + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
      const qx = uy * wz - uz * wy, qy = uz * wx - ux * wz, qz = ux * wy - uy * wx;
      if (qx * nor[a] + qy * nor[a + 1] + qz * nor[a + 2] < 0) { const tmp = ind[t + 1]; ind[t + 1] = ind[t + 2]; ind[t + 2] = tmp; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(ind);
    return g;
  }
  const PELLE = [0.74, 0.5, 0.39], ROSSA = [0.7, 0.4, 0.33];
  function mano(s) {                                  // s: +1 o −1, la mano destra è lo specchio della sinistra
    const P = (u, y, z) => [s * u, y, z];
    const corpo = [], dita = [], rossi = [], unghie = [];
    corpo.push(cono(P(-0.02, 0.135, -0.1), P(-0.2, 0.128, -0.06), 0.068, 0.072));   // il palmo, in tre fasce
    corpo.push(cono(P(-0.02, 0.14, 0.0), P(-0.21, 0.13, 0.0), 0.07, 0.074));
    corpo.push(cono(P(-0.02, 0.135, 0.1), P(-0.19, 0.125, 0.06), 0.064, 0.068));
    corpo.push(cono(P(-0.22, 0.13, 0), P(-0.4, 0.13, 0), 0.088, 0.094));           // il polso
    corpo.push(cono(P(-0.19, 0.1, -0.1), P(-0.09, 0.07, -0.16), 0.062, 0.048));     // il monte del pollice
    for (const [z, r, falangi] of DITA) {
      const K = P(0.11, 0.15, z);
      corpo.push(cono(P(-0.1, 0.15, z * 0.7), K, r * 0.8, r * 1.08));               // il metacarpo fa la nocca
      rossi.push(K);
      let ra = Math.hypot(0.11, 0.15), th = Math.atan2(0.15, 0.11), a = K;
      const dito = [];
      falangi.forEach((L, k) => {
        const rb = RM + r * 0.95 + 0.004;
        th -= Math.acos(Math.min(0.999, (ra * ra + rb * rb - L * L) / (2 * ra * rb)));
        const b = P(rb * Math.cos(th), rb * Math.sin(th), z);
        const r0 = r * (1 - k * 0.08), r1 = r * (0.95 - k * 0.1);
        dito.push(cono(a, b, r0, r1));
        rossi.push(b);
        if (k === 2) unghie.push([a, b, r1]);
        a = b; ra = rb;
      });
      dita.push(dito);
    }
    const t0 = P(-0.17, 0.12, -0.135), t1 = P(-0.19, 0.01, -0.17), t2 = P(-0.14, -0.1, -0.125);
    dita.push([cono(P(-0.19, 0.14, -0.07), t0, 0.056, 0.052), cono(t0, t1, 0.052, 0.047), cono(t1, t2, 0.047, 0.04)]);
    rossi.push(t2); unghie.push([t1, t2, 0.04]);
    const campo = (x, y, z) => {
      let d = 1e9;
      for (const c of corpo) d = smin(d, c(x, y, z), 0.05);
      let dd = 1e9;
      for (const dito of dita) {
        let df = 1e9;
        for (const c of dito) df = smin(df, c(x, y, z), 0.012);
        dd = Math.min(dd, df);                         // le dita si toccano ma restano dita
      }
      return smin(d, dd, 0.022);
    };
    const tinta = (x, y, z, col, n) => {                 // nocche e polpastrelli un po' più rossi
      let w = 0;
      for (const p of rossi) w = Math.max(w, 1 - Math.hypot(x - p[0], y - p[1], z - p[2]) / 0.06);
      w *= 0.55;
      for (let c = 0; c < 3; c++) col[n + c] = PELLE[c] + (ROSSA[c] - PELLE[c]) * w;
    };
    const geo = pelleDa(campo, [Math.min(s * -0.5, s * 0.3), -0.22, -0.26], [Math.max(s * -0.5, s * 0.3), 0.26, 0.24], 0.0075, tinta);
    const g = new THREE.Group();
    g.add(ombre(new THREE.Mesh(geo, pelleViva)));
    for (const [a, b, r] of unghie) {                    // le unghie, sul lato fuori dal manico
      const A = V(...a), B = V(...b), m = A.clone().lerp(B, 0.55);
      const fuori = V(m.x, m.y, 0).normalize(), lungo = B.clone().sub(A).normalize();
      fuori.addScaledVector(lungo, -fuori.dot(lungo)).normalize();
      const u = ombre(new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), unghiaMat), false, false);
      u.scale.set(r * 0.72, r * 0.22, A.distanceTo(B) * 0.42);
      u.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(fuori, lungo), fuori, lungo));
      u.position.copy(m).addScaledVector(fuori, r * 0.9);
      g.add(u);
    }
    scene.add(g);
    return g;
  }
  // l'avambraccio: più sottile al polso, i muscoli verso il gomito (y da 0 a 1, poi allungato)
  const geoAvambraccio = (() => {
    const parti = [
      cono([0, -0.05, 0], [0, 0.9, 0], 0.088, 0.13),
      cono([-0.045, 0.3, 0.01], [-0.03, 0.88, 0], 0.075, 0.115),   // il muscolo dal lato del pollice
      cono([0.04, 0.45, -0.02], [0.03, 0.9, -0.01], 0.07, 0.1),
      cono([0, 0.85, 0], [0, 1.08, 0], 0.125, 0.12),
    ];
    const campo = (x, y, z) => { let d = 1e9; const zz = z * 1.15; for (const c of parti) d = smin(d, c(x, y, zz), 0.09); return d; };
    return pelleDa(campo, [-0.24, -0.16, -0.2], [0.24, 1.22, 0.2], 0.012, (x, y, z, col, n) => {
      const k = 0.94 + 0.06 * Math.min(1, Math.max(0, y));
      for (let c = 0; c < 3; c++) col[n + c] = PELLE[c] * k;
    });
  })();

  function braccio(presa, lato) {
    const parti = {
      avambraccio: ombre(new THREE.Mesh(geoAvambraccio, pelleViva)),
      risvolto: ombre(new THREE.Mesh(geoRisvolto, giacca)),
      gomito: ombre(new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), giacca)),
      manica: ombre(new THREE.Mesh(geoManica, giacca)),
    };
    Object.values(parti).forEach((m) => scene.add(m));
    return { presa, lato, s: -lato, mano: mano(-lato), parti, spalla: V(), g: V() };
  }
  const braccia = [braccio(2.1, 1), braccio(3.35, -1)];
  const L2 = 1.45;   // l'avambraccio (la spalla resta fuori inquadratura, dietro chi guarda)
  const asseX = V(), asseY = V(), asseZ = V(), base3 = new THREE.Matrix4(), giraMano = new THREE.Quaternion();
  const polso = V(), tacco = V(), versoSpalla = V(), dir = V(), gomito = V();
  function muoviBraccia() {
    const cam = camera.position;
    asseZ.set(0, 0, 1).applyQuaternion(pala.quaternion);          // il manico, dalla lama verso chi la tiene
    // quando la pala va in fondo le mani scorrono indietro sul manico, così restano fuori dalla bocca
    const arretra = 1.7 * smooth(Z_FUORI, Z_DENTRO, pala.position.z);
    for (const b of braccia) {
      b.spalla.set(cam.x + b.lato * 1.25, cam.y - 1.3, cam.z - 0.6);   // sotto l'inquadratura, vicino a chi guarda
      b.g.set(0, MY, b.presa + arretra);
      pala.localToWorld(b.g);
      // il dorso guarda in su, un po' girato verso il proprio lato, come chi spinge la pala
      asseY.set(0, 1, 0).addScaledVector(asseZ, -asseZ.y).normalize();
      giraMano.setFromAxisAngle(asseZ, -b.lato * 0.38);
      asseY.applyQuaternion(giraMano);
      asseX.crossVectors(asseY, asseZ);
      base3.makeBasis(asseX, asseY, asseZ);
      b.mano.position.copy(b.g);
      b.mano.quaternion.setFromRotationMatrix(base3);
      // il polso esce dal tacco della mano; il gomito sta tra il tacco e la spalla, un po' più in basso
      tacco.copy(asseX).multiplyScalar(-b.s);
      polso.copy(b.g).addScaledVector(tacco, 0.28).addScaledVector(asseY, 0.13);
      versoSpalla.copy(b.spalla).sub(polso).normalize();
      dir.copy(tacco).multiplyScalar(1.25).addScaledVector(versoSpalla, 0.8).add(V(0, 0.22, 0)).normalize();   // il gomito un po' più su della mano, mai dentro il banco
      gomito.copy(polso).addScaledVector(dir, L2);
      const p = b.parti;
      orienta(p.avambraccio, polso, gomito, asseZ);
      const r0 = gomito.clone().addScaledVector(dir, -0.3);
      orienta(p.risvolto, r0, r0.clone().addScaledVector(dir, 1), asseZ);
      p.risvolto.scale.y = 1;
      p.gomito.position.copy(gomito);
      orienta(p.manica, gomito, b.spalla, asseZ);
    }
  }

  // ── la storia: [tempo, z della pala, altezza, inclinazione, x] ──
  // dentro il forno la pala si sposta a destra, così la pizza cuoce accanto al fuoco e non sopra la legna
  const Z_FUORI = Z1 + 0.75, Z_DENTRO = -0.35;
  const SU = V(0.12, 1.95, 6.3), INCL = 1.08, STORTA = -0.2;   // alla fine: più vicina (più grande) e un po' storta, non dritta
  const TAPPE = [
    [0, Z_FUORI, 0.02, 0, 0],
    [0.8, Z_FUORI, 0.02, 0, 0],
    [2.7, Z_DENTRO, 0.02, 0, 0],      // dentro
    [3.2, Z_DENTRO, 0.02, 0, 0.42],   // accanto al fuoco
    [4.7, Z_DENTRO, 0.02, 0, 0.42],   // un paio di secondi
    [5.2, Z_DENTRO, 0.02, 0, 0],
    [6.9, Z_FUORI, 0.02, 0, 0],       // fuori
    [8.3, SU.z, SU.y, INCL, 0],       // la alza e ce la mostra
  ];
  const FINE = TAPPE[TAPPE.length - 1][0];
  const COTTURA = 3.4;                 // nel buio: quando si riaccende la pizza è già cotta
  const BUIO = [2.4, 3.0, 4.3, 5.0];   // si spegne tra 2,4 e 3 s, resta nero, si riaccende tra 4,3 e 5 s
  // dentro il forno si offusca: un velo di fumo con la forma della bocca, appena dietro l'arco
  const fumoBocca = tela(256, 256, (g, w, h) => {
    g.fillStyle = 'rgb(58,46,40)'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) {
      const x = rnd() * w, y = rnd() * h, rr = 20 + rnd() * 60, c = 70 + rnd() * 70;
      for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {   // si ripete senza giunte
        const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rr);
        gr.addColorStop(0, `rgba(${c},${c - 12},${c - 20},.35)`); gr.addColorStop(1, `rgba(${c},${c - 12},${c - 20},0)`);
        g.fillStyle = gr; g.fillRect(x + dx - rr, y + dy - rr, rr * 2, rr * 2);
      }
    }
  });
  fumoBocca.wrapS = fumoBocca.wrapT = THREE.RepeatWrapping;
  fumoBocca.repeat.set(0.4, 0.4);
  const foro = new THREE.Shape();
  foro.moveTo(-BOCCA, 0); foro.lineTo(-BOCCA, SPALLA);
  foro.absarc(0, SPALLA, BOCCA, Math.PI, 0, true);
  foro.lineTo(BOCCA, 0); foro.closePath();
  const buio = new THREE.Mesh(new THREE.ShapeGeometry(foro, 48), new THREE.MeshBasicMaterial({ map: fumoBocca, transparent: true, opacity: 0, depthWrite: false }));
  buio.position.set(0, 0.002, Z0 + 0.01);
  buio.visible = false;
  buio.renderOrder = 10;   // dopo la pizza e le fiamme, così le vela
  scene.add(buio);

  // sbuffi di fumo: nascono dentro il forno, escono dalla bocca verso chi guarda e salgono davanti alla cupola
  const sbuffoTex = tela(128, 128, (g, w, h) => {
    for (let i = 0; i < 9; i++) {
      const x = 64 + (rnd() - 0.5) * 50, y = 64 + (rnd() - 0.5) * 50, rr = 22 + rnd() * 20;
      const gr = g.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }
  });
  const nuvole = Array.from({ length: 70 }, () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sbuffoTex, transparent: true, depthWrite: false, opacity: 0 }));
    sp.visible = false;
    sp.renderOrder = 11;
    scene.add(sp);
    return { sp, vivo: false, eta: 0, vita: 1, v: V(), giro: 0, sz: 0.4 };
  });
  let daNascere = 0;
  function fumoForno(dt, now) {
    const emette = still ? 0 : smooth(2.3, 2.9, now) * (1 - smooth(4.4, 5.2, now));
    daNascere += dt * 24 * emette;
    for (const p of nuvole) {
      if (!p.vivo) {
        if (daNascere < 1) continue;
        daNascere -= 1;
        p.vivo = true; p.eta = 0; p.vita = 3.4 + rnd() * 1.4;
        p.sp.position.set((rnd() - 0.5) * 2.4, 0.25 + rnd() * 0.75, Z0 - 1.2 + rnd() * 1.4);
        p.v.set((rnd() - 0.5) * 0.3, 0.05 + rnd() * 0.12, 1.3 + rnd() * 0.8);
        p.sz = 0.45 + rnd() * 0.3; p.giro = (rnd() - 0.5) * 0.8;
        p.sp.material.rotation = rnd() * 6.28;
        p.c = 0.15 + rnd() * 0.08;
        p.sp.visible = true;
      }
      p.eta += dt;
      const u = p.eta / p.vita, q = p.sp.position;
      if (u >= 1) { p.vivo = false; p.sp.visible = false; continue; }
      if (q.z < Z1 + 0.45) {                       // dentro la bocca: avanza, resta nell'apertura
        q.x = Math.max(-BOCCA + 0.4, Math.min(BOCCA - 0.4, q.x));
        q.y = Math.min(q.y, SPALLA + BOCCA * 0.55);
      } else {                                      // fuori: rallenta in avanti e sale, allargandosi
        p.v.z *= 1 - dt * 1.8;
        p.v.y += dt * 1.5;
        p.v.x += (rnd() - 0.5) * dt * 0.6;
        p.sz = Math.min(p.sz + dt * 0.35, 1.3);
      }
      q.addScaledVector(p.v, dt);
      const dentro = q.z < Z1 + 0.45;
      const s = dentro ? Math.min(p.sz, 0.75) : p.sz;
      p.sp.scale.set(s * 1.6, s * 1.6, 1);
      p.sp.material.rotation += p.giro * dt;
      const fuori = smooth(Z1, Z1 + 1.2, q.z);   // dentro è fumo scuro sul fuoco, fuori prende la luce del giorno
      const c = p.c + fuori * 0.25;
      p.sp.material.color.setRGB(c * 1.06, c, c * 0.94);
      p.sp.material.opacity = (0.55 - 0.33 * fuori) * smooth(0, 0.1, u) * (1 - smooth(0.5, 1, u));
    }
  }
  let T = still ? FINE : 0;
  let angolo = 0;
  let cotta0 = still;
  let fade = null;
  if (still) sotto.material.map = await cotta(current);

  const mira = V();
  function posa(t) {
    let k = 0;
    while (k < TAPPE.length - 2 && t >= TAPPE[k + 1][0]) k++;
    const a = TAPPE[k], b = TAPPE[k + 1];
    const u = clamp01((t - a[0]) / (b[0] - a[0]));
    const last = k === TAPPE.length - 2;
    const e1 = last ? 1 - Math.pow(1 - u, 3) : inOut(u);
    const e2 = last ? outBack(u) : e1;
    pala.position.set(lerp(a[4], b[4], e1), lerp(a[2], b[2], e1), lerp(a[1], b[1], e1));
    pala.rotation.x = lerp(a[3], b[3], e2);
    pala.rotation.z = last ? STORTA * e1 : 0;
    // la vista segue chi inforna: si avvicina alla bocca mentre la pala entra
    const z = Math.min(Math.max(pala.position.z, Z_DENTRO), Z_FUORI);
    const k2 = smooth(Z_FUORI, Z_DENTRO, z);
    camera.position.set(lerp(0.5, 0.25, k2), lerp(3.1, 2.35, k2), z + 8.6);
    mira.set(0, lerp(0.3, 0.45, k2), lerp(0, -1, k2));
    camera.lookAt(mira);
    // dentro il forno la pala prende la luce del fuoco
    const dentro = smooth(2.6, 0.8, pala.position.z);
    legnoMat.color.setRGB(1 - dentro * 0.3, 1 - dentro * 0.55, 1 - dentro * 0.7);
    const tinta = [1 - dentro * 0.2, 1 - dentro * 0.45, 1 - dentro * 0.6];
    sotto.material.color.setRGB(...tinta);
    sopra.material.color.setRGB(...tinta);
    pala.updateMatrixWorld();
    muoviBraccia();
  }

  function dissolvi(tex, dur) {
    if (fade) sotto.material.map = fade.tex;
    sopra.material.map = tex;
    sopra.material.opacity = 0;
    sopra.material.needsUpdate = true;
    sopra.visible = true;
    fade = { t: 0, dur, tex };
  }

  function tick(dt) {
    const now = T;
    // il fuoco
    const f = 0.82 + 0.1 * Math.sin(now * 7.3) + 0.06 * Math.sin(now * 13.1 + 1) + 0.04 * Math.sin(now * 23.7);
    const vampa = 1 + 0.25 * smooth(2.2, 3.0, now) * (1 - smooth(4.9, 5.7, now));
    luceFuoco.intensity = 20 * f * vampa;
    luceBocca.intensity = 3 * f;
    dentroMat.color.setScalar(0.85 + f * 0.2);
    pianoMat.color.setScalar(0.85 + f * 0.2);
    boccaLuce.material.opacity = 0.16 + f * 0.08;
    fiamme.forEach((p) => {
      const n = 0.75 + 0.25 * Math.sin(now * p.sp + p.ph) + 0.1 * Math.sin(now * 17 + p.ph * 3);
      const h = p.h * n * vampa;
      p.s.scale.set(p.w * (1.1 - 0.2 * n), h, 1);
      p.s.position.set(p.x + 0.03 * Math.sin(now * 3 + p.ph), 0.1 + h / 2, p.z);
      p.s.material.opacity = 0.75 + 0.25 * n;
    });
    fumo(dt);

    // la pala
    if (now < FINE + 0.001 || still) posa(Math.min(now, FINE));
    if (!cotta0 && now >= COTTURA) { cotta0 = true; cotta(current).then((t) => dissolvi(t, 0.7)); }   // dietro il fumo, piano
    const nero = still ? 0 : smooth(BUIO[0], BUIO[1], now) * (1 - smooth(BUIO[2], BUIO[3], now));
    buio.material.opacity = nero * 0.6;   // un velo leggero: il grosso lo fanno gli sbuffi che si muovono
    buio.visible = nero > 0.001;
    if (buio.visible) fumoBocca.offset.set(now * 0.08 + Math.sin(now * 1.3) * 0.06, now * 0.22);   // il velo sale e ondeggia
    fumoForno(dt, now);
    luceBocca.intensity *= 1 - 0.5 * nero;
    boccaLuce.material.opacity *= 1 - 0.6 * nero;
    if (now > 2.7 && now < 5.1) giro.rotation.y = -((now - 2.7) / 2.4) * 0.9;   // il pizzaiolo la gira nel fuoco
    if (now >= FINE && !still) {
      angolo += (dt * Math.PI * 2) / GIRO;
      if (angolo >= Math.PI * 2) { angolo -= Math.PI * 2; cambia((current + 1) % thumbs.length, false); }
      giro.rotation.y -= (dt * Math.PI * 2) / GIRO;
    }
    if (fade) {
      fade.t += dt;
      const k = clamp01(fade.t / fade.dur);
      sopra.material.opacity = k * k * (3 - 2 * k);
      if (k >= 1) {
        sotto.material.map = fade.tex;
        sotto.material.needsUpdate = true;
        sopra.visible = false;
        fade = null;
      }
    }
  }

  function cambia(i, daUtente) {
    current = i;
    label(i, daUtente);
    cotta((i + 1) % thumbs.length);   // prepara la prossima
    if (daUtente) angolo = 0;
    if (!cotta0) return;              // è ancora cruda: uscirà quella scelta
    cotta(i).then((t) => {
      if (i !== current) return;
      if (still) { sotto.material.map = t; disegna(); }
      else dissolvi(t, 0.6);
    });
  }

  // ── il ciclo: gira solo se si vede, non è in pausa e il movimento è permesso ──
  let visibile = true, attivo = false, ultimo = 0;
  function disegna() { renderer.render(scene, camera); }
  function frame(t) {
    const dt = Math.min((t - ultimo) / 1000, 0.05);
    ultimo = t;
    T += dt;
    tick(dt);
    disegna();
    if (visibile && !paused && !still) requestAnimationFrame(frame);
    else attivo = false;
  }
  function avvia() {
    if (attivo || still || paused || !visibile) return;
    attivo = true;
    ultimo = performance.now();
    requestAnimationFrame(frame);
  }

  const ro = new ResizeObserver(() => {
    const w = oven.clientWidth, h = oven.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    disegna();
    misuraFumo();
  });
  ro.observe(oven);
  ro.observe(cover);
  new IntersectionObserver(([en]) => { visibile = en.isIntersecting; avvia(); }).observe(oven);

  choose = (i) => { cambia(i, true); setPaused(false); avvia(); };
  onPause = () => { setPaused(!paused); avvia(); };

  tick(0);
  oven.prepend(canvas);
  cover.prepend(fumoTela);
  oven.classList.add('is-3d');
  disegna();
  avvia();
  if (location.hash === '#prova') window.__forno = { get T() { return T; }, pala, sotto, get current() { return current; }, camera, braccia, disegna, ferma: () => setPaused(true) };
}
