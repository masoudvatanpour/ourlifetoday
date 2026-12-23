import * as T from 'three';
import { group, box, tube, mesh, batch, finish, vehicle, paints } from './models.js';

function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function texture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function plane(p, mat, x, y, z, w, d) {
  const obj = mesh(p, new T.PlaneGeometry(w, d), mat, x, y, z);
  obj.rotation.x = -Math.PI / 2;
  obj.receiveShadow = true;
  return obj;
}
function surroundings(scene) {
  const rand = random(905);
  scene.fog = new T.FogExp2(0xc7e6f3, 0.0102);
  const sky = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 dir;
      void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 dir;
      void main(){
        vec3 d=normalize(dir);
        float y=max(0.,d.y);
        vec3 sky=mix(vec3(.9,.957,.997),vec3(.095,.56,.89),pow(min(y*1.8,1.),.59));
        float sun=max(dot(d,normalize(vec3(-.68,.48,-.63))),0.);
        gl_FragColor=vec4(sky+vec3(1.,.75,.4)*(.32*pow(sun,9.)+.9*pow(sun,300.)),1.);
      }`,
  });
  mesh(scene, new T.SphereGeometry(220, 48, 24), sky);
  const env = texture(512, 256, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    for (const [offset, color] of [
      [0, '#4789cb'],
      [0.37, '#b3e5ff'],
      [0.49, '#ffffff'],
      [0.5, '#99b9cd'],
      [0.56, '#465463'],
      [1, '#606469'],
    ])
      sky.addColorStop(offset, color);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8 + rand() * 18) {
      ctx.fillStyle = rand() > 0.5 ? '#294465' : '#5e7184';
      ctx.fillRect(x, 136, rand() * 23, -(rand() * 31 + 5));
    }
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 88, w, 6);
    ctx.fillRect(114, 31, 124, 26);
  });
  env.mapping = T.EquirectangularReflectionMapping;
  scene.environment = env;
  scene.environmentIntensity = 0.85;
  const ocean = texture(768, 768, (ctx, w, h) => {
    ctx.fillStyle = '#168ca6';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 16000; i++) {
      ctx.fillStyle = rand() < 0.6 ? 'rgba(108,231,225,.35)' : 'rgba(13,85,141,.15)';
      ctx.fillRect(rand() * w, rand() * h, rand() * 22, 1 + rand() * 4);
    }
    ctx.fillStyle = '#d4ffff';
    for (let i = 0; i < 680; i++) ctx.fillRect(rand() * w, rand() * h, rand() * 15, 1.2);
  });
  ocean.wrapS = ocean.wrapT = T.RepeatWrapping;
  ocean.repeat.set(13, 13);
  plane(scene, new T.MeshBasicMaterial({ map: ocean }), 0, -1.5, 0, 315, 315);
  const far = group(scene);
  // Uneven ridgelines soften into the marine haze, with a lower forested shore.
  for (let band = 0; band < 3; band++) {
    const range = new T.PlaneGeometry(1, 1, 360, 8);
    const pos = range.getAttribute('position');
    for (let u = 0; u <= 360; u++) {
      const a = (u * Math.PI) / 180;
      const peak =
        (10 +
          3.4 * Math.sin(8 * a + band) +
          1.8 * Math.cos(13 * a - band * 3) +
          Math.sin(42 * a) +
          rand() * 0.84) *
        (1 - band * 0.32);
      for (let v = 0; v <= 8; v++) {
        const radius = 109 - 17 * band - v * 1.62 + Math.sin(a * 22 + band) * 2.1 + rand() * 0.73;
        pos.setXYZ(u + 361 * v, Math.sin(a) * radius, peak * (1 - v / 8) - 1.65, -Math.cos(a) * radius);
      }
    }
    range.computeVertexNormals();
    const mat = finish([0x6389a4, 0x487c96, 0x367b75][band]);
    mat.side = T.DoubleSide;
    mesh(far, range, mat);
  }
  const city = [0x9db9cd, 0xbfd3da, 0x93b5cb, 0x82a2b9, 0xd0d8db];
  for (let i = 0; i < 105; i++) {
    const a = i * 0.06,
      dist = 52 + rand() * 14;
    if (Math.abs(Math.cos(a)) < 0.19 || i % 13 === 0) continue;
    const g = group(far, Math.cos(a) * dist, -1.6, Math.sin(a) * dist);
    g.rotation.y = Math.PI / 2 - a;
    const w = 1.7 + rand() * 2.4,
      h = 2.4 + rand() ** 2 * 12;
    box(g, city[i % 5], 0, h / 2, 0, w, h, w);
    box(g, 0xe9e7df, 0, h, 0.03, w + 0.15, 0.27, w + 0.15);
    for (let j = 0.6; j < h - 0.3; j += 1.18) box(g, 0x54758d, 0, j, 0, w + 0.03, 0.56, w + 0.03);
    if (i % 3 === 0) box(g, 0x718b97, 0, h + 0.48, 0, w * 0.46, 0.85, w * 0.46);
    for (let j = 0; j < 5; j++) box(g, city[i % 5], (j / 4 - 0.5) * w, h * 0.5, -w * 0.51, 0.095, h, 0.115);
    if (h > 10) tube(g, 0xf8fbfc, 0, h + 1.3, 0, 0.093, 2.6, 0.03);
  }
  const shore = mesh(far, new T.RingGeometry(48, 67, 96), 0x98ac93, 0, -1, 0);
  shore.rotation.x = -Math.PI / 2;
  const sail = new T.MeshStandardMaterial({ color: 0xfffcf3, side: T.DoubleSide });
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4 + 0.17,
      dist = 25 + rand() * 18;
    const boat = group(far, Math.sin(a) * dist, -1.2, -Math.cos(a) * dist);
    boat.rotation.y = -a + rand() * 0.75;
    box(boat, 0xf5f5e9, 0, 0, 0, 4.3, 0.72, 1.18, 0.34);
    box(boat, 0x274e72, 0, 0.22, 0, 4.19, 0.165, 1.22);
    tube(boat, 0xebeff0, 0, 3.12, 0, 0.04, 6.24);
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [-0.1, 0.92, 0, -2.1, 0.83, 0, -0.1, 6.16, 0, 0.11, 1, 0, 2, 1.02, 0, 0.11, 5.34, 0],
        3,
      ),
    );
    geo.computeVertexNormals();
    mesh(boat, geo, sail);
  }
  batch(far, false);
}
function palm(parent, x, z, size, rand) {
  const p = group(parent, x, 0.11, z);
  p.scale.setScalar(size);
  p.rotation.y = rand() * 6;
  const lean = 0.33;
  tube(p, 0x906242, lean / 2, 2.7, 0, 0.225, 5.4, 0.115).rotation.z = -0.061;
  for (let i = 0; i < 19; i++)
    tube(p, 0x694934, (lean * i) / 19, i * 0.28, 0, 0.24 - i * 0.0054, 0.042).rotation.z = -0.061;
  const leaves = [0x2a774e, 0x54953f, 0x689b32, 0x217250, 0x468d3b];
  for (let i = 0; i < 17; i++) {
    const leaf = group(p, lean, 5.33, 0);
    leaf.rotation.y = i * 2.4;
    const length = 2.26 + rand() * 0.8 - i * 0.043;
    const rise = 0.93 + rand() * 0.58 + i * 0.094,
      fall = 2.62 - i * 0.039;
    const pos = [],
      indices = [];
    for (let j = 0; j <= 16; j++) {
      const t = j / 16,
        w = Math.sin(Math.PI * t) ** 0.63 * 0.385;
      const y = rise * t - fall * t * t;
      pos.push(
        length * t,
        y,
        0,
        length * t + (j % 2 ? 0.193 : 0),
        y - w * 0.62,
        j % 2 ? w * 0.74 : w,
        length * t + (j % 2 ? 0.18 : 0),
        y - w * 0.62,
        j % 2 ? -w : -w * 0.78,
      );
      if (j) {
        const k = j * 3;
        indices.push(k - 3, k, k + 1, k - 3, k + 1, k - 2, k - 3, k - 1, k + 2, k - 3, k + 2, k);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mat = finish(leaves[i % 5]);
    mat.side = T.DoubleSide;
    mesh(leaf, geo, mat);
  }
}
function street(p, x, z, dir) {
  const light = group(p, x, 0.12, z);
  light.rotation.y = dir;
  tube(light, 0x465361, 0, 2.74, 0, 0.09, 5.48, 0.062);
  tube(light, 0x2f3d4b, 0, 0.31, 0, 0.153, 0.62, 0.129);
  box(light, 0x475869, 0.536, 5.5, 0, 1.24, 0.087, 0.108);
  box(light, 0x273849, 1.08, 5.51, 0, 0.89, 0.127, 0.32, 0.05);
  box(light, 0xf8f2dd, 1.08, 5.44, 0, 0.69, 0.042, 0.263);
}
function asphalt(scene) {
  const rand = random(19391);
  const map = texture(1024, 1024, (ctx, w, h) => {
    const pixels = ctx.createImageData(w, h);
    for (let i = 0; i < w * h * 4; i += 4) {
      const value = 81 + (rand() + rand() + rand() - 1.5) * 39;
      pixels.data.set([value, value + 4, value + 10, 255], i);
    }
    ctx.putImageData(pixels, 0, 0);
    for (let j = 0; j < 190; j++) {
      const x = rand() * w,
        y = rand() * h,
        r = rand() * 98 + 20;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rand() > 0.5 ? '#19171524' : '#dfd3c11a');
      g.addColorStop(1, '#60606000');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#1218220b';
    for (let j = 0; j < 14; j++) {
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 260 + rand() * 390, 1, 4);
      ctx.stroke();
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(2.46, 2);
  plane(scene, new T.MeshStandardMaterial({ map, roughness: 0.98 }), 0, 0, 0, 32, 26);
  const pavement = group(scene),
    rand2 = random(639);
  for (let side = 0; side < 4; side++) {
    const row = group(pavement);
    row.rotation.y = (side * Math.PI) / 2;
    const len = side % 2 ? 26 : 32,
      z = side % 2 ? -16 : -13;
    box(row, 0xd0c7b3, 0, -0.96, z - 1.5, len + 6.01, 2.2, 3);
    for (let i = -len / 2; i < len / 2; i++) {
      box(row, 0xe3dac9, i + 0.5, 0.082, z - 0.13, 0.986, 0.2, 0.26, 0.027);
      if (i % 2 === 0) box(row, 0x99968e, i, 0.145, z - 1.5, 0.017, 0.01, 2.45);
    }
    for (let i = -len / 2 - 2; i <= len / 2 + 2; i += 2) tube(row, 0x425160, i, 0.625, z - 2.66, 0.043, 1.05);
    for (const y of [0.51, 0.81, 1.13]) box(row, 0x465a65, 0, y, z - 2.66, len + 6, 0.053, 0.054);
    for (const s of [-1, 1]) {
      street(row, s * (side % 2 ? 6 : 10.7), z - 0.63, s > 0 ? Math.PI : 0);
      palm(row, s * (side % 2 ? 9 : 13.6), z - 1.33, 1.19, rand2);
      palm(row, s * (side % 2 ? 3.7 : 6.4), z - 1.6, 0.94, rand2);
      box(row, 0xada183, s * 4, 0.39, z - 1, 2, 0.102, 0.46);
      for (let j = 0; j < 3; j++) box(row, 0x8d5b34, s * 4, 0.47 + j * 0.16, z - 1.21, 2, 0.115, 0.067);
      for (const k of [-1, 1]) box(row, 0x344553, s * 4 + k * 0.81, 0.264, z - 1.12, 0.081, 0.48, 0.35);
    }
  }
  batch(pavement);
}
export function buildCoast(scene) {
  surroundings(scene);
  asphalt(scene);
  scene.add(new T.HemisphereLight(0xfffaff, 0xb4c8dd, 1.44));
  const sun = new T.DirectionalLight(0xffebc9, 2.16);
  sun.position.set(-14, 19, -9);
  sun.castShadow = true;
  const dim = innerWidth < 600 ? 1024 : 2048;
  sun.shadow.mapSize.set(dim, dim);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, bottom: -24, top: 24, near: 0.1, far: 65 });
  sun.shadow.normalBias = 0.022;
  sun.shadow.bias = -0.00017;
  scene.add(sun);
}
const aoMap = texture(128, 128, (ctx) => {
  const g = ctx.createRadialGradient(64, 64, 9, 64, 64, 64);
  g.addColorStop(0, '#000c');
  g.addColorStop(0.67, '#0008');
  g.addColorStop(1, '#0000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
});
const ao = new T.MeshBasicMaterial({ map: aoMap, transparent: true, depthWrite: false });
export function shadow(parent) {
  return plane(parent, ao, 0, 0.042, 0, 3.57, 6.45);
}
const white = 0xf1efe2;
const mint = new T.MeshBasicMaterial({ color: 0x65ffbc });
const fill = new T.MeshBasicMaterial({ color: 0x30e69e, transparent: true, opacity: 0.36, depthWrite: false });
const sign = texture(256, 256, (ctx, w, h) => {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e0fff7';
  ctx.font = 'bold 214px system-ui';
  ctx.fillText('P', 128, 204);
});
const ink = new T.MeshBasicMaterial({ map: sign, transparent: true, depthWrite: false });
const templates = new Map();
export function course(scene, level) {
  const root = group(scene),
    fixed = group(root);
  for (const side of [1, -1]) {
    if (level.parallel && side < 0) continue;
    for (let j = 0; j < 10; j++) box(fixed, white, (j - 4.5) * 3.25, 0.006, 9.3 * side, 0.095, 0.012, 5.86);
    box(fixed, white, 0, 0.006, 12.19 * side, 29.31, 0.012, 0.095);
  }
  for (let x = -14; x <= 14; x += 4) {
    box(fixed, 0xfad071, x, 0.007, 0, 1.96, 0.012, 0.081);
  }
  for (const b of level.blocks) {
    const prop = group(fixed, b.x, 0, b.z);
    prop.rotation.y = -b.a;
    if (b.kind === 'car') {
      if (!templates.has(b.paint)) templates.set(b.paint, vehicle(new T.Group(), paints[b.paint]).root);
      prop.add(templates.get(b.paint).clone());
      shadow(prop);
    } else if (b.kind === 'cone') {
      box(prop, 0x212837, 0, 0.05, 0, 0.48, 0.1, 0.48, 0.04);
      tube(prop, 0xff5b13, 0, 0.41, 0, 0.19, 0.64, 0.05);
      tube(prop, white, 0, 0.45, 0, 0.132, 0.115, 0.104);
      tube(prop, white, 0, 0.62, 0, 0.093, 0.078, 0.078);
    } else {
      box(prop, 0xd8d1c5, 0, 0.143, 0, b.w, 0.29, b.l, 0.112);
      box(prop, 0x426e49, 0, 0.375, 0, b.w - 0.35, 0.46, b.l - 0.35, 0.195);
      for (let i = 0; i < b.w - 0.5; i += 0.55)
        for (let j = 0; j < b.l - 0.5; j += 0.55) {
          mesh(
            prop,
            new T.IcosahedronGeometry(0.414),
            [0x73a63d, 0x558835, 0x638e3c][Math.round((i + j) * 2) % 3],
            i - b.w / 2 + 0.46,
            0.56,
            j - b.l / 2 + 0.46,
          );
        }
    }
  }
  batch(fixed);
  for (const m of fixed.children) if (m.material === ao) m.castShadow = false;
  const b = level.goal,
    g = group(root, b.x, 0.024, b.z);
  g.rotation.y = -b.a;
  plane(g, fill, 0, 0, 0, b.w, b.l);
  plane(g, ink, 0, 0.007, 0, 1.61, 1.61);
  for (const s of [-1, 1]) {
    box(g, mint, (s * b.w) / 2, 0.004, 0, 0.116, 0.012, b.l);
    box(g, mint, 0, 0.004, (s * b.l) / 2, b.w + 0.11, 0.012, 0.112);
    box(g, mint, s * 0.237, 0.005, -1.35, 0.61, 0.02, 0.119).rotation.y = -s * 0.59;
  }
  batch(g, false);
  return () => {
    root.traverse((o) => o.geometry?.dispose());
    root.removeFromParent();
  };
}
