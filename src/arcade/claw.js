import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const palette = ['#ffaf68', '#ff93b2', '#fff7e4', '#95e4e5', '#bba0ff', '#ffda82'];
const dark = '#35203b',
  milk = '#fff6de';
export function create(canvas, state) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-4, 4, 4, -4, 0.1, 80);
  const pmrem = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room).texture;
  pmrem.dispose();
  room.dispose();
  scene.environmentIntensity = 0.33;
  scene.add(new T.HemisphereLight(0xfffaff, 0xe6acff, 0.92));
  const key = new T.DirectionalLight(0xfff2d9, 1.65);
  key.position.set(-5, 9, 5);
  scene.add(key);
  const rim = new T.DirectionalLight(0x85faff, 1.85);
  rim.position.set(2, 3, -5);
  scene.add(rim);
  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    return g;
  }
  const mats = new Map();
  function paint(color) {
    if (typeof color !== 'string') return color;
    if (!mats.has(color)) mats.set(color, new T.MeshStandardMaterial({ color, roughness: 0.38 }));
    return mats.get(color);
  }
  const chrome = new T.MeshStandardMaterial({
    color: 0xeffaff,
    metalness: 0.94,
    roughness: 0.21,
    envMapIntensity: 1.45,
  });
  const glow = (color) => new T.MeshBasicMaterial({ color });
  const aqua = glow('#9cfff7'),
    light = glow('#fff4ad'),
    pink = glow('#ff82cf');
  function mesh(g, geo, c, x, y, z) {
    const m = new T.Mesh(geo, paint(c));
    m.position.set(x, y, z);
    g.add(m);
    return m;
  }
  const sphere = new T.SphereGeometry(1, 22, 14);
  function oval(g, c, x, y, z, w, h = w, d = w, angle = 0) {
    const m = mesh(g, sphere, c, x, y, z);
    m.scale.set(w, h, d);
    m.rotation.z = angle;
    return m;
  }
  function box(g, c, x, y, z, w, h, d, r = 0.05) {
    return mesh(g, new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z);
  }
  function pipe(g, c, x, y, z, r, h) {
    return mesh(g, new T.CylinderGeometry(r, r, h, 32), c, x, y, z);
  }
  function ring(g, c, x, y, z, r, t) {
    const m = mesh(g, new T.TorusGeometry(r, t, 10, 56), c, x, y, z);
    m.rotation.x = Math.PI / 2;
    return m;
  }
  // Batch the fabric pieces of each doll. Fine grain follows its surface as it compresses.
  const fabric = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  fabric.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 fiber;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfiber=position;');
    shader.fragmentShader =
      'varying vec3 fiber;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float grain=fract(sin(dot(floor(fiber*145.),vec3(15.7,75.1,18.3)))*1954.);
      outgoingLight*=.9+.18*grain;
      outgoingLight+=.22*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      #include <opaque_fragment>`,
      );
  };
  function plush({ id, kind }) {
    const g = group(scene),
      body = group(g),
      face = group(body, 0, 0.86, 0);
    face.rotation.x = -0.32;
    const panda = kind === 'panda',
      cat = kind === 'kitten',
      bunny = kind === 'bunny';
    const c = panda ? milk : palette[[0, 1, 2, 3, 4, 2, 5, 0, 1, 4, 3, 2][id % 12]],
      limb = panda ? '#433852' : c;
    oval(body, c, 0, 0.445, 0, 0.48, 0.46, 0.41);
    oval(body, milk, 0, 0.404, 0.254, 0.34, 0.34, 0.19);
    oval(face, c, 0, 0, 0, 0.616, 0.52, 0.51);
    for (const side of [-1, 1]) {
      const earX = (bunny ? 0.278 : 0.41) * side,
        earH = bunny ? 0.39 : 0.192;
      oval(face, limb, earX, 0.39, 0, 0.18, earH, 0.144, -side * 0.24);
      if (!panda) oval(face, '#ff849f', earX, 0.4, 0.082, 0.105, earH * 0.72, 0.073, -side * 0.24);
      oval(body, limb, side * 0.478, 0.47, 0.083, 0.178, 0.26, 0.189, side * 0.58);
      oval(body, limb, side * 0.29, 0.18, 0.28, 0.209, 0.185, 0.222);
      oval(body, '#ffc0ae', side * 0.29, 0.177, 0.473, 0.102, 0.091, 0.034);
      if (panda) oval(face, limb, side * 0.245, 0.034, 0.435, 0.15, 0.18, 0.069, side * 0.48);
      oval(face, dark, side * 0.235, 0.041, panda ? 0.5 : 0.466, 0.066, 0.08, 0.048);
      oval(face, '#ffffff', side * 0.235 - 0.016, 0.071, panda ? 0.543 : 0.507, 0.019);
      oval(face, '#ff7595', side * 0.35, -0.073, 0.415, 0.085, 0.044, 0.024);
      if (cat)
        for (const y of [-0.1, -0.04])
          oval(face, dark, side * 0.477, y, 0.337, 0.078, 0.011, 0.014, side * y);
      oval(face, milk, side * 0.065, -0.099, 0.491, 0.098, 0.081, 0.052);
    }
    oval(face, dark, 0, -0.051, 0.538, 0.064, 0.043, 0.029);
    oval(body, '#ef4067', 0, 0.49, 0.471, 0.068);
    for (const side of [-1, 1])
      oval(body, '#ff5278', side * 0.111, 0.49, 0.439, 0.094, 0.088, 0.045, side * 0.34);
    body.updateMatrixWorld(true);
    const parts = [];
    body.traverse((m) => {
      if (!m.isMesh) return;
      const geo = m.geometry.clone().applyMatrix4(m.matrixWorld);
      const colors = new Float32Array(geo.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) m.material.color.toArray(colors, i);
      geo.setAttribute('color', new T.BufferAttribute(colors, 3));
      parts.push(geo);
    });
    g.remove(body);
    mesh(g, mergeGeometries(parts), fabric, 0, 0, 0);
    g.rotation.y = Math.sin(id * 7) * 0.48;
    return g;
  }
  const cabinet = group(scene),
    plum = '#593788',
    shell = '#b177e4';
  box(cabinet, plum, 0, 2.22, -2.62, 6.99, 4.74, 0.24);
  box(cabinet, '#352865', 0, 2.2, -2.48, 6.55, 4.27, 0.14);
  for (let i = 0; i < 40; i++) {
    const x = Math.sin(i * 43) * 3,
      y = 1.1 + ((i * 0.781) % 3.07);
    oval(cabinet, i % 2 ? pink : light, x, y, -2.385, 0.017 + (i % 3) * 0.009);
    if (i % 5 === 0) {
      oval(cabinet, light, x, y, -2.38, 0.035, 0.17, 0.036);
      oval(cabinet, light, x, y, -2.38, 0.124, 0.034, 0.036);
    }
  }
  for (let i = 0; i < 14; i++)
    oval(cabinet, shell, i * 0.435 - 2.8275, 0.39, -2.39, 0.56, 0.76 + 0.32 * Math.sin(i * 2), 0.22);
  for (const side of [-1, 1]) {
    box(cabinet, shell, side * 3.39, 2.19, -2.41, 0.26, 4.68, 0.32);
    box(cabinet, aqua, side * 3.29, 2.17, -2.22, 0.068, 4.5, 0.08);
    box(cabinet, plum, side * 3.42, 0.04, 0, 0.22, 0.48, 5.22);
    box(cabinet, pink, side * 3.39, 0.29, 0, 0.1, 0.07, 5.15);
    box(cabinet, chrome, side * 3.32, 4.36, 0, 0.14, 0.15, 5.04);
    box(cabinet, aqua, side * 3.32, 4.445, 0, 0.063, 0.026, 5.03);
    box(
      cabinet,
      new T.MeshStandardMaterial({ color: 0xb8eaff, transparent: true, opacity: 0.13, depthWrite: false }),
      side * 3.43,
      2.3,
      0,
      0.046,
      4.2,
      5,
    );
  }
  box(cabinet, shell, 0, 4.51, -2.51, 7.1, 0.29, 0.39);
  box(cabinet, pink, 0, 4.45, -2.295, 6.66, 0.058, 0.05);
  box(cabinet, plum, 0, -0.225, 0, 7.06, 0.43, 5.42, 0.16);
  box(cabinet, '#ce93d9', 0, -0.047, 0, 6.66, 0.09, 5.13);
  box(cabinet, pink, 0, -0.21, 2.71, 6.54, 0.062, 0.04);
  for (let i = -3; i <= 3; i++)
    for (let j = -2; j <= 2; j++) oval(cabinet, '#eebae4', i, 0.003, j, 0.073, 0.007, 0.073);
  pipe(cabinet, glow('#241433'), -2.4, 0.014, 1.65, 0.766, 0.024);
  ring(cabinet, aqua, -2.4, 0.066, 1.65, 0.77, 0.06);
  const shadows = [],
    dolls = [];
  const shade = document.createElement('canvas');
  shade.width = shade.height = 64;
  const ctx = shade.getContext('2d'),
    rad = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  rad.addColorStop(0, '#230942dd');
  rad.addColorStop(1, '#23094200');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new T.CanvasTexture(shade);
  for (const toy of state.toys) {
    dolls[toy.id] = plush(toy);
    const sh = mesh(
      scene,
      new T.PlaneGeometry(1.93, 1.65),
      new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
      0,
      0.018,
      0,
    );
    sh.rotation.x = -Math.PI / 2;
    shadows[toy.id] = sh;
  }
  const rail = group(scene, 0, 4.34),
    cable = pipe(scene, chrome, 0, 0, 0, 0.049, 1);
  box(rail, chrome, 0, 0, 0, 6.83, 0.14, 0.2);
  box(rail, aqua, 0, 0, 0.109, 6.5, 0.036, 0.017);
  const slider = group(rail);
  box(slider, '#fb537e', 0, 0, 0, 0.76, 0.32, 0.53, 0.12);
  box(slider, light, 0, 0, 0.265, 0.37, 0.071, 0.044);
  const claw = group(scene),
    arms = [];
  pipe(claw, chrome, 0, 0.18, 0, 0.284, 0.4);
  pipe(claw, '#ff4779', 0, 0.17, 0, 0.316, 0.239);
  ring(claw, light, 0, 0.098, 0, 0.317, 0.019);
  oval(claw, chrome, 0, 0, 0, 0.347, 0.154, 0.347);
  for (let i = 0; i < 3; i++) {
    const hinge = group(claw);
    hinge.rotation.y = (i * 2 * Math.PI) / 3 + Math.PI + 0.24;
    const arm = group(hinge, 0, 0, 0.194);
    arms.push(arm);
    const path = new T.CatmullRomCurve3(
      [
        [0, 0],
        [0.36, -0.28],
        [0.51, -0.65],
        [0.44, -0.97],
        [0.19, -1.18],
      ].map(([z, y]) => new T.Vector3(0, y, z)),
    );
    mesh(arm, new T.TubeGeometry(path, 24, 0.069, 10, false), chrome, 0, 0, 0);
    oval(arm, chrome, 0, 0, 0, 0.123);
    oval(arm, '#48344e', 0, -1.16, 0.2, 0.095, 0.082, 0.125);
    oval(arm, pink, 0, -1.171, 0.164, 0.077, 0.054, 0.106);
  }
  // A faint, constant shadow supplies depth without indicating grip quality.
  const clawShadow = mesh(scene, new T.PlaneGeometry(1.7, 1.7),
    new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, opacity: .32 }), 0, .022, 0);
  clawShadow.rotation.x = -Math.PI / 2;
  const size = new T.Vector2();
  return (s) => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.getSize(size);
    if (size.x !== w || size.y !== h) {
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      renderer.setSize(w, h, false);
      const v = Math.max(7.6, (7.44 * h) / w) / 2;
      camera.top = v;
      camera.bottom = -v;
      camera.right = (v * w) / h;
      camera.left = -camera.right;
      camera.position.set(0, 15.45, 20);
      camera.lookAt(0, 2.1, 0);
      camera.updateProjectionMatrix();
    }
    dolls.forEach((m) => (m.visible = false));
    shadows.forEach((m) => (m.visible = false));
    for (const a of s.toys) {
      const m = dolls[a.id],
        sh = shadows[a.id];
      m.visible = true;
      m.position.set(a.x, a.y, a.z);
      m.scale.set(1 - a.squeeze, 1 + a.squeeze * 0.56, 1 - a.squeeze * 0.55);
      m.rotation.set(a.pitch, a.yaw, a.tilt);
      sh.visible = a.y >= 0;
      sh.position.set(a.x, 0.018, a.z);
      sh.material.opacity = 0.92 / (1 + a.y * 2);
    }
    rail.position.z = s.z;
    slider.position.x = s.x;
    claw.position.set(s.x, s.y, s.z);
    cable.position.set(s.x, (s.y + 4.34) / 2, s.z);
    cable.scale.y = 4.34 - s.y;
    arms.forEach((a, i) => (a.rotation.x = -0.49 + s.grip * 0.74 - (s.phase === "close" ? s.fingers[i] * .13 : 0)));
    clawShadow.position.set(s.x, .022, s.z);
    renderer.render(scene, camera);
  };
}
