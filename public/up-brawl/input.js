(() => {
  'use strict'
  const B = globalThis.Brawl ||= {}
  const bindings = [
    {
      KeyA: 'left', KeyD: 'right', KeyW: 'up', Space: 'up', KeyS: 'down',
      KeyJ: 'attack', KeyK: 'special', KeyL: 'dodge', KeyU: 'interact', KeyI: 'ult', KeyQ: 'heavy'
    },
    {
      ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
      Digit1: 'attack', Digit2: 'special', Digit3: 'dodge', Digit4: 'interact', Digit5: 'ult',
      Numpad1: 'attack', Numpad2: 'special', Numpad3: 'dodge', Numpad4: 'interact', Numpad5: 'ult',
      Digit6:'heavy', Numpad6:'heavy'
    }
  ]
  const labels = {
    left: '向左', right: '向右', down: '下落', up: '跳跃',
    attack: '攻击', special: '技能', dodge: '闪避', interact: '抓投', ult: '大招', heavy: '重击'
  }
  const empty = () => ({
    left: false, right: false, up: false, down: false,
    attack: false, special: false, dodge: false, interact: false, ult: false, heavy: false
  })
  const directions = ['left', 'right', 'down']

  function controllers() {
    // Some browsers disable the Gamepad API inside embedded pages.
    try {
      return Array.from(navigator.getGamepads?.() || []).filter(p => p?.connected)
    } catch {
      return []
    }
  }

  B.createInput = function (host, onPause) {
    let active = false
    const keys = new Set()
    const touches = new Map()
    const startHeld = new Set()
    // Preserve even a quick tap between two simulation frames.
    const taps = [new Set(), new Set()]
    // A second press can arrive during a camera freeze. Preserve its release
    // edge so an actual re-tap is distinguishable from holding the button.
    const lastAttack = [false,false]
    const retrigger = [false,false]
    const controls = {}
    host.replaceChildren()
    host.hidden = true
    // On hybrid PCs, a touchscreen can coexist with a mouse and keyboard.
    // Follow the device used to start the round, then switch on first input.
    let touchMode = matchMedia('(pointer: coarse)').matches
    function setTouch(value) {
      touchMode = value
      host.hidden = !active || !touchMode
    }
    window.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') setTouch(true)
      else if (!active && e.pointerType === 'mouse') setTouch(false)
    }, true)

    function keyboard(event) {
      if (!active) {
        if(event.type === 'keydown' && event.code === 'Enter') setTouch(false)
        return
      }
      if (event.altKey || event.ctrlKey || event.metaKey) {
        if (event.type === 'keyup') keys.delete(event.code)
        return
      }
      const i = bindings[0][event.code] ? 0 : 1
      const action = bindings[i][event.code]
      if (!action) return
      if (!i && !touches.size && event.type === 'keydown') setTouch(false)
      event.preventDefault()
      if (event.type === 'keyup') {
        keys.delete(event.code)
      } else if (!event.repeat) {
        if (!keys.has(event.code)) taps[i].add(action)
        keys.add(event.code)
      }
    }
    window.addEventListener('keydown', keyboard)
    window.addEventListener('keyup', keyboard)

    function hold(id, action) {
      const old = touches.get(id)
      if (old === action) return
      touches.delete(id)
      if (old && ![...touches.values()].includes(old)) controls[old].classList.remove('held')
      if (action) {
        touches.set(id, action)
        taps[0].add(action)
        controls[action].classList.add('held')
      }
    }
    for (const [action, label] of Object.entries(labels)) {
      const button = document.createElement('button')
      controls[action] = button
      button.type = 'button'
      button.tabIndex = -1
      button.dataset.input = action
      button.setAttribute('aria-label', label)
      if (directions.includes(action)) {
        button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 48 48"><path d="M6 19H24V8L43 24L24 40V29H6Z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>'
      } else {
        button.textContent = label
      }
      button.addEventListener('pointerdown', event => {
        if (!active || event.button !== 0) return
        event.preventDefault()
        button.setPointerCapture(event.pointerId)
        hold(event.pointerId, action)
      })
      // Slide between the three direction keys without releasing the thumb.
      if (directions.includes(action)) button.addEventListener('pointermove', event => {
        if (!active || !button.hasPointerCapture(event.pointerId)) return
        const el = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-input]')
        const dir = el?.dataset.input
        if (directions.includes(dir)) hold(event.pointerId, dir)
      })
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        button.addEventListener(type, e => hold(e.pointerId, null))
      }
      button.addEventListener('contextmenu', e => e.preventDefault())
      host.append(button)
    }

    function clear() {
      keys.clear()
      for (const set of taps) set.clear()
      lastAttack.fill(false)
      retrigger.fill(false)
      for (const id of touches.keys()) hold(id, null)
      feedback()
    }
    function feedback(f){
      const attack=controls.attack,dodge=controls.dodge
      const available=f?.counterTime>0
      const label=available?'反击':labels.attack
      if(attack.textContent!==label){
        attack.textContent=label
        attack.setAttribute('aria-label',label)
        attack.classList.toggle('reply',available)
      }
      if(f?.dodgeCd>0&&!host.hidden){
        dodge.style.setProperty('--rest',Math.ceil(360*f.dodgeCd/.85)+'deg')
        dodge.classList.add('rest')
      }else if(dodge.classList.contains('rest')){
        dodge.classList.remove('rest')
        dodge.style.removeProperty('--rest')
      }
    }
    function setActive(value) {
      if (active === !!value) return
      active = !!value
      clear()
      setTouch(touchMode)
      startHeld.clear()
      if (active) for (const pad of controllers()) {
        if (pad.buttons[9]?.pressed) startHeld.add(pad.index)
      }
    }

    function read(i) {
      const state = empty()
      if (!active || !bindings[i]) return state
      for (const code of keys) {
        const action = bindings[i][code]
        if (action) state[action] = true
      }
      const pressedAgain=taps[i].has('attack')&&lastAttack[i]
      for (const action of taps[i]) state[action] = true
      taps[i].clear()
      if (!i) for (const action of touches.values()) state[action] = true
      const pad = controllers()[i]
      if (pad) {
        const pressed = n => !!pad.buttons[n]?.pressed
        if (!pressed(9)) startHeld.delete(pad.index)
        else if (!startHeld.has(pad.index)) {
          startHeld.add(pad.index)
          onPause?.()
          return empty()
        }
        const [x = 0, y = 0] = pad.axes
        state.left ||= x < -.32 || pressed(14)
        state.right ||= x > .32 || pressed(15)
        state.up ||= y < -.7 || pressed(0) || pressed(12)
        state.down ||= y > .55 || pressed(13)
        state.attack ||= pressed(2)
        state.special ||= pressed(1)
        state.ult ||= pressed(3)
        state.dodge ||= pressed(4) || pressed(5)
        state.heavy ||= pressed(6) || pad.buttons[6]?.value > .5
        state.interact ||= pressed(7) || pad.buttons[7]?.value > .5
      }
      state.attack=!pressedAgain&&(state.attack||retrigger[i])
      lastAttack[i]=state.attack
      retrigger[i]=pressedAgain
      return state
    }
    return { read, clear, setActive, feedback }
  }
})()
