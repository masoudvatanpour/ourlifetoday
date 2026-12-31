export const rails = [],
  pads = [],
  flips = [],
  balls = [],
  keys = [false, false]
export let ball = {},
  pull = 0,
  ready = true,
  points = 0,
  round = 1,
  scores = [],
  ended = false
let wait = 0,
  time = 0,
  emit = () => {}
export function events(f) {
  emit = f
}
function rail(x, y, u, v, color = 'blue', r = 0.105, bonus = 0) {
  rails.push({ x, y, u, v, color, r, bonus, last: -1 })
}
rail(-5, 8.7, -5, -5)
rail(5, 8.7, 5, -5, 'pink')
for (let i = 0; i < 32; i++) {
  let a = (i * Math.PI) / 32,
    b = ((i + 1) * Math.PI) / 32
  rail(
    5 * Math.cos(a),
    -5 - 3.9 * Math.sin(a),
    5 * Math.cos(b),
    -5 - 3.9 * Math.sin(b),
    i < 16 ? 'pink' : 'blue',
  )
}
rail(3.88, -4.95, 3.88, 8.7, 'gold')
for (let s of [-1, 1]) {
  let x = (d) => -0.56 + s * d,
    c = s < 0 ? 'blue' : 'pink'
  rail(x(4.44), 4.1, x(2.54), 6.07, c, 0.17)
  rail(x(4.44), 4.1, x(4.44), -3.8, c)
  rail(x(4.44), -2.8, x(3.73), -1.75, c, 0.16, 150)
  rail(x(3.73), -1.75, x(4.44), -0.7, c, 0.16, 150)
  rail(x(3.14), 1.65, x(1.98), 4.77, c, 0.17, 250)
  rail(x(1.98), 4.77, x(3.35), 3.75, c, 0.16)
  rail(x(3.35), 3.75, x(3.14), 1.65, c, 0.16)
  flips.push({ x: x(2.54), y: 6.07, s: -s, r: 0.225, color: c, a: 0.42 })
  pads.push(
    { x: x(1.76), y: -4.52, r: 0.79, color: c, bonus: 500 },
    { x: x(3.48), y: 0.35, r: 0.36, color: 'gold', bonus: 200 },
  )
}
pads.push({ x: -0.56, y: -2.08, r: 0.86, color: 'gold', bonus: 1000 })
// Select a layout once at page load. Rendered geometry uses the same switches,
// ramp curves and flipper lengths as the fixed-step simulation.
export let lunar = false
export const core = { x: -0.56, y: 1.38, radius: 0.74, capacity: 6 }
export const portal = { x: 2.93, y: -3.07 }

export function loadLunar() {
  if (lunar) return
  lunar = true
  Object.assign(portal, { x: 1.45, y: -3.25 })
  Object.assign(pads[0], { x: -1.65, y: -4.62, r: 0.61 })
  Object.assign(pads[2], { x: 0.48, y: -4.62, r: 0.61 })
  Object.assign(pads[4], { x: -0.56, y: -2.17, r: 0.64 })
  Object.assign(pads[1], { x: -3.61, y: -0.69, r: 0.285, color: 'blue' })
  Object.assign(pads[3], { x: -3.71, y: 0.44, r: 0.285, color: 'blue' })
  pads.push(
    { x: -2.84, y: 0.5, r: 0.285, color: 'blue', bonus: 300 },
    { x: -3.39, y: -5.07, r: 0.44, color: 'pink', bonus: 650 },
  )
  flips.push({ x: 3.13, y: 0.1, s: -1, r: 0.18, color: 'pink', a: 0.42, length: 1.39, key: 1 })
  rail(3.83, -0.57, 3.13, 0.1, 'pink', 0.14)
  // Two return-lane dividers and spring posts flank the banks.
  for (const sign of [-1, 1]) {
    const x = -0.56 + sign * 3.49
    rail(x, 2.14, x, 3.65, sign < 0 ? 'blue' : 'pink', 0.105)
    rail(x, 3.65, x - sign * 0.95, 4.61, 'gold', 0.105)
  }
  missions[1] = ['Ride a ramp', 'orbit', 1]
  reset()
}

export function lunarPath(t, route) {
  // Smooth cubic bends shared by the wireforms and the rolling ball.
  const p =
    route === 'loop'
      ? [
          [-2.35, -0.55],
          [-2.8, -4.4],
          [-5.11, -3.56],
          [-4.49, 1.53],
        ]
      : [
          [1.02, -1.18],
          [6.91, -7.06],
          [-3.01, -10.31],
          [-3.83, -5.89],
        ]
  const u = 1 - t
  const coord = (i) => u ** 3 * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t ** 3 * p[3][i]
  return { x: coord(0), y: coord(1), z: 1.47 * Math.sin(Math.PI * t) }
}
function serve() {
  balls.length = 0
  ball = { lane: true, x: 4.44, y: 5.18, vx: 0, vy: 0 }
  balls.push(ball)
  ready = true
  pull = wait = 0
}
export function reset() {
  time = 0
  keys.fill(false)
  flips.forEach((f) => {
    f.a = 0.42
    f.pressed = false
  })
  Object.assign(state, fresh())
  targets.forEach((t) => (t.down = false))
  for (const o of [...rails, ...pads, ...targets]) o.last = -10
  scores = []
  points = 0
  round = 1
  ended = false
  serve()
}
export const inZone = (power) => power >= 0.65 && power <= 0.77
export function charge(v) {
  if (ready && !ended) {
    pull = Math.min(1, Math.max(0, v))
    ball.y = 5.18 + pull * 1.66
  }
}
export function launch() {
  if (!ready || pull <= 0.02 || ended) return
  state.save = state.rescue ? 0 : 6
  state.skill = 2
  ready = false
  ball.vy = -19 - 11.7 * pull
  ball.precise = inZone(pull)
  emit('launch', { power: pull, x: ball.x })
  pull = 0
}
function collision(o, omega = 0) {
  let b = ball,
    dx = (o.u ?? o.x) - o.x,
    dy = (o.v ?? o.y) - o.y
  let f = Math.min(1, Math.max(0, ((b.x - o.x) * dx + (b.y - o.y) * dy) / (dx * dx + dy * dy || 1)))
  let nx = b.x - o.x - f * dx,
    ny = b.y - o.y - f * dy,
    d = Math.hypot(nx, ny) || 0.0001,
    h = 0.286 + o.r - d
  if (h <= 0) return
  nx /= d
  ny /= d
  b.x += nx * h
  b.y += ny * h
  let vn = (b.vx + omega * f * dy) * nx + (b.vy - omega * f * dx) * ny
  if (vn >= 0) return
  let impulse = -(o.s ? 1.59 : 1.73) * vn
  if (o.bonus && time - (o.last ?? -1) > 0.16) {
    o.last = time
    impulse = Math.max(impulse, (o.drop ? 9 : 12) - vn)
    if (o.drop) {
      o.down = true
      award(o.bonus, 'drop', '', o)
      if (targets.every((t) => t.down)) {
        state.bank = 4
        state.mult = Math.min(5, state.mult + 1)
        state.shield = true
        award(3000, 'shield', 'SHIELDS UP')
      }
    } else if (pads.includes(o)) {
      bumper(o)
      progress('bumper')
    } else award(o.bonus, 'sling', '', o)
  } else if (vn < -3) emit(o.s ? 'bat' : 'wall', { x: b.x, speed: -vn })
  b.vx += impulse * nx
  b.vy += impulse * ny
}
export function step(dt) {
  if (ended) return
  time += dt
  flips.forEach((o, i) => {
    // Rising edges only. Rotate the illuminated top lanes, even during a long hold.
    const pressed = keys[o.key ?? i]
    if (i < 2 && pressed && !o.pressed && !ready && !wait && state.lanes) {
      const bits = state.lanes
      state.lanes = i ? ((bits << 1) & 7) | (bits >> 2) : (bits >> 1) | ((bits & 1) << 2)
      emit('rotate', { x: o.x })
    }
    o.pressed = pressed
    let da = Math.max(-13 * dt, Math.min(10 * dt, (pressed ? -0.56 : 0.42) - o.a))
    o.a += da
    o.u = o.x + o.s * (o.length ?? 1.92) * Math.cos(o.a)
    o.v = o.y + (o.length ?? 1.92) * Math.sin(o.a)
    o.omega = (o.s * da) / dt
  })
  state.notice = Math.max(0, state.notice - dt)
  if (ready) return
  if (wait > 0) {
    wait -= dt
    if (wait <= 0) {
      wait = 0
      if (round === 3) {
        ended = true
        emit('end')
      } else {
        round++
        Object.assign(state, {
          mult: 1,
          shield: false,
          boost: 0,
          rescue: false,
          bonus: 0,
          tilt: 0,
          combo: 0,
          last: -10,
          notice: 0,
        })
        serve()
        emit('serve')
      }
    }
    return
  }
  for (let key of ['bank', 'save', 'boost', 'cool', 'spin', 'tilt', 'skill'])
    state[key] = Math.max(0, state[key] - dt)
  if (time - state.last >= 1.2) state.combo = 0
  if (state.rush > 0) {
    const before = Math.ceil(state.rush)
    state.rush = Math.max(0, state.rush - dt)
    if (!state.rush) {
      finishRush()
      announce('RUSH OVER')
    } else if (Math.ceil(state.rush) < before && before <= 4) emit('countdown')
  }
  if (!state.bank && targets.every((t) => t.down)) targets.forEach((t) => (t.down = false))
  for (let b of [...balls]) {
    ball = b
    move(b, dt)
    if (b.y > 9.3) {
      if (balls.length > 1) {
        balls.splice(balls.indexOf(b), 1)
        if (balls.length === 1) state.jackpots = 0
        emit('lost', { x: b.x })
        continue
      }
      if (state.save > 0) {
        serve()
        state.save = 0
        state.rescue = true
        announce('BALL SAVED', 4)
        emit('save')
        emit('serve')
        return
      }
      if (state.rush) finishRush()
      // A drain settles the bonus once. Never feed it back into combos or multiball.
      points += state.bonus
      const subtotal = points - scores.reduce((a, b) => a + b, 0)
      scores.push(subtotal)
      wait = 1.55
      announce('BALL ' + round + '  •  ' + subtotal.toLocaleString(), 4, wait)
      emit('drain', { bonus: state.bonus, subtotal })
    }
  }
  ball = balls[0]
  for (let i = 0; i < balls.length; i++)
    for (let j = i + 1; j < balls.length; j++) {
      let a = balls[i],
        b = balls[j],
        x = b.x - a.x,
        y = b.y - a.y,
        d = Math.hypot(x, y)
      if (!d || d > 0.572 || a.ride || b.ride || a.lock || b.lock) continue
      x /= d
      y /= d
      let f = Math.max(0, (a.vx - b.vx) * x + (a.vy - b.vy) * y)
      if (f > 3) emit('steel', { x: a.x, speed: f })
      a.vx -= f * x
      a.vy -= f * y
      b.vx += f * x
      b.vy += f * y
      a.x -= (x * (0.572 - d)) / 2
      a.y -= (y * (0.572 - d)) / 2
      b.x += (x * (0.572 - d)) / 2
      b.y += (y * (0.572 - d)) / 2
    }
}
function move(b, dt) {
  if (b.ride) {
    b.ride += dt / (b.route === 'loop' ? 0.75 : 1)
    const t = Math.min(1, b.ride)
    Object.assign(b, lunar ? lunarPath(t, b.route) : path(t))
    if (b.ride >= 1) {
      b.ride = 0
      b.vx = !lunar ? -4 : b.route === 'loop' ? 0.3 : -2
      b.vy = 12
      returnShot(b.route === 'loop' ? 'loop' : 'orbit')
    }
    return
  }
  if (b.lock) {
    b.lock = Math.max(0, b.lock - dt)
    if (!b.lock) {
      if (b.core) {
        b.core = false
        b.vx = 4.2
        b.vy = -17
        award(7500, 'reactor', 'RELAY ONLINE')
        state.boost = 15
      } else {
        b.x = -3.82
        b.y = -3.5
        b.vx = 6
        b.vy = 12
        returnShot('warpOut')
      }
    }
    return
  }
  let prev = b.y
  b.vy += 12 * dt
  let k = Math.min(1 - 0.061 * dt, 33 / (Math.hypot(b.vx, b.vy) || 1))
  b.vx *= k
  b.vy *= k
  b.x += b.vx * dt
  b.y += b.vy * dt
  for (let o of rails) collision(o)
  for (let o of pads) collision(o)
  for (let o of targets) if (!o.down) collision(o)
  for (let o of flips) collision(o, o.omega)
  if (b.lane && b.y < -5.4) {
    b.lane = false
    if (b.precise) award(1500, 'precision', 'PERFECT PULL')
  }
  if (!b.lane && b.x > 3.5 && b.y >= -5.43 && b.y < -5 && b.vy > 0) {
    b.y = -5.44
    b.vy *= -0.7
    b.vx = -6
  }
  if (b.lane && b.y >= 5.18 && b.vy > 0) {
    serve()
    emit('serve')
    return
  }

  if (b.lane) return
  if (lunar && state.energy === core.capacity && Math.hypot(b.x - core.x, b.y - core.y) < core.radius) {
    Object.assign(b, { lock: 0.52, core: true, x: core.x, y: core.y })
    state.energy = 0
    emit('chargeCore')
    return
  }
  if (lunar && b.vy < -4) {
    for (const route of ['orbit', 'loop']) {
      const entry = lunarPath(0, route)
      if (prev > entry.y && b.y <= entry.y && Math.abs(b.x - entry.x) < 0.52) {
        b.route = route
        b.ride = 0.001
        emit('ramp', { x: b.x })
        return
      }
    }
  }
  if (!lunar && b.vy < -4 && b.x < -3.2 && prev > -1.15 && b.y <= -1.15) {
    b.ride = 0.001
    emit('ramp', { x: b.x })
    return
  }
  if (Math.hypot(b.x - portal.x, b.y - portal.y) < 0.46) {
    b.lock = 0.58
    b.x = portal.x
    b.y = portal.y
    emit('warp', { x: b.x })
    return
  }
  if (b.y > 7.25 && b.vy > 0 && state.shield && balls.length === 1) {
    state.shield = false
    b.vy = -17
    b.vx = 3
    announce('SHIELD SAVE', 2)
    emit('save')
  }
  if ((prev + 3.38) * (b.y + 3.38) <= 0 && Math.abs(b.x + 0.56) < 0.96 && !state.cool) {
    state.spin = 1
    state.cool = 0.32
    award(750, 'spin', 'SPIN')
    progress('spin')
  }
  // A moving light cannot retrigger a switch while the ball is still on it.
  const i = lanes.findIndex((x) => Math.hypot(b.x - x, b.y + 6.55) < 0.46)
  if (i !== -1 && b.laneSwitch !== i && !(state.lanes & (1 << i))) {
    state.lanes |= 1 << i
    const skill = state.skill && i === 1
    award(skill ? 3000 : 400, skill ? 'skill' : 'lane', skill ? 'SKILL SHOT' : '')
    if (state.lanes === 7) {
      state.lanes = 0
      state.boost = 15
      award(3500, 'power', '2× POWER')
    }
  }
  b.laneSwitch = i
  if (!state.rush && b.y > 2.7 && b.y < 5.3) {
    const star = stars.findIndex((o) => Math.hypot(b.x - o.x, b.y - o.y) < 0.49)
    if (star >= 0 && !(state.stars & (1 << star))) {
      state.stars |= 1 << star
      award(600, 'star', '', stars[star])
      if (state.stars === 7) {
        state.rush = 15
        announce('STAR RUSH • ' + rushGoal + ' POPS', 3)
        emit('rush')
      }
    }
  }
}
export const stars = [-1, 0, 1].map((s) => ({ x: -0.56 + s * 1.34, y: s ? 3.57 : 4.48, color: 'gold' }))
export const rushGoal = 5
export const lanes = [-2.36, -0.56, 1.24]
export const targets = [-1, 1].flatMap((s) =>
  [0, 1, 2].map((i) => ({
    drop: true,
    x: -0.56 + s * (2.85 - 0.32 * i),
    y: 1.8 + 0.84 * i,
    r: 0.18,
    color: s < 0 ? 'blue' : 'pink',
    bonus: 450,
  })),
)
export const missions = [
  ['Hit bumpers', 'bumper', 5],
  ['Ramp or warp', 'orbit', 1],
  ['Spin the gate', 'spin', 2],
  ['Hit bumpers', 'bumper', 8],
]
function fresh() {
  return {
    energy: 0,
    mission: 0,
    count: 0,
    rank: 1,
    bank: 0,
    save: 0,
    boost: 0,
    notice: 0,
    priority: 0,
    label: '',
    cool: 0,
    spin: 0,
    tilt: 0,
    skill: 0,
    lanes: 0,
    mult: 1,
    shield: false,
    rescue: false,
    hits: 0,
    next: 10,
    combo: 0,
    last: -10,
    jackpot: 5000,
    jackpots: 0,
    stars: 0,
    rush: 0,
    pops: 0,
    bonus: 0,
  }
}
export const state = fresh()
function announce(label, priority = 1, duration = 1.45) {
  if (state.notice && priority < state.priority) return
  Object.assign(state, { label, priority, notice: duration })
  emit('message', { label, priority })
}
function finishRush() {
  state.stars = state.pops = state.rush = 0
}
function bumper(o) {
  if (lunar && state.energy < core.capacity && ++state.energy === core.capacity) {
    announce('SHOOT THE CORE', 3)
    emit('coreLit')
  }
  const jackpot = balls.length > 1 && o === pads[4]
  const lit = state.rush > 0
  if (jackpot) state.jackpots = Math.min(2, state.jackpots + 1)
  award(
    o.bonus + (lit ? 1000 : 0),
    jackpot ? 'jackpot' : lit ? 'pop' : 'bumper',
    jackpot ? 'JACKPOT' : '',
    o,
    jackpot ? state.jackpot : 0,
  )
  if (jackpot) state.jackpot += 1000
  if (lit && ++state.pops === rushGoal) {
    finishRush()
    state.shield = true
    award(12000, 'nova', 'SUPERNOVA')
  }
}
function returnShot(kind) {
  if (state.jackpots === 2 && balls.length > 1) {
    state.jackpots = 0
    award(0, 'super', 'SUPER JACKPOT', {}, state.jackpot * 3)
  } else if (kind === 'orbit') award(2500, kind, 'ORBIT')
  else if (kind === 'loop') award(1800, kind, 'SLINGSHOT')
  else award(2000, kind, 'WARP')
  if (!lunar || kind !== 'warpOut') progress('orbit')
}
const majorHits = new Set(['reactor', 'nova', 'super', 'jackpot', 'rank', 'power', 'shield'])
function award(n, kind, label = '', source = {}, extra = 0) {
  state.combo = time - state.last < 1.2 ? Math.min(5, state.combo + 1) : 1
  state.last = time
  const bonus = n * state.mult * (state.boost ? 2 : 1) + 100 * (state.combo - 1) + extra
  state.bonus += state.combo === 5 ? 250 : 50
  points += bonus
  const major = majorHits.has(kind)
  emit('hit', {
    kind,
    bonus,
    color: source.color || 'gold',
    source,
    major,
    x: ball.x,
    y: ball.y,
    combo: state.combo,
  })
  if (label)
    announce(label + ' +' + bonus.toLocaleString(), kind === 'nova' || kind === 'super' ? 4 : major ? 2 : 1)
  if (balls.length === 1 && ++state.hits >= state.next) multi()
}
function multi() {
  if (balls.length > 1) return
  state.next = state.hits + 45
  for (let s of [-1, 1]) balls.push({ x: -0.56 + s * 1.25, y: -6.7, vx: 5 * s, vy: 6 })
  announce('MULTIBALL • HIT GOLD', 3)
  emit('multi')
}
function progress(kind) {
  let [, type, goal] = missions[state.mission]
  if (kind !== type || ++state.count < goal) return
  state.count = 0
  state.mission = (state.mission + 1) % missions.length
  state.rank++
  state.shield = true
  award(4000 * state.rank, 'rank', 'RANK ' + state.rank)
  if (state.mission === 0) multi()
}
export function nudge() {
  if (ready || ended || wait || state.tilt) return
  state.tilt = 2.5
  for (let b of balls)
    if (!b.lane && !b.ride && !b.lock) {
      b.vx += b.x < -0.56 ? 4 : -4
      b.vy -= 4
    }
  emit('nudge')
}
export function path(t) {
  return {
    x: -3.88 + 6.7 * (1 - Math.cos(t * Math.PI)) * 0.5,
    y: -1.15 - 4.26 * t - 3.85 * Math.sin(t * Math.PI),
    z: 1.36 * Math.sin(t * Math.PI),
  }
}

reset()
