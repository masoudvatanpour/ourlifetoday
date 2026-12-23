import {
  T,
  seed,
  map,
  grain,
  mat,
  flat,
  group,
  mesh,
  box,
  cyl,
  ball,
  ring,
  rod,
  batch,
  lightMap,
  renderer,
  fadeTexture,
} from './art.js';
const brass = mat(0xf1b955, 0.68, 0.26);
function piece(id, chess) {
  const g = new T.Group(),
    white = id[0] === 'w',
    kind = id[1];
  const m = mat(chess ? (white ? 0xe5d4b8 : 0x2b3140) : white ? 0xc5331d : 0xecd6b7, 0.18, 0.26);
  function turn(points, material = m) {
    const lathe = new T.LatheGeometry(
      points.map((p) => new T.Vector2(...p)),
      36,
    );
    mesh(g, lathe, material);
  }
  if (!chess) {
    for (let j = 0; j < (kind === 'k' ? 2 : 1); j++) {
      const y = 0.108 + j * 0.21;
      cyl(g, m, 0, y, 0, 0.414, 0.18, 0.408, 52);
      ring(g, m, 0, y + 0.084, 0, 0.379, 0.035);
      ring(g, m, 0, y - 0.073, 0, 0.379, 0.036);
      ring(g, brass, 0, y + 0.094, 0, 0.316, 0.012);
      ring(g, m, 0, y + 0.098, 0, 0.241, 0.024);
      ring(g, brass, 0, y, 0, 0.413, 0.009);
    }
    if (kind === 'k') {
      const star = new T.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.092 : 0.2;
        star[i ? 'lineTo' : 'moveTo'](r * Math.sin((i * Math.PI) / 5), r * Math.cos((i * Math.PI) / 5));
      }
      star.closePath();
      mesh(
        g,
        new T.ExtrudeGeometry(star, { depth: 0.02, bevelSize: 0.009, bevelThickness: 0.01, bevelSegments: 2 }),
        brass,
        0,
        0.432,
        0,
      ).rotation.x = -Math.PI / 2;
    }
    return batch(g, true);
  }
  turn([
    [0, 0.01],
    [0.32, 0.01],
    [0.358, 0.042],
    [0.364, 0.087],
    [0.35, 0.121],
    [0.304, 0.145],
    [0.3, 0.18],
    [0.26, 0.216],
    [0.238, 0.22],
    [0.21, 0.246],
    [0.172, 0.315],
    [0.145, 0.405],
    [0.137, 0.482],
    [0.168, 0.536],
    [0.235, 0.56],
    [0.239, 0.608],
    [0.185, 0.637],
    [0, 0.637],
  ]);
  ring(g, brass, 0, 0.161, 0, 0.307, 0.013);
  if (kind === 'p') {
    ball(g, m, 0, 0.8, 0, 0.224, 24);
    g.scale.set(0.8, 0.74, 0.8);
  }
  if (kind === 'r') {
    cyl(g, m, 0, 0.726, 0, 0.224, 0.246, 0.295);
    ring(g, m, 0, 0.844, 0, 0.281, 0.031);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      box(g, m, 0.233 * Math.sin(a), 0.919, 0.233 * Math.cos(a), 0.156, 0.17, 0.134, 0.015).rotation.y = a;
    }
  }
  if (kind === 'n') {
    const horse = new T.Shape();
    horse.moveTo(-0.28, 0.5);
    horse.bezierCurveTo(-0.34, 0.82, -0.19, 1.07, 0.04, 1.116);
    horse.lineTo(0.05, 1.235);
    horse.lineTo(0.173, 1.069);
    horse.lineTo(0.206, 0.982);
    horse.lineTo(0.391, 0.833);
    horse.lineTo(0.33, 0.699);
    horse.lineTo(0.2, 0.753);
    horse.lineTo(0.154, 0.736);
    horse.lineTo(0.045, 0.812);
    horse.quadraticCurveTo(0.02, 0.77, 0.218, 0.5);
    horse.closePath();
    const head = mesh(
      g,
      new T.ExtrudeGeometry(horse, { depth: 0.173, bevelSegments: 4, bevelSize: 0.041, bevelThickness: 0.066 }),
      m,
      0,
      0,
      -0.087,
    );
    for (let i = 0; i < 6; i++) ball(g, m, -0.282 + i * i * 0.009, 0.677 + i * 0.083, 0, 0.066);
    for (const d of [-1, 1]) ball(g, brass, 0.134, 0.978, d * 0.158, 0.035);
    g.rotation.y = white ? 0.27 : Math.PI + 0.27;
  }
  if (kind === 'b') {
    turn([
      [0, 0.599],
      [0.154, 0.618],
      [0.196, 0.697],
      [0.202, 0.785],
      [0.174, 0.89],
      [0.07, 1.048],
      [0, 1.097],
    ]);
    ball(g, brass, 0, 1.083, 0, 0.052);
    for (const d of [-1, 1]) rod(g, brass, [-0.13, 0.884, d * 0.126], [0.044, 0.741, d * 0.197], 0.022);
  }
  if (kind === 'q' || kind === 'k') {
    turn([
      [0, 0.63],
      [0.171, 0.62],
      [0.167, 0.764],
      [0.213, 0.867],
      [0.28, 0.964],
      [0.283, 1.005],
      [0, 1.005],
    ]);
    ring(g, brass, 0, 0.845, 0, 0.208, 0.018);
    if (kind === 'q') {
      ball(g, m, 0, 1, 0, 0.199);
      ball(g, brass, 0, 1.211, 0, 0.056);
      for (let i = 0; i < 9; i++)
        ball(g, brass, 0.246 * Math.cos(i * 0.698), 1.028, 0.246 * Math.sin(i * 0.698), 0.047);
    } else {
      ring(g, m, 0, 1.016, 0, 0.231, 0.052);
      ball(g, m, 0, 1.048, 0, 0.14);
      box(g, brass, 0, 1.294, 0, 0.102, 0.39, 0.1, 0.012);
      box(g, brass, 0, 1.329, 0, 0.31, 0.107, 0.101, 0.012);
    }
  }
  return batch(g, true);
}
function slab(scene, flip) {
  const rand = seed(87951),
    frame = group(scene);
  const finish = (base, wood = false) => {
    const tex = map(512, 512, (c, w, h) => {
      c.fillStyle = base;
      c.fillRect(0, 0, w, h);
      for (let j = 0; j < 1760; j++) {
        const y = rand() * h;
        c.strokeStyle = rand() > 0.5 ? '#ffd59018' : '#24130519';
        c.lineWidth = rand() * 1.65;
        c.beginPath();
        c.moveTo(0, y);
        c.bezierCurveTo(173, y + rand() * 26, 376, y - rand() * 46, 520, y + rand() * 8);
        c.stroke();
      }
      grain(c, w, h, wood ? 19 : 11, rand);
    });
    return new T.MeshStandardMaterial({ map: tex, roughness: 0.43, metalness: 0.08 });
  };
  const base = finish('#61331e', true),
    tiles = [finish('#ebc995'), finish('#21605b')];
  box(frame, base, 0, -0.212, 0, 8.86, 0.36, 8.86, 0.105);
  box(frame, brass, 0, -0.21, 0, 8.875, 0.035, 8.875, 0.012);
  box(frame, brass, 0, -0.046, 0, 8.12, 0.065, 8.12, 0.029);
  for (let j = 0; j < 64; j++) {
    const m = box(
      frame,
      tiles[(j + (j >> 3)) % 2],
      (j % 8) - 3.5,
      -0.042,
      (j >> 3) - 3.5,
      0.998,
      0.084,
      0.998,
      0.009,
    );
    m.rotation.y = ((j % 3) * Math.PI) / 2;
  }
  batch(frame);
  frame.children.forEach((p) => (p.receiveShadow = true));
  const letters = map(1024, 1024, (c, w) => {
    c.fillStyle = '#ffe8af';
    c.font = 'bold 24px Georgia';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    for (let i = 0; i < 8; i++) {
      const a = flip ? 7 - i : i,
        x = w * (0.5 + (i - 3.5) / 8.86);
      for (const k of [25, 999]) {
        c.fillText('abcdefgh'[a], x, k);
        c.fillText(8 - a, k, x);
      }
    }
  });
  const labels = mesh(
    scene,
    new T.PlaneGeometry(8.86, 8.86),
    new T.MeshBasicMaterial({ map: letters, transparent: true, depthWrite: false }),
    0,
    -0.023,
    0,
  );
  labels.rotation.x = -Math.PI / 2;
  return { frame, labels };
}
export function createTable(canvas, gl, chess) {
  const engine = renderer(canvas, gl),
    scene = new T.Scene(),
    camera = new T.OrthographicCamera(-4.6, 4.6, 4.6, -4.6, 0.1, 50);
  engine.r.shadowMap.enabled = true;
  engine.r.shadowMap.type = T.PCFSoftShadowMap;
  scene.add(new T.HemisphereLight(0xfff4df, 0xc6bccf, 0.98));
  lightMap(scene, '#ffedbc', '#875e34');
  const key = new T.DirectionalLight(0xfffffc, 1.72);
  key.position.set(-4, 10, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -6, right: 6, bottom: -6, top: 6, near: 1, far: 24 });
  key.shadow.normalBias = 0.016;
  key.shadow.bias = -0.00024;
  scene.add(key);
  const rim = new T.DirectionalLight(0xdfffff, 1.17);
  rim.position.set(4, 4, -6);
  scene.add(rim);
  const boards = [slab(scene, false), slab(scene, true)];
  boards[1].frame.removeFromParent();
  const ao = new T.MeshBasicMaterial({
    map: fadeTexture(),
    transparent: true,
    opacity: 0.84,
    color: 0x160e08,
    depthWrite: false,
  });
  const plane = new T.PlaneGeometry(1.2, 1.2).rotateX(-Math.PI / 2);
  const templates = new Map(),
    pieces = group(scene),
    marks = group(scene);
  const highlights = [0xecbb43, 0x9baa5f, 0xe34935].map((color) => new T.MeshStandardMaterial({ color }));
  const tile = new T.BoxGeometry(0.99, 0.002, 0.99);
  const dot = group(new T.Group());
  cyl(dot, flat(0x07413b), 0, 0.03, 0, 0.158, 0.035);
  ring(dot, flat(0xffd656), 0, 0.055, 0, 0.157, 0.033);
  const target = group(new T.Group());
  ring(target, flat(0xffce4e), 0, 0.048, 0, 0.438, 0.046);
  let tween, frame;
  function draw(data, animate) {
    const { cells, flip, selected, targets, last, check, slope } = data;
    const angle = Math.asin(slope);
    camera.position.set(0, 18 * slope, 18 * Math.cos(angle));
    camera.rotation.x = -angle;
    boards[0].labels.visible = !flip;
    boards[1].labels.visible = flip;
    const pos = (i) => {
      const n = flip ? 63 - i : i;
      return [(n % 8) - 3.5, (n >> 3) - 3.5];
    };
    pieces.clear();
    marks.clear();
    cancelAnimationFrame(frame);
    tween = null;
    cells.forEach((id, i) => {
      const [x, z] = pos(i);
      if (i === selected || i === check || i === last?.from || i === last?.to)
        mesh(marks, tile, highlights[i === check ? 2 : i === selected ? 0 : 1], x, 0.004, z);
      if (targets.has(i)) {
        const t = (id ? target : dot).clone();
        marks.add(t);
        t.position.set(x, 0, z);
      }
      if (!id) return;
      if (!templates.has(id)) templates.set(id, piece(id, chess));
      const o = templates.get(id).clone();
      pieces.add(o);
      o.position.set(x, i === selected ? 0.092 : 0.01, z);
      const shadow = mesh(pieces, plane, ao, x, 0.014, z);
      if (animate && i === last?.to) tween = { o, shadow, from: pos(last.from), x, z, start: performance.now() };
    });
    function render(now) {
      if (tween) {
        const { o, shadow, from, x, z, start } = tween;
        const t = Math.min(1, (now - start) / 235),
          u = (1 - Math.cos(Math.PI * t)) * 0.5;
        o.position.set(
          from[0] + (x - from[0]) * u,
          0.01 + Math.sin(t * Math.PI) * 0.345,
          from[1] + (z - from[1]) * u,
        );
        shadow.position.set(o.position.x, 0.014, o.position.z);
        if (t < 1) frame = requestAnimationFrame(render);
      }
      engine.render(scene, camera, 0);
    }
    render(performance.now());
  }
  engine.size();
  return { draw, size: engine.size };
}
