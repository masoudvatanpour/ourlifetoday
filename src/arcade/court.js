import {
  T,
  map,
  gradient,
  seed,
  grain,
  flat,
  mat,
  group,
  mesh,
  box,
  cyl,
  ball,
  ring,
  tube,
  rod,
  batch,
  lightMap,
  renderer,
  fadeTexture,
  add,
} from './art.js';
const rand = seed(3117);
function city() {
  return map(2800, 1250, (c, w, h) => {
    c.fillStyle = gradient(c, h, [
      [0, '#15235b'],
      [0.21, '#694989'],
      [0.365, '#d76782'],
      [0.52, '#ffa476'],
      [0.596, '#ffe5a2'],
      [1, '#3e204a'],
    ]);
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 250; i++) {
      const x = rand() * w,
        y = rand() * 635,
        r = rand() * 155;
      c.fillStyle = rand() > 0.55 ? '#ffb78427' : '#63387025';
      c.beginPath();
      c.ellipse(x, y, r, r * 0.055, rand() * 0.11 - 0.055, 0, 7);
      c.fill();
    }
    const sun = 1370 - 186,
      y = 580;
    const light = c.createRadialGradient(sun, y, 34, sun, y, 375);
    light.addColorStop(0, '#ffdb7aca');
    light.addColorStop(1, '#ff935000');
    c.fillStyle = light;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffefbf';
    c.beginPath();
    c.arc(sun, y, 49, 0, 7);
    c.fill();
    for (let i = 0; i < 260; i++) {
      c.fillStyle = '#ffe2c099';
      c.fillRect(rand() * w, rand() * 390, 1.7, 1.7);
    }
    for (let j = 0; j < 4; j++) {
      const color = ['#b96175', '#84476a', '#493960', '#232b4e'][j];
      for (let x = 0; x < w; ) {
        const width = (14 + rand() * 43) * (1 + j * 0.19);
        const top = 660 + j * 72 - rand() ** 2 * 215 + Math.max(0, 160 - Math.abs(x - sun));
        c.fillStyle = color;
        c.fillRect(x, top, width, 1250);
        c.fillRect(x + width * 0.16, top - rand() * 17, width * 0.62, 24);
        if (rand() < 0.37) c.fillRect(x + width * 0.65, top - 54, 2, 58);
        c.fillStyle = '#151e432d';
        c.fillRect(x + width * 0.69, top, width * 0.32, h);
        if (j)
          for (let row = top + 7; row < 967; row += 8 + j * 1.5)
            for (let k = x + 4; k < x + width - 5; k += 6 + j) {
              if (rand() > 0.43) continue;
              c.fillStyle = rand() > 0.36 ? '#ffce87b0' : '#b9d2ff75';
              c.fillRect(k, row, 3 + j * 0.54, 4);
            }
        x += width - 1;
      }
    }
    grain(c, w, h, 5, rand);
  });
}
function ground(scene) {
  const floor = map(2048, 2048, (c, w, h) => {
    c.fillStyle = '#344661';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#b65750';
    c.fillRect(755, 310, 538, 826);
    c.strokeStyle = '#f5d5b4';
    c.lineWidth = 10;
    c.strokeRect(106, 310, 1836, 1620);
    c.strokeRect(755, 310, 538, 826);
    function arc(x, y, r, a = 0, b = 7) {
      c.beginPath();
      c.arc(x, y, r, a, b);
      c.stroke();
    }
    arc(1024, 1136, 210);
    arc(1024, 570, 714, 0, Math.PI);
    for (let j = 0; j < 2; j++) {
      const x = j ? 1738 : 310;
      c.fillRect(x, 310, 1, 262);
      c.beginPath();
      c.moveTo(x, 310);
      c.lineTo(x, 572);
      c.stroke();
    }
    for (let y = 465; y < 1135; y += 147)
      for (const x of [711, 1294]) ((c.fillStyle = '#ffe1ca'), c.fillRect(x, y, 42, 9));
    for (let i = 0; i < 1900; i++) {
      c.fillStyle = '#fff2d90a';
      c.fillRect(rand() * w, rand() * h, rand() * 35, rand() * 4);
    }
    for (let i = 0; i < 70; i++) {
      const x = rand() * w;
      c.fillStyle = '#ff995504';
      c.fillRect(x, 290, rand() * 124, h);
    }
    grain(c, w, h, 24, rand);
  });
  const o = mesh(
    scene,
    new T.PlaneGeometry(17, 17),
    new T.MeshStandardMaterial({ map: floor, roughness: 0.65 }),
    0,
    0,
    4.22,
  );
  o.rotation.x = -Math.PI / 2;
  o.receiveShadow = true;
}
function arena(scene) {
  const fixed = group(scene),
    navy = 0x18233d,
    metal = mat(0x50536a, 0.66, 0.28),
    white = flat(0xffefda);
  const fence = map(64, 64, (c) => {
    c.strokeStyle = '#19182bac';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(64, 64);
    c.moveTo(64, 0);
    c.lineTo(0, 64);
    c.stroke();
  });
  fence.wrapS = fence.wrapT = T.RepeatWrapping;
  fence.repeat.set(96, 16);
  const net = new T.MeshBasicMaterial({
    map: fence,
    transparent: true,
    depthWrite: false,
    opacity: 0.62,
    side: T.DoubleSide,
  });
  for (let j = -1; j <= 1; j++) {
    const side = group(fixed, j * 8, 0, j === 0 ? -3.5 : 4.5);
    side.rotation.y = (-j * Math.PI) / 2;
    box(side, navy, 0, 0.24, 0, 16, 0.48, 0.18);
    box(side, metal, 0, 0.52, 0, 16, 0.055, 0.24);
    mesh(side, new T.PlaneGeometry(16, 2.55), net, 0, 1.8, 0);
    for (let i = 0; i <= 8; i++) cyl(side, metal, -8 + i * 2, 1.55, 0, 0.029, 3.1);
    for (const y of [1.2, 3.08]) box(side, metal, 0, y, 0, 16, 0.037, 0.034);
  }
  const halo = fadeTexture();
  for (const s of [-1, 1]) {
    const lamp = group(fixed, s * 3.85, 0, -2.72);
    cyl(lamp, navy, 0, 3, 0, 0.068, 6, 0.04);
    box(lamp, metal, 0, 5.85, 0, 1.36, 0.54, 0.18, 0.036);
    for (let j = -2; j <= 2; j++)
      for (const y of [5.73, 5.97]) box(lamp, white, j * 0.25, y, 0.1, 0.18, 0.15, 0.035);
    const glow = add(
      scene,
      new T.Sprite(
        new T.SpriteMaterial({
          map: halo,
          color: 0xffcda0,
          opacity: 0.55,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      ),
      s * 3.85,
      5.83,
      -2.57,
    );
    glow.scale.set(3.5, 2.5, 1);
  }
  const base = group(fixed, 0, 0, -1.42);
  box(base, navy, 0, 1.74, 0, 0.185, 3.48, 0.18);
  box(base, mat(0x152844, 0.13, 0.48), 0, 0.87, 0, 0.39, 1.74, 0.42, 0.057);
  for (const s of [-1, 1]) rod(base, metal, [0, 2.22, 0], [s * 0.58, 3.28, 1], 0.041);
  box(base, metal, 0, 3.3, 0.5, 0.14, 0.13, 1);
  const frame = group(fixed, 0, 3.47, -0.426);
  for (const s of [-1, 1]) {
    box(frame, white, s * 0.91, 0, 0, 0.037, 1.095, 0.045);
    box(frame, white, 0, s * 0.535, 0, 1.82, 0.038, 0.045);
    box(frame, white, s * 0.286, -0.2, 0.037, 0.024, 0.42, 0.017);
    box(frame, white, 0, s * 0.21 - 0.2, 0.037, 0.595, 0.024, 0.017);
    box(frame, navy, s * 0.914, 0, -0.026, 0.077, 1.13, 0.078);
  }
  box(frame, navy, 0, -0.587, 0, 1.89, 0.089, 0.092, 0.018);
  box(
    frame,
    new T.MeshStandardMaterial({
      color: 0x8094bb,
      opacity: 0.3,
      transparent: true,
      roughness: 0.14,
      depthWrite: false,
    }),
    0,
    0,
    0,
    1.82,
    1.07,
    0.024,
  );
  const orange = flat(0xff4b1b);
  box(fixed, orange, 0, 3.03, -0.32, 0.146, 0.049, 0.176);
  ring(fixed, orange, 0, 3.05, 0, 0.238, 0.017, 64);
  const rope = flat(0xfff4df),
    laces = group(scene, 0, 3.049, 0);
  for (let j = 0; j < 12; j++)
    for (const side of [-1, 1]) {
      let path = [];
      for (let k = 0; k <= 6; k++) {
        const t = ((j + k * 0.5 * side) * Math.PI) / 6,
          r = [0.232, 0.216, 0.193, 0.166, 0.151, 0.147, 0.155][k];
        path.push([Math.sin(t) * r, -k * 0.067, Math.cos(t) * r]);
      }
      tube(laces, rope, 0.0047, path, false, 4);
    }
  batch(fixed);
  batch(laces);
  return laces;
}
function leather() {
  const dots = map(512, 512, (c, w, h) => {
    c.fillStyle = '#dc5c16';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 512; i += 7)
      for (let j = 0; j < 512; j += 7) {
        const x = j + (i % 2) * 3;
        c.fillStyle = '#9e350b';
        c.beginPath();
        c.arc(x, i, 2.83, 0, 7);
        c.fill();
        c.fillStyle = '#fa7924';
        c.beginPath();
        c.arc(x - 0.55, i - 0.85, 2.42, 0, 7);
        c.fill();
      }
    grain(c, w, h, 19, rand);
  });
  return new T.MeshStandardMaterial({ map: dots, bumpMap: dots, bumpScale: 0.00076, roughness: 0.81 });
}
function makeBall(scene) {
  const root = group(scene),
    black = 0x291717;
  ball(root, leather(), 0, 0, 0, 0.12, 56);
  for (let j = 0; j < 4; j++) {
    const path = [];
    for (let i = 0; i < 84; i++) {
      const a = (i * Math.PI) / 42,
        u = 0.54 + 0.21 * Math.cos(2 * a),
        r = 0.1201;
      const v =
        j === 0
          ? [Math.sin(a), Math.cos(a), 0]
          : j === 1
            ? [Math.sin(a), 0, Math.cos(a)]
            : [Math.sin(a) * Math.cos(u), Math.cos(a) * Math.cos(u), (j === 2 ? 1 : -1) * Math.sin(u)];
      path.push(v.map((x) => x * r));
    }
    tube(root, black, 0.00235, path, true);
  }
  return batch(root);
}
export function scene(canvas, gl) {
  const app = renderer(canvas, gl),
    scene = new T.Scene(),
    cam = new T.PerspectiveCamera(54, 1, 0.02, 75);
  const sky = city();
  scene.background = sky;
  lightMap(scene, '#b6a2d9', '#905a58');
  scene.add(new T.HemisphereLight(0xffebe4, 0xccc4f8, 1.24));
  add(scene, new T.DirectionalLight(0xffddae, 2.17), -4, 5, 2);
  add(scene, new T.DirectionalLight(0xffab70, 2.9), -2, 3, -6);
  ground(scene);
  const net = arena(scene),
    orb = makeBall(scene);
  const shadow = mesh(
    scene,
    new T.PlaneGeometry(0.51, 0.5),
    new T.MeshBasicMaterial({ map: fadeTexture(), color: 0x080816, transparent: true, depthWrite: false }),
    0,
    0.009,
    0,
  );
  shadow.rotation.x = -Math.PI / 2;
  const guide = Array.from({ length: 16 }, () => ball(scene, flat(0xfff5bb), 0, 0, 0, 0.019, 8));
  function size() {
    cam.aspect = app.size();
    cam.fov = cam.aspect < 0.72 ? 61 : 54;
    cam.updateProjectionMatrix();
    sky.repeat.x = Math.min(1, cam.aspect / 2.24);
  }
  size();
  function draw({ i, b, aim }, dt) {
    const x = [0, -0.89, 1.24, -1.76, 0.32][i],
      z = [4.1, 4.65, 5.18, 5.82, 6.55][i];
    const slope = Math.atan2(x, z),
      back = cam.aspect > 1 ? 1.36 : 1.39;
    cam.position.set(x + Math.sin(slope) * back, 1.75, z + Math.cos(slope) * back);
    cam.rotation.set(0.078, slope, 0, 'YXZ');
    sky.offset.x = (1 - sky.repeat.x) * 0.5 - slope * 0.11;
    orb.position.set(b.x, b.y, b.z);
    orb.rotation.set(0.41 - b.t * 8.6, 0.47, 0.21 + b.t * 0.43);
    shadow.position.set(b.x, 0.008, b.z);
    shadow.material.opacity = 0.68 / (1 + b.y);
    net.scale.y = 1 + Math.sin(b.net * 24) * b.net * 0.35;
    net.rotation.x = Math.sin(b.net * 19) * b.net * 0.34;
    guide.forEach((o, j) => {
      o.visible = !!aim;
      if (!aim) return;
      const t = (j + 1) * 0.068;
      o.position.set(aim.x + aim.vx * t, aim.y + aim.vy * t - 4.905 * t * t, aim.z + aim.vz * t);
    });
    app.render(scene, cam, dt);
  }
  return { size, draw };
}
