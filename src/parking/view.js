import * as T from 'three';
import { buildCoast, course, shadow } from './coast.js';
import { vehicle, playerPaint } from './models.js';

export function create3D(canvas, gl, { clamp, distance, travel, local, carLength, carWidth }) {
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  buildCoast(scene);
  const player = vehicle(scene, playerPaint, true);
  shadow(player.root);
  const cam = new T.PerspectiveCamera(55, 1, 0.15, 300);
  const guide = new T.InstancedMesh(
    new T.BoxGeometry(0.06, 0.009, 0.27),
    new T.MeshBasicMaterial({ color: 0xeafffa }),
    20,
  );
  const dummy = new T.Object3D();
  scene.add(guide);
  let last,
    remove,
    heading = 0,
    tilt = 0,
    zoom = 0;
  // Bound fill rate on high-DPI phones, and step down after sustained slow frames.
  let budget = 1800000,
    slow = 0;
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(budget / (w * h))));
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.fov = clamp(56 + (1.26 - cam.aspect) * 17, 54, 75);
    cam.updateProjectionMatrix();
  }
  size();
  function draw(p, level, overhead, dt, snap) {
    if (dt > 0.036 && p.v && !snap) slow++;
    else slow = 0;
    if (slow > 18 && budget > 550000) {
      budget *= 0.64;
      slow = 0;
      size();
    }
    if (last !== level) {
      remove?.();
      remove = course(scene, level);
      last = level;
    }
    player.root.position.set(p.x, 0, p.z);
    player.root.rotation.y = -p.a;
    player.wheels.forEach(({ hub, rim }, i) => {
      hub.rotation.y = i < 2 ? -p.steer : 0;
      rim.rotation.x = -p.spin;
    });
    player.stop.visible = p.braking || p.hit > 0;
    player.reverse.visible = p.gear < 0;
    guide.visible = !!p.steer || p.gear < 0;
    if (guide.visible) {
      for (let j = 0; j < 10; j++) {
        const q = travel(p, p.gear * (0.4 + j * 0.44), p.steer);
        for (let k = 0; k < 2; k++) {
          const side = (k - 0.5) * carWidth;
          dummy.position.set(
            q.x + (Math.sin(q.a) * p.gear * carLength) / 2 + Math.cos(q.a) * side,
            0.058,
            q.z - (Math.cos(q.a) * p.gear * carLength) / 2 + Math.sin(q.a) * side,
          );
          dummy.rotation.y = -q.a;
          dummy.updateMatrix();
          guide.setMatrixAt(j * 2 + k, dummy.matrix);
        }
      }
      guide.instanceMatrix.needsUpdate = true;
    }
    const close = clamp((6.75 - distance(p, level.goal)) / 4.75, 0, 1);
    const reverse = p.gear < 0;
    // Reverse keeps the nose pointing up, opening the view behind the bumper.
    const [side, along] = local(level.goal, p);
    const wide = clamp((Math.abs(side) - 1.5) / 6, 0, 1);
    const desired = reverse ? 1.24 : 0.54 + 0.48 * close + 0.27 * wide;
    const ease = snap ? 1 : 1 - Math.exp(-dt * 6.6);
    tilt += (desired - tilt) * ease;
    zoom += ((wide * 0.32 + (reverse ? 0.37 : 0)) * (1 - close) - zoom) * ease;
    heading += Math.atan2(Math.sin(p.a - heading), Math.cos(p.a - heading)) * ease;
    const sin = Math.sin(heading),
      cos = Math.cos(heading);
    if (overhead) {
      const d = Math.max(19, 16.7 / cam.aspect) / Math.tan((cam.fov * Math.PI) / 360);
      cam.position.set(0, d, 0.02);
      cam.rotation.set(-Math.PI / 2, 0, 0, 'YXZ');
    } else {
      const d = (8.35 + close * 0.58 + (tilt - 0.54) * 5.1) * Math.max(1, 0.51 / cam.aspect) * (1 + zoom);
      const pitch =
        tilt -
        (0.178 - 0.375 * (tilt - 0.54)) -
        0.068 * close +
        (innerHeight < 510 ? 0.064 : 0) +
        clamp((tilt - 1.02) * 0.5, 0, 0.11) * (1 - close);
      const pan = clamp(side, -5, 5) * zoom * 0.55;
      const shift = clamp(along, -10, 6) * zoom * 0.31;
      cam.position.set(
        p.x - d * sin * Math.cos(tilt) + pan * cos + shift * sin,
        d * Math.sin(tilt),
        p.z + d * cos * Math.cos(tilt) + pan * sin - shift * cos,
      );
      cam.rotation.set(-pitch, -heading, 0, 'YXZ');
    }
    renderer.render(scene, cam);
    const target = new T.Vector3(level.goal.x, 0.15, level.goal.z).project(cam);
    return [target.x, -target.y, target.z > 1];
  }
  return { size, draw };
}
