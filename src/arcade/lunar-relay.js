import * as T from 'three'
import { core, lunarPath, pads, targets, stars, state, balls } from '../../public/games/pinball/physics.mjs'

const tau = Math.PI * 2
// The artwork and soft contact shadows are in playfield coordinates.
export function paintRelay(a) {
  a.save()
  a.translate(600, 1080)
  a.scale(120, 120)
  const poly = (points, fill, stroke, width = 0.025) => {
    a.beginPath()
    points.forEach(([x, y], i) => (i ? a.lineTo(x, y) : a.moveTo(x, y)))
    a.closePath()
    if (fill) {
      a.fillStyle = fill
      a.fill()
    }
    if (stroke) {
      a.strokeStyle = stroke
      a.lineWidth = width
      a.stroke()
    }
  }
  const circle = (x, y, r, fill, stroke, w = 0.02) => {
    a.beginPath()
    a.arc(x, y, r, 0, tau)
    if (fill) {
      a.fillStyle = fill
      a.fill()
    }
    if (stroke) {
      a.strokeStyle = stroke
      a.lineWidth = w
      a.stroke()
    }
  }
  const nebula = (x, y, r, ...colors) => {
    const g = a.createRadialGradient(x, y, 0, x, y, r)
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
    circle(x, y, r, g)
  }
  a.fillStyle = '#080e23'
  a.fillRect(-5, -9, 10, 18)
  nebula(-2.3, -5.1, 6.6, '#444579', '#152445', '#10203d00')
  nebula(1.83, 2.8, 7.8, '#263a6d', '#182950', '#131e3300')
  // Orbital tracings and stars under the lacquer.
  for (let i = 0; i < 24; i++) {
    a.beginPath()
    a.ellipse(-0.56, 1.38, 1.95 + i * 0.26, 1.52 + i * 0.35, -0.55, 0, tau)
    a.strokeStyle = i % 4 === 0 ? '#9ebdff49' : '#8edafa20'
    a.lineWidth = i % 4 === 0 ? 0.023 : 0.009
    a.stroke()
  }
  for (let j = 0; j < 510; j++) {
    const x = 5 * Math.sin(j * 124.56),
      y = 9 * Math.sin(j * 54.19)
    a.fillStyle = j % 5 ? '#dcf6ff75' : '#ffc88a'
    const r = 0.008 + (j % 4) * 0.005
    a.fillRect(x - r, y - r, 2 * r, 2 * r)
    if (j % 7 === 0) {
      a.fillRect(x - 0.012, y - 0.067, 0.024, 0.134)
      a.fillRect(x - 0.067, y - 0.012, 0.134, 0.024)
    }
  }
  for (const side of [-1, 1]) {
    a.save()
    a.translate(-0.56, 0)
    a.scale(side, 1)
    for (let i = 0; i < 3; i++) {
      const x = 1.05 + i * 0.22
      poly(
        [
          [0.42 + i * 0.21, 7.56],
          [x, 5.37],
          [x + 0.22, 5.18],
          [x - 0.03, 6.46],
        ],
        ['#269adb', '#9754bf', '#eb4652'][i],
        '#83c1f3',
      )
    }
    poly(
      [
        [3.14, 1.65],
        [1.98, 4.77],
        [3.35, 3.75],
      ],
      '#471528',
      '#ffb044',
      0.1,
    )
    for (let j = 0; j < 6; j++)
      poly(
        [
          [2.6 + j * 0.08, 3.46 - j * 0.27],
          [3.22, 3.23 - j * 0.26],
          [3.22, 3.33 - j * 0.26],
          [2.65 + j * 0.07, 3.57 - j * 0.27],
        ],
        '#d44535',
      )
    for (let j = 0; j < 4; j++) {
      const y = 2.25 + j * 0.36
      poly(
        [
          [3.71, y],
          [3.97, y + 0.25],
          [4.23, y],
          [3.97, y + 0.11],
        ],
        '#ffdb70',
      )
    }
    for (let i = 0; i < 4; i++) {
      const x = 1.71 + i * 0.28,
        y = 3.85 - i * 0.72
      circle(x, y, 0.078, '#971e31', '#f8c765', 0.02)
    }
    a.restore()
  }
  // Retro capsule and guidance arrows, above and below the relay.
  for (const [x, y, ang] of [
    [-2.4, 0.02, -0.25],
    [0.89, -0.55, 0.65],
    [-0.56, -5.4, 0],
  ]) {
    a.save()
    a.translate(x, y)
    a.rotate(ang)
    for (let i = 0; i < 3; i++) {
      a.translate(0, 0.21)
      poly(
        [
          [-0.23, 0.12],
          [0, -0.1],
          [0.23, 0.12],
          [0.19, 0.14],
          [0, 0.04],
          [-0.19, 0.14],
        ],
        i === 0 ? '#fff2aa' : i === 1 ? '#ffb853' : '#f45048',
      )
    }
    a.restore()
  }
  a.save()
  a.translate(-0.56, 5.73)
  poly(
    [
      [0, -0.76],
      [0.22, -0.28],
      [0.7, 0.14],
      [0.65, 0.2],
      [0.2, 0.08],
      [0.14, 0.22],
      [-0.14, 0.22],
      [-0.2, 0.08],
      [-0.65, 0.2],
      [-0.7, 0.14],
      [-0.22, -0.28],
    ],
    '#c7dddd',
    '#294766',
    0.038,
  )
  poly(
    [
      [0, -0.76],
      [0.08, -0.21],
      [0, 0.04],
      [-0.08, -0.21],
    ],
    '#4783a9',
  )
  poly(
    [
      [-0.13, 0.25],
      [0, 0.65],
      [0.13, 0.25],
    ],
    '#ff7738',
    '#ffec79',
  )
  a.restore()
  const { x, y } = core
  nebula(x, y, 2.35, '#23cce8', '#0f4b84', '#1c529100')
  for (const r of [1.6, 1.53, 1.14, 1.08]) circle(x, y, r, null, '#86c6e4', 0.018)
  for (let i = 0; i < 72; i++) {
    a.save()
    a.translate(x, y)
    a.rotate((i * tau) / 72)
    a.fillStyle = i % 3 === 0 ? '#edc77c' : '#89acd2'
    a.fillRect(-0.012, 1.54, 0.024, i % 3 === 0 ? 0.14 : 0.06)
    a.restore()
  }
  nebula(x, y, 0.99, '#66f9ff', '#0767a6', '#031830')
  circle(x, y, 0.98, null, '#72e5fa', 0.055)
  circle(x, y, 0.9, null, '#14466a', 0.02)
  // A ringed gas giant framed by the relay.
  a.save()
  a.translate(x, y)
  a.rotate(-0.32)
  a.beginPath()
  a.ellipse(0, 0, 0.85, 0.203, 0, 0, tau)
  a.lineWidth = 0.068
  a.strokeStyle = '#ffdc8b'
  a.stroke()
  const planet = a.createLinearGradient(0, -0.58, 0, 0.58)
  ;['#fff8cd', '#ffbf5b', '#f67448', '#b53934', '#511b36'].forEach((c, i) => planet.addColorStop(i / 4, c))
  circle(0, 0, 0.54, planet, '#faecc9')
  a.beginPath()
  a.ellipse(0, 0, 0.85, 0.203, 0, 0, Math.PI)
  a.strokeStyle = '#fff7b3'
  a.lineWidth = 0.074
  a.stroke()
  a.restore()
  for (const o of [...pads, ...targets, ...stars]) {
    const r = o.r || 0.4
    nebula(o.x + 0.05, o.y + 0.14, r * 1.7, '#040316ff', '#010419bd', '#07142b00')
  }
  a.fillStyle = '#2d121c'
  a.fillRect(3.88, -4.93, 1.12, 14)
  a.fillStyle = '#ffdb78'
  a.textAlign = 'center'
  a.font = 'bold .29px Arial'
  a.fillText('PULL', 4.44, 4.21, 0.8)
  a.restore()
}

// A pair of flanged ramps follow the same centerlines as the ball.
export function relayHardware({ mesh, disc, ring, glow, box }) {
  const lamps = []
  for (const route of ['orbit', 'loop']) {
    const color = route === 'orbit' ? '#d12a39' : '#5564bb'
    const strips = [
      [-0.44, -0.315],
      [-0.315, 0.315],
      [0.315, 0.44],
    ]
    const rails = [[], []]
    const track = Array.from({ length: 61 }, (_, i) => {
      const t = i / 60,
        { x, y, z } = lunarPath(t, route)
      const p = lunarPath(t + 0.0001, route)
      const dx = p.x - x,
        dy = p.y - y,
        len = Math.hypot(dx, dy)
      const point = (w, h) => new T.Vector3(x - (w * dy) / len, z + h, y + (w * dx) / len)
      rails.forEach((rail, k) => rail.push(point(k ? 0.425 : -0.425, 0.17)))
      if (i % 5 === 0) {
        const m = point(route === 'orbit' ? -0.4 : 0.4, 0.24)
        lamps.push(disc(m.x, m.z, 0.077, 0.06, '#ffd35e', m.y, true))
      }
      if (i % 6 === 3) {
        const brace = box(x, y, 0.81, 0.1, 0.025, '#ffe593', z + 0.052, true)
        brace.rotation.y = -Math.atan2(dy, dx)
      }
      return point
    })
    strips.forEach(([a, b], i) => {
      const v = [],
        ix = []
      for (const [j, point] of track.entries()) {
        for (const w of [a, b]) v.push(...point(w, 0.035).toArray())
        if (j) ix.push(j * 2 - 2, j * 2, j * 2 - 1, j * 2 - 1, j * 2, j * 2 + 1)
      }
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
      geo.setIndex(ix)
      geo.computeVertexNormals()
      const mat = new T.MeshStandardMaterial({
        color: i === 1 ? color : '#d8cbb5',
        metalness: 0.28,
        roughness: 0.29,
        side: T.DoubleSide,
        transparent: i === 1,
        opacity: i === 1 ? 0.78 : 1,
      })
      mesh(geo, mat, 0, 0, 0)
    })
    for (const pts of rails) {
      const curve = new T.CatmullRomCurve3(pts)
      mesh(new T.TubeGeometry(curve, 64, 0.073, 8, false), 0xc7d0da, 0, 0, 0)
    }
  }
  const cells = []
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18 - Math.PI / 2
    const x = core.x + 1.32 * Math.cos(a),
      y = core.y + 1.32 * Math.sin(a)
    disc(x, y, 0.153, 0.052, 0x151e35)
    ring(x, y, 0.123, 0.016, '#c59859', 0.061)
    const lamp = disc(x, y, 0.096, 0.05, 0xffcf45, 0.076, true)
    cells.push(lamp)
  }
  const lens = glow(core.x, core.y, 2.9, '#ffeeab', 0.09)
  const hoops = [
    ring(core.x, core.y, 1.015, 0.021, '#60d4fb', 0.045),
    ring(core.x, core.y, 1.63, 0.02, '#5992ae', 0.045),
  ]
  // Each of the three yellow rollover lanes has its own guide posts.
  for (const x of [-3.16, -1.46, 0.34, 2.11]) {
    box(x, -6.6, 0.115, 0.68, 0.22, 0xb0b8cf)
    for (const y of [-6.94, -6.26]) {
      disc(x, y, 0.11, 0.28, 0xa32636)
      disc(x, y, 0.066, 0.035, '#faf2b9', 0.3, true)
    }
  }
  return (time, reduce) => {
    const active = state.energy === core.capacity
    const holding = balls.some((b) => b.core)
    const phase = reduce ? 0 : Math.floor(time * 7)
    lamps.forEach((m, i) => m.material.color.set((i + phase) % 4 === 0 ? '#fffde0' : '#e69a25'))
    cells.forEach((m, i) => {
      const charged = i < state.energy * 3
      m.material.color.set(
        active || holding ? ((i + phase) % 3 === 0 ? 'white' : '#ffdf59') : charged ? '#ffcf48' : '#5484ae',
      )
    })
    hoops.forEach((m) => m.material.color.set(active ? '#fff3a6' : '#52c3ed'))
    lens.material.opacity = holding ? 0.92 : active ? 0.47 + (reduce ? 0 : 0.17 * Math.sin(time * 7)) : 0.05
  }
}
