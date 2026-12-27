(() => {
  'use strict'
  const B = globalThis.Brawl ||= {}
  const levels = { menu: .52, fight: .94, pause: .22, result: .6, hidden: 0 }
  const spacing = {
    hover:.09, jump:.09, attack:.065, special:.08, dodge:.075, hit:.055, heavy:.065,
    dropItem:.16, pickup:.10, toss:.08, grab:.095, catch:.075, throw:.11, escape:.095, itemHit:.072
  }
  const clamp = (x, low, high) => Math.max(low, Math.min(x, high))
  const percent = (v, fallback) => Number.isFinite(v) ? clamp(v, 0, 100) : fallback

  B.createAudio = () => {
    let ctx, bus, noise, awakening, enabled = false, location = 'menu'
    let muted = false, music = 65, sfx = 75
    let frame = 0, target = 0
    const last = new Map()
    // An independent media element also works when index.html is opened via file://.
    const track = new Audio(B.asset('battle.mp3'))
    track.loop = true
    track.volume = 0

    function endAwakening() {
      if (!awakening) return
      // Prevent scheduled layers from leaking into menus or firing on unmute.
      awakening.gain.setTargetAtTime(0, ctx.currentTime, .004)
      awakening = null
    }

    function fade() {
      const diff = target - track.volume
      if (Math.abs(diff) < .006) {
        track.volume = target
        if (!target) track.pause()
        frame = 0
      } else {
        track.volume += diff * .2
        frame = requestAnimationFrame(fade)
      }
    }

    function mix() {
      const silent = !enabled || muted || location === 'hidden'
      if (silent || !sfx || location !== 'fight') endAwakening()
      if (bus) bus.gain.setTargetAtTime(silent ? 0 : sfx / 100, ctx.currentTime, .008)
      target = silent ? 0 : levels[location] * music / 100
      if (frame) cancelAnimationFrame(frame)
      if (silent) {
        track.volume = frame = 0
        track.pause()
      } else {
        if (target && track.paused) track.play().catch(() => {})
        fade()
      }
    }

    function unlock() {
      if (!enabled) {
        enabled = true
        try {
          ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)({ latencyHint: 'interactive' })
          const limiter = ctx.createDynamicsCompressor()
          limiter.threshold.value = -10
          limiter.knee.value = 5
          limiter.ratio.value = 7
          limiter.attack.value = .002
          limiter.release.value = .12
          const soften = ctx.createBiquadFilter()
          soften.type = 'highshelf'
          soften.frequency.value = 2750
          soften.gain.value = -3.5
          bus = ctx.createGain()
          bus.connect(soften).connect(limiter).connect(ctx.destination)
          noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
          const data = noise.getChannelData(0)
          for (let i = 0; i < data.length; i++) data[i] = 2 * Math.random() - 1
        } catch { bus = null }
        mix()
      } else if (target && track.paused) track.play().catch(() => {})
      if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {})
    }

    function configure(opts = {}) {
      muted = opts.muted ?? muted
      music = percent(opts.music, music)
      sfx = percent(opts.sfx, sfx)
      mix()
    }

    function scene(name) {
      if (location === name || !Object.hasOwn(levels, name)) return
      location = name
      mix()
    }

    function play(type, detail = {}, fighter, volume = 1) {
      if (!bus || muted || !sfx || location === 'hidden') return
      const now = ctx.currentTime
      // Avoid stacking simultaneous crowd hits, but always preserve a heavy impact.
      const finisher = type === 'ult' || type === 'ultPulse'
      const key = finisher ? type + ':' + detail.index + ':' + (detail.pulse || 0)
        : type === 'hit' && detail?.strong ? 'heavy' : type==='heavy' ? 'swing' : type
      if (now - (last.get(key) ?? -1) < (spacing[key] || .028)) return
      last.set(key, now)
      let output = bus
      if (Number.isFinite(detail?.x) && ctx.createStereoPanner) {
        output = ctx.createStereoPanner()
        output.pan.value = clamp((detail.x - 800) / 1350, -.62, .62)
        output.connect(bus)
      }
      if (type === 'awaken') {
        endAwakening()
        awakening = ctx.createGain()
        awakening.connect(output)
        output = awakening
      }
      // Either sweep an oscillator or move the pass band of a white-noise burst.
      function sweep(shape, from, to, length, peak, delay = 0, rise = .003, q = .8) {
        const start = now + delay
        const gain = ctx.createGain()
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(peak * volume, start + rise)
        gain.gain.exponentialRampToValueAtTime(.0001, start + length)
        gain.connect(output)
        let src, filter
        if (shape === 'air') {
          src = ctx.createBufferSource()
          src.buffer = noise
          src.loop = length > .57
          filter = ctx.createBiquadFilter()
          filter.type = 'bandpass'
          filter.Q.value = q
          src.connect(filter).connect(gain)
        } else {
          src = ctx.createOscillator()
          src.type = shape
          src.connect(gain)
        }
        const freq = (filter || src).frequency
        freq.setValueAtTime(from, start)
        freq.exponentialRampToValueAtTime(to, start + length * .72)
        src.start(start, filter ? Math.random() * .42 : 0)
        src.stop(start + length)
      }
      const air = (...args) => sweep('air', ...args)
      const pulse = (...args) => sweep('sine', ...args)
      const zap = (...args) => sweep('triangle', ...args)
      const thump = (peak, delay = 0) => {
        pulse(225, 43, .26, peak, delay)
        air(3500, 420, .14, peak * .9, delay)
      }
      // Short rising chirps mimic bubbles pinching off under water. Keep
      // them irregular and tucked under the moving band of surf noise.
      const spray = (delay, power) => {
        air(1620, 360, .21, .31 * power, delay, .012, .68)
        air(680, 3280, .195, .135 * power, delay + .032, .048)
        pulse(308, 735, .052, .046 * power, delay + .053, .006)
        pulse(573, 1095, .037, .033 * power, delay + .109, .004)
      }
      // A short wind-up belongs to the cast. Impacts come from the engine's
      // actual pulses, including during hit stops and variable-speed replays.
      if (finisher) {
        const cast = type === 'ult'
        // A replay can switch to double speed while the cut-in is playing.
        if (cast) endAwakening()
        const final = detail.pulse === 3
        const strength = final ? 1 : .74
        switch (fighter?.char?.id) {
          case 'zhao':
            if (cast) {
              air(3650, 190, .335, .38, 0, .225, .8)
              air(255, 1580, .26, .17, .018, .146)
            } else {
              const middle = detail.pulse === 2
              pulse(final ? 135 : 182, 39, final ? .365 : .19, final ? .275 : .16)
              spray(0,final ? 1 : middle ? .83 : .69)
              if (final) {
                air(370, 95, .56, .445, .014, .055, .62)
                air(1480, 409, .46, .195, .04, .064, .69)
                spray(.13,.52)
              } else {
                air(middle ? 1960 : 870, 161, .34, .22, .036, .093, .79)
              }
            }
            break
          case 'tim': // Focus motor, then the two clicks of a mechanical shutter.
            if (cast) {
              air(840, 3600, .17, .21, 0, .08, 3)
              zap(275, 1450, .14, .076, 0, .05)
            } else {
              air(5250, 680, .046, .45 * strength)
              air(2600, 320, .069, .38 * strength, .042)
              zap(1350, 112, final ? .21 : .1, .16 * strength, .008)
            }
            break
          case 'bao': // Sub-bass rumble and splintering rock.
            if (cast) air(95, 660, .27, .52, 0, .15)
            else {
              pulse(118, 33, final ? .32 : .21, .35 * strength)
              air(1360, 115, .22, .48 * strength)
              air(3300, 450, .058, .31 * strength, .057)
              air(1500, 320, .065, .27 * strength, .11)
            }
            break
          case 'lin': // Coin edges rattling and a short inharmonic glint.
            if (cast) air(1780, 5900, .18, .25, 0, .09, 2.2)
            else {
              air(4400, 1850, .045, .28 * strength)
              pulse(2120, 1935, .15, .095 * strength)
              pulse(3490, 3340, .112, .063 * strength, .008)
              air(620, 5700, .18, .22 * strength, .033, .05)
            }
            break
          case 'he': // An inward vacuum sweep, reversed at detonation.
            if (cast) zap(42, 540, .19, .16, 0, .12)
            else {
              zap(final ? 1250 : 115, final ? 68 : 1120, .23, .19 * strength, 0, final ? .003 : .08)
              air(final ? 3200 : 260, final ? 135 : 3600, .25, .4 * strength, 0, final ? .004 : .11, 2.8)
              if (final) pulse(145, 42, .24, .22)
            }
            break
          case 'tomato': // Falling whistle into a soft, wet pop.
            if (cast) air(3600, 390, .31, .26, 0, .085, 4)
            else {
              pulse(390, 54, .13, .26 * strength)
              pulse(145, 590, .069, .12 * strength, .046)
              air(1850, 245, .18, .38 * strength, .009, .021)
            }
            break
          case 'luo': // Hammer rush and a hollow wooden clack with a short rebound.
            if (cast) air(340, 1640, .29, .37, 0, .19)
            else {
              air(2450, 730, .053, .41 * strength)
              zap(480, 310, .089, .22 * strength)
              pulse(182, 110, .13, .23 * strength)
              air(1560, 690, .067, .2 * strength, .082)
            }
            break
          case 'tiger': // Fast fabric swipes, then a tight glove impact.
            if (cast) air(540, 4650, .14, .3, 0, .062)
            else {
              air(4350, 385, .115, .36 * strength, 0, .018)
              pulse(260, 60, final ? .21 : .115, .32 * strength, .035)
            }
            break
          case 'bunny': // Broadening wavefronts, each with a diffuse echo.
            if (cast) pulse(610, 81, .145, .145)
            else {
              const span = .12 + detail.pulse * .038
              pulse(92, 385, span, .21 * strength, 0, .025)
              air(1400, 3900, span, .29 * strength, 0, .03)
              air(3600, 870, span, .21 * strength, .068, .028)
            }
            break
          default:
            if (cast) air(330, 3500, .19, .22, 0, .095)
            else thump(.26 * strength)
        }
        return
      }
      switch (type) {
        case 'awaken': {
          // The simulation is held for this cut-in. Schedule one shared
          // inhale, cut and pressure wave on the audio clock. Leave the final
          // tenth clear for the actual cast and its three hit-confirm cues.
          const d = detail.duration
          air(225, 2630, d*.46, .23, 0, d*.395, .87)
          air(1030, 5100, d*.32, .14, d*.134, d*.268, 1.4)
          pulse(42, 101, d*.45, .071, 0, d*.37)
          air(6300, 970, d*.116, .28, d*.412, .002, 1.15)
          pulse(181, 41, d*.32, .19, d*.45, .004)
          air(1930, 148, d*.42, .41, d*.478, d*.045, .73)
          air(3650, 736, d*.275, .175, d*.567, d*.025, 1.22)
          if (detail.water) {
            air(380, 1770, d*.65, .185, d*.18, d*.34, .64)
            pulse(214, 486, d*.073, .063, d*.18, .004)
          }
          break
        }
        case 'hover': pulse(740, 970, .046, .046); break
        case 'select':
          zap(400, 1150, .14, .14)
          air(2600, 700, .08, .12)
          break
        case 'back': zap(610, 165, .14, .14); break
        case 'ready':
          air(380, 4200, .35, .23, 0, .21)
          thump(.24, .21)
          break
        case 'count': pulse(808, 785, .17, .16); break
        case 'go':
          thump(.44)
          zap(1500, 870, .29, .16)
          air(4800, 400, .46, .2)
          break
        case 'jump':
          pulse(235, 650, .14, .085)
          air(700, 2800, .11, .083)
          break
        case 'versus':
          air(200,2400,.29,.27,.015,.072)
          thump(.35,.22)
          air(3460,420,.235,.23,.23,.025)
          break
        case 'finalStamp':
          thump(.56,.16)
          air(420,2450,.19,.19,.02,.05)
          air(4100,110,.54,.29,.165,.02)
          break
        case 'charge':
          air(185,1050,.19,.12,0,.032)
          pulse(110,235,.13,.085)
          break
        case 'lantern':
          air(580,3220,.20,.185,0,.009)
          pulse(275,73,.13,.23)
          zap(1780,3150,.18,.067,.06)
          break
        case 'tide':
          spray(0,.78)
          air(165,1520,.25,.175,.013,.074)
          break
        case 'heavy':
          air(detail.angle<0?720:2650,detail.angle<0?3250:165,.167,.22+.15*detail.charge,0,.065)
          pulse(210+detail.charge*95,51,.185,.17,.032)
          break
        case 'stomp':
          air(2240,170,.22,.26,0,.068)
          break
        case 'stompLand':
          thump(.46)
          air(2500,170,.26,.23,.006)
          air(520,150,.22,.13,.06)
          break
        case 'chain':
          if(detail.branch==='rise'){
            air(440,5500,.21,.28,.006,.055)
            zap(175,740,.14,.093)
          }else if(detail.branch==='break'){
            air(4100,210,.27,.36,.012,.076)
            thump(.21,.10)
          }else{
            air(3800,270,.13,.29)
            air(1300,4100,.09,.15,.04)
          }
          break
        case 'attack':
          if(fighter?.char?.id === 'zhao') spray(.025,detail.combo===3 ? .66 : .4)
          else air(detail?.combo === 3 ? 2650 : 1600, 280, .16, .17, 0, .035)
          break
        case 'perfect':
          air(280,6500,.125,.29,0,.015)
          zap(2700,1780,.145,.07)
          zap(3770,3290,.23,.046,.018)
          air(6000,280,.235,.12,.104,.045)
          break
        case 'counter':
          air(320,4400,.105,.29,0,.025)
          if(fighter?.char?.id==='zhao')spray(.055,.45)
          else air(2650,140,.18,.22,.048,.025)
          break
        case 'dodge': air(4700, 300, .22, .2, 0, .04); break
        case 'dropItem':
          // Dull landing, followed by a much softer rebound.
          pulse(151, 69, .11, .11)
          air(1280, 420, .087, .13, .009)
          pulse(131, 72, .061, .044, .082)
          break
        case 'pickup':
          air(410, 2170, .127, .145, 0, .055)
          pulse(286, 662, .091, .087, .028, .008)
          break
        case 'toss': {
          const fast = detail.item === 'disc' || detail.item === 'rocket'
          air(fast ? 1650 : 930, 270, fast ? .235 : .17, .22, 0, .037)
          if (fast) air(570, 2320, .13, .107, .02, .05, 2)
          break
        }
        case 'grab': air(1140, 325, .125, .135, 0, .027); break
        case 'catch':
          // Cloth tension and the short low sound of the grip closing.
          air(1530, 385, .082, .185)
          pulse(178, 82, .125, .17, .006)
          break
        case 'throw':
          if(fighter?.char?.id === 'zhao') spray(.048,.55)
          air(390, 1680, .173, .255, 0, .047)
          pulse(164, 47, .23, .229, .037)
          air(1460, 155, .15, .228, .044)
          break
        case 'escape':
          air(350, 2180, .14, .225, 0, .042)
          air(1480, 490, .125, .163, .062, .017)
          break
        case 'itemHit': {
          const blast = detail.item === 'bomb' || detail.item === 'rocket'
          pulse(detail.item === 'ball' ? 260 : 176, blast ? 35 : 65, blast ? .32 : .17, blast ? .29 : .215)
          air(blast ? 1120 : 1870, 200, blast ? .295 : .12, blast ? .36 : .235)
          if (detail.item === 'soda') air(730, 2470, .21, .16, .02, .046)
          if (detail.item === 'disc') air(2250, 680, .12, .15, .018, .011, 3)
          break
        }
        case 'hit':
          if (detail?.strong) {
            thump(.47)
            air(760, 160, .24, .55, .018)
            zap(980, 90, .08, .17)
            if(detail.damage>=18 || detail.style==='chain'){
              air(6500,1250,.077,.27,.004,.001)
              pulse(118,38,.28,.25,.062)
              air(410,70,.27,.18,.106,.022)
            }
          } else {
            pulse(260, 69, .15, .28)
            air(3300, 670, .09, .35)
          }
          break
        case 'special':
          if (fighter?.char?.id === 'zhao') {
            air(280, 1890, .22, .18, 0, .128)
            spray(.162,.62)
            spray(.398,.89)
            pulse(145, 50, .205, .17, .406)
            break
          }
          air(720, 3600, .24, .21, 0, .085)
          zap(1030, 90, .27, .19, .08)
          break
        case 'ko':
          air(4000, 140, .52, .49)
          pulse(320, 45, .47, .47)
          zap(1460, 150, .39, .17)
          break
        case 'spawn': pulse(410, 1570, .29, .13, 0, .06); break
        case 'win':
          thump(.41)
          air(450, 4300, .54, .28, 0, .23)
          zap(215, 1290, .37, .13)
          break
        case 'lose':
          air(2200, 115, .52, .28)
          zap(385, 62, .55, .16)
          break
      }
    }

    function events(batch, fighters) {
      // A throw or an item can emit its own impact as well as generic hit
      // events. Only play the signature, including on multi-target blasts.
      const cues = batch.filter(e => {
        if (e.type === 'end') return false
        if (e.type === 'hit') return !batch.some(p => p.index === e.index &&
          (p.type === 'ultPulse' || p.type === 'itemHit' || p.type === 'throw'))
        if (e.type === 'grab') return !batch.some(p => p.index === e.index && p.type === 'catch')
        return true
      })
      const volume = 1 / Math.sqrt(Math.max(1,cues.length))
      for (const e of cues) {
        play(e.type, e, fighters?.[e.index], volume)
      }
    }

    function awaken(fighters, duration = .9) {
      if (!Array.isArray(fighters) || !fighters.length || !(duration>0)) return
      // Do not stack four copies when several players activate on one frame.
      const x = fighters.reduce((sum, f) => sum+(Number.isFinite(f?.x) ? f.x : 800), 0)/fighters.length
      play('awaken', {x, duration:clamp(duration,.2,2.5),water:fighters.some(f=>f?.char?.id==='zhao')})
    }
    return { unlock, configure, scene, play, events, awaken }
  }
})()
