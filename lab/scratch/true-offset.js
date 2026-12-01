const modeling = require('../../packages/modeling/src/index.js')
const { primitives, hulls, booleans, measurements } = modeling

const outer = primitives.roundedCuboid({ size: [20, 10, 4], roundRadius: 1, segments: 4 })

// 1. unique outward-oriented face planes n·p = d
const planes = []
for (const poly of outer.polygons) {
  const v = poly.vertices
  const p0 = v[0]
  const a = [v[1][0] - p0[0], v[1][1] - p0[1], v[1][2] - p0[2]]
  const b = [v[2][0] - p0[0], v[2][1] - p0[1], v[2][2] - p0[2]]
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const len = Math.hypot(...n)
  const nn = n.map((x) => x / len)
  const d = nn[0] * p0[0] + nn[1] * p0[1] + nn[2] * p0[2]
  if (!planes.some((q) => q.n.every((x, i) => Math.abs(x - nn[i]) < 1e-9) && Math.abs(q.d - d) < 1e-9)) {
    planes.push({ n: nn, d })
  }
}
console.log('unique outer planes =', planes.length)

// 2. inset every plane by wall w: n·p <= d - w
const w = 0.5
const innerPlanes = planes.map((p) => ({ n: p.n, d: p.d - w }))

// 3. enumerate intersections of every triple of planes; keep points inside
//    all half-spaces (with tolerance). These are the inner polyhedron vertices.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
]
const scale = (a, s) => a.map((x) => x * s)

const vertices = []
const EPS = 1e-7
for (let i = 0; i < innerPlanes.length; i++) {
  for (let j = i + 1; j < innerPlanes.length; j++) {
    for (let k = j + 1; k < innerPlanes.length; k++) {
      const [p1, p2, p3] = [innerPlanes[i], innerPlanes[j], innerPlanes[k]]
      const den = dot(p1.n, cross(p2.n, p3.n))
      if (Math.abs(den) < 1e-9) continue
      // p = (d1 (n2 x n3) + d2 (n3 x n1) + d3 (n1 x n2)) / (n1 . (n2 x n3))
      const point = scale(
        add(
          add(scale(cross(p2.n, p3.n), p1.d), scale(cross(p3.n, p1.n), p2.d)),
          scale(cross(p1.n, p2.n), p3.d)
        ),
        1 / den)
      if (innerPlanes.every((p) => dot(p.n, point) <= p.d + EPS)) {
        if (!vertices.some((q) => Math.hypot(q[0] - point[0], q[1] - point[1], q[2] - point[2]) < 1e-7)) {
          vertices.push(point)
        }
      }
    }
  }
}
console.log('inner parallel vertices =', vertices.length)

// 4. convex hull (hullPoints3 returns polygons; wrap into a geom3)
const inner = modeling.geometries.geom3.create(hulls.hullPoints3(vertices))
console.log('inner hull faces =', inner.polygons.length)
console.log('inner hull volume =', measurements.measureVolume(inner))
console.log('inner hull bbox =', JSON.stringify(measurements.measureBoundingBox(inner)))

const shell = booleans.subtract(outer, inner)
console.log('TRUE uniform shell volume =', measurements.measureVolume(shell))
console.log('TRUE uniform shell faces  =', shell.polygons.length)
console.log('TRUE uniform shell bbox   =', JSON.stringify(measurements.measureBoundingBox(shell)))

// 5. thickness audit: outer face plane vs nearest parallel inner face
const facePlanes = (g) => g.polygons.map((poly) => {
  const v = poly.vertices
  const p0 = v[0]
  const a = [v[1][0] - p0[0], v[1][1] - p0[1], v[1][2] - p0[2]]
  const b = [v[2][0] - p0[0], v[2][1] - p0[1], v[2][2] - p0[2]]
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const len = Math.hypot(...n)
  const nn = n.map((x) => x / len)
  return { n: nn, d: nn[0] * p0[0] + nn[1] * p0[1] + nn[2] * p0[2] }
})
const po = facePlanes(outer)
const pi = facePlanes(inner)
const gaps = po.map((o) => {
  let gap = Infinity
  for (const q of pi) {
    const d2 = q.n[0] * o.n[0] + q.n[1] * o.n[1] + q.n[2] * o.n[2]
    if (Math.abs(Math.abs(d2) - 1) > 1e-9) continue
    gap = Math.min(gap, o.d - d2 * q.d)
  }
  return gap
})
console.log('thickness min/max =', Math.min(...gaps), '/', Math.max(...gaps))
console.log('all 26 faces exactly 0.5?', gaps.every((g) => Math.abs(g - 0.5) < 1e-9))
