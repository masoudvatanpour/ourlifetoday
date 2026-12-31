// The cabinet has one continuous rolling sound and short, position-dependent
// effects. Build the audio graph only inside a user gesture.
export function cabinetAudio() {
  let ac,
    master,
    noise,
    rolling,
    muted = false,
    paused = false
  const last = new Map()
  const gaps = {
    wall: 0.065,
    bat: 0.07,
    steel: 0.07,
    sling: 0.045,
    bumper: 0.045,
    pop: 0.045,
    ratchet: 0.028,
  }

  function unlock() {
    if (muted || !window.AudioContext) return
    try {
      if (!ac) {
        ac = new AudioContext({ latencyHint: 'interactive' })
        noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
        const samples = noise.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
        const limiter = ac.createDynamicsCompressor()
        limiter.threshold.value = -14
        limiter.knee.value = 10
        limiter.ratio.value = 8
        limiter.attack.value = 0.002
        limiter.release.value = 0.13
        master = ac.createGain()
        master.connect(limiter).connect(ac.destination)
        volume()
      }
      if (ac.state !== 'running') ac.resume().catch(() => {})
    } catch {
      // Audio may be unavailable in an embedded browser.
      muted = true
    }
  }

  function volume() {
    if (!master) return
    const quiet = muted || paused
    master.gain.setTargetAtTime(quiet ? 0 : 0.82, ac.currentTime, 0.006)
    if (quiet && rolling) {
      rolling.source.stop()
      rolling = null
    }
  }

  function pan(output, x) {
    if (!ac.createStereoPanner) {
      output.connect(master)
      return
    }
    const p = ac.createStereoPanner()
    p.pan.value = balance(x)
    output.connect(p).connect(master)
    return p
  }
  const balance = (x) => Math.max(-0.8, Math.min(0.8, x * 0.16))
  function filtered(hz) {
    const source = ac.createBufferSource(),
      filter = ac.createBiquadFilter()
    source.buffer = noise
    filter.type = 'bandpass'
    filter.frequency.value = hz
    filter.Q.value = 1.4
    source.connect(filter)
    return { source, filter }
  }

  function roll(balls) {
    if (!master || muted || paused) return
    let speed = 0,
      x = 0,
      rail = false
    for (const b of balls) {
      if (b.lock || b.y > 9) continue
      const v = b.ride ? 18 : Math.hypot(b.vx, b.vy)
      if (v > speed) {
        speed = v
        x = b.x
        rail = !!b.ride
      }
    }
    if (!speed) {
      if (rolling) {
        rolling.gain.gain.setTargetAtTime(0, ac.currentTime, 0.012)
        rolling.source.stop(ac.currentTime + 0.08)
        rolling = null
      }
      return
    }
    if (!rolling && speed < 2) return
    if (!rolling) {
      const { source, filter } = filtered(350),
        gain = ac.createGain()
      gain.gain.value = 0
      filter.connect(gain)
      rolling = { source, filter, gain, panner: pan(gain, x) }
      source.loop = true
      source.start()
    }
    const t = ac.currentTime,
      { filter, gain, panner } = rolling
    filter.frequency.setTargetAtTime((rail ? 880 : 130) + speed * 18, t, 0.04)
    gain.gain.setTargetAtTime(Math.min(0.085, speed * 0.003), t, 0.04)
    panner?.pan.setTargetAtTime(balance(x), t, 0.04)
  }

  function play(event, data = {}) {
    if (!master || muted || paused) return
    const { x = 0, speed = 0, combo = 1, power = 0, bonus = 0 } = data
    const name = event === 'hit' ? data.kind : event
    const now = ac.currentTime
    const gap = gaps[name]
    if (gap && now - (last.get(name) ?? -1) < gap) return
    last.set(name, now)
    // All layers of one impact share the same stereo position.
    const out = ac.createGain()
    pan(out, x)
    function envelope(node, start, duration, amplitude) {
      const v = ac.createGain()
      v.gain.setValueAtTime(0, start)
      v.gain.linearRampToValueAtTime(amplitude, start + 0.002)
      v.gain.exponentialRampToValueAtTime(0.0001, start + duration)
      node.connect(v).connect(out)
    }
    function tone(hz, end, duration, amp, delay = 0, type = 'sine') {
      const o = ac.createOscillator(),
        t = now + delay
      o.type = type
      o.frequency.setValueAtTime(hz, t)
      o.frequency.exponentialRampToValueAtTime(end, t + duration)
      envelope(o, t, duration, amp)
      o.start(t)
      o.stop(t + duration)
    }
    function burst(hz, duration, amp, delay = 0) {
      const { source, filter } = filtered(hz),
        t = now + delay
      envelope(filter, t, duration, amp)
      source.start(t, Math.random() * 0.25)
      source.stop(t + duration)
    }
    function bell(hz, amp = 0.1, delay = 0) {
      tone(hz, hz * 0.998, 0.53, amp, delay)
      tone(hz * 2.71, hz * 2.7, 0.16, amp * 0.42, delay)
      tone(hz * 4.13, hz * 4.1, 0.065, amp * 0.18, delay)
    }
    function clack(amp, delay = 0) {
      burst(2200, 0.045, amp, delay)
      tone(255, 70, 0.085, amp * 0.82, delay, 'triangle')
    }
    switch (name) {
      case 'flip':
        clack(0.22)
        burst(820, 0.06, 0.19, 0.014)
        break
      case 'release':
        clack(0.085)
        break
      case 'bat':
      case 'wall':
        burst(name === 'bat' ? 970 : 1850, 0.047, Math.min(0.16, speed * 0.009))
        tone(320 + speed * 7, 118, 0.054, Math.min(0.065, speed * 0.004))
        break
      case 'steel':
        burst(4600, 0.035, 0.17)
        tone(2710, 2450, 0.085, 0.05)
        break
      case 'nudge':
        burst(330, 0.18, 0.48)
        tone(135, 42, 0.22, 0.19)
        break
      case 'ratchet':
        burst(1650 + power * 1800, 0.036, 0.14)
        tone(400 + power * 400, 220, 0.055, 0.055)
        break
      case 'launch':
        clack(0.22)
        burst(465, 0.35, 0.32)
        tone(85, 520 + 800 * power, 0.45, 0.16, 0, 'triangle')
        tone(114, 70, 0.19, 0.16, 0.025)
        break
      case 'rotate':
        tone(1910, 1510, 0.046, 0.047)
        break
      case 'lane':
        bell(1050 + x * 78, 0.085)
        break
      case 'star':
        bell(1310 + x * 86)
        tone(630, 2220, 0.29, 0.07)
        break
      case 'sling':
        tone(460, 83, 0.18, 0.13, 0, 'triangle')
        burst(1350, 0.05, 0.2)
        break
      case 'drop':
        clack(0.18)
        bell(x < 0 ? 732 : 910, 0.1, 0.018)
        break
      case 'pop':
      case 'bumper':
      case 'jackpot': {
        const hz = { blue: 550, pink: 695, gold: 870 }[data.color] + combo * 23
        tone(195, 48, 0.17, 0.2)
        burst(630, 0.09, 0.21)
        bell(hz, 0.115)
        if (name === 'pop') tone(660, 2450, 0.23, 0.09)
        if (name === 'jackpot') {
          clack(0.24, 0.08)
          bell(1670, 0.13, 0.11)
          bell(1682, 0.08, 0.21)
        }
        break
      }
      case 'spin':
        for (let i = 0; i < 9; i++) burst(2600 - i * 140, 0.032, 0.23 - i * 0.018, 0.018 * i + 0.006 * i * i)
        tone(1090, 170, 0.52, 0.082, 0, 'triangle')
        break
      case 'ramp':
        tone(147, 1750, 0.95, 0.13, 0, 'triangle')
        burst(1300, 0.62, 0.09)
        break
      case 'warp':
        tone(1540, 54, 0.57, 0.145, 0, 'triangle')
        tone(1060, 41, 0.56, 0.095)
        break
      case 'coreLit':
        burst(3100, 0.16, 0.18)
        bell(1180, 0.12)
        bell(1188, 0.095, 0.18)
        break
      case 'chargeCore':
        tone(140, 1430, 0.52, 0.18, 0, 'triangle')
        burst(680, 0.48, 0.12)
        break
      case 'reactor':
        burst(390, 0.4, 0.44)
        tone(340, 52, 0.45, 0.23)
        bell(1430, 0.11, 0.1)
        break
      case 'loop':
        for (let i = 0; i < 5; i++) burst(1520 + i * 210, 0.065, 0.19, i * 0.045)
        bell(760, 0.12, 0.15)
        break
      case 'orbit':
      case 'warpOut':
        burst(2300, 0.23, 0.22)
        bell(name === 'orbit' ? 1230 : 940, 0.13)
        break
      case 'skill':
      case 'precision':
      case 'power':
      case 'rank':
      case 'shield':
      case 'save':
      case 'on':
        tone(215, 1330, 0.38, 0.13, 0, 'triangle')
        bell(
          { skill: 1560, precision: 1350, power: 1070, rank: 820, shield: 620, save: 945, on: 1140 }[name],
          0.12,
          0.068,
        )
        break
      case 'rush':
      case 'multi':
        for (let i = 0; i < 3; i++) {
          tone(name === 'rush' ? 330 : 160, name === 'rush' ? 1750 : 930, 0.33, 0.14, 0.14 * i, 'triangle')
          burst(1650, 0.12, 0.13, 0.14 * i)
        }
        break
      case 'countdown':
        tone(950, 910, 0.115, 0.085)
        break
      case 'nova':
      case 'super':
        burst(460, 0.68, 0.53)
        tone(164, 42, 0.69, 0.26)
        tone(290, 2130, 0.7, 0.14, 0, 'triangle')
        for (let i = 0; i < 6; i++) {
          burst(3800, 0.18, 0.18, 0.11 * i)
          bell(name === 'nova' ? 1210 : 1540, 0.093, 0.11 * i)
        }
        break
      case 'lost':
        clack(0.11)
        tone(360, 87, 0.23, 0.087)
        break
      case 'drain': {
        clack(0.2)
        tone(455, 58, 0.5, 0.13)
        const ticks = Math.min(12, Math.ceil(bonus / 250))
        for (let i = 0; i < ticks; i++) {
          const t = 0.38 + i * 0.067
          burst(2740, 0.04, 0.145, t)
          tone(820 + i * 42, 660, 0.07, 0.07, t)
        }
        if (ticks) bell(1130, 0.11, 0.42 + ticks * 0.067)
        break
      }
      case 'serve':
        clack(0.12)
        clack(0.085, 0.11)
        break
      case 'end':
        if (data.record) {
          clack(0.28)
          clack(0.28, 0.17)
          bell(1460, 0.13, 0.2)
          bell(1454, 0.105, 0.31)
        } else {
          tone(420, 81, 0.81, 0.12, 0, 'triangle')
          burst(345, 0.37, 0.2)
        }
        break
    }
  }

  return {
    unlock,
    play,
    roll,
    toggle() {
      muted = !muted
      volume()
      unlock()
      play('on')
      return muted
    },
    pause(value) {
      paused = value
      volume()
    },
  }
}
