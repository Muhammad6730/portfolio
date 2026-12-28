// 3D layer for the portfolio:
//  1) a fixed, full-page star field that drifts and flies forward as you scroll
//  2) a rotating "automation network" sphere behind the hero portrait
// Uses the locally bundled Three.js (see the import map in index.html).
import * as THREE from 'three';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = innerWidth < 760;
const SAND = new THREE.Color('#d2c1ad');
const CREAM = new THREE.Color('#f1ece6');

function makeRenderer(canvas, alpha) {
  try {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'low-power' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    return r;
  } catch (e) {
    return null;
  }
}

// round, soft dot texture for points
function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const DOT = dotTexture();

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', (e) => {
  pointer.tx = (e.clientX / innerWidth) * 2 - 1;
  pointer.ty = (e.clientY / innerHeight) * 2 - 1;
}, { passive: true });

/* ---------------- 1) star field ---------------- */
const bgCanvas = document.getElementById('space');
const bg = bgCanvas && makeRenderer(bgCanvas, true);
let bgScene, bgCam, stars, dust;
if (bg) {
  bgScene = new THREE.Scene();
  bgScene.fog = new THREE.FogExp2('#11100f', 0.018);
  bgCam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 200);
  bgCam.position.z = 30;

  const layer = (count, spread, size, color, opacity) => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = (Math.random() - 0.5) * spread;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spread * 1.6;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      size, map: DOT, color, transparent: true, opacity,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    });
    return new THREE.Points(geo, mat);
  };
  stars = layer(small ? 700 : 1500, 120, 0.42, CREAM, 0.85);
  dust = layer(small ? 160 : 360, 90, 0.9, SAND, 0.35);
  bgScene.add(stars, dust);
  document.documentElement.classList.add('has-3d');
}

/* ---------------- 2) hero network sphere ---------------- */
const orbCanvas = document.getElementById('orb');
const orbR = orbCanvas && makeRenderer(orbCanvas, true);
let orbScene, orbCam, orb, rings = [], packets = [];
if (orbR) {
  orbScene = new THREE.Scene();
  orbCam = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
  orbCam.position.z = 7.2;
  orb = new THREE.Group();
  orbScene.add(orb);

  // wireframe shell
  const ico = new THREE.IcosahedronGeometry(1.85, 2);
  const wire = new THREE.LineSegments(
    new THREE.WireframeGeometry(ico),
    new THREE.LineBasicMaterial({ color: SAND, transparent: true, opacity: 0.22 })
  );
  orb.add(wire);

  // glowing nodes on the vertices (deduplicated)
  const p = ico.attributes.position, seen = new Set(), verts = [];
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(',');
    if (!seen.has(k)) { seen.add(k); verts.push(p.getX(i), p.getY(i), p.getZ(i)); }
  }
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  orb.add(new THREE.Points(ng, new THREE.PointsMaterial({
    size: 0.16, map: DOT, color: CREAM, transparent: true, opacity: 0.95,
    depthWrite: false, blending: THREE.AdditiveBlending,
  })));

  // inner core glow
  orb.add(new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3)),
    new THREE.PointsMaterial({ size: 3.4, map: DOT, color: SAND, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending })
  ));

  // orbit rings with travelling "data packets"
  const ringDefs = [
    { r: 2.3, tilt: [1.15, 0.25, 0], speed: 0.55 },
    { r: 2.5, tilt: [0.35, -0.9, 0.4], speed: -0.38 },
    { r: 2.15, tilt: [-0.6, 0.5, 1.1], speed: 0.8 },
  ];
  for (const d of ringDefs) {
    const holder = new THREE.Group();
    holder.rotation.set(...d.tilt);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(d.r, 0.008, 6, 160),
      new THREE.MeshBasicMaterial({ color: SAND, transparent: true, opacity: 0.4 })
    );
    holder.add(ring);
    const pk = new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([d.r, 0, 0], 3)),
      new THREE.PointsMaterial({ size: 0.34, map: DOT, color: CREAM, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    const pivot = new THREE.Group();
    pivot.add(pk);
    holder.add(pivot);
    orbScene.add(holder);
    rings.push(holder);
    packets.push({ pivot, speed: d.speed, phase: Math.random() * 6.28 });
  }
  document.documentElement.classList.add('has-orb');
}

/* ---------------- sizing ---------------- */
function resize() {
  if (bg) {
    const vw = document.documentElement.clientWidth, vh = innerHeight;
    bg.setSize(vw, vh, false);
    bgCam.aspect = vw / vh;
    bgCam.updateProjectionMatrix();
  }
  if (orbR) {
    const w = orbCanvas.clientWidth || 1, h = orbCanvas.clientHeight || 1;
    orbR.setSize(w, h, false);
    orbCam.aspect = w / h;
    orbCam.updateProjectionMatrix();
  }
}
resize();
addEventListener('resize', resize);

/* ---------------- loop ---------------- */
let orbVisible = true;
if (orbCanvas && 'IntersectionObserver' in window) {
  new IntersectionObserver((es) => { orbVisible = es[0].isIntersecting; }).observe(orbCanvas);
}
const clock = new THREE.Clock();
let raf = null;
function frame() {
  const t = clock.getElapsedTime();
  pointer.x += (pointer.tx - pointer.x) * 0.05;
  pointer.y += (pointer.ty - pointer.y) * 0.05;
  const scroll = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);

  if (bg) {
    stars.rotation.y = t * 0.012 + scroll * 1.2;
    stars.rotation.x = t * 0.004;
    dust.rotation.y = -t * 0.008 + scroll * 0.6;
    bgCam.position.z = 30 - scroll * 26;          // fly forward as you scroll
    bgCam.position.x = pointer.x * 2.2;
    bgCam.position.y = -pointer.y * 1.6;
    bgCam.lookAt(0, 0, bgCam.position.z - 30);
    bg.render(bgScene, bgCam);
  }
  if (orbR && orbVisible) {
    orb.rotation.y = t * 0.22 + pointer.x * 0.5;
    orb.rotation.x = 0.25 + pointer.y * 0.35;
    rings.forEach((r, i) => { r.rotation.z += 0.0015 * (i + 1); });
    packets.forEach((p) => { p.pivot.rotation.z = p.phase + t * p.speed; });
    orbR.render(orbScene, orbCam);
  }
  if (!reduced) raf = requestAnimationFrame(frame);
}
frame();

document.addEventListener('visibilitychange', () => {
  if (reduced) return;
  if (document.hidden) { cancelAnimationFrame(raf); raf = null; }
  else if (!raf) { clock.getDelta(); frame(); }
});
if (reduced) addEventListener('resize', () => frame());

window.__space3d = { bg: !!bg, orb: !!orbR };
