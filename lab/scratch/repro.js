const path = require('path')
const modeling = require(path.join(__dirname, '../../packages/modeling/src/index.js'))

const { primitives, measurements, booleans } = modeling
const { cuboid, cube, roundedCuboid } = primitives
const { measureVolume, measureBoundingBox } = measurements

const polyCount = (g) => g.polygons.length

const solid = cuboid({ center: [0, 0, 0], size: [20, 10, 4] })
console.log('solid cuboid volume      =', measureVolume(solid))
console.log('solid cuboid faces       =', polyCount(solid))
console.log('solid cuboid bbox        =', measureBoundingBox(solid))

const cube10 = cube({ center: [0, 0, 0], size: 10 })
console.log('cube10 volume            =', measureVolume(cube10))
console.log('cube10 faces             =', polyCount(cube10))
console.log('cube10 bbox              =', measureBoundingBox(cube10))

const cube2 = cube({ center: [0, 0, 0], size: 2 })
console.log('cube2 volume             =', measureVolume(cube2))
console.log('cube2 faces              =', polyCount(cube2))
console.log('cube2 bbox               =', measureBoundingBox(cube2))

const rounded = roundedCuboid({ center: [0, 0, 0], size: [20, 10, 4], roundRadius: 1, segments: 4 })
console.log('rounded solid volume     =', measureVolume(rounded))
console.log('rounded solid faces      =', polyCount(rounded))
console.log('rounded solid bbox       =', measureBoundingBox(rounded))
