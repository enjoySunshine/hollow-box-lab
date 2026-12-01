const path = require('path')
const modeling = require(path.join(__dirname, '../../packages/modeling/src/index.js'))

const { primitives, measurements, booleans } = modeling
const { cuboid, cube, roundedCuboid } = primitives
const { measureVolume, measureBoundingBox } = measurements
const { subtract } = booleans

const polyCount = (g) => g.polygons.length

// --- straight hollow cuboid, wall 1
const outer = cuboid({ size: [20, 10, 4] })
const innerCuboid = cuboid({ size: [20 - 2 * 1, 10 - 2 * 1, 4 - 2 * 1] })
const hollowStraight = subtract(outer, innerCuboid)
console.log('hollow straight volume =', measureVolume(hollowStraight))
console.log('hollow straight faces  =', polyCount(hollowStraight))
console.log('hollow straight bbox   =', measureBoundingBox(hollowStraight))

// --- hollow cube 10, wall 1
const outerCube = cube({ size: 10 })
const innerCube = cube({ size: 8 })
const hollowCube = subtract(outerCube, innerCube)
console.log('hollow cube volume     =', measureVolume(hollowCube))
console.log('hollow cube faces      =', polyCount(hollowCube))
console.log('hollow cube bbox       =', measureBoundingBox(hollowCube))

// --- naive rounded hollow: shrink a rounded cuboid by 2*wall in each size
const roundedOuter = roundedCuboid({ size: [20, 10, 4], roundRadius: 1, segments: 4 })
const naiveInner = roundedCuboid({
  size: [20 - 2 * 0.5, 10 - 2 * 0.5, 4 - 2 * 0.5],
  roundRadius: 1,
  segments: 4
})
const naiveHollow = subtract(roundedOuter, naiveInner)
console.log('naive rounded hollow volume =', measureVolume(naiveHollow))
console.log('naive rounded hollow bbox   =', measureBoundingBox(naiveHollow))

// --- correct offset inner: radius reduced by wall, same segments
const offsetInner = roundedCuboid({
  size: [20 - 2 * 0.5, 10 - 2 * 0.5, 4 - 2 * 0.5],
  roundRadius: 1 - 0.5,
  segments: 4
})
const offsetHollow = subtract(roundedOuter, offsetInner)
console.log('offset rounded hollow volume =', measureVolume(offsetHollow))
console.log('offset rounded hollow faces  =', polyCount(offsetHollow))
console.log('offset rounded hollow bbox   =', measureBoundingBox(offsetHollow))
console.log('target = 280.9999999999999')
