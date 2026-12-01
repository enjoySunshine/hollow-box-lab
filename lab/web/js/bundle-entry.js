// Browserify entry: exposes the geometry builder and measurements on window.
const { build } = require('./geometry')
const modeling = require('../../../packages/modeling/src/index.js')

const facePlanes = (geomLike) => geomLike.polygons.map((poly) => {
  const v = poly.vertices || poly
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
  return { n: nn, d: nn[0] * p0[0] + nn[1] * p0[1] + nn[2] * p0[2] }
})

// For every outer face, normal distance to the nearest parallel inner face.
// A truly uniform shell returns the same number for every face.
const shellThicknessMap = (outerGeom, innerGeom) => {
  const outer = facePlanes(outerGeom)
  const inner = facePlanes(innerGeom)
  return outer.map((o) => {
    let gap = Infinity
    for (const q of inner) {
      const dot = q.n[0] * o.n[0] + q.n[1] * o.n[1] + q.n[2] * o.n[2]
      if (Math.abs(Math.abs(dot) - 1) > 1e-9) continue
      gap = Math.min(gap, o.d - dot * q.d)
    }
    return { normal: o.n, gap }
  })
}

// Group the per-face gaps by the three face families of a rounded cuboid:
// axis flats (one zero component), chamfer strips (one zero component in the
// diagonal), and the triple-normal corner patches.
const summarizeThickness = (outerGeom, innerGeom) => {
  const rows = shellThicknessMap(outerGeom, innerGeom)
  const family = (n) => {
    const zeros = n.filter((x) => Math.abs(x) < 1e-9).length
    if (zeros === 2) return 'flat'
    if (zeros === 1) return 'chamfer'
    return 'corner'
  }
  const groups = { flat: [], chamfer: [], corner: [] }
  for (const r of rows) groups[family(r.normal)].push(r.gap)
  const stat = (arr) => ({
    min: Math.min(...arr),
    max: Math.max(...arr),
    uniform: arr.every((v) => Math.abs(v - arr[0]) < 1e-9),
    count: arr.length
  })
  return {
    flat: stat(groups.flat),
    chamfer: stat(groups.chamfer),
    corner: stat(groups.corner),
    allUniform: rows.every((r) => Math.abs(r.gap - rows[0].gap) < 1e-9),
    overallMin: Math.min(...rows.map((r) => r.gap)),
    overallMax: Math.max(...rows.map((r) => r.gap))
  }
}

// Independent browser-side volume: signed tetrahedra against the origin,
// same formula as poly3.measureSignedVolume, re-derived here from triangles.
const meshVolume = (data) => {
  let signed = 0
  for (const poly of data.polygons) {
    for (let i = 0; i < poly.length - 2; i++) {
      const p0 = poly[0]
      const p1 = poly[i + 1]
      const p2 = poly[i + 2]
      const cx = p1[1] * p2[2] - p1[2] * p2[1]
      const cy = p1[2] * p2[0] - p1[0] * p2[2]
      const cz = p1[0] * p2[1] - p1[1] * p2[0]
      signed += p0[0] * cx + p0[1] * cy + p0[2] * cz
    }
  }
  return signed / 6
}

window.HollowLab = {
  build,
  measureVolume: modeling.measurements.measureVolume,
  measureBoundingBox: modeling.measurements.measureBoundingBox,
  shellThicknessMap,
  summarizeThickness,
  meshVolume
}
