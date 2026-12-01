const path = require('path')
const modeling = require(path.join(__dirname, '../../packages/modeling/src/index.js'))
const { primitives, booleans, measurements } = modeling

const wall = 0.5
const outer = primitives.roundedCuboid({ size: [20, 10, 4], roundRadius: 1, segments: 4 })
const inner = primitives.roundedCuboid({
  size: [20 - 2 * wall, 10 - 2 * wall, 4 - 2 * wall],
  roundRadius: 1,
  segments: 4
})
const shell = booleans.subtract(outer, inner)

const planesOf = (g) => g.polygons.map((poly) => {
  const v = poly.vertices
  const p0 = v[0]
  const a = [v[1][0] - p0[0], v[1][1] - p0[1], v[1][2] - p0[2]]
  const b = [v[2][0] - p0[0], v[2][1] - p0[1], v[2][2] - p0[2]]
  const n = [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ]
  const len = Math.hypot(...n)
  const nn = n.map((x) => x / len)
  return { n: nn, d: nn[0] * p0[0] + nn[1] * p0[1] + nn[2] * p0[2] }
})

const po = planesOf(outer)
const pi = planesOf(inner)
console.log('outer faces =', po.length, ' inner faces =', pi.length,
  ' shell polygons =', shell.polygons.length)
console.log('shell volume =', measurements.measureVolume(shell))
console.log('shell bbox   =', JSON.stringify(measurements.measureBoundingBox(shell)))

// 13 unoriented normal axes (6 axis flats + 4 vertical chamfers + ... = 13).
// For each outer face find the parallel inner face closest along the outer
// normal: that is the wall thickness measured normal to the outer face.
const rows = []
for (const o of po) {
  let best = null
  for (const q of pi) {
    const dot = q.n[0] * o.n[0] + q.n[1] * o.n[1] + q.n[2] * o.n[2]
    if (Math.abs(Math.abs(dot) - 1) > 1e-9) continue
    const gap = o.d - dot * q.d // distance from inner plane to outer plane
    if (best === null || gap < best.gap) best = { gap, dot }
  }
  if (best === null) throw new Error('unpaired face: ' + o.n.join(','))
  rows.push({ n: o.n.map((x) => +x.toFixed(4)).join(','), gap: best.gap })
}

const gaps = rows.map((r) => r.gap)
console.log('paired faces =', rows.length, '(expect 26)')
console.log('thickness min/max =', Math.min(...gaps), '/', Math.max(...gaps),
  ' wall =', wall)
console.log('every face equal to wall 0.5?',
  rows.every((r) => Math.abs(r.gap - wall) < 1e-9))
const summary = {}
for (const r of rows) summary[r.n] = +r.gap.toFixed(9)
console.log(summary)
