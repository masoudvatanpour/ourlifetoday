import * as g from '../../public/games/pinball/physics.mjs'

export function bindControls(audio, { pause, again, paused }) {
  const $ = (id) => document.getElementById(id)
  const lever = $('pull'),
    buttons = [$('left'), $('right')]
  const held = [new Set(), new Set()]
  let pointer = null,
    charging = null,
    origin = 0,
    travel = 0

  function flip(side, id, on) {
    const ids = held[side]
    if (on && !paused() && !g.ended) ids.add(id)
    else ids.delete(id)
    const down = ids.size > 0
    if (g.keys[side] !== down) audio.play(down ? 'flip' : 'release', { x: side ? 4 : -4 })
    g.keys[side] = down
    buttons[side].classList.toggle('on', down)
  }

  function pull(value) {
    const before = Math.floor(g.pull * 13)
    g.charge(value)
    if (Math.floor(g.pull * 13) > before) audio.play('ratchet', { power: g.pull, x: 4.44 })
  }

  window.addEventListener('pointerdown', audio.unlock, true)
  $('sound').onclick = () => $('sound').setAttribute('aria-pressed', String(!audio.toggle()))
  $('nudge').onclick = () => {
    if (!paused()) g.nudge()
  }
  $('pause').onclick = pause
  $('again').onclick = again

  // Keep the two touch targets independent of the middle Nudge button.
  buttons.forEach((b, i) => {
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId)
      flip(i, e.pointerId, true)
    }
    b.onlostpointercapture = b.onpointerup = b.onpointercancel = (e) => flip(i, e.pointerId, false)
    b.onkeydown = b.onkeyup = (e) => {
      if (!['Enter', 'Space'].includes(e.code)) return
      e.preventDefault()
      if (!e.repeat) flip(i, e.code, e.type === 'keydown')
    }
    b.onblur = () => {
      for (const code of ['Space', 'Enter']) flip(i, code, false)
    }
  })
  lever.onpointerdown = (e) => {
    if (!g.ready || paused() || pointer !== null || charging) return
    pointer = e.pointerId
    origin = e.clientY
    travel = lever.getBoundingClientRect().height * 0.55
    lever.setPointerCapture(pointer)
    pull(0.06)
  }
  lever.onpointermove = (e) => {
    if (pointer === e.pointerId) pull(0.06 + (e.clientY - origin) / travel)
  }
  lever.onpointerup = (e) => {
    if (pointer === e.pointerId) {
      pointer = null
      g.launch()
    }
  }
  lever.onpointercancel = lever.onlostpointercapture = (e) => {
    if (pointer === e.pointerId) {
      pointer = null
      g.charge(0)
    }
  }
  lever.onclick = (e) => {
    if (e.detail === 0 && g.ready && !paused() && !charging && pointer === null) {
      pull(0.85)
      g.launch()
    }
  }

  window.onkeydown = window.onkeyup = (e) => {
    const down = e.type === 'keydown',
      k = e.code
    if (down && !e.repeat) audio.unlock()
    if (e.defaultPrevented) return
    if (!['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD', 'Space', 'ArrowDown', 'KeyP', 'KeyN'].includes(k)) return
    if (
      k === 'Space' &&
      charging !== k &&
      e.target.closest('button') &&
      e.target !== lever &&
      e.target.matches(':focus-visible')
    )
      return
    e.preventDefault()
    if (e.repeat) return
    if (k === 'KeyN') {
      if (down && !paused()) g.nudge()
      return
    }
    if (k === 'KeyP') {
      if (down) pause()
      return
    }
    if (k === 'Space' || k === 'ArrowDown') {
      if (down && g.ready && !paused() && !charging && pointer === null) {
        charging = k
        pull(0.06)
      }
      if (!down && charging === k) {
        charging = null
        g.launch()
      }
    } else flip(+(k === 'ArrowRight' || k === 'KeyD'), k, down)
  }

  return {
    step(dt) {
      if (charging && g.pull < 1) pull(g.pull + dt * 1.3)
    },
    clear() {
      charging = pointer = null
      g.charge(0)
      held.forEach((ids, i) => {
        ids.clear()
        flip(i, 0, false)
      })
    },
  }
}
