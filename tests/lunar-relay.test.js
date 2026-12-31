import test from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../public/games/pinball/physics.mjs'

g.loadLunar()
function tick(n = 1) {
  while (n-- > 0) g.step(1 / 240)
}
function play() {
  g.reset()
  g.charge(0.8)
  g.launch()
  g.ball.lane = false
}
test('Right button moves both right bats and shifts the top lamps just once', () => {
  play()
  g.state.lanes = 1
  g.keys[1] = true
  tick(26)
  assert.deepEqual(
    g.flips.map((f) => f.a < 0),
    [false, true, true],
  )
  assert.equal(g.state.lanes, 2)
})
for (const route of ['orbit', 'loop']) {
  test('Ride the ' + route + ' from its entrance to the wireform exit', () => {
    play()
    const entry = g.lunarPath(0, route),
      exit = g.lunarPath(1, route)
    Object.assign(g.ball, { x: entry.x, y: entry.y + 0.01, vy: -12, vx: 0 })
    tick()
    assert.equal(g.ball.route, route)
    tick(90)
    assert.ok(g.ball.z > 1)
    for (let i = 0; i < 180 && g.ball.ride; i++) tick()
    assert.equal(g.ball.x, exit.x)
    assert.equal(g.ball.y, exit.y)
    assert.ok(g.ball.vy > 0 && g.points >= 1800)
  })
}
test('Six bumper hits light the planet, which captures and ejects once for double scoring', () => {
  play()
  for (const o of g.pads.slice(0, 6)) {
    Object.assign(g.ball, { x: o.x, y: o.y + o.r + 0.28, vx: 0, vy: -8 })
    tick()
  }
  assert.equal(g.state.energy, g.core.capacity)
  const before = g.points
  Object.assign(g.ball, { x: g.core.x, y: g.core.y, vx: 0, vy: 1 })
  tick()
  assert.ok(g.ball.lock > 0)
  assert.equal(g.state.energy, 0)
  tick(125)
  assert.ok(g.points >= before + 7500 && g.state.boost === 15)
  assert.ok(g.ball.vy < 0 && !g.ball.lock)
  g.reset()
  assert.equal(g.state.energy, 0)
  assert.equal(g.points, 0)
})
