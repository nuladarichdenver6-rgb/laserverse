export function run({ $, i, practice, state, cam, sound, finish }) {
  const canvas = $('#field'),
    c = canvas.getContext('2d'),
    stats = $('#stats'),
    clock = $('#clock'),
    signal = $('#signal'),
    hint = $('#hint')
  const laser = cam.active && !cam.handMode,
    vs = i === 6,
    pi = Math.PI,
    rand = (a, b) => a + Math.random() * (b - a)
  const colors = ['#ff435d', '#48ff98', '#38e9ff', '#ffc644', '#c377ff']
  const theme = {
    Cosmic: ['#231749', '#53bfff'],
    Aurora: ['#083b41', '#40ffce'],
    Ember: ['#461631', '#ff9b55'],
  }[state.theme]
  const duration = practice ? 20 : i === 4 ? 90 : 45
  let W,
    H,
    S,
    R,
    bg,
    low = state.quality === 'Low',
    time = 0,
    prev = performance.now(),
    paused = false,
    done = false,
    slow = 0,
    next = 0
  let solution = new Set(),
    objects = [],
    particles = [],
    labels = [],
    pointers = {},
    hits = [0, 0],
    combo = [0, 0],
    last = [-10, -10],
    best = 0,
    lives = 5,
    stage = 1,
    boss,
    held = {},
    flash = 0
  let stars = Array.from({ length: 145 }, () => [
    Math.random(),
    Math.random(),
    rand(0.5, 2),
  ])
  // Limit projected chroma so game sprites cannot impersonate the laser.
  canvas.style.filter = laser ? 'saturate(.28) brightness(.74)' : ''
  canvas.style.cursor = 'none'
  $('#arena').classList.toggle('laser', laser)
  function resize() {
    W = innerWidth
    H = innerHeight
    S = Math.min(W, H)
    let scale = low ? 1 : Math.min(2, devicePixelRatio, 1800 / Math.max(W, H))
    canvas.width = W * scale
    canvas.height = H * scale
    c.setTransform(scale, 0, 0, scale, 0, 0)
    R = Math.max(21, S * 0.046)
    bg = c.createRadialGradient(
      W * 0.6,
      H * 0.8,
      0,
      W * 0.6,
      H * 0.8,
      Math.max(W, H) * 0.9,
    )
    bg.addColorStop(0, theme[0])
    bg.addColorStop(0.78, '#06091e')
    if (i === 4) grid()
    else objects = []
    next = time
  }
  function circle(x, y, r, fill, stroke, width = 2) {
    c.beginPath()
    c.arc(x, y, r, 0, 2 * pi)
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = width
      c.stroke()
    }
  }
  function line(x, y, a, b, color, width = 2) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(a, b)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function text(s, x, y, size, color = '#fff') {
    c.fillStyle = color
    c.font = 'bold ' + size + 'px Space, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(s, x, y)
  }
  function glow(color, blur = 15) {
    if (!low) {
      c.shadowColor = color
      c.shadowBlur = blur
    }
  }
  function burst(x, y, color, msg) {
    if (state.effects !== 'Off') {
      let count = state.effects === 'Rings' ? 1 : low ? 6 : 19
      for (let j = 0; j < count; j++)
        particles.push({
          x,
          y,
          color,
          vx: rand(-260, 260),
          vy: rand(-260, 260),
          life: 0.44,
          ring: count === 1,
        })
    }
    if (msg) labels.push({ x, y, msg, life: 0.7 })
  }
  function score(o, p, n = 100) {
    combo[p] = time - last[p] < 2 ? combo[p] + 1 : 1
    last[p] = time
    best = Math.max(best, combo[p])
    let amount = Math.round(n * (1 + Math.min(10, combo[p] - 1) * 0.1))
    hits[p] += amount
    burst(o.x, o.y, o.color, '+' + amount)
    sound(380 + Math.min(12, combo[p]) * 50, 1350, 0.15)
  }
  function penalty(p) {
    combo[p] = 0
    flash = 0.23
    sound(145, 36, 0.4)
  }
  function target(x, y, r, color) {
    glow(color)
    circle(x, y, r, '#101129', color, 3)
    glow(null, 0)
    circle(x, y, r * 0.81, color)
    circle(x, y, r * 0.61, '#17112c')
    circle(x, y, r * 0.44, color)
    circle(x, y, r * 0.27, '#231435')
    circle(x, y, r * 0.14, 'white')
    for (let j = 0; j < 4; j++) {
      let a = time + (j * pi) / 2
      line(
        x + Math.cos(a) * r * 0.85,
        y + Math.sin(a) * r * 0.85,
        x + Math.cos(a) * r * 1.15,
        y + Math.sin(a) * r * 1.15,
        '#fff',
        3,
      )
    }
  }
  function grid() {
    solution.clear()
    objects = []
    let pitch = Math.min(S * 0.205, (H - 115) / 3)
    for (let j = 0; j < 9; j++)
      objects.push({
        x: W / 2 + ((j % 3) - 1) * pitch,
        y: H * 0.51 + (Math.floor(j / 3) - 1) * pitch,
        r: pitch * 0.32,
        on: true,
        color: theme[1],
        j,
      })
    for (let j = 0; j < Math.min(2 + stage, 9); j++) toggle((j * 5 + stage) % 9)
    if (objects.every((o) => o.on)) toggle(4)
  }
  function toggle(j) {
    if (solution.has(j)) solution.delete(j)
    else solution.add(j)
    for (let o of objects)
      if (
        Math.abs((o.j % 3) - (j % 3)) +
          Math.abs(Math.floor(o.j / 3) - Math.floor(j / 3)) <=
        1
      )
        o.on = !o.on
  }
  function spawn() {
    let r = R * rand(0.85, 1.19),
      x = rand(1.5 * r, W - 1.5 * r),
      y = rand(70 + r, H - 1.8 * r),
      speed = S * (0.16 + time * 0.004)
    let o = {
      x,
      y,
      r,
      vx: rand(-speed, speed),
      vy: rand(-speed, speed),
      color: colors[0],
      age: 0,
    }
    if (i === 1) {
      o.bomb = time > 1 && Math.random() < 0.23
      o.fruit = Math.floor(rand(0, 3))
      o.color = o.bomb ? '#fe5225' : ['#ff3761', '#ffad16', '#95ff3b'][o.fruit]
      o.y = H + r
      o.vx = (W / 2 - x) * rand(0.15, 0.65)
      o.vy = -Math.sqrt(2 * H * H * rand(0.52, 0.79))
    }
    if (i === 2) {
      o.y = -r
      o.vx = 0
      o.vy = H * (0.1 + time * 0.002)
      o.color = '#84ff43'
    }
    if (i === 3) {
      o.type = Math.floor(rand(0, 3))
      o.color = colors[[2, 4, 3][o.type]]
      o.vx *= 0.42
      o.vy = -rand(0.025, 0.09) * S
      o.r *= 1.2
    }
    if (vs && !cam.active) {
      o.side =
        objects.filter((a) => a.side === 0).length > objects.length / 2 ? 1 : 0
      o.x = (o.side * W) / 2 + rand(r + 4, W / 2 - r - 4)
      o.color = colors[o.side]
    } else if (vs) o.color = theme[1]
    objects.push(o)
  }
  function mech() {
    boss = {
      x: W / 2 + Math.sin(time * (0.6 + stage * 0.16)) * (W / 2 - S * 0.34),
      y: H * 0.5 + Math.cos(time * 1.65) * S * 0.095,
      r: S * 0.28,
    }
    if (!objects.length) {
      let n = Math.min(stage + 3, 8)
      for (let j = 0; j < n; j++)
        objects.push({ a: (2 * pi * j) / n, r: R, color: '#ff6e44' })
    }
    for (let o of objects) {
      let a = o.a + time * (0.32 + 0.1 * stage)
      o.x = boss.x + Math.cos(a) * boss.r * 0.86
      o.y = boss.y + Math.sin(a) * boss.r * 0.86
    }
  }
  function update(dt) {
    if (i === 5) {
      mech()
      return
    }
    if (i === 4) return
    if (time >= next) {
      let count = [5, 9, 14, 24, 0, 0, 8][i]
      if (!objects.length && i !== 1 && i !== 2)
        while (objects.length < (i === 3 ? 17 : 2)) spawn()
      if (objects.length < count) spawn()
      next = time + [0.32, 0.43, 0.93 - time * 0.012, 0.16, 0, 0, 0.22][i]
    }
    for (let o of objects) {
      o.age += dt
      o.x += o.vx * dt
      o.y += o.vy * dt
      if (i === 1) o.vy += H * dt
      if (i === 2) o.x += Math.sin(o.age * 3) * S * 0.12 * dt
      let min = o.side === 1 ? W / 2 : 0,
        max = o.side === 0 ? W / 2 : W
      if (o.x < min + o.r || o.x > max - o.r) {
        o.vx *= -1
        o.x = Math.max(min + o.r, Math.min(max - o.r, o.x))
      }
      if (i === 1 && o.y > H + o.r) o.dead = true
      if (i === 2 && o.y > H - o.r) {
        o.dead = true
        lives--
        penalty(0)
        burst(o.x, o.y, 'red', '−1')
      }
      if (i === 3 && o.y < -o.r) o.dead = true
      if (i === 0 || vs) {
        if (o.y < 60 + o.r || o.y > H - o.r) {
          o.vy *= -1
          o.y = Math.max(60 + o.r, Math.min(H - o.r, o.y))
        }
        if (o.age > 5) o.dead = true
      }
    }
    objects = objects.filter((o) => !o.dead)
  }
  function aim(p, key) {
    let player = vs ? (cam.active ? +(key == 2) : +(p.x >= W / 2)) : 0
    let obj = objects.find(
      (o) =>
        Math.hypot(p.x - o.x, p.y - o.y) <= o.r + 5 &&
        (o.side == null || o.side === player),
    )
    if (!obj) {
      delete held[key]
      return
    }
    if (i === 4) {
      if (held[key]?.j === obj.j) return
      held[key] = obj
      toggle(obj.j)
      sound(obj.on ? 620 : 240, 480)
      if (objects.every((o) => o.on)) {
        score(obj, 0, 1000)
        stage++
        grid()
      }
      return
    }
    if (obj.bomb) {
      hits[player] = Math.max(0, hits[player] - 150)
      penalty(player)
      burst(obj.x, obj.y, 'red', '−150')
    } else {
      score(obj, player, i === 5 ? 250 : 100)
      if (i === 3) {
        let chain = new Set([obj])
        for (let b of chain)
          for (let o of objects)
            if (
              !chain.has(o) &&
              o.type === b.type &&
              Math.hypot(o.x - b.x, o.y - b.y) < (b.r + o.r) * 1.65
            ) {
              chain.add(o)
              score(o, player, 125)
            }
        objects = objects.filter((o) => !chain.has(o))
      }
    }
    objects = objects.filter((o) => o !== obj)
    if (i === 5 && !objects.length) {
      stage++
      burst(boss.x, boss.y, '#ffca4d', 'Boss defeated!')
      sound(130, 45, 0.4)
    }
  }
  function paint(o) {
    let { x, y, r, color } = o
    if (i === 0 || vs || i === 5) {
      target(x, y, r, color)
      return
    }
    c.save()
    c.translate(x, y)
    if (i === 1) {
      c.rotate(o.age * 1.8)
      line(0, -r * 0.7, 0, -r * 1.24, '#e3ab5a', 5)
      if (o.bomb) {
        circle(0, -r * 1.25, 5, 'yellow')
        circle(0, 0, r, '#181729', '#ff7045', 4)
        text('!', 0, 2, r * 1.4, '#ff7045')
      } else {
        let g = c.createRadialGradient(-r * 0.3, -r * 0.4, 0, 0, 0, r)
        g.addColorStop(0, '#fff9b4')
        g.addColorStop(0.32, color)
        g.addColorStop(1, ['#bd0f35', '#d95b0b', '#328722'][o.fruit])
        circle(0, 0, r, g, color)
        c.fillStyle = '#69e856'
        c.beginPath()
        c.ellipse(r * 0.36, -r, r * 0.46, r * 0.2, -0.45, 0, 7)
        c.fill()
      }
    }
    if (i === 2) {
      glow(color)
      circle(0, -r * 0.22, r * 0.8, '#243a59', '#99ffff')
      glow(null, 0)
      circle(0, -r * 0.18, r * 0.58, color)
      for (let d of [-1, 1]) {
        c.beginPath()
        c.fillStyle = '#12152c'
        c.ellipse(d * r * 0.23, -r * 0.25, r * 0.12, r * 0.22, d * 0.45, 0, 7)
        c.fill()
      }
      c.scale(1, 0.35)
      circle(0, r, r * 1.12, '#4d518d', '#83e9ff', 4)
      c.scale(1, 1 / 0.35)
      for (let d of [-1, 0, 1])
        circle(d * r * 0.6, r * 0.35, r * 0.095, '#fff47b')
    }
    if (i === 3) {
      let g = c.createRadialGradient(0, 0, 0, 0, 0, r)
      g.addColorStop(0, color + '11')
      g.addColorStop(0.76, color + '42')
      g.addColorStop(1, color + 'cb')
      circle(0, 0, r, g, color)
      circle(-r * 0.4, -r * 0.45, r * 0.13, 'white')
      if (laser) text(['+', '×', '◎'][o.type], 0, 0, r)
    }
    if (i === 4) {
      let col = o.on ? theme[1] : '#53537a'
      glow(col)
      c.fillStyle = o.on ? theme[1] + '88' : '#12142c'
      c.strokeStyle = col
      c.lineWidth = 3
      c.beginPath()
      c.roundRect(-r, -r, r * 2, r * 2, 10)
      c.fill()
      c.stroke()
      text(o.on ? 'ON' : 'OFF', 0, 0, r * 0.53)
    }
    c.restore()
  }
  function robot() {
    let { x, y, r } = boss
    c.save()
    c.translate(x, y)
    c.scale(r / 100, r / 100)
    circle(0, 0, 94, '#251937', '#884762', 6)
    for (let d of [-1, 1]) {
      c.save()
      c.scale(d, 1)
      for (let k = 0; k < 3; k++) {
        c.fillStyle = ['#594765', '#34293d', '#272537'][k]
        c.fillRect(45 + k * 7, -55 + k * 34, 54, 33)
      }
      c.beginPath()
      c.moveTo(0, -70)
      c.lineTo(43, -64)
      c.lineTo(83, -96)
      c.lineTo(69, 7)
      c.lineTo(36, 58)
      c.lineTo(0, 69)
      c.fillStyle = '#736586'
      c.fill()
      c.strokeStyle = '#aea7b8'
      c.stroke()
      line(0, 0, 56, -24, '#0a0a1f', 32)
      glow('#ff4525')
      line(5, 0, 47, -18, '#ff5926', 9)
      c.restore()
    }
    for (let j = -2; j <= 2; j++) line(j * 8, 24, j * 8, 49, '#251c38', 5)
    c.restore()
  }
  function draw(dt) {
    c.clearRect(0, 0, W, H)
    c.globalAlpha = state.theme === 'Cosmic' ? 0.24 : 0.61
    c.fillStyle = bg
    c.fillRect(0, 0, W, H)
    c.globalAlpha = 1
    for (let [x, y, z] of stars) {
      c.fillStyle = z > 1.6 ? '#ffffff99' : '#b7bfff55'
      c.fillRect(x * W, (y * H + time * z * 6) % H, z, z)
    }
    if (i === 2) {
      glow('#21adff', 26)
      circle(W / 2, H + W * 1.46, W * 1.53, '#175886', '#90fff6', 4)
      glow(null, 0)
    }
    if (i === 4) {
      for (let j of [0, 1, 2]) {
        for (let [a, b] of [
          [objects[j], objects[j + 6]],
          [objects[j * 3], objects[j * 3 + 2]],
        ])
          line(a.x, a.y, b.x, b.y, theme[1] + '66', 5)
      }
    }
    if (i === 5) robot()
    if (vs && !cam.active) line(W / 2, 60, W / 2, H, '#ffffff55')
    objects.forEach(paint)
    for (let p of particles) {
      p.life -= dt
      if (p.life <= 0) continue
      c.globalAlpha = p.life / 0.44
      if (p.ring) circle(p.x, p.y, (0.44 - p.life) * 220, null, p.color, 4)
      else {
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vy += 300 * dt
        circle(p.x, p.y, p.life * 9, p.color)
      }
    }
    particles = particles.filter((p) => p.life > 0)
    for (let p of labels) {
      p.life -= dt
      p.y -= dt * 70
      c.globalAlpha = Math.max(0, p.life / 0.7)
      text(p.msg, p.x, p.y, 24)
    }
    labels = labels.filter((p) => p.life > 0)
    c.globalAlpha = 1
    if (flash > 0) {
      flash -= dt
      c.fillStyle = '#ff224433'
      c.fillRect(0, 0, W, H)
    }
    let aims = cam.active
      ? Object.entries(cam.mapped()).map(([k, p]) => [
          k,
          { x: p.x * W, y: p.y * H, down: true },
        ])
      : Object.entries(pointers)
    const status = !cam.active
      ? 'Mouse / touch · Laser off'
      : cam.handMode
        ? aims.length
          ? 'Hand tracked'
          : 'No hand'
        : aims.length
          ? 'Laser · ' +
            aims.map(([k]) => (k === '1' ? 'Red' : 'Green')).join(' + ')
          : 'Laser · No dot'
    if (signal.textContent !== status) signal.textContent = status
    for (let [k, p] of aims) {
      if (p.down) aim(p, k)
      cross(p.x, p.y, cam.active ? colors[k - 1] : theme[1])
    }
    for (let k in held) if (!aims.some(([id]) => id === k)) delete held[k]
    if (practice && objects.length) {
      let demo =
          i === 4 ? objects[[...solution][0]] : objects.find((o) => !o.bomb),
        a = 1 - (time % 2) / 2
      if (demo)
        cross(demo.x + Math.sin(a * 3) * a * 120, demo.y + a * 65, 'white')
    }
    stats.textContent = vs
      ? 'Red ' + hits[0] + '  /  Green ' + hits[1]
      : hits[0] + ' pts   ' + (time - last[0] < 2 ? '×' + combo[0] : '')
    clock.textContent = Math.ceil(duration - time) + 's'
    hint.textContent = practice
      ? 'Practice · Follow the white ring and hit objects'
      : [
          time < 4
            ? cam.active
              ? 'Aim at the rings'
              : 'Click or tap the rings'
            : '',
          time < 5 ? 'Pop fruit · Avoid bombs' : '',
          'Earth shields · ' + lives,
          time < 5 ? 'Chain matching bubbles' : '',
          'Gate ' + stage + ' · Light all switches',
          'Boss ' + stage + ' · ' + objects.length + ' cores',
          cam.active ? 'Red vs Green' : 'Red left · Green right',
        ][i]
  }
  function cross(x, y, color) {
    c.save()
    c.translate(x, y)
    glow(color, 6)
    if (state.aim === 'Diamond') {
      c.rotate(pi / 4)
      c.strokeStyle = color
      c.lineWidth = 2
      c.strokeRect(-10, -10, 20, 20)
    } else if (state.aim === 'Cross') {
      line(-15, 0, 15, 0, color)
      line(0, -15, 0, 15, color)
    } else circle(0, 0, 13, null, color, 2)
    circle(0, 0, 3, 'white')
    c.restore()
  }
  function move(e) {
    if (paused || cam.active) return
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY, down: !!e.buttons }
    if (e.buttons) aim(pointers[e.pointerId], e.pointerId + '')
  }
  canvas.onpointermove = move
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    move(e)
  }
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onpointerleave =
      (e) => {
        delete pointers[e.pointerId]
        delete held[e.pointerId]
      }
  function stop() {
    done = true
    removeEventListener('resize', resize)
    canvas.onpointerdown = canvas.onpointermove = null
  }
  function frame(now) {
    if (done) return
    let elapsed = (now - prev) / 1000
    prev = now
    if (!paused) {
      if (elapsed > 0.023) slow++
      else slow = Math.max(0, slow - 1)
      if (state.quality === 'Auto' && !low && slow > 35) {
        low = true
        c.shadowBlur = 0
        canvas.width = W
        canvas.height = H
      }
      let dt = Math.max(0, Math.min(0.06, elapsed))
      time += Math.min(0.25, elapsed)
      update(dt)
      draw(dt)
      if (time >= duration || lives <= 0) {
        stop()
        finish(hits, best, lives > 0)
        return
      }
    }
    requestAnimationFrame(frame)
  }
  addEventListener('resize', resize)
  resize()
  requestAnimationFrame(frame)
  return {
    stop,
    get paused() {
      return paused
    },
    pause() {
      paused = true
      pointers = {}
    },
    resume() {
      paused = false
      prev = performance.now()
    },
  }
}
