import { projection, corners, Tracker } from './tracking.mjs'
import assert from 'node:assert/strict'
let w = 640,
  h = 360,
  d = new Uint8ClampedArray(w * h * 4).fill(45),
  tr = new Tracker(w, h)
function box(x, y, a, b, c) {
  for (let i = x; i < x + a; i++)
    for (let j = y; j < y + b; j++) d.set(c, 4 * (j * w + i))
}
let dark = d.slice()
box(80, 40, 480, 280, [218, 210, 213])
let map = projection(corners(dark, d, w, h))
assert.ok(Math.abs(map({ x: 0.5, y: 0.5 }).x - 0.5) < 0.005)
let q = [
  { x: 0.1, y: 0.2 },
  { x: 0.8, y: 0.1 },
  { x: 0.9, y: 0.8 },
  { x: 0.2, y: 0.95 },
]
q.forEach((p, i) =>
  assert.ok(Math.abs(projection(q)(p).x - +(i == 1 || i == 2)) < 1e-6),
)
assert.throws(() => projection(q.reverse()))
d.fill(60)
box(12, 30, 50, 50, [255, 0, 0])
box(100, 30, 6, 6, [150, 10, 0])
box(200, 190, 6, 6, [255, 255, 255])
assert.deepEqual(tr.scan(d), {})
box(300, 100, 5, 5, [255, 24, 19])
box(302, 102, 1, 1, [255, 255, 255])
box(470, 222, 3, 3, [90, 250, 40])
let p = tr.scan(d)
assert.equal(p[1].x, 302 / w)
assert.equal(p[2].y, 223 / h)
box(305, 100, 2, 5, [255, 24, 19])
assert.ok(tr.scan(d)[1].x < 303.1 / w)
d.fill(224)
box(100, 30, 6, 6, [240, 10, 0])
assert.deepEqual(tr.scan(d), {})
console.time('100 scans')
for (let i = 0; i < 100; i++) tr.scan(d)
console.timeEnd('100 scans')
d.fill(40)
box(230, 80, 16, 80, [175, 126, 101])
box(200, 158, 80, 80, [175, 126, 101])
assert.equal(tr.scan(d, 180, 0, true)[3].y, 80 / h)
assert.throws(() => corners(d, d, w, h))
let warped = projection([
  { x: 0.25, y: 0.25 },
  { x: 0.75, y: 0.25 },
  { x: 1, y: 0.75 },
  { x: 0, y: 0.75 },
])
assert.ok(Math.abs(warped({ x: 0.5, y: 5 / 12 }).y - 0.5) < 0.001)
// A brighter taskbar icon outside the playfield must never win over a dot inside.
d.fill(40)
box(320, 180, 3, 3, [213, 24, 55])
box(120, 333, 5, 5, [255, 20, 0])
assert.equal(tr.scan(d, 185, 0, false, map)[1].x, 321 / w)
box(320, 180, 3, 3, [40, 40, 40])
assert.deepEqual(tr.scan(d, 185, 0, false, map), {})
