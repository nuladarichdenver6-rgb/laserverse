// Camera coordinates and game coordinates are normalized to the visible frame.
export function projection(q) {
  if (q.length !== 4) throw Error('Select four corners')
  for (let i = 0; i < 4; i++) {
    let a = q[i],
      b = q[(i + 1) % 4],
      c = q[(i + 2) % 4]
    if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) < 0.025)
      throw Error('Use a larger rectangle, clockwise from top left')
  }
  // Solve for the eight coefficients of the inverse perspective transform.
  let m = q.flatMap(({ x, y }, i) => {
    let u = +(i === 1 || i === 2),
      v = +(i >= 2)
    return [
      [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
      [0, 0, 0, x, y, 1, -v * x, -v * y, v],
    ]
  })
  for (let i = 0; i < 8; i++) {
    for (let j = i + 1; j < 8; j++)
      if (Math.abs(m[j][i]) > Math.abs(m[i][i])) [m[j], m[i]] = [m[i], m[j]]
    let d = m[i][i]
    m[i] = m[i].map((n) => n / d)
    for (let j = 0; j < 8; j++)
      if (i !== j) m[j] = m[j].map((n, k) => n - m[i][k] * m[j][i])
  }
  let [a, b, c, d, e, f, g, h] = m.map((row) => row[8])
  return ({ x, y }) => ({
    x: (a * x + b * y + c) / (g * x + h * y + 1),
    y: (d * x + e * y + f) / (g * x + h * y + 1),
  })
}
// Subtract dark and white projection exposures to isolate the playfield.
export function corners(dark, lit, w, h) {
  let delta = new Float32Array(w * h),
    mean = 0
  for (let i = 0; i < delta.length; i++) {
    let j = i * 4
    mean += delta[i] =
      (lit[j] - dark[j] + lit[j + 1] - dark[j + 1] + lit[j + 2] - dark[j + 2]) /
      3
  }
  let limit = Math.max(22, (mean / delta.length) * 0.72),
    pts = []
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      let i = y * w + x
      if (
        delta[i] > limit &&
        delta[i - 2] > limit &&
        delta[i + 2] > limit &&
        delta[i + w * 2] > limit &&
        delta[i - w * 2] > limit
      )
        pts.push({ x: x / w, y: y / h })
    }
  if (pts.length < w * h * 0.1)
    throw Error('Too little contrast. Try manual calibration.')
  let q = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) =>
    pts.reduce((p, t) => (a * (p.x - t.x) + b * (p.y - t.y) > 0 ? p : t)),
  )
  projection(q)
  return q
}
export class Tracker {
  constructor(w, h) {
    this.w = w
    this.h = h
    this.last = {}
    this.mask = new Uint8Array(w * h)
    this.queue = new Int32Array(w * h)
  }
  scan(data, min = 174, smoothing = 0.35, hand = false, map = null) {
    let { w, h, mask, queue } = this,
      n = w * h,
      sum = 0
    for (let i = 0; i < n; i += 17)
      sum += data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]
    let ambient = (sum * 17) / (3 * n),
      floor = Math.min(248, Math.max(min, ambient + 48))
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      let r = data[j],
        g = data[j + 1],
        b = data[j + 2]
      mask[i] = hand
        ? +(
            r > 65 &&
            r > g * 1.07 &&
            r > b * 1.14 &&
            g > b * 0.88 &&
            r - b > 16 &&
            r - g < 95
          ) * 3
        : r >= floor && r - g > 44 && r - b > 38
          ? 1
          : g >= floor && g - r > 36 && g - b > 29
            ? 2
            : 0
    }
    let hits = {},
      scores = {}
    for (let i = 0; i < n; i++) {
      let k = mask[i]
      if (!k) continue
      let end = 1,
        sx = 0,
        sy = 0,
        l = w,
        r = 0,
        t = h,
        b = 0,
        peak = 0
      queue[0] = i
      mask[i] = 0
      for (let j = 0; j < end; j++) {
        let p = queue[j],
          x = p % w,
          y = (p / w) | 0
        sx += x
        sy += y
        l = Math.min(l, x)
        r = Math.max(r, x)
        t = Math.min(t, y)
        b = Math.max(b, y)
        peak = Math.max(peak, data[p * 4 + k - 1])
        for (let a = Math.max(0, y - 1); a <= Math.min(h - 1, y + 1); a++)
          for (
            let z = a * w + Math.max(0, x - 1);
            z <= a * w + Math.min(w - 1, x + 1);
            z++
          )
            if (mask[z] === k) {
              mask[z] = 0
              queue[end++] = z
            }
      }
      let x = sx / end,
        y = sy / end,
        score = end
      if (hand) {
        if (end < n * 0.004 || end > n * 0.32 || b - t < h * 0.1) continue
        let count = 0
        x = 0
        y = t
        for (let j = 0; j < end; j++)
          if (queue[j] < (t + 4) * w) {
            x += queue[j] % w
            count++
          }
        x /= count
      } else {
        let size = Math.max(r - l, b - t) + 1
        if (end < 2 || size > w * 0.038 || end < size * size * 0.12) continue
        // Reject distractions outside the projection before ranking candidates.
        if (map) {
          const point = map({ x: x / w, y: y / h })
          if (!(point.x >= 0 && point.y >= 0 && point.x <= 1 && point.y <= 1))
            continue
        }
        let bg = 0
        for (let j = 0; j < 8; j++) {
          let a = (j * Math.PI) / 4,
            xx = Math.max(
              0,
              Math.min(w - 1, Math.round(x + (size + 3) * Math.cos(a))),
            ),
            yy = Math.max(
              0,
              Math.min(h - 1, Math.round(y + (size + 3) * Math.sin(a))),
            )
          bg += data[(xx + yy * w) * 4 + k - 1] / 8
        }
        if (peak - bg < 33) continue
        score = peak + (peak - bg) * 0.4 + Math.min(end, 14) * 2
      }
      if (score > (scores[k] || 0)) {
        scores[k] = score
        hits[k] = { x: x / w, y: y / h }
      }
    }
    for (let k in hits) {
      let p = hits[k],
        prev = this.last[k]
      if (prev) {
        let s =
          smoothing *
          Math.max(0, 1 - Math.hypot(p.x - prev.x, p.y - prev.y) * 7)
        p.x += (prev.x - p.x) * s
        p.y += (prev.y - p.y) * s
      }
    }
    this.last = hits
    return hits
  }
}
