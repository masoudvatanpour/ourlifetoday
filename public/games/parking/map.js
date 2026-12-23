// A lightweight plan view for devices that cannot open a WebGL 2 context.
import { lot } from './drive.js';
export function plan(canvas) {
  const ctx = canvas.getContext('2d');
  function size() {
    canvas.width = Math.round(canvas.clientWidth * devicePixelRatio);
    canvas.height = Math.round(canvas.clientHeight * devicePixelRatio);
  }
  size();
  function draw(p, level) {
    const w = canvas.width,
      h = canvas.height,
      k = Math.min(w / 35, h / 36);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#187d90';
    ctx.fillRect(0, 0, w, h);
    ctx.translate(w / 2, h * 0.47);
    ctx.scale(k, k);
    function rect(c, x, y, w, h, r = 0) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.roundRect(x - w / 2, y - h / 2, w, h, r);
      ctx.fill();
    }
    rect('#eee2c6', 0, 0, 34, 28, 0.7);
    rect('#455565', 0, 0, lot.x * 2, lot.z * 2);
    for (const s of [1, -1])
      if (s > 0 || !level.parallel) {
        for (let i = -4.5; i <= 4.5; i++) rect('#d0d8dc', i * 3.25, 9.3 * s, 0.1, 5.8);
      }
    function at(b, fn) {
      ctx.save();
      ctx.translate(b.x, b.z);
      ctx.rotate(b.a);
      fn();
      ctx.restore();
    }
    const g = level.goal;
    at(g, () => {
      rect('#6affc5', 0, 0, g.w, g.l, 0.2);
      rect('#26836a', 0, 0, g.w - 0.27, g.l - 0.27);
      ctx.font = 'bold 1.4px system-ui';
      ctx.fillStyle = 'white';
      ctx.textAlign = 'center';
      ctx.fillText('P', 0, 0.5);
      ctx.beginPath();
      ctx.moveTo(-0.45, -1.1);
      ctx.lineTo(0, -1.7);
      ctx.lineTo(0.45, -1.1);
      ctx.fill();
    });
    for (const b of [...level.blocks, p])
      at(b, () => {
        if (b.kind === 'cone' || b.kind === 'island')
          return rect(b.kind === 'cone' ? '#ff6729' : '#72a555', 0, 0, b.w, b.l, 0.2);
        const color =
          b === p ? '#ffb313' : ['#fff', '#3682cd', '#ff5843', '#253443', '#addad6', '#e4d7ce'][b.paint];
        rect('#1c2e38', 0.08, 0.12, b.w + 0.1, b.l + 0.1, 0.42);
        rect(color, 0, 0, b.w, b.l, 0.37);
        rect('#183146', 0, 0.23, 1.66, 2.49, 0.33);
        rect(color, 0, 0.36, 1.46, 1.19, 0.16);
        for (const s of [-1, 1]) {
          rect('#fff', s * 0.52, -1.95, 0.55, 0.16, 0.05);
          rect('#ff2534', s * 0.51, 1.99, 0.6, 0.16, 0.06);
          if (b === p) {
            ctx.save();
            ctx.translate(s * 0.94, -1.3);
            ctx.rotate(p.steer);
            rect('#132534', 0, 0, 0.23, 0.63);
            ctx.restore();
          }
        }
      });
    return [(g.x * k * 2) / w, (g.z * k * 2) / h - 0.06, false];
  }
  return { size, draw };
}
