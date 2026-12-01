const path = require('path')
const modeling = require(path.join(__dirname, '../../packages/modeling/src/index.js'))
const { primitives } = modeling

const wall = 0.5
const outer = primitives.roundedCuboid({ size: [20, 10, 4], roundRadius: 1, segments: 4 })
const inner = primitives.roundedCuboid({
  size: [20 - 2 * wall, 10 - 2 * wall, 4 - 2 * wall],
  roundRadius: 1,
  segments: 4
})

const planesOf = (g) => g.polygons.map((poly) => {
  const v = poly.vertices
  const p0 = v[0]
  const a = [v[1][0] - p0[0], v[1][1] - p0[1], v[1][2] - p0[2]]
  const b = [v[2][0] - p0[0], v[2][1] - p0[1], v[2][2] - p0[2]]
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const len = Math.hypot(...n)
  const nn = n.map((x) => x / len)
  return { n: nn, d: nn[0] * p0[0] + nn[1] * p0[1] + nn[2] * p0[2] }
})

const po = planesOf(outer)
const pi = planesOf(inner)

// inspect the 8 vertical-ish chamfer/flat normals and the 8 triple corner normals
const seen = new Set()
for (const o of po) {
  const key = o.n.map((x) => x.toFixed(3)).join(',')
  if (seen.has(key)) continue
  seen.add(key)
  console.log('OUTER n=', key, 'd=', o.d.toFixed(6))
  for (const q of pi) {
    const dot = q.n[0] * o.n[0] + q.n[1] * o.n[1] + q.n[2] * o.n[2]
    if (Math.abs(Math.abs(dot) - 1) < 1e-9) {
      console.log('   inner parallel: dot=', dot.toFixed(3), 'd=', q.d.toFixed(6),
        ' gap=', (o.d - dot * q.d).toFixed(6))
    }
  }
}
