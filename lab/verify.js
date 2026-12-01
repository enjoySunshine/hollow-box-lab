// One-command verification of every measured number shown on the page.
// Run: node verify.js
const assert = require('assert')
const { build } = require('./web/js/geometry')

const d = build()

const eq = (actual, expected, label) => {
  assert.strictEqual(actual, expected, `${label}: got ${actual}, want ${expected}`)
  console.log(`ok  ${label.padEnd(34)} ${actual}`)
}

console.log('--- solids: volumes, faces and outer bounds must stay unchanged ---')
eq(d.straightSolid.volume, 800.0000000000001, 'solid 20x10x4 volume')
eq(d.straightSolid.faces, 6, 'solid 20x10x4 faces')
eq(d.cube10Solid.volume, 999.9999999999999, 'solid cube10 volume')
eq(d.cube10Solid.faces, 6, 'solid cube10 faces')
eq(d.cube2Solid.volume, 7.999999999999999, 'solid cube2 volume')
eq(d.cube2Solid.faces, 6, 'solid cube2 faces')
eq(d.roundedSolid.volume, 737.3333333333334, 'solid rounded volume')
eq(d.roundedSolid.faces, 26, 'solid rounded faces')

console.log('--- hollow straight boxes: wall 1, target volumes and fixed bounds ---')
eq(d.straightHollow.volume, 512.0000000000001, 'hollow 20x10x4 volume')
eq(d.straightHollow.faces, 12, 'hollow 20x10x4 faces')
eq(d.cube10Hollow.volume, 487.9999999999997, 'hollow cube10 volume')
eq(d.cube10Hollow.faces, 12, 'hollow cube10 faces')

const expectedBounds = JSON.stringify([[-10, -5, -2], [10, 5, 2]])
for (const k of ['straightSolid', 'roundedSolid', 'straightHollow',
  'roundedHollowFixedRadius', 'roundedHollowPrimitive', 'roundedHollowUniform']) {
  eq(JSON.stringify(d[k].bounds), expectedBounds, `${k} outer bounds`)
}
eq(JSON.stringify(d.cube10Hollow.bounds), JSON.stringify([[-5, -5, -5], [5, 5, 5]]),
  'hollow cube10 outer bounds')
eq(JSON.stringify(d.cube2Solid.bounds), JSON.stringify([[-1, -1, -1], [1, 1, 1]]),
  'solid cube2 outer bounds')

console.log('--- rounded shells: the three constructions ---')
eq(d.roundedHollowFixedRadius.volume, 280.9999999999999, 'sample shell volume (281)')
eq(d.roundedHollowPrimitive.volume, 239.16666666666657, 'radius-0.5 primitive shell volume')
eq(d.roundedHollowUniform.volume, 253.36387791898107, 'true uniform shell volume')

const summarize = (outerKey, innerKey) => {
  const planesOf = (g) => g.polygons.map((poly) => {
    const v = poly.vertices
    const a = [v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]]
    const b = [v[2][0] - v[0][0], v[2][1] - v[0][1], v[2][2] - v[0][2]]
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    const len = Math.hypot(...n)
    const nn = n.map((x) => x / len)
    return { n: nn, d: nn[0] * v[0][0] + nn[1] * v[0][1] + nn[2] * v[0][2] }
  })
  // rebuild raw geoms via primitives is unnecessary: serialized data carries polygons
  const outer = planesOf({ polygons: d[outerKey].polygons.map((p) => ({ vertices: p })) })
  const inner = planesOf({ polygons: d[innerKey].polygons.map((p) => ({ vertices: p })) })
  return outer.map((o) => {
    let gap = Infinity
    for (const q of inner) {
      const dot = q.n[0] * o.n[0] + q.n[1] * o.n[1] + q.n[2] * o.n[2]
      if (Math.abs(Math.abs(dot) - 1) > 1e-9) continue
      gap = Math.min(gap, o.d - dot * q.d)
    }
    return gap
  })
}

const fixedGaps = summarize('roundedSolid', 'fixedRadiusInner')
const uniformGaps = summarize('roundedSolid', 'uniformInner')

// straight shells: for each of the 3 axes the two opposite faces must be
// exactly 2*wall apart (outer plane to inner plane distance = wall each side)
const axisGaps = (key) => {
  const planesOf = (polys) => polys.map((poly) => {
    const a = [poly[1][0] - poly[0][0], poly[1][1] - poly[0][1], poly[1][2] - poly[0][2]]
    const b = [poly[2][0] - poly[0][0], poly[2][1] - poly[0][1], poly[2][2] - poly[0][2]]
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    const len = Math.hypot(...n)
    const nn = n.map((x) => x / len)
    return { n: nn, d: nn[0] * poly[0][0] + nn[1] * poly[0][1] + nn[2] * poly[0][2] }
  })
  const groups = new Map()
  for (const p of planesOf(d[key].polygons)) {
    const axis = p.n.map((x) => Math.round(Math.abs(x) * 1e9)).join('|')
    if (!groups.has(axis)) groups.set(axis, [])
    groups.get(axis).push(Math.abs(p.d))
  }
  return [...groups.values()].map((v) => Math.max(...v) - Math.min(...v))
}
for (const key of ['straightHollow', 'cube10Hollow']) {
  const gaps = axisGaps(key)
  assert.ok(gaps.length === 3 && gaps.every((g) => Math.abs(g - 1) < 1e-9),
    `${key} wall must be 1 on every axis`)
  console.log(`ok  ${key.padEnd(34)} all six faces read wall 1`)
}

assert.strictEqual(fixedGaps.some((g) => Math.abs(g - 0.5) > 1e-9), true,
  'sample shell must have non-0.5 faces')
assert.ok(Math.abs(Math.max(...fixedGaps) - 0.8660254037844375) < 1e-9,
  'sample shell corner thickness 0.8660254')
assert.ok(uniformGaps.every((g) => Math.abs(g - 0.5) < 1e-9),
  'uniform shell: all 26 faces read exactly 0.5')
console.log('ok  sample shell thickness range      0.5 .. 0.8660254037844375 (not uniform)')
console.log('ok  uniform shell thickness           all 26 faces = 0.5')

console.log('--- browser-side mesh volume formula agrees (clean values) ---')
const { meshVolume } = (() => {
  global.window = {}
  return require('./web/vendor/hollow-lab.js') && window.HollowLab
})()
eq(meshVolume(d.straightHollow), 512, 'browser mesh volume hollow 20x10x4')
eq(meshVolume(d.cube10Hollow), 488, 'browser mesh volume hollow cube10')
eq(meshVolume(d.roundedHollowFixedRadius), 281, 'browser mesh volume sample shell')
console.log('\nAll assertions passed.')
