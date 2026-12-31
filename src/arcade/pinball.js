import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cabinetAudio } from './pinball-audio.js'
import { bindControls } from './pinball-controls.js'
import * as g from '../../public/games/pinball/physics.mjs'
import { paintRelay, relayHardware } from './lunar-relay.js'
const lunar = document.documentElement.classList.contains('lunar')
const bestKey = lunar ? 'lunarBest' : 'solarBest'
document.title = lunar ? 'Lunar Relay • Pinball' : 'Solar Rush • Pinball'
if (lunar) {
  g.loadLunar()
  document.querySelector('article small').textContent = 'LUNAR RELAY'
  document
    .querySelector('canvas')
    .setAttribute(
      'aria-label',
      'Lunar Relay. Loop ramp on the left, orbit ramp and extra right flipper on the right, ring of lamps in the center.',
    )
}
const elements = new Map()
function $(q) {
  if (!elements.has(q)) elements.set(q, document.querySelector(q))
  return elements.get(q)
}
const canvas = $('canvas'),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(30, 1, 0.1, 100),
  renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
const blue = lunar ? '#78c9f5' : '#33f6ff',
  pink = lunar ? '#fa493a' : '#ff3896',
  gold = lunar ? '#ffcc48' : '#ffb52d',
  colors = { blue, pink, gold },
  pi = Math.PI
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
cam.position.set(0, 29, lunar ? 16.9 : 15.7)
cam.lookAt(0, 0, lunar ? 1.24 : 1.15)
cam.updateMatrixWorld()
function size() {
  let w = canvas.clientWidth,
    h = canvas.clientHeight
  renderer.setSize(w, h, false)
  cam.aspect = w / h
  cam.fov = (2 * Math.atan(Math.max(8.7, 6.02 / cam.aspect) / 32.45) * 180) / pi
  cam.updateProjectionMatrix()
  const center = new T.Vector3(4.44, 0.45, 5.75).project(cam)
  const left = ((center.x + 1) * w) / 2
  const top = ((1 - center.y) * h) / 2
  const hit = Math.min(w * 0.2, Math.max(48, h * 0.09))
  Object.assign($('#pull').style, {
    left: Math.min(w - hit, left - hit / 2) + 'px',
    top: Math.max(0, top - hit) + 'px',
    width: hit + 'px',
    height: h - top + hit + 'px',
  })
}
new ResizeObserver(size).observe(canvas)
size()
scene.add(new T.HemisphereLight(0xfff5ff, 0x625699, 1.55))
for (let [x, z, c] of [
  [-6, -6, 0xe8faff],
  [6, 4, 0xff9cda],
]) {
  let l = new T.DirectionalLight(c, 2.15)
  l.position.set(x, 8, z)
  scene.add(l)
}
function mesh(geo, c, x, h, z, flat = false) {
  let m = new T.Mesh(
    geo,
    c.isMaterial
      ? c
      : flat
        ? new T.MeshBasicMaterial({ color: c })
        : new T.MeshStandardMaterial({ color: c, roughness: 0.29, metalness: 0.36 }),
  )
  scene.add(m)
  m.position.set(x, h, z)
  return m
}
function box(x, z, w, d, h, c, y = h / 2, flat = false) {
  return mesh(new T.BoxGeometry(w, h, d), c, x, y, z, flat)
}
function disc(x, z, r, h, c, y = h / 2, flat = false) {
  return mesh(new T.CylinderGeometry(r, r, h, 48), c, x, y, z, flat)
}
function ring(x, z, r, w, c, y) {
  let m = mesh(new T.TorusGeometry(r, w, 10, 64), c, x, y, z, true)
  m.rotation.x = -pi / 2
  return m
}
const art = document.createElement('canvas')
art.width = 1200
art.height = 2160
const a = art.getContext('2d')
if (lunar) paintRelay(a)
else {
  let sky = a.createLinearGradient(0, 0, 0, 2160)
  ;['#0e0830', '#511270', '#f22c78', '#270c50', '#0a0728', '#23104a', '#0a0828'].forEach((c, i) =>
    sky.addColorStop(i / 6, c),
  )
  a.fillStyle = sky
  a.fillRect(0, 0, 1200, 2160)
  for (let j = 0; j < 550; j++) {
    a.fillStyle = 'rgba(255,255,255,' + Math.random() + ')'
    a.fillRect(Math.random() * 1200, Math.random() * 2100, 3, 3)
  }
  a.save()
  a.translate(535, 475)
  a.beginPath()
  a.arc(0, 0, 323, 0, pi * 2)
  a.clip()
  let sun = a.createLinearGradient(0, -320, 0, 300)
  sun.addColorStop(0, '#fff870')
  sun.addColorStop(0.5, '#ff7829')
  sun.addColorStop(1, '#ff1677')
  a.fillStyle = sun
  a.fillRect(-330, -330, 660, 300)
  for (let i = 0; i < 10; i++) a.fillRect(-330, -24 + i * 34, 660, 31 - i * 2.4)
  a.restore()
  function line(x, y, u, v, c, w = 3) {
    a.strokeStyle = c
    a.lineWidth = w
    a.beginPath()
    a.moveTo(x, y)
    a.lineTo(u, v)
    a.stroke()
  }
  for (let i = 0; i < 2; i++) {
    a.beginPath()
    a.moveTo(0, 900)
    for (let x = 0; x <= 1260; x += 60)
      a.lineTo(x, 535 + i * 100 + Math.random() * 135 + 160 * Math.sin(x / 340))
    a.lineTo(1200, 900)
    a.closePath()
    a.fillStyle = i ? '#190c40' : '#5f176d'
    a.fill()
    a.strokeStyle = '#ff56ab'
    a.lineWidth = 5
    a.stroke()
  }
  for (let i = -20; i <= 20; i++) line(535 + i * 27, 900, 535 + i * 240, 2160, '#9946ff83')
  for (let i = 0; i < 19; i++) line(0, 900 + i * i * 4, 1200, 900 + i * i * 4, '#9946ff88')
  a.textAlign = 'center'
  a.lineJoin = 'round'
  function title(str, y, col) {
    a.font = 'italic 1000 172px Arial,sans-serif'
    let grad = a.createLinearGradient(0, y - 130, 0, y)
    grad.addColorStop(0, 'white')
    grad.addColorStop(0.48, col)
    grad.addColorStop(0.52, '#602280')
    grad.addColorStop(1, col)
    a.strokeStyle = '#150934'
    a.lineWidth = 30
    a.strokeText(str, 535, y + 9)
    a.strokeText(str, 535, y)
    a.lineWidth = 6
    a.strokeStyle = 'white'
    a.strokeText(str, 535, y)
    a.fillStyle = grad
    a.fillText(str, 535, y)
  }
  title('SOLAR', 1180, blue)
  title('RUSH', 1325, pink)
  a.font = '900 41px Arial'
  a.fillStyle = 'white'
  a.fillText('P  I  N  B  A  L  L', 535, 1402)
  a.fillStyle = '#110f27'
  a.fillRect(1075, 493, 125, 1667)
  a.fillStyle = gold
  a.font = 'bold 34px Arial'
  a.fillText('PULL', 1133, 1590)
  // Etched slingshot housings and the three rollover paths.
  for (let s of [-1, 1]) {
    const x = (d) => 533 + s * d * 120
    a.beginPath()
    a.moveTo(x(3.14), 1278)
    a.lineTo(x(1.98), 1652)
    a.lineTo(x(3.35), 1530)
    a.closePath()
    a.fillStyle = s < 0 ? '#084578' : '#6b125a'
    a.fill()
    for (let i = 0; i < 3; i++)
      line(x(2.98 - i * 0.07), 1380 + i * 24, x(3.19), 1380 + i * 24, s < 0 ? blue : pink, 7)
    for (let i = 0; i < 3; i++)
      line(x(1.39 - i * 0.21), 1562 + i * 16, x(1.32 - i * 0.21), 1570 + i * 16, gold, 7)
  }
}
const tex = new T.CanvasTexture(art)
tex.colorSpace = T.SRGBColorSpace
tex.anisotropy = 4
// Collect the fixed cabinet metal and painted rails before creating any moving parts.
const fixedStart = scene.children.length
box(0, 0, 10.7, 18.7, 0.7, 0x362856, -0.39)
let floor = mesh(new T.PlaneGeometry(10, 18), new T.MeshBasicMaterial({ map: tex }), 0, 0, 0)
floor.rotation.x = -pi / 2
for (let s of [-1, 1]) {
  box(5.19 * s, 0, 0.34, 18.55, 0.56, lunar ? 0x90482d : 0x474065)
  box(5.23 * s, 0, 0.06, 18.55, 0.04, s < 0 ? blue : pink, 0.58, true)
  box(0, s * 9.16, 10.65, 0.28, 0.48, lunar ? 0x88321f : 0x4d4877)
  for (let y of [-8.9, 0, 8.9]) disc(s * 5.15, y, 0.085, 0.08, 0xe1efff, 0.586)
}
let glowCanvas = document.createElement('canvas')
glowCanvas.width = glowCanvas.height = 128
let ctx = glowCanvas.getContext('2d'),
  fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
fade.addColorStop(0, 'white')
fade.addColorStop(0.36, '#ffffff70')
fade.addColorStop(1, '#ffffff00')
ctx.fillStyle = fade
ctx.fillRect(0, 0, 128, 128)
const map = new T.CanvasTexture(glowCanvas)
function glow(x, z, r, c, y = 0.06) {
  let m = mesh(
    new T.PlaneGeometry(r, r),
    new T.MeshBasicMaterial({
      map,
      color: c,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    x,
    y,
    z,
  )
  m.rotation.x = -pi / 2
  return m
}
for (let o of g.rails) {
  let { x, y, u, v, r } = o,
    c = colors[o.color],
    d = Math.hypot(u - x, v - y)
  for (let [width, h, height, color, flat] of [
    [2 * r, 0.48, 0.24, lunar ? 0x932935 : 0x393854, false],
    [r, 0.04, 0.5, lunar ? (o.bonus ? 0xff4932 : 0xc1bec6) : c, true],
  ]) {
    let bar = box((x + u) / 2, (y + v) / 2, d + 0.054, width, h, color, height, flat)
    bar.rotation.y = -Math.atan2(v - y, u - x)
    disc(x, y, width / 2, h, color, height, flat)
  }
  if (o.bonus) glow(x, y, 2, c)
}
// Batch static geometry by finish. The curved arch alone has 32 rail segments.
const fixed = scene.children.slice(fixedStart).filter((m) => !m.material.map)
for (const basic of [false, true]) {
  const parts = fixed.filter((m) => !!m.material.isMeshBasicMaterial === basic)
  const buffers = parts.map((m) => {
    m.updateMatrix()
    const geo = m.geometry.applyMatrix4(m.matrix)
    const tint = new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3)
    const { r, g, b } = m.material.color
    for (let i = 0; i < tint.count; i++) tint.setXYZ(i, r, g, b)
    geo.setAttribute('color', tint)
    return geo
  })
  const material = parts[0].material.clone()
  material.color.set(0xffffff)
  material.vertexColors = true
  mesh(mergeGeometries(buffers), material, 0, 0, 0)
  for (const part of parts) {
    scene.remove(part)
    part.geometry.dispose()
    part.material.dispose()
  }
}
fixed.length = 0
for (let o of g.pads) {
  let { x, y, r } = o,
    c = colors[o.color]
  glow(x, y, 4 * r, c)
  ring(x, y, r * 1.18, 0.035, c, 0.03)
  disc(x, y, r, 0.42, lunar ? 0x9b3a29 : 0x272443)
  disc(x, y, r * 0.98, 0.13, c, 0.45, true)
  disc(x, y, r, 0.18, lunar ? 0xe2cba9 : 0x534b74, 0.6)
  const first = scene.children.length
  ring(x, y, r * 0.86, 0.058, c, 0.71)
  disc(x, y, r * 0.71, 0.07, 0x211636, 0.71)
  if (lunar) {
    disc(x, y, r * 0.65, 0.12, 0xe1dabc, 0.76)
    disc(x, y, r * 0.51, 0.12, 0xb83321, 0.825)
    const button = mesh(
      new T.SphereGeometry(r * 0.42, 24, 12),
      o === g.pads[4] ? 0xffb312 : 0x185bcc,
      x,
      0.905,
      y,
    )
    button.scale.y = 0.67
  } else disc(x, y, r * 0.51, 0.09, c, 0.77, true)
  ring(x, y, r * 0.31, 0.033, 'white', 0.83)
  o.lamp = glow(x, y, r * 3, c, lunar ? 1.1 : 0.86)
  o.cap = new T.Group()
  o.cap.add(...scene.children.slice(first))
  scene.add(o.cap)
  o.halo = ring(x, y, r * 1.02, 0.032, c, 0.13)
  o.halo.material.transparent = true
  o.halo.material.depthWrite = false
}
g.step(1 / 240)
for (let o of g.flips) {
  let group = (o.group = new T.Group())
  scene.add(group)
  group.position.set(o.x, 0, o.y)
  const length = o.length ?? 1.92
  for (let [r, h, c, flat] of [
    [o.r, 0.23, 0xf6f5ff, false],
    [0.09, 0.44, lunar ? 0xdd3525 : colors[o.color], true],
  ]) {
    let height = flat ? 0.045 : 0.38
    group.add(box(length / 2, 0, length, 2 * r, height, c, h, flat))
    for (let x of [0, length]) group.add(disc(x, 0, r, height, c, h, flat))
  }
  group.add(disc(0, 0, 0.13, 0.06, 0x252039, 0.47))
}
let knob = box(4.44, 5.7, 0.82, 0.48, 0.6, 0xff6600),
  grip = box(4.44, 5.7, 0.7, 0.105, 0.05, gold, 0.62, true)
let spring = Array.from({ length: 12 }, () => box(4.44, 6, 0.42, 0.07, 0.18, 0xc0cbe7))
box(4.44, 7, 0.15, 3.6, 0.13, 0x747099)
const chrome = new T.MeshMatcapMaterial()
let metal = document.createElement('canvas')
metal.width = metal.height = 256
let mc = metal.getContext('2d'),
  gr = mc.createLinearGradient(35, 0, 120, 256)
;['#314685', '#fff', '#90cfff', '#ffffff', '#101334', '#464386', '#ff89cf', '#fff', '#101131'].forEach(
  (c, i) => gr.addColorStop(i / 8, c),
)
mc.fillStyle = gr
mc.fillRect(0, 0, 256, 256)
mc.fillStyle = 'white'
mc.beginPath()
mc.arc(86, 66, 31, 0, 7)
mc.fill()
chrome.matcap = new T.CanvasTexture(metal)
chrome.matcap.colorSpace = T.SRGBColorSpace
const orb = mesh(new T.SphereGeometry(0.286, 36, 24), chrome, 0, 0.29, 0),
  shadow = mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map, color: 0, transparent: true }),
    0,
    0.02,
    0,
  )
shadow.rotation.x = -pi / 2

const S = g.state,
  motion = matchMedia('(prefers-reduced-motion: reduce)')
const laneLights = g.lanes.map((x, i) => {
  ring(x, -6.55, 0.37, 0.043, blue, 0.04)
  return disc(x, -6.55, 0.26, 0.045, 0x38295b, 0.045, true)
})
const drops = g.targets.map((o) => {
  let m = box(o.x, o.y, 0.39, 0.54, 0.53, colors[o.color], 0.28, true)
  const inset = box(0, 0, 0.24, 0.31, 0.03, 0x161334)
  m.add(inset)
  inset.position.y = 0.27
  const bolt = box(0, 0, 0.08, 0.18, 0.03, 'white', 0.3, true)
  m.add(bolt)
  m.rotation.y = Math.sign(o.x + 0.56) * -0.36
  return m
})
const portal = ring(g.portal.x, g.portal.y, 0.5, 0.09, '#b56aff', 0.17)
disc(g.portal.x, g.portal.y, 0.48, 0.09, 0x080021)
for (let i = 0; i < 6; i++) {
  let m = disc(0, 0, 0.07, 0.09, 'white', 0, true)
  portal.add(m)
  m.position.set(0.5 * Math.cos((i * pi) / 3), 0.5 * Math.sin((i * pi) / 3), 0.075)
}
const spinner = box(-0.56, -3.38, 1.39, 0.11, 0.56, 0x35dcca, 0.58)
for (let x of [-1.4, 0.28]) disc(x, -3.38, 0.067, 0.78, 0xe9dafa)
for (let i = -2; i <= 2; i++) {
  let stripe = box(0, 0, 0.13, 0.13, 0.57, 'white', 0, true)
  spinner.add(stripe)
  stripe.position.x = i * 0.26
  stripe.rotation.z = -0.28
}
const shield = box(-0.56, 7.51, 2.2, 0.11, 0.22, blue, 0.21, true)
const relay = lunar ? relayHardware({ mesh, box, ring, disc, glow }) : null
const railDots = []
if (!lunar) {
  for (let side of [-1, 1]) {
    let pts = []
    for (let i = 0; i <= 60; i++) {
      let { x, y, z } = g.path(i / 60),
        p = g.path((i + 0.1) / 60),
        d = Math.hypot(p.x - x, p.y - y)
      let v = new T.Vector3(x - (side * 0.38 * (p.y - y)) / d, z + 0.15, y + (side * 0.38 * (p.x - x)) / d)
      pts.push(v)
      if (i % 5 === 0) railDots.push(disc(v.x, v.z, 0.082, 0.12, gold, v.y + 0.04, true))
    }
    let curve = new T.CatmullRomCurve3(pts)
    mesh(new T.TubeGeometry(curve, 72, 0.066, 8, false), 0xc3c8ff, 0, 0, 0)
    mesh(new T.TubeGeometry(curve, 72, 0.024, 6, false), blue, 0, 0.063, 0, true)
  }
  for (let i = 1; i < 19; i++) {
    let { x, y, z } = g.path(i / 20),
      p = g.path(i / 20 + 0.001)
    let rung = box(x, y, 0.8, 0.055, 0.055, 0x7672ae, z + 0.055)
    rung.rotation.y = -Math.atan2(p.y - y, p.x - x)
  }
}
for (let s of [-1, 1]) {
  let x = -0.56 + s * 3.22
  for (let i = 0; i < 5; i++) {
    let m = box(
      x - s * i * 0.33,
      5.7 + i * 0.28,
      0.22,
      0.1,
      0.08,
      colors[s < 0 ? 'blue' : 'pink'],
      0.06,
      true,
    )
    m.rotation.y = s * 0.65
  }
}
function decal(label, x, y, w, c) {
  let t = document.createElement('canvas')
  t.width = 384
  t.height = 96
  let q = t.getContext('2d')
  q.fillStyle = '#110c33'
  q.fillRect(0, 0, 384, 96)
  q.fillStyle = c
  q.font = 'italic 900 66px Arial'
  q.textAlign = 'center'
  q.fillText(label, 192, 73, 362)
  let map = new T.CanvasTexture(t)
  map.colorSpace = T.SRGBColorSpace
  mesh(new T.PlaneGeometry(w, w / 4), new T.MeshBasicMaterial({ map }), x, 0.066, y).rotation.x = -pi / 2
}
decal('WARP', g.portal.x, g.portal.y + 0.85, 1.18, '#e6afff')
if (lunar) {
  decal('ORBIT', 1.83, -0.77, 1.32, gold)
  decal('LOOP', -2.25, -0.21, 1.04, gold)
  decal('RELAY', -0.56, 3.24, 1.69, gold)
} else decal('RAMP', -3.94, -0.62, 1.19, blue)
if (!lunar) decal('SPIN', -0.56, -4.04, 1.22, blue)
decal('SKILL', -0.56, -5.87, 1.36, gold)
decal('JACKPOT', -0.56, lunar ? -1.21 : -0.93, 1.84, gold)

// Brass rollovers. The center fills in when the switch closes.
const starShape = new T.Shape()
for (let i = 0; i < 10; i++) {
  const r = i % 2 ? 0.152 : 0.32,
    a = pi / 2 + (i * pi) / 5
  if (!i) starShape.moveTo(0, r)
  else starShape.lineTo(r * Math.cos(a), r * Math.sin(a))
}
starShape.closePath()
const starGeo = new T.ShapeGeometry(starShape)
const inserts = g.stars.map(({ x, y }) => {
  disc(x, y, 0.465, 0.035, 0x100d2e)
  ring(x, y, 0.422, 0.035, gold, 0.046)
  const rim = mesh(starGeo, gold, x, 0.056, y, true)
  rim.rotation.x = -pi / 2
  const core = mesh(starGeo, 0x462a3b, x, 0.062, y, true)
  core.rotation.x = -pi / 2
  return { core, light: glow(x, y, 1.75, gold, 0.07) }
})
const turbines = [-1, 1].map((s) => {
  const x = -0.56 + 2.86 * s,
    c = s < 0 ? blue : pink
  disc(x, 3.55, 0.39, 0.29, 0x181237)
  ring(x, 3.55, 0.36, 0.039, c, 0.32)
  const rotor = disc(x, 3.55, 0.1, 0.12, gold, 0.4, true)
  for (let i = 0; i < 4; i++) {
    const fin = box(0, 0, 0.22, 0.079, 0.065, c, 0, true),
      a = (i * pi) / 2
    fin.position.set(0.19 * Math.cos(a), 0, 0.19 * Math.sin(a))
    fin.rotation.y = 0.58 - a
    rotor.add(fin)
  }
  return { rotor, light: glow(x, 3.55, 1.55, c, 0.5), s, speed: 0 }
})
const vortex = glow(g.portal.x, g.portal.y, 2.1, '#9c47ff', 0.21)
for (let i = 0; i < 3; i++) {
  const arc = mesh(
    new T.TorusGeometry(0.32 - 0.08 * i, 0.025, 6, 24, pi * 1.35),
    i === 1 ? '#ff5fef' : '#8b79ff',
    0,
    0,
    0,
    true,
  )
  portal.add(arc)
  arc.rotation.z = i * 2
  arc.position.z = -0.03
}
const rampLight = glow(lunar ? 1.02 : -3.85, -1.25, 2.1, blue, 0.21)
const energy = Array.from({ length: 15 }, (_, i) => {
  const y = 3.5 - i * 0.49
  const lit = g.inZone((i + 0.5) / 15)
  const bar = box(4.44, y, lit ? 0.69 : 0.5, 0.24, 0.04, 0x49305b, 0.05, true)
  if (lit) ring(4.44, y, 0.09, 0.022, 'white', 0.085)
  return { bar, lit }
})

// Addressable lights on the two outside rails, drawn as a single strip.
const bulbs = new T.InstancedMesh(new T.SphereGeometry(0.085, 8, 6), new T.MeshBasicMaterial(), 56)
scene.add(bulbs)
for (let i = 0; i < bulbs.count; i++) {
  bulbs.setMatrixAt(
    i,
    new T.Matrix4().makeTranslation(i < 28 ? -5.19 : 5.19, 0.64, 8.5 - (17 * (i % 28)) / 27),
  )
}
const tint = new T.Color()
let party = 0
function lightShow(t, dt, reduce) {
  relay?.(t, reduce)
  party = Math.max(0, party - dt)
  const special = party > 0 || S.rush > 0 || g.balls.length > 1
  for (let i = 0; i < bulbs.count; i++) {
    const phase = (i % 28) - t * (special ? 14 : 6)
    const intensity = reduce ? 0.67 : 0.15 + 0.84 * ((Math.cos(phase * 0.85) + 1) * 0.5) ** 3
    tint
      .set(special ? gold : i < 28 ? blue : pink)
      .lerp(white, Math.max(0, intensity - 0.6))
      .multiplyScalar(intensity)
    bulbs.setColorAt(i, tint)
  }
  bulbs.instanceColor.needsUpdate = true
  energy.forEach(({ bar, lit }, i) => {
    const charged = (i + 0.5) / 15 <= g.pull
    bar.material.color.set(charged ? (g.inZone(g.pull) ? gold : blue) : lit ? '#eb8d26' : '#63336b')
    if (!reduce && !g.pull && g.ready && Math.floor(t * 9) % 19 === i) bar.material.color.set('white')
  })
  inserts.forEach(({ core, light }, i) => {
    const on = S.stars & (1 << i)
    core.material.color.set(on ? 'white' : '#462a3b')
    core.scale.setScalar(on ? 0.95 : 0.65)
    light.material.opacity = on ? 0.62 : reduce ? 0.1 : 0.13 + 0.1 * Math.cos(3 * t + i)
  })
  for (const o of g.pads) {
    o.flash = Math.max(0, (o.flash || 0) - dt)
    const f = o.flash / 0.24
    o.cap.position.y = reduce ? 0 : -0.14 * Math.max(0, 2 * f - 1)
    o.lamp.material.color.set(S.rush ? gold : colors[o.color])
    o.lamp.material.opacity = (S.rush ? 0.64 : 0.2) + (reduce ? 0 : 0.09 * Math.sin(t * 5 + o.x) + f * 0.67)
    o.halo.visible = !reduce && f > 0
    o.halo.scale.setScalar(1 + 1.05 * (1 - f))
    o.halo.material.opacity = f
  }
  for (const m of turbines) {
    m.speed *= Math.exp(-3 * dt)
    if (!reduce) m.rotor.rotation.y += m.s * dt * (1.8 + m.speed)
    m.light.material.opacity = 0.14 + m.speed / 54
  }
  const superLit = S.jackpots === 2
  vortex.material.opacity = g.balls.some((b) => b.lock) ? 0.9 : superLit ? 0.65 : 0.18
  rampLight.material.opacity = superLit ? 0.75 : 0.13
  vortex.material.color.set(superLit ? gold : '#9c47ff')
  rampLight.material.color.set(superLit ? gold : blue)
  if (!reduce) {
    portal.rotation.z = t * (S.jackpots === 2 ? 4 : 2)
    spinner.rotation.x += S.spin * dt * 29
    railDots.forEach((m, i) => m.material.color.set((i - Math.floor(t * 10)) % 4 === 0 ? 'white' : gold))
  }
}
const white = new T.Color('white')

// A recessed display in the apron stays visible below the flippers.
const screen = document.createElement('canvas')
screen.width = 768
screen.height = 108
const pen = screen.getContext('2d'),
  screenTex = new T.CanvasTexture(screen)
screenTex.colorSpace = T.SRGBColorSpace
box(-0.56, 8.25, 6.16, 1, 0.14, 0x51427c)
mesh(
  new T.PlaneGeometry(6, 0.86),
  new T.MeshBasicMaterial({ map: screenTex }),
  -0.56,
  0.155,
  8.25,
).rotation.x = -pi / 2
let lastText = ''
function display(text, c) {
  if (lastText === text + c) return
  lastText = text + c
  pen.fillStyle = '#080825'
  pen.fillRect(0, 0, 768, 108)
  pen.fillStyle = c
  pen.font = 'italic 900 72px Arial'
  pen.textAlign = 'center'
  pen.shadowBlur = 14
  pen.shadowColor = c
  pen.fillText(text, 384, 81, 724)
  pen.shadowBlur = 0
  screenTex.needsUpdate = true
}

const balls = [blue, pink, gold].map((c, i) => {
  const model = i ? orb.clone() : orb,
    shade = i ? shadow.clone() : shadow
  if (i) scene.add(model, shade)
  const trail = Array.from({ length: 7 }, (_, j) => glow(0, 0, 0.7 - j * 0.074, c, 0.13))
  return { model, shade, trail }
})
function drawBalls(reduce) {
  balls.forEach((m, i) => {
    const b = g.balls[i]
    m.model.visible = m.shade.visible = !!b && b.y < 9
    const moving = m.model.visible && !reduce && !g.ready && !b.lock && (b.ride || Math.hypot(b.vx, b.vy) > 5)
    for (let j = m.trail.length - 1; j >= 0; j--) {
      const p = m.trail[j]
      p.visible = !!moving && m.previous === b && !m.locked
      p.position.copy(j ? m.trail[j - 1].position : m.model.position)
      p.material.opacity = 0.68 - j * 0.09
    }
    m.previous = b
    m.locked = b?.lock
    if (!b) return
    m.model.position.set(b.x, 0.29 + (b.z || 0) - (b.lock ? 0.17 : 0), b.y)
    m.shade.position.set(b.x + 0.06, 0.025, b.y + 0.13)
  })
}
const sparks = new T.InstancedMesh(new T.BoxGeometry(0.05, 0.065, 0.16), new T.MeshBasicMaterial(), 96)
sparks.frustumCulled = false
scene.add(sparks)
const particles = Array.from({ length: 96 }, () => ({ life: 0 }))
let cursor = 0
const particle = new T.Object3D()
function burst(x, y, color, big = false) {
  if (motion.matches) return
  const n = big ? 30 : 10
  for (let j = 0; j < n; j++) {
    const a = j * 2.4,
      v = (big ? 7 : 4) * (0.55 + 0.45 * Math.random()),
      life = big ? 0.6 : 0.31
    const slot = cursor++ % particles.length
    Object.assign(particles[slot], {
      x,
      y,
      h: 0.7,
      vx: Math.sin(a) * v,
      vy: Math.cos(a) * v,
      vh: big ? 4.5 : 2,
      a,
      life,
      duration: life,
      color: j % 3 ? color : 'white',
    })
  }
}
function drawSparks(dt) {
  let n = 0
  for (const p of particles) {
    p.life -= dt
    if (p.life <= 0 || motion.matches) continue
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.h += p.vh * dt
    p.vh -= 15 * dt
    particle.position.set(p.x, p.h, p.y)
    particle.scale.setScalar((1.6 * p.life) / p.duration)
    particle.rotation.set(p.life * 6, p.a, 0)
    particle.updateMatrix()
    sparks.setColorAt(n, tint.set(p.color))
    sparks.setMatrixAt(n++, particle.matrix)
  }
  sparks.count = n
  if (n) {
    sparks.instanceMatrix.needsUpdate = true
    sparks.instanceColor.needsUpdate = true
  }
}

const narrow = matchMedia('(orientation: portrait) and (max-width:' + (lunar ? 438 : 420) + 'px)')
const audio = cabinetAudio()
let paused = false,
  record = 0,
  personalBest = false
try {
  const saved = Number(localStorage.getItem(bestKey))
  if (Number.isSafeInteger(saved) && saved > 0) record = saved
} catch {}
const set = (id, str) => {
  const el = $(id)
  if (el.textContent !== str) el.textContent = str
}
function score() {
  if (g.points > record) {
    record = g.points
    personalBest = true
    try {
      localStorage.setItem(bestKey, String(record))
    } catch {}
  }
  set('#score', String(g.points).padStart(6, 0))
  set('#best', String(record).padStart(6, 0))
  set('#num', g.round + '/3')
}
function callout() {
  if (g.ended) return 'GAME OVER'
  if (g.ready && g.pull)
    return g.inZone(g.pull) ? 'RELEASE • PERFECT' : 'POWER ' + Math.round(g.pull * 100) + '%'
  if (S.notice) return S.label
  if (g.ready) return 'PULL TO LAUNCH'
  if (S.jackpots === 2) return 'SUPER • RAMP OR WARP'
  if (S.rush) return 'STAR RUSH • HIT BUMPERS'
  if (g.balls.length > 1) return 'JACKPOT • HIT GOLD'
  if (lunar && S.energy === g.core.capacity) return 'SHOOT THE CORE'
  if (S.save) return 'BALL SAVE • ' + Math.ceil(S.save) + 's'
  if (S.boost) return '2× POWER • ' + Math.ceil(S.boost) + 's'
  return S.shield ? 'SHIELD ON' : 'LIGHT THE STARS'
}
function hud() {
  const [name, , max] = g.missions[S.mission]
  const multi = g.balls.length > 1
  const settling = g.scores.length === g.round
  set(
    '#task',
    S.rush
      ? 'Rush ' + S.pops + '/' + g.rushGoal + ' • ' + Math.ceil(S.rush) + 's'
      : 'R' + S.rank + ' • ' + name + ' ' + S.count + '/' + max,
  )
  let goal = S.next - S.hits + ' to multi'
  if (settling) goal = 'Bonus +' + S.bonus.toLocaleString()
  else if (multi) goal = S.jackpots === 2 ? 'SUPER LIT' : 'Gold ' + S.jackpots + '/2'
  else if (g.ready && narrow.matches) goal = 'Best ' + record.toLocaleString()
  set('#goal', goal)
  set('#mode', callout())
  $('#mode').classList.toggle('hot', !!(S.notice && S.priority > 1))
  set('#factor', S.mult * (S.boost ? 2 : 1) + '×')
  const fresh = g.ready && g.round === 1 && !S.rescue && !g.points
  $('#tables').hidden = !fresh
  $('#nudge').hidden = fresh
  $('#nudge').disabled = !!S.tilt || g.ready || paused || settling
  $('#pull').disabled = !g.ready || paused || g.ended
  if (settling) display('BALL ' + g.round + ' COMPLETE', gold)
  else if (g.ready) display(lunar ? 'LUNAR RELAY' : '★ STAR RUSH ★', gold)
  else if (lunar && S.energy === g.core.capacity) display('CORE LIT', gold)
  else if (S.jackpots === 2) display('SUPER ' + (S.jackpot * 3).toLocaleString(), gold)
  else if (multi) display('JACKPOT ' + S.jackpot.toLocaleString(), gold)
  else if (lunar) display('RELAY   ' + S.energy + ' / ' + g.core.capacity, blue)
  else if (S.combo > 1) display(S.combo + ' HIT COMBO', pink)
  else display('BONUS ' + S.bonus.toLocaleString(), blue)
}
function popup(o) {
  const v = new T.Vector3(o.x, 0.9, o.y).project(cam),
    i = document.createElement('i')
  i.style.left = Math.max(2, Math.min(68, 47 + v.x * 50)) + '%'
  i.style.top = 48 - v.y * 50 + '%'
  i.style.color = o.major ? '#fff495' : 'white'
  i.textContent = '+' + o.bonus
  const container = $('aside')
  if (container.childElementCount >= 5) container.firstElementChild.remove()
  container.append(i)
  i.onanimationend = () => i.remove()
}
g.events((event, o) => {
  if (event === 'hit' || event === 'drain' || event === 'serve') score()
  audio.play(event, event === 'end' ? { record: personalBest } : o)
  if (event === 'hit') {
    if (!motion.matches) popup(o)
    if (o.source.lamp) o.source.flash = 0.24
    if (o.kind === 'sling' || o.kind === 'drop') turbines[+(o.x > -0.56)].speed = 38
    burst(o.x, o.y, colors[o.color], o.major)
    if (o.major) party = 1.3
  }
  if (
    event === 'multi' ||
    event === 'rush' ||
    event === 'save' ||
    o?.kind === 'reactor' ||
    o?.kind === 'nova' ||
    o?.kind === 'super'
  ) {
    party = 1.8
    burst(-3.8, -4, blue, true)
    burst(2.8, -4, pink, true)
  }
  if (event === 'end') {
    controls.clear()
    dialog()
  }
})
function dialog() {
  const over = g.ended
  $('article').hidden = !(paused || over)
  $('section').inert = $('footer').inert = $('header').inert = paused || over
  $('#pause').setAttribute('aria-pressed', String(paused))
  if (!paused && !over) return
  set('#change', over || $('#nudge').hidden ? 'Change table' : 'End game & switch')
  set('#heading', over ? (personalBest ? 'NEW BEST' : 'GAME OVER') : 'PAUSED')
  set(
    '#summary',
    over
      ? g.scores.map((s, i) => 'Ball ' + (i + 1) + '    ' + s.toLocaleString()).join('\n') +
          '\nTotal   ' +
          g.points.toLocaleString()
      : 'Best  ' +
          record.toLocaleString() +
          (lunar ? '\n6 bumper hits → shoot the core' : '') +
          '\n3 stars → 5 bumper hits in 15s\n2 multiball jackpots → ramp or warp\n6 targets → shield + multiplier\nFlip to shift the top lane lights\nSpace launches • ← → flip • N nudges',
  )
  set('#again', over ? 'Play again' : 'Resume')
  $('#again').focus({ preventScroll: true })
}
function pause() {
  if (g.ended) return
  paused = !paused
  audio.pause(paused)
  controls.clear()
  dialog()
  if (!paused) resumeLoop()
}
function again() {
  if (!g.ended) {
    pause()
    return
  }
  g.reset()
  personalBest = false
  party = 0
  acc = 0
  particles.forEach((p) => (p.life = 0))
  score()
  dialog()
  resumeLoop()
}
const controls = bindControls(audio, { pause, again, paused: () => paused })
function autoPause() {
  if (!paused && !g.ended) pause()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) autoPause()
})
window.onblur = autoPause
window.oncontextmenu = (e) => e.preventDefault()

let prev = performance.now(),
  acc = 0,
  raf = 0
function schedule() {
  cancelAnimationFrame(raf)
  raf = requestAnimationFrame(frame)
}
function resumeLoop() {
  prev = performance.now()
  schedule()
}
function frame(t) {
  if (paused || document.hidden) return
  const dt = Math.min(0.05, Math.max(0, (t - prev) / 1000))
  prev = t
  acc += dt
  while (acc >= 1 / 240) {
    controls.step(1 / 240)
    g.step(1 / 240)
    acc -= 1 / 240
  }
  for (const o of g.flips) o.group.rotation.y = -Math.atan2(o.v - o.y, o.u - o.x)
  const z = 5.72 + 1.66 * g.pull
  knob.position.z = grip.position.z = z
  spring.forEach((m, i) => (m.position.z = z + 0.26 + (i * (8.62 - z)) / 12))
  drops.forEach((m, i) => (m.visible = !g.targets[i].down))
  laneLights.forEach((m, i) => m.material.color.set(S.lanes & (1 << i) ? gold : 0x352058))
  shield.visible = S.shield
  lightShow(t * 0.001, dt, motion.matches)
  drawBalls(motion.matches)
  drawSparks(dt)
  hud()
  audio.roll(g.balls)
  renderer.render(scene, cam)
  if (!g.ended) schedule()
}
score()
schedule()
