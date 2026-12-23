import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const materials = new Map();
export function finish(color, metalness = 0.06, roughness = 0.76) {
  if (color.isMaterial) return color;
  const key = [color, metalness, roughness].join();
  if (!materials.has(key)) materials.set(key, new T.MeshStandardMaterial({ color, metalness, roughness }));
  return materials.get(key);
}
export function mesh(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, finish(material));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
export function box(p, c, x, y, z, w, h, d, r = 0) {
  return mesh(p, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), c, x, y, z);
}
export function tube(p, c, x, y, z, r, h, top = r, n = 12) {
  return mesh(p, new T.CylinderGeometry(top, r, h, n), c, x, y, z);
}
export function group(p, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  p.add(g);
  return g;
}
// Batch stationary geometry. All inputs are single-material meshes in local coordinates.
export function batch(g, shadow = true) {
  const sets = new Map();
  g.updateWorldMatrix(true, true);
  const inv = g.matrixWorld.clone().invert();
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
  for (const [mat, geos] of sets) {
    const m = mesh(g, mergeGeometries(geos), mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
  }
  return g;
}
function patch(p, mat, points) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3));
  const indices = [];
  for (let i = 2; i < points.length; i++) indices.push(0, i - 1, i);
  g.setIndex(indices);
  g.computeVertexNormals();
  return mesh(p, g, mat);
}
function strip(p, c, points, r) {
  const line = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
  return mesh(p, new T.TubeGeometry(line, points.length * 3, r, 5, false), c);
}
const black = finish(0x111924, 0.24, 0.44),
  trim = finish(0x303843, 0.55, 0.32),
  alloy = finish(0xc1cbd4, 0.74, 0.23);
const glass = finish(0x32495e, 0.64, 0.13);
glass.side = T.DoubleSide;
const red = new T.MeshBasicMaterial({ color: 0xff2435 });
const lamp = new T.MeshBasicMaterial({ color: 0xfff9df });
export const paints = [0xf8faf6, 0x3477ba, 0xe74b39, 0x213447, 0x9dbbbd, 0xe9dfd4];
export const playerPaint = 0xffaf0b;
function wheel(p, side, z, detail) {
  const hub = group(p, side * 0.837, 0.36, z),
    rim = group(hub);
  const disc = (c, x, r, w, n = 24) => {
    tube(rim, c, x * side, 0, 0, r, w, r, n).rotation.z = Math.PI / 2;
  };
  disc(0x111621, 0, 0.354, 0.207);
  disc(trim, 0.105, 0.254, 0.021);
  disc(black, 0.119, 0.211, 0.012);
  disc(alloy, 0.126, 0.064, 0.018, 12);
  for (let i = 0; i < 5; i++) {
    const spoke = group(rim);
    spoke.rotation.x = (i * Math.PI * 2) / 5;
    box(spoke, alloy, side * 0.127, 0.139, 0, 0.022, 0.202, 0.045).rotation.x = 0.17;
    if (detail) box(spoke, alloy, side * 0.127, 0.151, -0.052, 0.021, 0.14, 0.021).rotation.x = -0.19;
  }
  batch(rim);
  return { hub, rim };
}
export function vehicle(parent, color, detail = false) {
  const root = group(parent),
    body = group(root);
  const paint = finish(color, 0.34, 0.24);
  paint.side = T.DoubleSide;
  // Loft a continuous shoulder and hood, with recessed lower valances.
  const rows = [
    [-2.18, 0.72, 0.66],
    [-2.09, 0.84, 0.75],
    [-1.8, 0.9, 0.835],
    [-1.32, 0.93, 0.92],
    [-0.75, 0.895, 0.955],
    [-0.2, 0.89, 0.974],
    [0.72, 0.896, 1.006],
    [1.34, 0.93, 1.04],
    [1.85, 0.918, 1.01],
    [2.1, 0.87, 0.96],
    [2.18, 0.77, 0.868],
  ];
  const positions = [],
    indices = [];
  rows.forEach(([z, w, h], i) => {
    const section = [
      [-0.87, 0.21],
      [-0.98, 0.34],
      [-1, h - 0.144],
      [-0.975, h - 0.056],
      [-0.85, h - 0.012],
      [-0.68, h],
      [0, h + 0.017],
      [0.68, h],
      [0.85, h - 0.012],
      [0.975, h - 0.056],
      [1, h - 0.144],
      [0.98, 0.34],
      [0.87, 0.21],
    ];
    const n = section.length;
    section.forEach(([u, y], j) => {
      positions.push(w * u, y, z);
      const k = i * n + j;
      if (i && j) indices.push(k - n - 1, k - 1, k, k - n - 1, k, k - n);
    });
    if (i === 0 || i === rows.length - 1)
      patch(
        body,
        paint,
        section.map(([u, y]) => [w * u, y, z]),
      );
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  mesh(body, geo, paint);
  box(body, black, 0, 0.231, 0, 1.65, 0.13, 4.22, 0.055);
  // Panoramic glass, roof, windscreen pillars and mirrors.
  patch(body, glass, [
    [-0.813, 0.955, -0.94],
    [0.813, 0.955, -0.94],
    [0.624, 1.423, -0.28],
    [-0.624, 1.423, -0.28],
  ]);
  patch(body, glass, [
    [-0.637, 1.422, 0.639],
    [0.637, 1.422, 0.639],
    [0.8, 1.064, 1.535],
    [-0.8, 1.064, 1.535],
  ]);
  box(body, paint, 0, 1.414, 0.19, 1.31, 0.083, 1.01, 0.04);
  if (detail) box(body, glass, 0, 1.452, 0.19, 1.137, 0.023, 0.811, 0.011);
  for (const s of [-1, 1]) {
    const A = [s * 0.819, 0.956, -0.94],
      B = [s * 0.63, 1.421, -0.28],
      C = [s * 0.646, 1.421, 0.64],
      D = [s * 0.81, 1.064, 1.535];
    patch(body, glass, [A, B, C, D, [s * 0.863, 0.967, 0.2]]);
    strip(body, paint, [A, B, C, D], 0.037);
    strip(body, black, [A, [s * 0.866, 0.967, 0.2], D], 0.016);
    patch(body, paint, [C, D, [s * 0.875, 1, 0.88]]);
    strip(
      body,
      black,
      [
        [s * 0.64, 1.42, 0.36],
        [s * 0.854, 0.983, 0.408],
      ],
      0.033,
    );
    box(body, black, s * 0.9, 0.988, -0.65, 0.195, 0.051, 0.084, 0.023);
    box(body, paint, s * 0.983, 1.026, -0.664, 0.18, 0.108, 0.199, 0.052);
    box(body, glass, s * 0.986, 1.029, -0.564, 0.151, 0.08, 0.013);
    box(body, trim, s * 0.89, 0.264, 0, 0.078, 0.109, 1.89, 0.034);
    box(body, alloy, s * 0.898, 0.819, 0.319, 0.018, 0.032, 0.19, 0.008);
    if (detail) {
      strip(
        body,
        trim,
        [
          [s * 0.9, 0.839, 0.55],
          [s * 0.9, 0.65, 0.545],
          [s * 0.891, 0.37, 0.493],
        ],
        0.006,
      );
      strip(
        body,
        paint,
        [
          [s * 0.41, 0.764, -2.03],
          [s * 0.53, 0.9, -1.52],
          [s * 0.61, 0.963, -0.94],
        ],
        0.014,
      );
    }
    for (const z of [-1.32, 1.32]) {
      tube(body, black, s * 0.92, 0.35, z, 0.385, 0.032, 0.385, 24).rotation.z = 1.571;
      const arc = Array.from({ length: 9 }, (_, i) => [
        s * 0.935,
        0.36 + 0.39 * Math.sin((i * Math.PI) / 8),
        z + 0.39 * Math.cos((i * Math.PI) / 8),
      ]);
      strip(body, trim, arc, 0.017);
    }
    // LED headlamps, side intakes, tail lights and twin exhausts.
    const lights = group(body, s * 0.568, 0.638, -2.15);
    lights.rotation.y = -s * 0.24;
    box(lights, black, 0, 0, 0, 0.458, 0.119, 0.067, 0.029);
    box(lights, lamp, 0, 0.016, -0.036, 0.397, 0.037, 0.018, 0.009);
    box(body, trim, s * 0.61, 0.39, -2.162, 0.253, 0.164, 0.06, 0.026);
    box(body, black, s * 0.559, 0.776, 2.178, 0.506, 0.141, 0.063, 0.028).rotation.y = s * 0.084;
    box(body, red, s * 0.553, 0.798, 2.216, 0.445, 0.037, 0.024, 0.01).rotation.y = s * 0.084;
    box(body, red, s * 0.739, 0.756, 2.203, 0.061, 0.081, 0.023);
    tube(body, alloy, s * 0.586, 0.28, 2.178, 0.086, 0.106).rotation.x = 1.571;
    tube(body, black, s * 0.586, 0.28, 2.235, 0.065, 0.016).rotation.x = 1.571;
  }
  box(body, black, 0, 0.404, -2.189, 0.82, 0.239, 0.039, 0.019);
  box(body, black, 0, 0.266, -2.139, 1.642, 0.056, 0.14, 0.026);
  box(body, trim, 0, 0.322, 2.145, 1.573, 0.19, 0.111, 0.055);
  box(body, black, 0, 0.79, 2.181, 0.747, 0.081, 0.026);
  box(body, alloy, 0, 0.786, 2.197, 0.073, 0.047, 0.009);
  box(body, black, 0, 0.557, 2.19, 0.531, 0.187, 0.035, 0.015);
  box(body, 0xf8f4da, 0, 0.557, 2.212, 0.455, 0.122, 0.018);
  if (detail) {
    for (let i = -3; i <= 3; i++) box(body, trim, i * 0.046, 0.56, 2.224, 0.019, 0.065, 0.007);
    box(body, trim, 0, 0.994, 2.025, 1.643, 0.052, 0.134, 0.024);
    for (const side of [-1, 1])
      box(body, red, side * 0.622, 0.747, 2.216, 0.256, 0.022, 0.012).rotation.y = side * 0.084;
    strip(
      body,
      trim,
      [
        [-0.785, 0.986, 1.92],
        [0, 1.02, 1.94],
        [0.785, 0.986, 1.92],
      ],
      0.009,
    );
    for (let j = 1; j < 7; j++) {
      const u = j / 7;
      box(body, trim, 0, 1.421 - 0.358 * u, 0.645 + 0.896 * u, 1.21 + 0.32 * u, 0.006, 0.009);
    }
    for (let i = -2; i <= 2; i++) box(body, black, i * 0.147, 0.252, 2.166, 0.029, 0.123, 0.124);
  }
  batch(body);
  const wheels = [-1.32, 1.32].flatMap((z) => [-1, 1].map((s) => wheel(root, s, z, detail)));
  const stop = box(root, red, 0, 1.15, 1.325, 0.6, 0.048, 0.044);
  const reverse = box(root, lamp, 0, 0.734, 2.193, 0.525, 0.033, 0.025);
  stop.visible = reverse.visible = false;
  if (!detail) {
    stop.removeFromParent();
    reverse.removeFromParent();
  }
  return { root, wheels, stop, reverse };
}
