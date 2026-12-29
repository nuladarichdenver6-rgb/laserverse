import { projection, corners, Tracker } from './tracking.mjs'
export function camera({ $, modal, close, state, save, setControl }) {
  const video = $('video'),
    canvas = document.createElement('canvas'),
    context = canvas.getContext('2d', { willReadFrequently: true })
  let stream,
    tracker,
    map,
    hand = false,
    w,
    h,
    hits = {},
    lastTime,
    stamp = 0,
    sequence = 0,
    preview,
    points = [],
    screen,
    test
  function stop() {
    sequence++
    stream?.getTracks().forEach((t) => t.stop())
    stream = null
    video.srcObject = null
    removeScreen()
    preview = null
    hits = {}
    map = null
    test = null
    setControl('Mouse & Touch')
  }
  function removeScreen() {
    screen?.remove()
    screen = null
    document.body.classList.remove('framing')
  }
  function panel(title, html) {
    modal(title, html)
    $('dialog').oncancel = (e) => {
      e.preventDefault()
      $('#close').click()
    }
  }
  function safety() {
    stop()
    panel(
      'Laser safety',
      `<p>Use a certified low-power Class 2 visible red or green laser pointer and a matte projection surface.</p><p>Never aim at people, animals, reflective surfaces or camera lenses. Never look into the beam. Keep the beam below eye level and stop if anyone enters the play area.</p><p><strong>Do not aim at a monitor or TV.</strong> For a regular screen, use mouse or touch. For laser play, mirror the game to a projector and connect a camera to the device running LaserVerse.</p><p>Mount the camera facing the matte wall. All four corners of the projected game must be visible. Keep the pointer off until the ring test.</p><p>Video stays on this device. No recording or uploads.</p><button class="primary" id="consent">I understand · Enable camera</button>`,
    )
    $('#consent').onclick = () => begin(false)
  }
  function hands() {
    stop()
    panel(
      'Hand tracking · Beta',
      '<p>Face the front camera against a plain, cool-colored background. Keep your face outside the frame. Raise one hand with your index finger up. The tracker follows the top of the largest skin-colored region. Lighting and skin tone can affect detection.</p><p>Keep lasers off. Camera frames stay on this device.</p><button class="primary" id="consent">Enable camera</button>',
    )
    $('#consent').onclick = () => begin(true)
  }
  function guard() {
    // Restore the normal dialog close behavior on completion or cancellation.
    let closeButton = $('#close')
    closeButton.onclick = () => {
      stop()
      closeButton.onclick = close
      close()
    }
  }
  async function begin(isHand, deviceId) {
    stop()
    guard()
    let token = ++sequence
    hand = isHand
    panel('Camera access', '<p>Waiting for camera permission…</p>')
    try {
      let source = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          ...(deviceId
            ? { deviceId: { exact: deviceId } }
            : { facingMode: { ideal: hand ? 'user' : 'environment' } }),
          frameRate: { ideal: 60 },
        },
        audio: false,
      })
      if (token !== sequence) {
        source.getTracks().forEach((t) => t.stop())
        return
      }
      stream = source
      video.srcObject = stream
      await video.play()
      if (token !== sequence) return
      w = canvas.width = Math.min(video.videoWidth, 640)
      h = canvas.height = Math.round((w * video.videoHeight) / video.videoWidth)
      tracker = new Tracker(w, h)
      lastTime = -1
      guide()
      loop(token)
    } catch (error) {
      if (token !== sequence) return
      stop()
      const reason =
        {
          NotAllowedError:
            'Allow camera access in the browser’s site settings and your device privacy settings, then try again.',
          NotFoundError:
            'No camera found. Connect a webcam to this device, then try again.',
          NotReadableError:
            'The camera is busy or disconnected. Close other camera apps and reconnect it.',
          OverconstrainedError:
            'The selected camera is unavailable. Try another camera.',
        }[error.name] ||
        'Open the HTTPS site directly in Safari, Chrome or Edge and allow camera access.'
      panel(
        'Camera unavailable',
        '<p>' +
          reason +
          '</p><p>You can still play using mouse or touch.</p><button id="retry">Try again</button>',
      )
      $('#retry').onclick = () => begin(isHand)
    }
  }
  function read() {
    context.drawImage(video, 0, 0, w, h)
    return context.getImageData(0, 0, w, h).data
  }
  function loop(token) {
    if (token !== sequence) return
    if (video.readyState >= 2 && lastTime !== video.currentTime) {
      lastTime = video.currentTime
      stamp = performance.now()
      let frame = read()
      hits = tracker.scan(
        frame,
        state.brightness,
        state.smooth / 100,
        hand,
        map,
      )
      if (preview) {
        let c = preview.getContext('2d')
        c.drawImage(canvas, 0, 0)
        points.forEach((p, i) => marker(c, p.x * w, p.y * h, 9, 'cyan', i + 1))
        for (let k in hits)
          marker(c, hits[k].x * w, hits[k].y * h, 14, k == 1 ? 'red' : 'lime')
      }
      if (test) testFrame()
    }
    if (video.requestVideoFrameCallback)
      video.requestVideoFrameCallback(() => loop(token))
    else requestAnimationFrame(() => loop(token))
  }
  function marker(c, x, y, r, color, n) {
    c.strokeStyle = color
    c.lineWidth = 3
    c.beginPath()
    c.arc(x, y, r, 0, 7)
    c.stroke()
    if (n) {
      c.fillStyle = color
      c.font = 'bold 20px sans-serif'
      c.fillText(n, x + 10, y + 10)
    }
  }
  async function listCameras(select) {
    const current = stream.getVideoTracks()[0].getSettings().deviceId
    try {
      const cameras = (await navigator.mediaDevices.enumerateDevices()).filter(
        (d) => d.kind === 'videoinput' && d.deviceId,
      )
      if (!select.isConnected || !cameras.length) return
      if (!cameras.some((d) => d.deviceId === current))
        select.add(new Option('Current camera', ''))
      cameras.forEach((d, i) =>
        select.add(
          new Option(
            d.label || 'Camera ' + (i + 1),
            d.deviceId,
            false,
            d.deviceId === current,
          ),
        ),
      )
      select.disabled = select.options.length === 1
      select.onchange = () => begin(hand, select.value)
      select.parentElement.hidden = false
    } catch {
      /* Some browsers offer only the default stream. */
    }
  }
  function guide(message = '') {
    removeScreen()
    points = []
    test = null
    hits = {}
    map = null
    tracker.last = {}
    document.body.classList.add('framing')
    panel(
      hand ? 'Raise your hand' : 'Frame the projection',
      `<label class="option" hidden>Camera<select id="source"></select></label><canvas id="camera" width="${w}" height="${h}"></canvas><p id="help">${message || (hand ? 'Move your finger and check the green ring. Your aim will be mirrored in play.' : 'You should see the projected game, including all four corners. If you see yourself, reposition or switch cameras. Keep the camera still. Auto briefly shows a dark then bright screen, or tap the four corners in the video clockwise from top left.')}</p>
  ${hand ? '' : '<label class="option">Laser color<select id="color"><option>Both</option><option>Red</option><option>Green</option></select></label><label class="option">Brightness threshold<input type="range" min="115" max="250" id="brightness"></label>'}
  <label class="option">Smoothing<input type="range" min="0" max="85" id="smooth"></label>
  <div class="row">${hand ? '<button class="primary" id="auto">Test hand</button>' : '<button class="primary" id="auto">Auto calibrate</button><button id="undo">Reset corners</button>'}</div>`,
    )
    preview = $('#camera')
    listCameras($('#source'))
    for (let key of ['color', 'brightness', 'smooth']) {
      let el = $('#' + key)
      if (!el) continue
      el.value = state[key]
      el.oninput = () => {
        state[key] = key === 'color' ? el.value : +el.value
        save()
      }
    }
    if (hand) {
      preview.style.transform = 'scaleX(-1)'
      $('#auto').onclick = () => {
        map = (p) => ({ x: 1 - p.x, y: p.y })
        accuracy()
      }
      return
    }
    $('#undo').onclick = () => guide()
    preview.onpointerdown = (e) => {
      let rect = preview.getBoundingClientRect()
      points.push({
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height,
      })
      if (points.length < 4)
        $('#help').textContent =
          'Tap the ' +
          ['top left', 'top right', 'bottom right', 'bottom left'][
            points.length
          ] +
          ' corner.'
      if (points.length === 4) {
        try {
          map = projection(points)
          accuracy()
        } catch (e) {
          guide(e.message)
        }
      }
    }
    $('#auto').onclick = auto
  }
  function overlay() {
    preview = null
    close()
    removeScreen()
    screen = document.createElement('div')
    screen.id = 'calibrate'
    document.body.append(screen)
  }
  async function auto() {
    overlay()
    let token = sequence
    const wait = () => new Promise((resolve) => setTimeout(resolve, 850))
    try {
      screen.style.background = '#000'
      await wait()
      if (token !== sequence) return
      let dark = read()
      screen.style.background = '#fff'
      await wait()
      if (token !== sequence) return
      map = projection(corners(dark, read(), w, h))
      accuracy()
    } catch (e) {
      guide(e.message + ' Tap clockwise from top left.')
    }
  }
  function mapped() {
    let out = {}
    if (!map || performance.now() - stamp > 160) return out
    for (let k in hits) {
      if (
        !hand &&
        ((state.color === 'Red' && k == 2) ||
          (state.color === 'Green' && k == 1))
      )
        continue
      let p = map(hits[k])
      if (p.x >= 0 && p.y >= 0 && p.x <= 1 && p.y <= 1) out[k] = p
    }
    return out
  }
  function accuracy() {
    overlay()
    hits = {}
    tracker.last = {}
    screen.innerHTML =
      '<canvas style="width:100%;height:100%"></canvas><div style="position:absolute;left:5%;right:5%;top:3%;text-align:center" id="accuracy"></div><div class="row" style="position:absolute;bottom:4%;width:100%;justify-content:center"><button id="redo">Adjust</button><button class="primary" id="accept">Use controls</button><button id="off">Cancel</button></div>'
    test = {
      c: screen.firstChild.getContext('2d'),
      count: 0,
      errors: [],
      since: 0,
    }
    $('#accept').disabled = !hand
    testFrame()
    $('#redo').onclick = () => guide()
    $('#off').onclick = () => {
      stop()
      $('#close').onclick = close
    }
    $('#accept').onclick = () => {
      removeScreen()
      test = null
      $('#close').onclick = close
      setControl(
        hand
          ? 'Hand tracking'
          : state.color === 'Both'
            ? 'Dual laser'
            : state.color + ' laser',
      )
    }
  }
  function testFrame() {
    let { c, count, errors } = test,
      W = (c.canvas.width = innerWidth),
      H = (c.canvas.height = innerHeight)
    let [x, y] = [
      [0.5, 0.5],
      [0.2, 0.25],
      [0.8, 0.25],
      [0.8, 0.7],
      [0.2, 0.7],
    ][count % 5]
    x *= W
    y *= H
    marker(c, x, y, 30, 'white')
    marker(c, x, y, 4, 'white')
    let closest = Infinity,
      nearest,
      aims = mapped()
    for (let k in aims) {
      let a = aims[k].x * W,
        b = aims[k].y * H
      marker(c, a, b, 12, k == 1 ? '#ffa4dd' : '#93ffff')
      const distance = Math.hypot(a - x, b - y)
      if (distance < closest) {
        closest = distance
        nearest = k
      }
    }
    if (nearest !== test.pointer) test.since = 0
    test.pointer = nearest
    if (closest < 30) {
      test.since ||= performance.now()
      if (performance.now() - test.since > 250) {
        errors.push(closest)
        test.count++
        $('#accept').disabled = false
        test.since = 0
      }
    } else test.since = 0
    if (!hand && test.count) {
      const error = Math.round(errors.reduce((a, b) => a + b, 0) / test.count)
      $('#accuracy').textContent =
        'Laser verified · ' +
        error +
        ' px mean hit error. Select Use controls or try the next ring.'
      return
    }
    $('#accuracy').textContent =
      (hand
        ? 'Point at the ring · '
        : 'Aim at the white ring on the matte wall for ¼ second · ') +
      (isFinite(closest)
        ? Math.round(closest) + ' px away'
        : hand
          ? 'No hand detected'
          : 'No dot detected') +
      (test.count
        ? ' · ' +
          test.count +
          (test.count === 1 ? ' hit · ' : ' hits · ') +
          Math.round(errors.reduce((a, b) => a + b, 0) / test.count) +
          ' px mean hit error'
        : '')
  }
  addEventListener('pagehide', stop)
  return {
    safety,
    hand: hands,
    stop,
    mapped,
    get active() {
      return !!stream
    },
    get handMode() {
      return hand
    },
  }
}
