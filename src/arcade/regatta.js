import {
  T,
  seed,
  map,
  gradient,
  mat,
  flat,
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
} from './art.js';

function sea(world) {
  // Vertex swell and smaller moving normal waves use world coordinates.
  const ocean = mesh(
    world,
    new T.PlaneGeometry(600, 600, 144, 144).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: { clock: { value: 0 } },
      vertexShader: `
 uniform float clock;
 varying vec3 p;
 void main(){
 p=(modelMatrix*vec4(position,1.)).xyz;
 p.y=.09*sin(p.x*.38+p.z*.56+clock*1.5)+.055*sin(p.x*.65-p.z*.47-clock);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
      fragmentShader: `
 uniform float clock;
 varying vec3 p;
 void main(){
 vec3 eye=normalize(cameraPosition-p);
 float d=length(cameraPosition-p);
 vec2 q=p.xz;
 vec2 a=vec2(sin(dot(q,vec2(1.9,3.2))+clock*2.1),cos(dot(q,vec2(-.75,5.2))-clock*2.6));
 vec2 b=vec2(sin(q.x*6.6+q.y*9.3+a.y+clock*3.),cos(q.x*2.9-q.y*14.4+a.x-clock*3.2));
 vec2 c=vec2(cos(q.x*.6+q.y*.71+clock*1.5),sin(q.x*.8-q.y*1.07-clock));
 vec3 n=normalize(vec3(.058*a.x+.046*b.x+.05*c.x,1.,.094*a.y+.064*b.y+.067*c.y));
 float f=clamp(dot(eye,n),0.,1.);
 vec3 col=mix(vec3(.006,.13,.29),vec3(.008,.61,.54),smoothstep(.07,.66,f+.06*c.y+.11*sin(q.x*.17+q.y*.29)));
 col=mix(col,vec3(.45,.86,1.),.68*pow(1.-f,5.));
 vec3 sun=normalize(vec3(-.34,.47,-.82));
 float shine=max(0.,dot(reflect(-eye,n),sun));
 col+=vec3(1.,.92,.74)*(pow(shine,270.)*2.4+pow(shine,28.)*.15);
 col=mix(col,vec3(.61,.87,.94),smoothstep(44.,232.,d));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  return ocean;
}
function shore(world) {
  const r = seed(357),
    land = group(world);
  const sky = map(2048, 512, (ctx, w, h) => {
    ctx.fillStyle = gradient(ctx, h, [
      [0, '#1055a5'],
      [0.44, '#3ba9e8'],
      [0.69, '#a8e7f4'],
      [0.75, '#fff0ce'],
      [1, '#a9edf8'],
    ]);
    ctx.fillRect(0, 0, w, h);
    for (let j = 0; j < 53; j++) {
      const x = r() * w,
        y = 238 + r() * 136,
        sz = (412 - y) * 0.19;
      for (let k = 0; k < 11; k++) {
        ctx.fillStyle = 'rgba(255,255,250,' + (0.16 + r() * 0.46) + ')';
        ctx.beginPath();
        ctx.ellipse(x + sz * k * 0.46, y - r() * sz * 0.35, sz * (0.28 + r()), sz * (0.13 + r() * 0.47), 0, 0, 7);
        ctx.fill();
      }
    }
  });
  const dome = mesh(
    world,
    new T.SphereGeometry(462, 52, 36),
    new T.MeshBasicMaterial({ map: sky, side: T.BackSide, fog: false }),
  );
  dome.material.map.repeat.y = 2;
  dome.material.map.offset.y = -0.73;
  for (let j = 0; j < 61; j++) {
    const a = j * 0.107,
      d = 215 + r() * 60;
    const hill = mesh(
      land,
      new T.DodecahedronGeometry(1, 1),
      j % 2 ? 0x49798a : 0x438779,
      d * Math.sin(a),
      -5,
      d * Math.cos(a),
    );
    hill.scale.set(59, 12 + r() * 31, 54);
    hill.rotation.y = r() * 6;
  }
  for (const [x, z, lighthouse] of [
    [-25, -101, true],
    [43, -52, false],
    [-89, -40, true],
    [85, -147, true],
    [-38, -218, false],
    [35, -246, true],
    [55, 42, false],
  ]) {
    const isle = group(land, x, 0, z);
    for (let i = 0; i < 12; i++) {
      const a = i * 0.53,
        d = 6 + r() * 3;
      const rock = mesh(
        isle,
        new T.DodecahedronGeometry(1, 0),
        [0x937e69, 0xb59a78, 0xd1b795][i % 3],
        d * Math.cos(a),
        0.3,
        d * Math.sin(a),
      );
      rock.scale.set(3 + r() * 3, 1 + r() * 3, 4);
      rock.rotation.y = a;
    }
    ball(isle, 0x789944, 0, 1.3, 0, 9).scale.y = 0.38;
    for (let j = 0; j < 13; j++) {
      const a = 6 * r(),
        d = 4 + r() * 4;
      const p = group(isle, d * Math.sin(a), 2, d * Math.cos(a));
      cyl(p, 0x77503d, 0, 1.5, 0, 0.27, 3);
      cyl(p, j % 2 ? 0x16483e : 0x256448, 0, 3.4, 0, 1.3, 2.9 + r() * 3, 0.17, 7);
    }
    if (lighthouse) {
      for (let j = 0; j < 5; j++)
        cyl(isle, j % 2 ? 0xd93a23 : 0xfff3d9, 0, 5.7 + j * 2.14, 0, 2.3 - 0.17 * j, 2.14, 2.13 - 0.17 * j);
      cyl(isle, 0x193045, 0, 15.65, 0, 2, 0.47);
      cyl(isle, flat(0xffdd7c), 0, 16.8, 0, 1.22, 2);
      for (let k = 0; k < 8; k++)
        cyl(isle, 0x14263a, 1.2 * Math.cos(k * 0.785), 16.8, 1.2 * Math.sin(k * 0.785), 0.1, 2);
      cyl(isle, 0xc43122, 0, 18.35, 0, 1.8, 1.35, 0.1);
    } else {
      for (let j = -1; j < 2; j++) {
        box(isle, 0xffebce, j * 3, 5, 0, 3, 3, 4);
        cyl(isle, 0xd45e36, j * 3, 7, 0, 3.05, 1.3, 0.19, 4).rotation.y = Math.PI / 4;
        for (const i of [-1, 1]) box(isle, 0x225070, j * 3 + i * 0.7, 5.3, 2.02, 0.76, 1, 0.11);
      }
    }
  }
  batch(land);
  return dome;
}
function yacht(world) {
  const hull = group(world),
    deck = group(hull),
    ivory = 0xfffdf2,
    steel = mat(0xb9cbda, 0.64, 0.22),
    ink = 0x0b304c,
    teak = 0xc38958;
  // Frames from the plumb bow to the sugar scoop stern.
  const frames = [
    [-2.95, 0.025, 0.83],
    [-2.46, 0.37, 0.75],
    [-1.9, 0.61, 0.7],
    [-1.05, 0.84, 0.66],
    [0.1, 0.99, 0.63],
    [1.1, 1.02, 0.6],
    [2, 0.94, 0.59],
    [2.53, 0.82, 0.56],
  ];
  const bands = [
    [0.36, -0.34],
    [0.81, 0.1],
    [0.93, 0.27],
    [0.95, 0.32],
    [0.965, 0.39],
    [1, 0],
  ];
  function face(points, m) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.computeVertexNormals();
    const material = mat(m);
    material.side = T.DoubleSide;
    mesh(deck, geo, material);
  }
  function edge(j, k, dir) {
    const [z, w, h] = frames[j],
      [r, y] = bands[k];
    return [dir * r * w, k === 5 ? h : y, z];
  }
  for (let k = 0; k < 5; k++) {
    for (const dir of [-1, 1])
      for (let j = 0; j < frames.length - 1; j++)
        face(
          [edge(j, k, dir), edge(j + 1, k, dir), edge(j + 1, k + 1, dir), edge(j, k + 1, dir)],
          [ink, ivory, 0xff5b24, ink, ivory][k],
        );
    face(
      [edge(7, k, -1), edge(7, k, 1), edge(7, k + 1, 1), edge(7, k + 1, -1)],
      [ink, ivory, 0xff5b24, ink, ivory][k],
    );
  }
  for (let j = 0; j < frames.length - 1; j++)
    face([edge(j, 5, -1), edge(j, 5, 1), edge(j + 1, 5, 1), edge(j + 1, 5, -1)], teak);
  for (const d of [-1, 1]) {
    const pts = frames.map(([z, w, h]) => [d * w, h, z]);
    tube(deck, ivory, 0.052, pts);
    tube(
      deck,
      steel,
      0.016,
      pts.map(([x, y, z]) => [x, y + 0.38, z]),
    );
    for (const [x, y, z] of pts) rod(deck, steel, [x, y, z], [x, y + 0.38, z], 0.018);
    rod(deck, steel, [d * 0.85, 0.7, -0.92], [0, 4.92, -0.79], 0.011);
    rod(deck, ink, [d * 0.74, 0.64, 2.47], [0, 5.57, -0.79], 0.009);
    box(deck, ivory, d * 0.59, 0.74, 1.38, 0.26, 0.27, 1.75, 0.075);
    box(deck, teak, d * 0.59, 0.88, 1.38, 0.22, 0.035, 1.62);
    cyl(deck, steel, d * 0.79, 0.78, 0.84, 0.085, 0.21);
  }
  for (let j = -5; j <= 5; j++) box(deck, 0x72442c, j * 0.13, 0.632, 1.47, 0.012, 0.012, 1.78);
  box(deck, ivory, 0, 0.79, -0.31, 1.32, 0.49, 1.91, 0.21);
  box(deck, ink, 0, 0.96, -0.38, 1.3, 0.31, 1.61, 0.13);
  box(deck, ivory, 0, 1.115, -0.35, 1.38, 0.12, 1.7, 0.059);
  box(deck, teak, 0, 0.82, 0.64, 0.55, 0.49, 0.06);
  cyl(deck, ivory, 0, 0.87, 1.89, 0.093, 0.57);
  ring(deck, steel, 0, 1.16, 1.92, 0.265, 0.021).rotation.x = 0.22;
  for (let j = 0; j < 4; j++)
    rod(deck, steel, [0, 1.16, 1.92], [0.26 * Math.sin(j * 1.57), 1.16 + 0.26 * Math.cos(j * 1.57), 1.92], 0.012);
  cyl(deck, steel, 0, 3.2, -0.79, 0.057, 5.33, 0.028);
  rod(deck, steel, [0, 0.83, -2.95], [0, 5.5, -0.79], 0.013);
  box(deck, 0xff5612, -0.22, 5.77, -0.79, 0.47, 0.17, 0.016);
  const sail = group(hull, 0, 1.35, -0.79);
  rod(sail, steel, [0, 0, 0], [0, 0, 2.83], 0.043);
  const cloth = map(512, 1024, (c, w, h) => {
    c.fillStyle = gradient(c, h, [
      [0, '#fff8df'],
      [0.69, '#fffef6'],
      [1, '#dbd7c4'],
    ]);
    c.fillRect(0, 0, w, h);
    for (const [y, color, height] of [
      [0.22, '#ff4f1a', 0.095],
      [0.325, '#ffaf31', 0.03],
      [0.71, '#0b3350', 0.135],
      [0.852, '#008797', 0.045],
    ]) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, y * h);
      c.lineTo(w, y * h - 80);
      c.lineTo(w, (y + height) * h - 80);
      c.lineTo(0, (y + height) * h);
      c.fill();
    }
    c.fillStyle = '#2a48624d';
    for (let i = 0; i < 12; i++) c.fillRect(0, i * 93, w, 2);
    c.fillStyle = '#122e48';
    c.font = 'bold 105px sans-serif';
    c.fillText('07', 40, 513);
  });
  function sailcloth(p, jib) {
    const geo = new T.PlaneGeometry(1, 1, 22, 22),
      pos = geo.attributes.position,
      uv = geo.attributes.uv;
    for (let j = 0; j < pos.count; j++) {
      const a = uv.getX(j),
        v = uv.getY(j),
        span = 1 - v * 0.95;
      pos.setXYZ(
        j,
        (jib ? -0.56 : 0.35) * span * Math.sin(a * Math.PI),
        v * (jib ? 3.85 : 4.23),
        jib ? -(2.12 - a * 1.98) * span : a * 2.74 * span,
      );
    }
    geo.computeVertexNormals();
    mesh(
      p,
      geo,
      new T.MeshStandardMaterial({ map: jib ? null : cloth, color: ivory, side: T.DoubleSide, roughness: 0.88 }),
    );
  }
  sailcloth(sail, false);
  sailcloth(group(deck, 0, 1.25, -0.79), true);
  batch(sail);
  batch(deck);
  return { hull, sail };
}
function gates(world) {
  const float = group(world);
  cyl(float, 0xfc5322, 0, 0.48, 0, 0.69, 1.26, 0.36);
  ring(float, 0xffb72b, 0, 0.16, 0, 0.64, 0.14);
  cyl(float, 0xfffbe9, 0, 0.71, 0, 0.56, 0.28, 0.48);
  cyl(float, 0x203245, 0, 1.92, 0, 0.052, 1.8);
  box(float, flat(0xff5b16), 0.64, 2.52, 0, 1.25, 0.73, 0.03);
  box(float, flat(0xffdb5b), 0.64, 2.43, 0, 1.25, 0.13, 0.034);
  batch(float);
  world.remove(float);
  const pair = group(world);
  const poles = [float.clone(), float.clone()];
  pair.add(...poles);
  const line = group(pair);
  const gold = flat(0xffed62);
  for (let i = -5; i <= 5; i++) box(line, gold, i, 0.21, 0, 0.65, 0.08, 0.22);
  batch(line);
  return (g, t) => {
    pair.visible = !!g;
    if (!g) return;
    pair.position.set(g.x, 0, g.z);
    pair.rotation.y = -Math.atan2(g.dz, g.dx);
    for (const [i, p] of poles.entries()) {
      p.position.set((i ? 1 : -1) * g.width, 0.09 * Math.sin(t * 3 + i), 0);
      p.rotation.z = 0.06 * Math.cos(t * 2 + i);
    }
    line.scale.x = g.width / 5.55;
  };
}
export function scene(canvas, gl) {
  const engine = renderer(canvas, gl),
    world = new T.Scene(),
    camera = new T.PerspectiveCamera(58, 1, 0.15, 500);
  world.fog = new T.FogExp2(0xb8e7f6, 0.0059);
  world.add(new T.HemisphereLight(0xfffaff, 0x8cccd9, 1.76));
  lightMap(world, '#95cdfd', '#487b86');
  const sun = new T.DirectionalLight(0xffecbf, 2.25);
  sun.position.set(-23, 36, 15);
  world.add(sun);
  const ocean = sea(world),
    dome = shore(world),
    { hull, sail } = yacht(world),
    mark = gates(world);
  const wake = group(world),
    r = seed(41),
    tex = fadeTexture();
  const foam = new T.MeshBasicMaterial({
    map: tex,
    color: 0xe4ffff,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const bubbles = Array.from({ length: 100 }, (_, i) => {
    const o = mesh(wake, new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), foam);
    return { o, x: i % 2 ? 1 : -1, off: r(), j: r() - 0.5 };
  });
  const point = new T.Vector3();
  function size() {
    camera.aspect = engine.size();
    camera.updateProjectionMatrix();
  }
  size();
  function draw({ s, g, marker }, dt) {
    const { x, z, t, a } = s,
      roll = s.rudder * 0.16,
      underway = s.speed / 10;
    ocean.position.set(Math.round(x / 4) * 4, 0, Math.round(z / 4) * 4);
    ocean.material.uniforms.clock.value = t;
    hull.position.set(x, 0.05 * Math.sin(1.84 * t), z);
    hull.rotation.set(0.022 * Math.cos(t * 1.57), -a, 0.035 * Math.sin(t * 2) + roll - 0.085 * underway, 'YXZ');
    sail.rotation.y = 1.03 + 0.26 * Math.cos(s.wind - a);
    mark(g, t);
    wake.position.set(x, 0.16, z);
    wake.rotation.y = -a;
    wake.visible = underway > 0.02;
    for (const { o, x: dir, off, j } of bubbles) {
      const v = (off + t * 0.67) % 1;
      o.position.set(dir * (0.86 + v * 1.65 + j * 0.72) + roll * v * v * 10, 0, -0.81 + v * 9);
      o.scale.setScalar((0.48 + v * 1.34) * (1 - 0.5 * v) * underway);
    }
    const d = camera.aspect < 0.6 ? 11.3 : 10.65;
    camera.position.set(x + 1.34 * Math.cos(a) - d * Math.sin(a), 5.95, z + d * Math.cos(a) + 1.34 * Math.sin(a));
    camera.rotation.set(-0.324, -a + 0.09, 0, 'YXZ');
    camera.updateMatrixWorld();
    dome.position.copy(camera.position);
    engine.render(world, camera, dt);
    if (g) {
      point.set(g.x, 2.3, g.z).project(camera);
      marker((point.x + 1) * 0.5, (1 - point.y) * 0.5 - 44 / canvas.clientHeight, g);
    }
  }
  return { draw, size };
}
