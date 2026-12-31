import test from 'node:test'
import assert from 'node:assert/strict'
import * as game from '../public/games/pinball/physics.mjs'
const tick = (n = 1) => {
  for (let i = 0; i < n; i++) game.step(1 / 240)
}
function start() {
  game.reset()
  game.charge(0.8)
  game.launch()
}
test('Both flippers can fire and release independently', () => {
  game.reset()
  game.keys.fill(true)
  tick(30)
  assert.ok(game.flips.every((f) => f.a < -0.5))
  game.keys[0] = false
  tick(30)
  assert.ok(game.flips[0].a > 0.4 && game.flips[1].a < -0.5)
  game.keys.fill(false)
  tick(30)
})
test('Orbit ramp lifts the ball and awards a return shot', () => {
  start()
  Object.assign(game.ball, { lane: false, x: -3.6, y: -1.13, vy: -12 })
  tick(120)
  assert.ok(game.ball.z > 1)
  tick(123)
  assert.ok(game.points >= 2500 && game.ball.vy > 0)
})
test('Warp triggers multiball at threshold, extra drains cost no turn', () => {
  start()
  game.state.hits = 9
  Object.assign(game.ball, { lane: false, x: 2.93, y: -3.07 })
  tick(143)
  assert.equal(game.balls.length, 3)
  for (const b of game.balls.slice(1)) b.y = 10
  tick()
  assert.equal(game.balls.length, 1)
  assert.equal(game.round, 1)
})
test('Three launches, saves and drains reconcile with the score and reset', () => {
  game.reset()
  for (let i = 0; i < 3; i++) {
    game.charge(0.1)
    game.launch()
    tick(1900)
    if (game.ready && game.round === i + 1) {
      game.charge(0.1)
      game.launch()
      tick(1900)
    }
  }
  assert.equal(game.ended, true)
  assert.equal(game.scores.length, 3)
  assert.equal(
    game.scores.reduce((a, b) => a + b),
    game.points,
  )
  game.reset()
  assert.equal(game.points, 0)
  assert.equal(game.round, 1)
})

function place(x, y, vx = 0, vy = 0) {
  Object.assign(game.ball, { x, y, vx, vy, lane: false, ride: 0, lock: 0 })
  tick()
}
function capture(t) {
  const events = []
  game.events((e, o) => events.push({ name: e === 'hit' ? o.kind : e, ...o }))
  t.after(() => game.events(() => {}))
  return events
}
test('A precise release scores once at the lane exit, never on a cancelled pull', (t) => {
  const events = capture(t)
  game.reset()
  game.charge(0.7)
  game.charge(0)
  game.launch()
  tick()
  assert.equal(game.ready, true)
  assert.equal(game.points, 0)
  game.charge(0.7)
  game.launch()
  tick(130)
  assert.equal(events.filter((e) => e.name === 'precision').length, 1)
  assert.equal(events.find((e) => e.name === 'precision').bonus, 1500)
  assert.ok(events.some((e) => e.name === 'launch' && e.power === 0.7))
})
test('Lane lights rotate once per press without scoring under a stationary ball', () => {
  start()
  place(game.lanes[0], -6.55)
  assert.equal(game.state.lanes, 1)
  const points = game.points
  game.keys[1] = true
  tick(10)
  assert.equal(game.state.lanes, 2)
  assert.equal(game.points, points)
  game.keys[1] = false
  game.keys[0] = true
  tick(10)
  assert.equal(game.state.lanes, 1)
  place(game.lanes[1], -6.55)
  place(game.lanes[2], -6.55)
  tick()
  assert.equal(game.state.lanes, 0)
  assert.ok(game.state.boost > 14)
})
function lightStars() {
  for (const s of game.stars) place(s.x, s.y)
}
function hitBumper(i) {
  const pad = game.pads[i]
  place(pad.x, pad.y + pad.r + 0.28, 0, -6)
}
test('Three different stars open one timed rush. Five pops cash out and relight the switches', (t) => {
  const events = capture(t)
  start()
  const first = game.stars[0]
  place(first.x, first.y)
  place(first.x, first.y)
  assert.equal(game.points, 600)
  lightStars()
  assert.equal(game.state.rush, 15)
  for (const i of [0, 1, 2, 3, 4]) hitBumper(i)
  assert.equal(events.filter((e) => e.name === 'rush').length, 1)
  assert.equal(events.filter((e) => e.name === 'pop').length, 5)
  assert.equal(events.filter((e) => e.name === 'nova').length, 1)
  assert.equal(game.state.stars, 0)
  assert.equal(game.state.pops, 0)
  assert.equal(game.state.rush, 0)
  assert.ok(game.state.shield)
})
test('Star Rush countdown expires in active play without a payout', (t) => {
  const events = capture(t)
  start()
  lightStars()
  game.state.rush = 3.01
  game.ball.lock = 4
  tick(730)
  assert.equal(events.filter((e) => e.name === 'countdown').length, 3)
  assert.equal(game.state.stars, 0)
  assert.equal(game.state.rush, 0)
  assert.ok(!events.some((e) => e.name === 'nova'))
})
test('Super jackpot requires two gold hits and one return, and cannot carry into single ball', (t) => {
  const events = capture(t)
  start()
  game.state.hits = 9
  hitBumper(4)
  assert.equal(game.balls.length, 3)
  assert.equal(game.state.jackpots, 0)
  for (const b of game.balls.slice(1)) b.lock = 4
  for (let i = 0; i < 2; i++) {
    place(0, 1)
    tick(40)
    hitBumper(4)
  }
  assert.equal(game.state.jackpots, 2)
  const expected = game.state.jackpot * 3
  game.ball.ride = 0.999
  tick()
  assert.equal(game.state.jackpots, 0)
  assert.ok(events.some((e) => e.name === 'super' && e.bonus >= expected))
  game.ball.lock = 0.001
  tick()
  assert.ok(events.some((e) => e.name === 'warpOut'))
  assert.equal(events.filter((e) => e.name === 'super').length, 1)
  game.state.jackpots = 2
  for (const b of game.balls.slice(1)) {
    b.lock = 0
    b.y = 10
  }
  tick()
  assert.equal(game.balls.length, 1)
  assert.equal(game.state.jackpots, 0)
})
test('A save retains the bonus and a final drain banks it exactly once', (t) => {
  const events = capture(t)
  start()
  place(game.stars[0].x, game.stars[0].y)
  const { bonus } = game.state
  const before = game.points
  place(0, 10)
  assert.equal(game.points, before)
  assert.ok(game.ready && game.state.bonus === bonus && bonus > 0)
  game.charge(0.5)
  game.launch()
  place(0, 10)
  tick(390)
  assert.equal(game.points, before + bonus)
  assert.equal(game.state.bonus, 0)
  assert.deepEqual(game.scores, [before + bonus])
  assert.equal(events.filter((e) => e.name === 'drain').length, 1)
  assert.equal(game.round, 2)
})

test('Touch controls bind to the named flippers and release only their own pointers', async (t) => {
  const { bindControls } = await import('../src/arcade/pinball-controls.js')
  const elements = new Map()
  function getElementById(id) {
    if (!elements.has(id)) elements.set(id, { setPointerCapture() {}, classList: { toggle() {} } })
    return elements.get(id)
  }
  globalThis.document = { getElementById }
  globalThis.window = { addEventListener() {} }
  t.after(() => {
    delete globalThis.window
    delete globalThis.document
    game.reset()
  })
  const cues = []
  const { clear } = bindControls({ play: (name) => cues.push(name), unlock() {} }, { paused: () => false })
  start()
  const left = getElementById('left'),
    right = getElementById('right')
  left.onpointerdown({ pointerId: 1 })
  right.onpointerdown({ pointerId: 2 })
  assert.deepEqual(game.keys, [true, true])
  left.onpointercancel({ pointerId: 1 })
  assert.deepEqual(game.keys, [false, true])
  right.onpointerdown({ pointerId: 3 })
  right.onlostpointercapture({ pointerId: 2 })
  assert.deepEqual(game.keys, [false, true])
  clear()
  assert.deepEqual(game.keys, [false, false])
  getElementById('nudge').onclick()
  assert.deepEqual(game.keys, [false, false])
  assert.ok(game.state.tilt > 0)
  assert.deepEqual(cues, ['flip', 'flip', 'release', 'release'])
})
