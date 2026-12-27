(() => {
  'use strict'
  const B = globalThis.Brawl ||= {}
  const W = 1600, H = 900
  const platform = (x, y, w) => ({ x, y, w })

  // Anchor the painted lip and the collision plane to the very same coordinates.
  B.stages = [
    { id: 'skyline', name: '晴空天台', platforms: [
      platform(224, 672, 1152), platform(346, 497, 306), platform(948, 497, 306)
    ] },
    { id: 'sunset', name: '落日航站', platforms: [
      platform(216, 678, 1168), platform(270, 503, 268), platform(1062, 503, 268),
      platform(656, 338, 288)
    ] },
    { id: 'neon', name: '霓虹电台', platforms: [
      platform(292, 664, 1016), platform(574, 489, 452)
    ] }
  ]

  const colors = {
    skyline: {
      ink: '#071833', deep: '#11294a', steel: '#2a5272', trim: '#5795b4',
      glass: '#b8effb', white: '#faffeb', light: '#4bfcff', shadow: '#007797',
      plate: '#ffb81f', rim: '#fff191', edge: '#cc541d', mast: '#2e6288'
    },
    sunset: {
      ink: '#290e31', deep: '#431f47', steel: '#723554', trim: '#be6262',
      glass: '#ffc692', white: '#fffee0', light: '#ffdf63', shadow: '#d83725',
      plate: '#ff6434', rim: '#ffcd70', edge: '#b0213b', mast: '#78314b'
    },
    neon: {
      ink: '#0c0a25', deep: '#231555', steel: '#372676', trim: '#6c48b1',
      glass: '#8ecff8', white: '#ecffff', light: '#38ffff', shadow: '#096ab4',
      plate: '#ff36ae', rim: '#ffabe9', edge: '#9a177f', mast: '#1d194d'
    }
  }

  function rect(c, col, x, y, w, h) {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  function poly(c, col, ...a) {
    c.beginPath()
    c.moveTo(a[0], a[1])
    for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1])
    c.closePath()
    c.fillStyle = col
    c.fill()
  }
  function stroke(c, col, width, ...a) {
    c.beginPath()
    c.moveTo(a[0], a[1])
    for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1])
    c.strokeStyle = col
    c.lineWidth = width
    c.stroke()
  }
  function disc(c, col, x, y, r) {
    c.fillStyle = col
    c.beginPath()
    c.arc(x, y, r, 0, 7)
    c.fill()
  }
  function gradient(c, top, bottom, ...stops) {
    const g = c.createLinearGradient(0, top, 0, bottom)
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s))
    return g
  }
  function glow(c, x, y, r, col) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, col)
    g.addColorStop(1, col.slice(0, 7) + '00')
    rect(c, g, x - r, y - r, 2 * r, 2 * r)
  }
  function mirror(c, w, fn) {
    c.save()
    fn(0)
    c.translate(w, 0)
    c.scale(-1, 1)
    fn(1)
    c.restore()
  }

  function skyline(c) {
    // A deterministic skyline for the first paint while an image is decoding.
    rect(c, gradient(c, 0, 650, '#179dff', '#a1e7ff', '#f8ffdd'), 0, 0, W, H)
    let seed = 53
    const random = n => (seed = seed * 16807 % 2147483647) % n
    for (let i = 0; i < 10; i++) {
      const x = random(1680), y = random(233) + 114
      for (let j = 0; j < 9; j++) {
        const r = 68 - Math.abs(j - 4) * 12 + random(13)
        disc(c, '#cbf0ff', x + j * 29, y + random(24), r)
        disc(c, '#ffffff', x + j * 29, y - 12, r)
      }
      rect(c, '#ffffff', x - 37, y + 7, 362, 7)
      rect(c, '#ffffff', x + 98, y + 40, 269, 4)
    }
    const hues = [
      ['#a6daee', '#b2eafa', '#91cce8', '#d7fbff'],
      ['#619fc5', '#8fccde', '#6397bb', '#b4e3fa'],
      ['#405e8c', '#5d98bc', '#3f6992', '#8bcce2']
    ]
    for (let i = 0; i < hues.length; i++) {
      const [ink, front, side, high] = hues[i]
      for (let x = -43; x < W; ) {
        const y = 370 + random(155 + i * 46) + i * 79
        const w = 33 + random(75) + i * 12, gap = 8 + random(14), unit = 8 + i * 3
        rect(c, ink, x + 7, y - random(30), w - 21, 31)
        rect(c, ink, x + 14, y - random(93), 3, 97)
        rect(c, ink, x, y, w, H - y)
        rect(c, front, x + 2, y + 3, w * .67, H - y)
        rect(c, high, x + 2, y + 3, w * .67, 4)
        rect(c, side, x + w * .67, y + 3, w * .33 - 2, H - y)
        for (let row = y + 12; row < H; row += gap) {
          rect(c, ink, x + 5, row, w - 10, gap * .62)
          for (let k = 5; k < w * .64 - unit; k += unit) {
            rect(c, random(5) ? front : high, x + k, row, unit - 3, gap * .62 - 3)
          }
        }
        x += w - random(13)
      }
    }
  }

  function backdrop(c, id, image) {
    const p = colors[id]
    if (image) {
      const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height
      const s = Math.max(W / w, H / h)
      c.drawImage(image, (W - w * s) / 2, (H - h * s) / 2, w * s, h * s)
    } else {
      skyline(c)
    }
    if (id !== 'skyline') {
      const sunset = id === 'sunset'
      c.save()
      // Keep the clouds' values while remapping the sky to a warm or cool palette.
      c.globalCompositeOperation = 'color'
      const sky = sunset
        ? ['#88258c', '#ec466f', '#ff923c', '#921f55', '#4a317c']
        : ['#471992', '#134acc', '#bb33e2', '#244eff', '#4730bd']
      rect(c, gradient(c, 0, H, ...sky), 0, 0, W, H)
      c.globalCompositeOperation = 'multiply'
      const shade = sunset
        ? ['#cc96df', '#ffdfa3', '#805689']
        : ['#191151', '#6c62d8', '#262577']
      rect(c, gradient(c, 0, H, ...shade), 0, 0, W, H)
      if (image) {
        c.globalCompositeOperation = 'source-over'
        glow(c, 168, 57, 130, sunset ? '#b22b76ff' : '#17124eff')
      }
      c.globalCompositeOperation = 'screen'
      if (sunset) {
        glow(c, 1180, 286, 430, '#ff8219c0')
        disc(c, '#ffe499', 1180, 286, 79)
        for (let j = 0; j < 6; j++) rect(c, '#ffca78a6', 980 + (j * 89) % 134, 297 + j * 12, 280 - j * 21, 2 + j)
      } else {
        glow(c, 384, 212, 220, '#85d5ff85')
        disc(c, '#b9e8ff', 384, 212, 57)
        disc(c, '#cadffa80', 364, 182, 14)
        disc(c, '#a2c3ef75', 417, 236, 9)
        for (let i = 0; i < 115; i++)
          rect(c, i % 3 ? '#e5ebff75' : '#e2ffffb0', (i * 599) % W, (i * i * 179) % 368, 2, 2)
      }
      c.restore()
    } else {
      rect(c, '#a5e7ff1a', 0, 0, W, H)
    }

    // Framing masts, high-tension leads and lamps sit outside the playable deck.
    if (!image) mirror(c, W, (side) => {
      const top = side ? 338 : 409
      c.save()
      c.globalAlpha = 0.7
      c.translate(82, top)
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.moveTo(-110, -125 + i * 39)
        c.quadraticCurveTo(-70, 50 + i * 46, 0, 30 + i * 46)
        c.strokeStyle = p.mast
        c.lineWidth = 3
        c.stroke()
      }
      rect(c, p.mast, -3, -65, 6, 95)
      rect(c, p.mast, -17, -5, 34, 14)
      stroke(c, p.mast, 7, -70, 592, -9, 0, 9, 0, 70, 592)
      for (let i = 0; i < 11; i++) {
        const r = 9 + i * 5, y = i * 50
        stroke(c, p.mast, 4, -r, y, r, y, -r - 5, y + 50, r + 5, y + 50, -r, y)
        if (i < 3) rect(c, p.mast, -26, y + 25, 52, 6)
      }
      rect(c, p.white, -5, -68, 10, 6)
      c.restore()
    })
    rect(c, gradient(c, 620, H, p.ink + '00', p.ink + 'aa'), 0, 620, W, 280)
  }

  function undercarriage(c, p, w, id) {
    // Open trusses, service conduits, diagonal outriggers.
    mirror(c, w, () => {
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.moveTo(118 + i * 66, 57)
        c.quadraticCurveTo(175 + i * 19, 205 + i * 64, 418 + i * 78, 145)
        c.strokeStyle = p.ink
        c.lineWidth = 7 + i * 2
        c.stroke()
      }
      poly(c, p.ink, 28, 45, 238, 52, 307, 290, 202, 290, 120, 128, 76, 128)
      poly(c, p.steel, 134, 72, 227, 72, 274, 227, 230, 227)
      stroke(c, p.trim, 6, 147, 86, 232, 208)
      rect(c, p.ink, 218, 108, w / 2 - 218, 155)
      for (let j = 0; j < 4; j++) {
        const x = 242 + j * 91
        rect(c, p.deep, x, 153, 74, 116)
        stroke(c, p.steel, 13, x, 151, x + 70, 237)
      }
      poly(c, p.ink, 76, 50, w / 2, 50, w / 2, 159, 290, 159, 178, 121, 98, 121)
      poly(c, p.deep, 115, 66, w / 2, 66, w / 2, 139, 298, 139, 182, 107, 126, 107)
      rect(c, p.steel, 286, 115, w / 2 - 286, 11)
      for (let j = 0; j < 9; j++) {
        const x = 117 + j * 16
        poly(c, p.ink, x, 77, x + 9, 77, x + 18, 99, x + 9, 99)
      }
      rect(c, p.light, 143, 109, 44, 4)
      if (id !== 'neon') {
        for (let j = 0; j < 6; j++)
          rect(c, j % 3 ? p.plate : p.edge, 295 + j * 26, 86, 16, 8)
      }
    })
  }

  function emblem(c, p) {
    // A riveted enamel wing badge with a hand-lettered UP monogram.
    mirror(c, 0, () => {
      for (let i = 0; i < 3; i++) {
        const x = -142 + i * 17, y = 23 + i * 16
        poly(c, p.ink, x - 6, y - 3, -27, y - 3, -27, y + 16, x + 9, y + 16)
        poly(c, i === 0 ? p.white : p.glass, x, y, -28, y, -28, y + 10, x + 10, y + 10)
      }
    })
    poly(c, p.ink, -74, 16, 74, 16, 46, 82, 0, 98, -46, 82)
    poly(c, p.plate, -65, 22, 65, 22, 40, 77, 0, 89, -40, 77)
    poly(c, p.ink, -53, 28, 53, 28, 34, 71, 0, 82, -34, 71)
    c.save()
    c.transform(1, 0, -.21, 1, 11, 0)
    poly(c, p.white, -32, 36, -21, 36, -21, 60, -13, 60, -13, 36, -3, 36, -3, 62, -10, 69, -26, 69, -32, 62)
    poly(c, p.light, 3, 36, 29, 36, 35, 42, 35, 53, 29, 59, 14, 59, 14, 69, 3, 69)
    rect(c, p.ink, 14, 44, 10, 7)
    c.restore()
  }

  function deck(c, p, { x, y, w }, main, id) {
    c.save()
    c.translate(x, y)
    const h = main ? 71 : 39, z = main ? 22 : 12, taper = main ? 64 : 22
    if (main) undercarriage(c, p, w, id)
    else {
      mirror(c, w, () => {
        poly(c, p.ink, 38, 30, 99, 30, 85, 51, 52, 51)
        rect(c, p.shadow, 52, 39, 33, 6)
        rect(c, p.light, 54, 44, 29, 4)
      })
    }
    // Shallow top plane in perspective. The bright seam is the exact feet line.
    poly(c, p.ink, -4, -1, taper, -z - 4, w - taper, -z - 4, w + 4, -1,
      w + 4, h * .53, w - 25, h + 3, 25, h + 3, -4, h * .53)
    poly(c, p.trim, 10, -1, taper + 2, -z, w - taper - 2, -z, w - 10, -1)
    rect(c, p.glass, taper + 2, -z, w - 2 * taper - 4, 3)
    for (let j = 74; j < w - 62; j += 68) {
      const back = taper + j * (w - 2 * taper) / w
      stroke(c, p.steel, 3, j, 0, back, -z + 2)
    }
    poly(c, p.steel, 0, 0, w, 0, w, h / 2, w - 28, h - 2, 28, h - 2, 0, h / 2)
    poly(c, p.deep, 0, 11, w, 11, w - 52, h - 6, 52, h - 6)
    rect(c, p.light, 1, -1, w - 2, 8)
    rect(c, p.white, 0, -2, w, 4)
    rect(c, p.shadow, 2, 7, w - 4, 4)
    if (main) {
      for (let j = 0; j < 12; j++) {
        const a = 82 + (w - 164) * j / 12, b = a + (w - 164) / 12 - 7
        poly(c, p.steel, a, 21, b, 21, b - 28, 57, a - 28, 57)
        poly(c, p.trim, a, 21, b, 21, b - 4, 26, a - 4, 26)
        rect(c, p.ink, a + 1, 32, 7, 7)
        rect(c, p.glass, a + 1, 32, 5, 3)
      }
      rect(c, p.ink, 72, 49, w - 144, 10)
      rect(c, p.light, 72, 53, w - 144, 4)
    } else {
      rect(c, p.ink, 62, 17, w - 124, 13)
      rect(c, p.light, 81, 21, w - 162, 4)
    }
    mirror(c, w, () => {
      const end = main ? 181 : 67
      poly(c, p.ink, 0, 6, end + 6, 6, end - h * .6, h, 25, h, 0, h / 2)
      poly(c, p.edge, 1, 0, end, 0, end - h * .65, h - 5, 29, h - 5, 1, h / 2)
      poly(c, p.plate, 1, 0, end, 0, end - h * .65, h - 14, 26, h - 14, 1, h / 2)
      rect(c, p.rim, 0, -2, end, 5)
      if (main) {
        for (let i = 0; i < 4; i++) {
          const a = 47 + i * 34
          poly(c, p.ink, a, 9, a + 17, 9, a - 15, 56, a - 31, 56)
        }
        rect(c, p.ink, 190, 14, 107, 30)
        for (let i = 0; i < 7; i++) {
          const a = 197 + i * 14
          poly(c, p.trim, a, 21, a + 8, 21, a + 2, 39, a - 6, 39)
        }
      }
      rect(c, p.ink, 10, 9, 11, 11)
      rect(c, p.rim, 12, 11, 6, 5)
      if (!main) poly(c, p.ink, 35, 7, 49, 7, 38, 24, 24, 24)
    })
    if (main) {
      c.translate(w / 2, 0)
      emblem(c, p)
    }
    c.restore()
  }

  function ambience(c, stage, t) {
    const { id, platforms } = stage, p = colors[id]
    const night = id === 'neon'
    if (night) {
      mirror(c, W, i => {
        const far = 620 + 400 * Math.sin(t * .47 + 4 * i)
        poly(c, gradient(c, 120, 810, '#a2d7ff00', '#51f0ff3d'), 10, 810, far - 150, 120, far + 130, 120, 32, 810)
      })
    } else {
      // Paper jets on the horizon, with a faint contrail.
      c.save()
      c.translate((t * 41 + (id === 'sunset' ? 700 : 1450)) % 2210 - 180, 235)
      c.rotate(-.14)
      c.globalAlpha = .72
      const g = c.createLinearGradient(-430, 0, 0, 0)
      g.addColorStop(0, '#ffffff00')
      g.addColorStop(1, '#ffffffbb')
      poly(c, g, -430, 5, -10, -4, -10, 0, -430, 15)
      poly(c, p.white, -31, -20, 43, -3, -11, 7)
      poly(c, p.mast, -23, 12, 43, -3, -5, -2)
      poly(c, p.glass, -26, 17, 43, -3, -10, 3)
      c.restore()
    }
    const pulse = .5 + .5 * Math.sin(t * 4)
    mirror(c, W, side => glow(c, 82, side ? 273 : 344, 14 + pulse * 11, '#ff435de0'))
    for (let i = 1; i < platforms.length; i++) {
      const { x, y, w } = platforms[i]
      for (const jet of [x + 68, x + w - 68]) {
        const length = 28 + 5 * Math.sin(t * 15 + jet)
        const plume = gradient(c, y + 46, y + 46 + length, p.light + 'ed', p.light + '00')
        poly(c, plume, jet - 16, y + 46, jet + 16, y + 46, jet + 6, y + 46 + length, jet - 6, y + 46 + length)
        glow(c, jet, y + 45, 53, p.light + '77')
      }
    }
  }

  // The two raster layers are rebuilt only when a new panorama becomes available.
  const cache = new WeakMap()
  function layer(ctx, top) {
    const canvas = ctx.canvas.ownerDocument?.createElement('canvas') || new OffscreenCanvas(W, H - top)
    canvas.width = W
    canvas.height = H - top
    const c = canvas.getContext('2d')
    c.translate(0, -top)
    return c
  }
  B.drawStage = (ctx, stage, t = 0, bgImage, game) => {
    if(stage.paint)return stage.paint(ctx,t,game)
    const image = bgImage && (bgImage.naturalWidth ?? bgImage.width) > 0 && bgImage.complete !== false ? bgImage : null
    const { id, platforms } = stage, p = colors[id]
    let layers = cache.get(stage)
    if (!layers) {
      const top = Math.min(...platforms.map(a => a.y)) - 30
      const front = layer(ctx, top)
      platforms.forEach((a, i) => deck(front, p, a, !i, id))
      layers = { front: front.canvas, top, back: layer(ctx, 0) }
      cache.set(stage, layers)
    }
    if (layers.image !== image) {
      backdrop(layers.back, id, image)
      layers.image = image
    }
    ctx.save()
    ctx.drawImage(layers.back.canvas, 0, 0)
    ambience(ctx, stage, t)
    ctx.drawImage(layers.front, 0, layers.top)
    if (id === 'neon') {
      const { y, w, x } = platforms[0]
      for (let i = 0; i < 17; i++) {
        const h = 4 * Math.ceil(3.5 + 2 * Math.sin(i + t * 5) + 1.3 * Math.cos(i * .3 + t * 7))
        const col = i % 4 ? p.plate : p.light
        rect(ctx, col, x + 260 + i * 12, y + 110 - h, 8, h)
        rect(ctx, col, x + w - 268 - i * 12, y + 110 - h, 8, h)
      }
    }
    ctx.restore()
  }

  B.drawForeground = (c, stage, t = 0, game) => {
    if(stage.paint)return stage.front?.(c,t,game)
    c.save()
    const p = colors[stage.id]
    for (let i = 0; i < 23; i++) {
      const x = (i * 293 + t * (23 + i * 3)) % W
      const y = (i * 86 + Math.cos(t * .83 + i) * 39 + t * 18) % H
      c.globalAlpha = .28 + .24 * Math.sin(t * 2 + i)
      const size = 1 + i % 4
      rect(c, i % 3 ? p.white : p.rim, x, y, 2 * size, size)
    }
    c.restore()
  }
})()
