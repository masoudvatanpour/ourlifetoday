import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
const pi = Math.PI,
  tau = pi * 2;
const shapes = {
  ball: new T.SphereGeometry(1, 20, 14),
  leaf: new T.SphereGeometry(1, 9, 6),
  box: new T.BoxGeometry(),
  soft: new RoundedBoxGeometry(1, 1, 1, 2, 0.14),
  rock: new T.DodecahedronGeometry(1, 0),
  tube: new T.CylinderGeometry(1, 1, 1, 20),
  cone: new T.CylinderGeometry(0.15, 1, 1, 12),
  pot: new T.CylinderGeometry(1, 0.74, 1, 14),
};
const materials = new Map();
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function put(g, type, c, x, y, z, w, h = w, d = w) {
  if (!materials.has(c))
    materials.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.78 }));
  const m = new T.Mesh(shapes[type], materials.get(c));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}
// Bake stationary sets in small batches to keep draw calls low on mobile.
function bake(g) {
  g.updateWorldMatrix(true, true);
  const inv = g.matrixWorld.clone().invert(),
    parts = [];
  g.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone();
    if (!geo.index)
      geo.setIndex(
        Array.from({ length: geo.attributes.position.count }, (_, i) => i),
      );
    geo.deleteAttribute('uv');
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const rgb = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) o.material.color.toArray(rgb, i);
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3));
    parts.push(geo);
  });
  g.clear();
  const mesh = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({ vertexColors: true }),
  );
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  parts.forEach((p) => p.dispose());
}
const cream = 0xffecd0,
  ink = 0x26192b,
  pink = 0xfa8a80,
  gold = 0xffac24,
  mint = 0x37bc87,
  wood = 0xa85c35;
function animal(parent, kind) {
  const root = group(parent),
    body = group(root),
    dino = kind === 0,
    c = [mint, 0xc36a34, 0x513d49, 0xe69a48][kind];
  const feet = [];
  if (dino) {
    put(body, 'ball', c, 0, 0.81, 0, 0.54, 0.68, 0.54);
    put(body, 'ball', 0xffdf82, 0, 0.78, 0.19, 0.46, 0.57, 0.43);
    for (let i = 0; i < 8; i++) {
      const r = 0.33 - i * 0.035;
      put(
        body,
        'ball',
        c,
        0,
        0.53 + i * i * 0.01,
        -0.36 - i * 0.13,
        r,
        r,
        r + 0.06,
      );
      if (i % 2 === 0)
        put(
          body,
          'cone',
          gold,
          0,
          0.55 + i * i * 0.01 + r,
          -0.36 - i * 0.13,
          0.12,
          0.3,
        );
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 0.49;
      put(
        body,
        'soft',
        i % 2 ? 0xff753c : gold,
        0,
        1.49 + 0.6 * Math.cos(a),
        -0.64 * Math.sin(a),
        0.2,
        0.42,
        0.32,
      ).rotation.x = -a;
    }
    put(body, 'ball', c, 0, 1.46, 0.05, 0.69, 0.62, 0.65);
    put(body, 'ball', 0x79d992, 0, 1.32, 0.54, 0.61, 0.35, 0.45);
    put(body, 'ball', ink, 0, 1.19, 0.89, 0.22, 0.065, 0.04);
    put(body, 'ball', pink, 0, 1.17, 0.907, 0.13, 0.032, 0.03);
    put(body, 'tube', 0xf04735, 0, 1.07, 0, 0.56, 0.18, 0.53);
    put(body, 'soft', 0xf04735, 0.52, 1, -0.32, 0.22, 0.46, 0.16).rotation.z =
      0.55;
  } else {
    put(body, 'ball', c, 0, 0.65, -0.12, 0.69, 0.61, 0.83);
    put(body, 'ball', cream, 0, 0.77, 0.27, 0.73, 0.65, 0.65);
    put(
      body,
      'tube',
      kind === 1 ? 0x238486 : 0xe94c54,
      0,
      0.39,
      0,
      0.7,
      0.21,
      0.8,
    );
    if (kind === 1) {
      put(body, 'tube', 0xfffaf1, 0, 1.41, 0.22, 0.45, 0.34);
      for (let i = -1; i <= 1; i++)
        put(
          body,
          'ball',
          0xfffaf1,
          i * 0.3,
          1.63 - 0.09 * Math.abs(i),
          0.23,
          0.31,
          0.31,
          0.38,
        );
    } else
      put(
        body,
        'ball',
        kind === 2 ? pink : gold,
        0,
        1.39,
        0.21,
        0.13,
        0.13,
        0.13,
      );
    for (const k of [-1, 1]) {
      put(body, 'ball', cream, k * 0.31, 0.12, -0.58, 0.13, 0.105, 0.156);
      if (kind === 1)
        put(
          body,
          'soft',
          0x1c706f,
          k * 0.14,
          0.42,
          -0.83,
          0.29,
          0.2,
          0.14,
        ).rotation.z = k * 0.44;
    }
    put(body, 'ball', 0x733942, 0, 0.71, 0.946, 0.115, 0.078, 0.06);
  }
  for (const k of [-1, 1]) {
    if (!dino) {
      put(
        body,
        'ball',
        k < 0 || kind === 2 ? c : 0xe18d4c,
        k * 0.385,
        0.86,
        0.324,
        0.38,
        0.5,
        0.54,
      );
      put(body, 'ball', c, k * 0.54, 1.23, 0.24, 0.225, 0.23, 0.12);
      put(body, 'ball', pink, k * 0.54, 1.23, 0.32, 0.148, 0.16, 0.065);
      put(body, 'ball', cream, k * 0.13, 0.6, 0.84, 0.19, 0.145, 0.14);
    } else {
      put(body, 'ball', 0x1f634c, k * 0.18, 1.47, 0.93, 0.05, 0.043, 0.035);
      put(body, 'ball', c, k * 0.52, 0.81, 0.19, 0.156, 0.28, 0.16).rotation.x =
        -0.65;
    }
    const y = dino ? 1.63 : 0.9,
      x = k * (dino ? 0.395 : 0.38),
      z = dino ? 0.52 : 0.84;
    put(body, 'ball', ink, x, y, z, 0.108, 0.13, 0.091);
    put(body, 'ball', 0xffffff, x + 0.024, y + 0.05, z + 0.074, 0.036);
    put(body, 'ball', pink, k * 0.51, y - 0.18, z - 0.015, 0.096, 0.048, 0.043);
    const foot = group(root, k * 0.31, 0.16, 0);
    put(foot, 'ball', dino ? 0x218d71 : wood, 0, 0, 0, 0.23, 0.16, 0.32);
    if (dino)
      for (let i = -1; i <= 1; i++)
        put(foot, 'ball', cream, i * 0.095, 0.01, 0.258, 0.054, 0.06, 0.09);
    feet.push(foot);
  }
  bake(body);
  return { root, body, feet };
}
function produce(g, i, x, y, z) {
  const p = group(g, x, y, z);
  if (i === 0) {
    put(p, 'cone', 0xff721c, 0, 0, 0, 0.2, 0.65).rotation.z = pi;
    for (let j = -1; j <= 1; j++)
      put(p, 'leaf', 0x58952d, j * 0.1, 0.43, 0, 0.07, 0.21, 0.09).rotation.z =
        -j * 0.48;
  } else if (i === 1) {
    for (let j = 0; j < 7; j++)
      put(
        p,
        'leaf',
        j % 2 ? 0x9ada32 : 0x5db937,
        0.15 * Math.sin(j),
        0,
        0.15 * Math.cos(j),
        0.18,
        0.25,
        0.18,
      );
  } else {
    put(p, 'ball', 0xec3426, 0, 0, 0, 0.29, 0.26, 0.28);
    put(p, 'leaf', 0x339849, 0, 0.25, 0, 0.18, 0.07, 0.17);
  }
  return p;
}
function foliage(g, x, y, z, r) {
  for (let j = 0; j < 6; j++) {
    const a = (j * tau) / 6;
    const l = put(
      g,
      'leaf',
      [0x137861, 0x369951, 0x8fc934][j % 3],
      x + r * 0.36 * Math.sin(a),
      y + 0.32 * r,
      z + r * 0.36 * Math.cos(a),
      r * 0.18,
      r * 0.58,
      r * 0.115,
    );
    l.rotation.set(0.65 + j * 0.09, a, 0, 'YXZ');
  }
}
function sign(g, label, x, y, z, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#fff3d2';
  ctx.textAlign = 'center';
  ctx.font = '900 78px system-ui';
  ctx.fillText(label, 256, 91, 494);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(
    new T.PlaneGeometry(2.5, 0.625),
    new T.MeshBasicMaterial({ map }),
  );
  g.add(m);
  m.position.set(x, y, z);
  return m;
}
function cafe(g, scene, s, rand) {
  const colors = [0xdb573d, 0x208477, 0xc64362];
  put(g, 'tube', 0x956147, 0, -0.47, 0, 18, 0.3);
  put(g, 'tube', 0xdeb887, 0, -0.23, 0, 9.4, 0.41);
  for (let i = -9; i <= 9; i++)
    for (let j = -9; j <= 9; j++)
      if (i * i + j * j < 84)
        put(
          g,
          'box',
          [0xf2cf9f, 0xecc196, 0xffdfb0][Math.floor(rand() * 3)],
          i,
          -0.055,
          j,
          0.988,
          0.11,
          0.988,
        );
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12,
      b = group(g, 12 * Math.sin(a), 0, 12 * Math.cos(a));
    b.rotation.y = a + pi;
    const h = 5 + rand() * 4;
    put(
      b,
      'box',
      [0xf58b65, 0xffce77, 0x75c8bf, 0xffad88][i % 4],
      0,
      h / 2,
      0,
      6.7,
      h,
      3,
    );
    put(b, 'box', cream, 0, h, 0, 7, 0.36, 3.4);
    for (const k of [-2, 0, 2]) {
      put(b, 'box', wood, k, 0.78, 1.76, 1.54, 0.37, 0.38);
      for (let j = -2; j <= 2; j++) {
        put(b, 'leaf', 0x25875b, k + j * 0.29, 1.04, 1.82, 0.23, 0.2, 0.25);
        put(b, 'leaf', j % 2 ? pink : gold, k + j * 0.29, 1.21, 1.98, 0.095);
      }
    }
    for (let k = -2; k <= 2; k += 2) {
      for (let y = 1.5; y < h - 1; y += 2.7) {
        put(b, 'box', cream, k, y, 1.53, 1.47, 2, 0.15);
        put(b, 'box', 0x37516a, k, y, 1.63, 1.23, 1.76, 0.1);
        put(b, 'box', cream, k, y, 1.72, 0.08, 1.8, 0.07);
        put(b, 'box', cream, k, y + 0.28, 1.72, 1.26, 0.09, 0.07);
      }
    }
  }
  for (const [i, p] of s.stalls.entries()) {
    const b = group(g, p.x, 0, p.z);
    put(b, 'soft', colors[i], 0, 0.55, 0, 3.15, 1.12, 1.3);
    put(b, 'soft', cream, 0, 1.1, 0, 3.32, 0.18, 1.42);
    for (const k of [-1, 1])
      put(b, 'tube', wood, k * 1.48, 1.65, -0.44, 0.085, 3.3);
    for (let j = -4; j <= 4; j++) {
      const c = j % 2 ? cream : colors[i];
      put(b, 'box', c, j * 0.39, 3.3, 0, 0.391, 0.14, 2.25).rotation.x = 0.27;
      put(b, 'ball', c, j * 0.39, 3, 1.07, 0.2, 0.23, 0.108);
    }
    b.userData.sign = sign(
      scene,
      ['CARROT', 'LETTUCE', 'TOMATO'][i],
      p.x,
      2.55,
      p.z + 0.48,
      ['#963326', '#116151', '#a52f48'][i],
    );
    for (let j = -2; j <= 2; j++)
      produce(b, i, j * 0.54, 1.47, rand() * 0.4 - 0.2).rotation.z = j * 0.15;
  }
  const friends = [];
  for (const [i, p] of s.tables.entries()) {
    const b = group(g, p.x, 0, p.z);
    put(b, 'tube', wood, 0, 0.47, 0, 0.19, 0.94);
    put(b, 'tube', cream, 0, 0.95, 0, 1.04, 0.15);
    put(b, 'tube', colors[i], 0, 0.85, 0, 1.02, 0.09);
    put(b, 'tube', 0xfefefe, 0, 1.05, 0, 0.41, 0.04);
    const pet = animal(scene, i + 2);
    pet.root.position.set(p.x, 0.54, p.z - 0.94);
    pet.root.rotation.y = i ? -0.48 : 0.48;
    friends.push(pet);
    put(b, 'tube', wood, 0, 0.25, -0.94, 0.57, 0.52);
    put(b, 'tube', wood, 0, 1.8, -1.6, 0.065, 3.6);
    for (let j = 0; j < 12; j++) {
      const sector = new T.Mesh(
        new T.ConeGeometry(1.88, 0.77, 3, 1, true, (j * pi) / 6, pi / 6),
        materials.get(j % 2 ? cream : colors[i]),
      );
      sector.position.set(0, 3.46, -1.6);
      b.add(sector);
    }
    put(b, 'ball', gold, 0, 3.91, -1.6, 0.13);
  }
  for (let j = 0; j < 38; j++) {
    const a = (j * tau) / 38,
      x = Math.sin(a) * 9,
      z = Math.cos(a) * 9;
    put(g, 'box', wood, x, 0.42, z, 0.13, 0.84, 0.13);
    put(g, 'box', wood, x, 0.76, z, 1.6, 0.12, 0.12).rotation.y = a;
    if (j % 3 === 0) {
      put(g, 'pot', 0xca6145, x, 0.38, z, 0.52, 0.77);
      foliage(g, x, 0.73, z, 1.14);
    }
  }
  for (const z of [-6, 0, 6])
    for (let i = -12; i <= 12; i++) {
      const y = 5 + i * i * 0.012;
      put(g, 'box', ink, i * 0.78, y, z, 0.81, 0.035, 0.035).rotation.z =
        i * 0.03;
      put(g, 'ball', 0xffef97, i * 0.78, y - 0.15, z, 0.105, 0.15, 0.105);
    }
  return friends;
}
function island(g, scene, s, rand) {
  const grass = [
    0x8aca51, 0x63bb7c, 0xcebb4d, 0x72cb98, 0x97cc54, 0x73b35b, 0xe2a659,
    0x65989e,
  ][s.level];
  put(g, 'tube', 0x21bccc, 0, -1.14, 0, 90, 0.4);
  put(g, 'tube', 0xffe3a0, 0, -0.65, 0, 15, 0.86);
  put(g, 'tube', grass, 0, -0.25, 0, 12.9, 0.5);
  for (let j = 0; j < 28; j++) {
    const a = j * 2.4,
      x = Math.sin(a),
      z = Math.cos(a),
      r = 24 + rand() * 19,
      h = 3 + rand() * 8;
    put(g, 'rock', 0x367782, x * r, 0, z * r, 5, h, 5);
    put(g, 'rock', 0x55a272, x * r, h * 0.64, z * r, 4, h * 0.4, 4);
    put(g, 'leaf', 0xfffaf0, x * 33, 12 + rand() * 5, z * 33, 6, 1.75, 4);
  }
  for (let j = 0; j < 90; j++) {
    const a = j * 2.4,
      r = 15 + rand() * 12;
    put(
      g,
      'leaf',
      0x98fff2,
      r * Math.sin(a),
      -0.915,
      r * Math.cos(a),
      0.2 + rand() * 1.6,
      0.026,
      0.095,
    );
  }
  for (let j = 0; j < 18; j++) {
    const a = (j * tau) / 18 + 0.18,
      b = group(g, 13.6 * Math.sin(a), 0, 13.6 * Math.cos(a));
    b.rotation.y = a;
    if (j % 3 !== 1) {
      const h = 3.8 + rand() * 2;
      for (let k = 0; k < 7; k++)
        put(
          b,
          'pot',
          k % 2 ? 0xbc6738 : 0x99542d,
          0,
          ((k + 0.35) * h) / 7,
          k * k * 0.02,
          0.28 - k * 0.014,
          h / 7 + 0.08,
        ).rotation.x = k * 0.044;
      for (let k = 0; k < 9; k++) {
        const f = group(b, 0, h, 0.78);
        f.rotation.y = k * 2.4;
        const col = [0x107953, 0x39aa51, 0x79c83c][k % 3];
        put(f, 'leaf', col, 0, 0.27, 0.81, 0.54, 0.17, 1.23).rotation.x = -0.25;
        put(f, 'leaf', col, 0, 0.15, 2.25, 0.43, 0.13, 1.04).rotation.x = 0.53;
      }
      for (let k = -1; k <= 1; k++)
        put(b, 'ball', wood, k * 0.27, h - 0.21, 1, 0.25);
    }
    for (let k = -2; k <= 2; k++) foliage(b, k, -0.16, 0, 0.8 + rand());
  }
  for (const p of s.blocks) {
    put(g, 'rock', 0x65787a, p.x, 0.21, p.z, 0.98, 0.71, 0.91);
    put(g, 'rock', 0x9da59a, p.x + 0.56, 0.14, p.z + 0.39, 0.48, 0.44, 0.47);
    foliage(g, p.x - 0.58, 0, p.z, 0.74);
  }
  for (let i = 0; i < 440; i++) {
    const a = i * 2.4,
      r = Math.sqrt(rand()) * 12.8,
      x = r * Math.sin(a),
      z = r * Math.cos(a);
    if (i % 4 === 0)
      put(
        g,
        'leaf',
        i % 8 ? 0x9fd354 : 0x69b85a,
        x,
        -0.015,
        z,
        0.4 + rand(),
        0.028,
        0.31 + rand() * 0.5,
      ).castShadow = false;
    for (let j = -1; j <= 1; j++)
      put(
        g,
        'cone',
        i % 3 ? 0x509d49 : 0xc9e466,
        x + j * 0.075,
        0.08,
        z,
        0.045,
        0.14 + rand() * 0.19,
      ).rotation.z = -j * 0.45;
    if (i % 6 === 0) {
      for (let j = 0; j < 5; j++)
        put(
          g,
          'leaf',
          i % 12 ? cream : 0xff7292,
          x + 0.102 * Math.cos(j * 1.257),
          0.23,
          z + 0.102 * Math.sin(j * 1.257),
          0.088,
          0.06,
          0.088,
        );
      put(g, 'leaf', gold, x, 0.27, z, 0.072);
    }
  }
  return s.eggs.map((p, i) => {
    const egg = group(scene, p.x, 0, p.z);
    put(egg, 'ball', 0xfff1bb, 0, 0, 0, 0.45, 0.59, 0.45);
    for (let j = 0; j < 14; j++) {
      const y = ((j % 5) - 2) * 0.177,
        r = 0.43 * Math.sqrt(1 - (y / 0.59) ** 2);
      put(
        egg,
        'leaf',
        [0xf56341, 0x19aa98, 0x9254db][i % 3],
        r * Math.sin(j * 2.4),
        y,
        r * Math.cos(j * 2.4),
        0.095,
      );
    }
    bake(egg);
    const ring = new T.Mesh(
      new T.TorusGeometry(0.68, 0.041, 6, 32),
      new T.MeshBasicMaterial({ color: 0xffdf55 }),
    );
    ring.rotation.x = pi / 2;
    ring.position.set(p.x, 0.06, p.z);
    scene.add(ring);
    return { p, egg, ring };
  });
}
export function renderer(canvas) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  const camera = new T.PerspectiveCamera(52, 1, 0.08, 110);
  let burst,
    scored,
    burstAt,
    scene,
    s,
    player,
    props,
    carry,
    sun,
    angle = 0,
    walk = 0,
    sets = [];
  function clear() {
    sun?.shadow.dispose();
    scene?.traverse((o) => {
      if (!o.isMesh) return;
      if (!Object.values(shapes).includes(o.geometry)) o.geometry.dispose();
      if (![...materials.values()].includes(o.material)) {
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
  }
  function setup(state) {
    clear();
    s = state;
    scene = new T.Scene();
    angle = 0.48;
    walk = 0;
    let seed = s.level + 1;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const sky = new T.Color(s.level % 3 === 2 ? 0xffcab1 : 0x91defd);
    scene.background = sky;
    scene.fog = new T.Fog(sky, 13, 48);
    scene.add(new T.HemisphereLight(0xfffafa, 0xffdfed, 1.65));
    sun = new T.DirectionalLight(s.level % 3 === 2 ? 0xffbb8c : 0xffedc6, 2.18);
    sun.position.set(9 * Math.cos(s.level), s.level % 3 === 2 ? 9 : 16, 7);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, {
      left: -16,
      right: 16,
      top: 16,
      bottom: -16,
      near: 0.1,
      far: 50,
    });
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.normalBias = 0.028;
    sun.shadow.bias = -0.00035;
    scene.add(sun);
    const env = group(scene);
    props = s.cafe ? cafe(env, scene, s, rand) : island(env, scene, s, rand);
    // Cull individual foreground props when they cross the chase camera.
    sets = env.children.filter((o) => o.isGroup);
    for (const b of sets) {
      scene.add(b);
      bake(b);
      // Include offset umbrellas and the full span of rotated palm leaves.
      b.userData.bounds = new T.Box3().setFromObject(b, true).expandByScalar(0.48);
    }
    bake(env);
    scored = 0;
    burstAt = -5;
    burst = group(scene);
    for (let i = 0; i < 16; i++)
      put(burst, 'rock', i % 3 ? gold : cream, 0, 0, 0, 0.08);
    player = animal(scene, s.cafe ? 1 : 0);
    carry = group(player.root, 0, 1.04, 0.97);
    if (s.cafe) {
      put(carry, 'tube', cream, 0, 0, 0, 0.45, 0.064);
      for (let i = 0; i < 3; i++) produce(carry, i, 0, 0.29, 0);
    }
  }
  const sight = new T.Ray(), contact = new T.Vector3();
  function draw({ state, yaw, moving, dt, goal, reduced }) {
    if (s !== state) setup(state);
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio, 1.7, Math.sqrt(1550000 / (w * h)));
    if (
      canvas.width !== Math.floor(w * ratio) ||
      canvas.height !== Math.floor(h * ratio)
    )
      gl.setSize(w * ratio, h * ratio, false);
    const { x, z } = s.hero,
      t = reduced ? 0 : performance.now() / 1000;
    if (s.score !== scored) {
      scored = s.score;
      burstAt = t;
      burst.position.set(x, 1, z);
    }
    const age = t - burstAt;
    burst.visible = !reduced && age < 0.75;
    if (burst.visible)
      burst.children.forEach((bit, i) => {
        const a = i * 2.4,
          r = 0.42 + age * 1.8;
        bit.position.set(
          Math.sin(a) * r,
          age * (5 + (i % 4)) - age * age * 8,
          Math.cos(a) * r,
        );
        bit.scale.setScalar(0.11 * (1 - age / 0.75));
      });
    if (moving !== null) {
      angle +=
        Math.atan2(Math.sin(moving - angle), Math.cos(moving - angle)) *
        Math.min(1, dt * 15);
      walk += dt * 16;
    }
    const stride = moving !== null && !reduced ? Math.sin(walk) : 0;
    player.root.position.set(x, s.y, z);
    player.root.rotation.y = angle;
    player.body.position.y = 0.05 * Math.abs(stride) + 0.023 * Math.sin(t * 3);
    player.body.rotation.z = stride * 0.052;
    player.feet.forEach((p, i) => {
      const k = i ? -1 : 1;
      p.position.z = stride * k * 0.22;
      p.position.y = 0.16 + Math.max(0, stride * k * 0.13);
    });
    carry.visible = s.held >= 0;
    carry.children.forEach((o, i) => (o.visible = !i || i === s.held + 1));
    if (s.cafe)
      props.forEach((p, i) => {
        p.body.position.y =
          0.03 * Math.sin(t * 4 + i) +
          (burst.visible && i === (scored - 1) % 2
            ? 0.45 * Math.abs(Math.sin(age * 8))
            : 0);
        p.root.rotation.y = Math.atan2(
          x - p.root.position.x,
          z - p.root.position.z,
        );
      });
    else
      props.forEach(({ p, egg, ring }, i) => {
        egg.visible = ring.visible = s.eggs.includes(p);
        egg.position.y = 0.76 + 0.1 * Math.sin(t * 2 + i);
        egg.rotation.y = t * 0.75;
      });
    const backX = Math.sin(yaw),
      backZ = Math.cos(yaw);
    const dist = w < h ? 7.25 : 6.15;
    camera.aspect = w / h;
    camera.fov = w < h ? 60 : 52;
    camera.updateProjectionMatrix();
    camera.position.set(x + backX * dist, 4.28 + 0.28 * s.y, z + backZ * dist);
    camera.lookAt(x - backX * 1.9, 1.18 + s.y * 0.4, z - backZ * 1.9);
    sight.origin.copy(camera.position);
    sight.direction.set(x, s.y + 0.72, z).sub(sight.origin);
    const distance = sight.direction.length();
    sight.direction.normalize();
    for (const b of sets) {
      const bounds = b.userData.bounds;
      b.visible = !bounds.containsPoint(sight.origin) &&
        (!sight.intersectBox(bounds, contact) || contact.distanceTo(sight.origin) > distance);
      if (b.userData.sign) b.userData.sign.visible = b.visible;
      if (
        s.cafe &&
        Math.abs(b.position.z) === 2 &&
        Math.abs(b.position.x) === 4
      )
        props[b.position.x < 0 ? 0 : 1].root.visible = b.visible;
    }
    gl.render(scene, camera);
    if (!goal) return;
    const pos = new T.Vector3(
      goal.x,
      s.cafe ? (s.held < 0 ? 3.95 : 2.64) : 1.75,
      goal.z,
    ).project(camera);
    return {
      x: (w * (1 + pos.x)) / 2,
      y: (h * (1 - pos.y)) / 2,
      behind: pos.z > 1,
    };
  }
  return {
    draw,
    dispose() {
      clear();
      gl.dispose();
    },
  };
}
