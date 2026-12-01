// Geometry builder: uses the workspace @jscad/modeling sources so the browser
// sees exactly the same primitives/booleans as the Node measurements.
const modeling = require('../../../packages/modeling/src/index.js')

const { primitives, booleans, measurements, hulls, geometries } = modeling
const { cuboid, cube, roundedCuboid } = primitives
const { subtract } = booleans
const { geom3 } = geometries

// Straight-walled hollow box: inner cuboid inset by `wall` on all six faces.
const hollowCuboid = (size, wall) => subtract(
  cuboid({ size }),
  cuboid({ size: size.map((s) => s - 2 * wall) })
)

const hollowCube = (side, wall) => subtract(
  cube({ size: side }),
  cube({ size: side - 2 * wall })
)

const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross3 = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
]
const scale3 = (a, s) => a.map((x) => x * s)

// Unique outward-oriented face planes { n, d } with n·p = d of a geom3.
const facePlanesOf = (geometry) => {
  const planes = []
  for (const poly of geometry.polygons) {
    const v = poly.vertices
    const p0 = v[0]
    const a = [v[1][0] - p0[0], v[1][1] - p0[1], v[1][2] - p0[2]]
    const b = [v[2][0] - p0[0], v[2][1] - p0[1], v[2][2] - p0[2]]
    const n = [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ]
    const len = Math.hypot(n[0], n[1], n[2])
    const nn = [n[0] / len, n[1] / len, n[2] / len]
    const d = dot3(nn, p0)
    if (!planes.some((q) =>
      q.n.every((x, i) => Math.abs(x - nn[i]) < 1e-9) && Math.abs(q.d - d) < 1e-9)) {
      planes.push({ n: nn, d })
    }
  }
  return planes
}

// The exact inward parallel solid at signed distance `wall`.
// Every outer face plane n·p <= d becomes n·p <= d - wall; the feasible
// polyhedron is the convex hull of the triple-plane intersections that lie
// inside all half-spaces. This is the only construction whose caliper
// (normal) thickness equals `wall` on every face, flats and roundings alike.
const parallelSolid = (geometry, wall) => {
  const innerPlanes = facePlanesOf(geometry).map((p) => ({ n: p.n, d: p.d - wall }))
  const EPS = 1e-7
  const vertices = []
  for (let i = 0; i < innerPlanes.length; i++) {
    for (let j = i + 1; j < innerPlanes.length; j++) {
      for (let k = j + 1; k < innerPlanes.length; k++) {
        const p1 = innerPlanes[i]
        const p2 = innerPlanes[j]
        const p3 = innerPlanes[k]
        const den = dot3(p1.n, cross3(p2.n, p3.n))
        if (Math.abs(den) < 1e-9) continue
        // p = (d1 (n2 x n3) + d2 (n3 x n1) + d3 (n1 x n2)) / (n1 . (n2 x n3))
        const point = scale3(
          add3(
            add3(scale3(cross3(p2.n, p3.n), p1.d), scale3(cross3(p3.n, p1.n), p2.d)),
            scale3(cross3(p1.n, p2.n), p3.d)
          ),
          1 / den
        )
        if (innerPlanes.every((p) => dot3(p.n, point) <= p.d + EPS)) {
          if (!vertices.some((q) =>
            Math.hypot(q[0] - point[0], q[1] - point[1], q[2] - point[2]) < 1e-7)) {
            vertices.push(point)
          }
        }
      }
    }
  }
  return geom3.create(hulls.hullPoints3(vertices))
}

const build = () => {
  const straightSolid = cuboid({ size: [20, 10, 4] })
  const cube10Solid = cube({ size: 10 })
  const cube2Solid = cube({ size: 2 })
  const roundedSolid = roundedCuboid({ size: [20, 10, 4], roundRadius: 1, segments: 4 })

  const straightHollow = hollowCuboid([20, 10, 4], 1)
  const cube10Hollow = hollowCube(10, 1)

  // Variant A (Friday sample): inner body shrunk by 2*wall per axis while the
  // corner radius stays 1. Flats read 0.5, chamfers 0.7071, corners 0.8660;
  // volume is 280.9999999999999 - but the wall is not uniform.
  const fixedRadiusInner = roundedCuboid({ size: [19, 9, 3], roundRadius: 1, segments: 4 })
  const roundedHollowFixedRadius = subtract(roundedSolid, fixedRadiusInner)

  // Variant B: roundedCuboid primitive with radius 0.5 - still not uniform;
  // its chamfers read only 0.3536 and corners 0.2887. Kept for the audit.
  const primitiveInner = roundedCuboid({ size: [19, 9, 3], roundRadius: 0.5, segments: 4 })
  const roundedHollowPrimitive = subtract(roundedSolid, primitiveInner)

  // Variant C: exact parallel solid at distance 0.5. All 26 outer faces read
  // exactly 0.5; this is the genuinely uniform shell.
  const uniformInner = parallelSolid(roundedSolid, 0.5)
  const roundedHollowUniform = subtract(roundedSolid, uniformInner)

  const items = {
    straightSolid,
    cube10Solid,
    cube2Solid,
    roundedSolid,
    straightHollow,
    cube10Hollow,
    roundedHollowFixedRadius,
    roundedHollowPrimitive,
    roundedHollowUniform,
    fixedRadiusInner,
    primitiveInner,
    uniformInner
  }

  const data = {}
  for (const [name, geom] of Object.entries(items)) {
    data[name] = {
      polygons: geom.polygons.map((poly) => poly.vertices.map((v) => v.slice())),
      volume: measurements.measureVolume(geom),
      faces: geom.polygons.length,
      bounds: measurements.measureBoundingBox(geom)
    }
  }
  return data
}

module.exports = { build, parallelSolid, facePlanesOf }
