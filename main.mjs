import { camera } from './camera.mjs'
import { run } from './game.mjs'
const $ = (s) => document.querySelector(s),
  dialog = $('dialog')
const paths = {
  scan: 'M3 8V4a1 1 0 011-1h4m8 0h4a1 1 0 011 1v4m0 8v4a1 1 0 01-1 1h-4m-8 0H4a1 1 0 01-1-1v-4M3 12h18M12 7v10',
  cup: 'M6 3h12v6a6 6 0 01-12 0ZM6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 15v5m-5 1h10',
  volume: 'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
  full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  gear: 'M10 2h4l.7 2.6 2 .9 2.6-1 2 3.6-1.9 2v3.8l1.9 2-2 3.6-2.6-1-2 .9L14 22h-4l-.7-2.6-2-.9-2.6 1-2-3.6 1.9-2v-3.8l-1.9-2 2-3.6 2.6 1 2-.9ZM15.5 12a3.5 3.5 0 11-7 0 3.5 3.5 0 117 0',
  play: 'M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z',
  info: 'M22 12A10 10 0 112 12a10 10 0 0120 0M9 9a3 3 0 116 0c0 2-3 2-3 5m0 3v.1',
  grid: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z',
  bolt: 'M14 1 3 14h8l-1 9 11-13h-8Z',
  mouse: 'M5 9a7 7 0 0114 0v6a7 7 0 01-14 0ZM12 6v4',
  right: 'M9 5l7 7-7 7',
  left: 'M15 5l-7 7 7 7',
  down: 'M5 9l7 7 7-7',
  close: 'M5 5l14 14M5 19 19 5',
  pause: 'M8 5v14m8-14v14',
  shield: 'M12 2 3 6q0 12 9 16 9-4 9-16ZM8 12l3 3 5-6',
  download: 'M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5',
}
function icon(n) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="${['play', 'bolt'].includes(n) ? 'currentColor' : 'none'}"><path d="${paths[n]}"/></svg>`
}
document.querySelectorAll('[data-icon]').forEach((e) => {
  e.insertAdjacentHTML('afterbegin', icon(e.dataset.icon))
  if (e.title) e.ariaLabel = e.title
})
$('#setup').title = 'Laser Setup'
const modes = [
  [
    'Target Rush',
    'Hit moving targets before time runs out.',
    'Aim at the moving rings. Chain hits within two seconds for a higher multiplier.',
    '#ff3456',
  ],
  [
    'Fruit Frenzy',
    'Pop flying fruit and dodge the bombs.',
    'Slice through fruit as it arcs through space. Bombs cost 150 points and reset your streak.',
    '#ffac28',
  ],
  [
    'Alien Invasion',
    'Protect Earth from an alien fleet.',
    'Clear the saucers before they land. Earth can withstand five impacts.',
    '#41ed81',
  ],
  [
    'Bubble Blast',
    'Burst clusters in colorful chain reactions.',
    'Pop a bubble to burst its neighbors of the same color. Wait for groups to drift together.',
    '#3bbfff',
  ],
  [
    'Laser Puzzle',
    'Light every switch to open the gate.',
    'A hit toggles a switch and its direct neighbors. Turn every light on. Move away before hitting the same switch again.',
    '#b073ff',
  ],
  [
    'Boss Battles',
    'Break the armor. Strike the glowing cores.',
    'Destroy each glowing weak point on the moving mech to defeat it. Each new boss moves faster.',
    '#ff5931',
  ],
  [
    'Multiplayer',
    'Go head-to-head in a local two-player duel.',
    'Red and green race for the same rings. Use two lasers, or tap your half of the screen on a shared device. Highest score wins.',
    '#548fff',
  ],
]
let state = {
  best: Array(7).fill(0),
  xp: 0,
  combo: 0,
  played: 0,
  sound: true,
  music: true,
  quality: 'Auto',
  theme: 'Cosmic',
  aim: 'Ring',
  effects: 'Particles',
  brightness: 185,
  smooth: 35,
  color: 'Both',
}
try {
  Object.assign(state, JSON.parse(localStorage.laserverse))
} catch {}
function save() {
  try {
    localStorage.laserverse = JSON.stringify(state)
  } catch {}
}
let music = new Audio('assets/arcade.mp3'),
  ctx
music.loop = true
music.volume = 0.24
function sound(f = 600, to = 950, time = 0.09) {
  if (!state.sound) return
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') ctx.resume()
  let osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    t = ctx.currentTime
  osc.type = f < 180 ? 'triangle' : 'sine'
  osc.frequency.value = f
  osc.frequency.exponentialRampToValueAtTime(to, t + time)
  gain.gain.value = 0.105
  gain.gain.exponentialRampToValueAtTime(0.0001, t + time)
  osc.connect(gain).connect(ctx.destination)
  osc.start()
  osc.stop(t + time)
}
function audio() {
  $('#audio').innerHTML = icon(state.sound ? 'volume' : 'mute')
  if (!state.sound || !state.music) music.pause()
  else if (game && !game.paused) music.play().catch(() => {})
}
let selected = 0,
  game,
  control = 'Mouse & Touch',
  cleanup
function close() {
  cleanup?.()
  cleanup = null
  dialog.close()
  if (game?.paused) {
    game.resume()
    audio()
  }
}
function modal(title, body, cancel) {
  cleanup?.()
  cleanup = cancel
  $('#content').innerHTML = '<h2>' + title + '</h2>' + body
  if (!dialog.open) dialog.showModal()
  $('#content').scrollTop = 0
}
dialog.oncancel = (e) => {
  e.preventDefault()
  close()
}
$('#close').onclick = close
const cam = camera({
  $,
  modal,
  close,
  state,
  save,
  setControl(v) {
    control = v
    inputLabel()
  },
})
function inputLabel() {
  $('#input').innerHTML =
    icon(cam.active ? 'scan' : 'mouse') + control + icon('down')
}
inputLabel()
function controls() {
  modal(
    'Choose controls',
    `<button class="choice" id="standard">${icon('mouse')} Mouse & Touch</button><button class="choice" id="laser">${icon('scan')} Laser pointer</button><button class="choice" id="hand">${icon('play')} Hand tracking · Beta</button><p>Camera modes process live frames locally. Nothing is recorded or uploaded.</p>`,
  )
  $('#standard').onclick = () => {
    cam.stop()
    close()
  }
  $('#laser').onclick = cam.safety
  $('#hand').onclick = cam.hand
}
$('#input').onclick = controls
$('#setup').onclick = () => (cam.active ? controls() : cam.safety())
function cards() {
  $('#games').innerHTML = modes
    .map(
      ([name, , , color], i) =>
        `<button class="card" style="--tint:${color}"><span class="pic" style="background-position:${0.6 + (i % 3) * 49.4}% ${0.6 + Math.floor(i / 3) * 49.4}%"></span><strong>${name}</strong><span class="best">${icon('cup')} ${state.best[i].toLocaleString()}</span></button>`,
    )
    .join('')
  document.querySelectorAll('.card').forEach(
    (b, i) =>
      (b.onclick = () => {
        feature(i)
        instructions(i)
      }),
  )
}
function feature(i) {
  selected = (i + 7) % 7
  let [name, desc, , color] = modes[selected],
    words = name.split(' ')
  $('h1').innerHTML =
    words.length === 2 ? words[0] + ' <span>' + words[1] + '</span>' : name
  $('h1').style.fontSize = name.length > 12 ? 'clamp(30px,5vw,80px)' : ''
  $('#desc').textContent = desc
  let art = $('#art')
  art.style.backgroundImage = selected
    ? 'linear-gradient(90deg,#0d102a 32%,transparent 72%),url(assets/sheet.webp)'
    : 'url(assets/rush.webp)'
  if (selected) {
    let small = innerWidth <= 750,
      size = small
        ? Math.max(285, art.clientWidth * 0.68)
        : art.clientWidth * 0.64
    art.style.backgroundSize = '100% 100%,' + size * 3 + 'px auto'
    art.style.backgroundPosition =
      'center,' +
      (art.clientWidth - size * ((selected % 3) + 1)) +
      'px ' +
      ((small ? 120 : art.clientHeight / 2) -
        size * (0.5 + Math.floor(selected / 3))) +
      'px'
  } else {
    art.style.backgroundSize = ''
    art.style.backgroundPosition = ''
  }
  art.getAnimations().forEach((a) => a.cancel())
  art.animate([{ opacity: 0.4 }, { opacity: 1 }], 300)
  $('#dots').innerHTML = modes
    .map(
      ([n], k) =>
        `<button aria-label="${n}" class="${k === selected ? 'on' : ''}"></button>`,
    )
    .join('')
  $('#dots')
    .querySelectorAll('button')
    .forEach((b, k) => (b.onclick = () => feature(k)))
}
cards()
feature(0)
addEventListener('resize', () => {
  if (!game && selected) feature(selected)
})
$('#prev').onclick = () => feature(selected - 1)
$('#next').onclick = () => feature(selected + 1)
$('#play').onclick = () => start(selected)
$('#learn').onclick = () => instructions(selected)
function instructions(i) {
  modal(
    modes[i][0],
    `<p>${modes[i][2]}</p><p>${cam.active ? 'Hold your aim on an object to hit it.' : 'Click, tap or drag to hit objects.'} You have ${i === 4 ? 90 : 45} seconds.</p><div class="row"><button class="primary" id="go">${icon('play')} Play Now</button><button id="try">Practice</button></div>`,
  )
  $('#go').onclick = () => start(i)
  $('#try').onclick = () => start(i, true)
}
function start(i, practice = false) {
  if (i === 6 && cam.active && (cam.handMode || state.color !== 'Both')) {
    modal(
      'Two players',
      '<p>Use both red and green laser tracking, or play on a split touchscreen.</p><button id="swap">Choose controls</button>',
    )
    $('#swap').onclick = controls
    return
  }
  close()
  sound()
  $('#home').hidden = true
  $('#arena').hidden = false
  game = run({
    $,
    i,
    practice,
    state,
    cam,
    sound,
    finish: (scores, combo, won) => {
      music.pause()
      game = null
      let points = Math.max(...scores),
        record = points > state.best[i]
      if (!practice) {
        state.best[i] = Math.max(points, state.best[i])
        state.combo = Math.max(combo, state.combo)
        state.xp += Math.round(points / 10)
        state.played |= 1 << i
        save()
        cards()
      }
      sound(440, 1100, 0.6)
      modal(
        practice
          ? 'Practice complete'
          : i === 6
            ? scores[0] === scores[1]
              ? 'Draw'
              : scores[0] > scores[1]
                ? 'Red wins!'
                : 'Green wins!'
            : won
              ? 'Round complete'
              : 'Earth overrun',
        `<h2>${i === 6 ? 'Red ' + scores[0] + ' · Green ' + scores[1] : points.toLocaleString() + ' points'}</h2><p>${practice ? 'Ready for a full round?' : (record ? 'New high score! · ' : '') + 'Best combo ×' + combo + ' · +' + Math.round(points / 10) + ' XP'}</p><div class="row"><button id="again" class="primary">${practice ? 'Play Now' : 'Play Again'}</button><button id="back">Arcade</button></div>`,
        home,
      )
      $('#again').onclick = () => start(i)
      $('#back').onclick = close
    },
  })
  audio()
}
function home() {
  game?.stop()
  game = null
  music.pause()
  $('#home').hidden = false
  $('#arena').hidden = true
  feature(selected)
}
function pause() {
  if (!game || game.paused) return
  game.pause()
  music.pause()
  modal(
    'Paused',
    `<p>${cam.active ? (cam.handMode ? 'Hand tracking is active.' : 'Laser tracking is active. If there is no dot, check the camera view and calibrate again.') : 'Mouse and touch are active. A laser needs a connected camera facing a matte projection. Keep lasers away from monitors and TVs.'}</p><div class="row"><button class="primary" id="resume">Resume</button><button id="exit">Exit game</button><button id="quiet">Toggle sound</button><button id="changeMode">Exit & change controls</button></div>`,
  )
  $('#changeMode').onclick = () => {
    home()
    controls()
  }
  $('#resume').onclick = close
  $('#exit').onclick = () => {
    home()
    close()
  }
  $('#quiet').onclick = () => {
    $('#audio').click()
    $('#quiet').textContent = state.sound ? 'Mute sound' : 'Enable sound'
  }
}
$('#signal').onclick = pause
$('#pause').onclick = pause
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !dialog.open) {
    e.preventDefault()
    pause()
  }
})
document.onvisibilitychange = () => {
  if (document.hidden) pause()
}
$('#audio').onclick = () => {
  state.sound = !state.sound
  save()
  audio()
  sound()
}
audio()
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
  } catch {
    modal(
      'Fullscreen',
      '<p>Add LaserVerse to your Home Screen and launch it there for an immersive view on this device.</p>',
    )
  }
}
$('#full').onclick = fullscreen
$('#settings').onclick = () => {
  let options = {
    theme: ['Cosmic', 'Aurora', 'Ember'],
    aim: ['Ring', 'Cross', 'Diamond'],
    effects: ['Particles', 'Rings', 'Off'],
    quality: ['Auto', 'High', 'Low'],
  }
  modal(
    'Settings',
    Object.entries(options)
      .map(
        ([key, values], j) =>
          `<label class="option">${['Arena theme', 'Crosshair', 'Hit effects', 'Graphics'][j]}<select id="${key}">${values.map((v) => `<option ${state[key] === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`,
      )
      .join('') +
      `<label class="option">Background music<input id="music" type="checkbox" ${state.music ? 'checked' : ''}></label><div class="row"><button id="display">Fullscreen</button><button id="choose">Controls</button></div><p>Mirror your display to a projector or move this window to the external screen. Enter fullscreen before calibrating.</p>`,
  )
  for (let k in options)
    $('#' + k).onchange = (e) => {
      state[k] = e.target.value
      save()
    }
  $('#music').onchange = (e) => {
    state.music = e.target.checked
    save()
  }
  $('#display').onclick = () => {
    close()
    fullscreen()
  }
  $('#choose').onclick = controls
}
$('#ach').onclick = () => {
  let a = [
    ['First round', !!state.played],
    ['10-hit combo', state.combo >= 10],
    ['Score 5,000', Math.max(...state.best) >= 5000],
    ['Play all seven modes', state.played === 127],
  ]
  modal(
    'Achievements',
    `<p>Level ${1 + Math.floor(state.xp / 500)} · ${state.xp % 500} / 500 XP to level up</p>` +
      a
        .map(
          ([label, done]) =>
            `<div class="option">${label}<strong>${done ? 'Unlocked' : 'Locked'}</strong></div>`,
        )
        .join(''),
  )
}
let prompt
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  prompt = e
})
$('#install').onclick = async () => {
  if (prompt) {
    await prompt.prompt()
    prompt = null
  } else
    modal(
      'Install LaserVerse',
      '<p>On iPhone or iPad, open Safari’s Share menu and choose Add to Home Screen. In Chrome or Edge, open the browser menu and choose Install app when available.</p><p>Visit once online over HTTPS or localhost to cache the game for offline play.</p>',
    )
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')
