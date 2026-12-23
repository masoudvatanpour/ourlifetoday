import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { T };
export function seed(x) {
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function map(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function gradient(c, h, stops) {
  const g = c.createLinearGradient(0, 0, 0, h);
  for (const [k, v] of stops) g.addColorStop(k, v);
  return g;
}
export function grain(c, w, h, amount, rand) {
  const img = c.getImageData(0, 0, w, h),
    p = img.data;
  for (let j = 0; j < p.length; j += 4) {
    const v = amount * (rand() + rand() - 1);
    p[j] += v;
    p[j + 1] += v;
    p[j + 2] += v;
  }
  c.putImageData(img, 0, 0);
}
const mats = new Map();
export function mat(color, metalness = 0.06, roughness = 0.65) {
  if (color.isMaterial) return color;
  const key = [color, metalness, roughness].join();
  if (!mats.has(key)) mats.set(key, new T.MeshStandardMaterial({ color, metalness, roughness }));
  return mats.get(key);
}
export const flat = (color) => new T.MeshBasicMaterial({ color });
export function add(p, m, x = 0, y = 0, z = 0) {
  p.add(m);
  m.position.set(x, y, z);
  return m;
}
export const group = (p, ...v) => add(p, new T.Group(), ...v);
export function mesh(p, geo, c, ...v) {
  return add(p, new T.Mesh(geo, mat(c)), ...v);
}
export const box = (p, c, x, y, z, w, h, d, r) =>
  mesh(p, r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), c, x, y, z);
export const cyl = (p, c, x, y, z, r, h, t = r, n = 24) => mesh(p, new T.CylinderGeometry(t, r, h, n), c, x, y, z);
export const ball = (p, c, x, y, z, r, n = 18) => mesh(p, new T.SphereGeometry(r, n, n), c, x, y, z);
export function ring(p, c, x, y, z, r, d, n = 48) {
  const o = mesh(p, new T.TorusGeometry(r, d, 8, n), c, x, y, z);
  o.rotation.x = -Math.PI / 2;
  return o;
}
export function tube(p, c, r, points, loop = false, n = 6) {
  const path = new T.CatmullRomCurve3(
    points.map((q) => new T.Vector3(...q)),
    loop,
  );
  return mesh(
    p,
    new T.TubeGeometry(path, Math.max(1, points.length - 1) * (points.length > 2 ? 3 : 1), r, n, loop),
    c,
  );
}
export function rod(p, c, a, b, r, t = r, n = 10) {
  const v = new T.Vector3(...a),
    u = new T.Vector3(...b),
    d = u.clone().sub(v);
  const o = cyl(p, c, ...v.add(u).multiplyScalar(0.5).toArray(), r, d.length(), t, n);
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  return o;
}
export function batch(g, shadows = false) {
  g.updateWorldMatrix(true, true);
  const inv = g.matrixWorld.clone().invert(),
    sets = new Map();
  g.traverse((m) => {
    if (!m.isMesh) return;
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    geo.clearGroups();
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    if (!geo.attributes.uv)
      geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    if (!sets.has(m.material)) sets.set(m.material, []);
    sets.get(m.material).push(geo);
  });
  g.clear();
  for (const [m, geos] of sets) {
    const o = mesh(g, mergeGeometries(geos), m);
    o.castShadow = o.receiveShadow = shadows;
  }
  return g;
}
export function lightMap(scene, sky, ground) {
  const t = map(512, 256, (ctx, w, h) => {
    ctx.fillStyle = gradient(ctx, h, [
      [0, sky],
      [0.42, '#fff9ea'],
      [0.51, '#584944'],
      [0.72, ground],
      [1, '#241d22'],
    ]);
    ctx.fillRect(0, 0, w, h);
    for (let j = 0; j < 7; j++) {
      ctx.fillStyle = j % 2 ? '#18202b' : '#ffffff';
      ctx.fillRect(76 * j, 20, 28, 107);
    }
  });
  t.mapping = T.EquirectangularReflectionMapping;
  scene.environment = t;
  scene.environmentIntensity = 0.66;
}
export function renderer(canvas, gl) {
  const r = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true });
  let budget = 1950000,
    slow = 0;
  function size() {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1;
    r.setPixelRatio(Math.min(devicePixelRatio, 2.2, Math.sqrt(budget / (w * h))));
    r.setSize(w, h, false);
    return w / h;
  }
  function render(scene, camera, dt) {
    if (dt > 0.04) slow++;
    else slow = 0;
    if (slow > 25 && budget > 570000) {
      budget *= 0.7;
      slow = 0;
      size();
    }
    r.render(scene, camera);
  }
  return { size, render, r };
}
export function fadeTexture() {
  return map(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.5, '#ffffff80');
    g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
