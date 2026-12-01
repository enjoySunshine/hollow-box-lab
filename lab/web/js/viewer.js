// Minimal dependency-light 3D viewer: flat-shaded faceted mesh, fixed outer
// bounding box, orbit rotation that never moves the model or its bounds.
/* global THREE, window, document */
(function () {
  const FACE_COLORS = {
    solid: 0x6f8fbf,
    shell: 0x2e7d63,
    shellAlt: 0xb5652d
  }

  const buildMesh = (data, color, opacity) => {
    const positions = []
    for (const poly of data.polygons) {
      for (let i = 0; i < poly.length - 2; i++) {
        const tri = [poly[0], poly[i + 1], poly[i + 2]]
        for (const v of tri) positions.push(v[0], v[1], v[2])
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geometry.computeVertexNormals()
    const material = new THREE.MeshPhongMaterial({
      color,
      flatShading: true,
      side: THREE.DoubleSide,
      transparent: opacity < 1,
      opacity
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.userData.baseOpacity = opacity
    return mesh
  }

  const buildBoundsBox = (bounds) => {
    const [min, max] = bounds
    const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]]
    const center = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]
    const box = new THREE.Box3(
      new THREE.Vector3(min[0], min[1], min[2]),
      new THREE.Vector3(max[0], max[1], max[2])
    )
    const helper = new THREE.Box3Helper(box, 0x9aa0a6)
    helper.material.transparent = true
    helper.material.opacity = 0.55
    const geometry = new THREE.BoxGeometry(size[0], size[1], size[2])
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry),
      new THREE.LineBasicMaterial({ color: 0x3c4043, transparent: true, opacity: 0.9 })
    )
    edges.position.set(center[0], center[1], center[2])
    const group = new THREE.Group()
    group.add(helper, edges)
    return group
  }

  // Simple orbit control: drag rotates around the origin (all models are
  // centered at the origin), wheel zooms. The camera target never changes,
  // so the outer extents stay put while rotating.
  const attachOrbit = (camera, dom) => {
    const state = { theta: 0.62, phi: 1.05, radius: 0, dragging: false, x: 0, y: 0 }
    const apply = () => {
      const sinPhi = Math.sin(state.phi)
      camera.position.set(
        state.radius * sinPhi * Math.sin(state.theta),
        state.radius * Math.cos(state.phi),
        state.radius * sinPhi * Math.cos(state.theta)
      )
      camera.lookAt(0, 0, 0)
    }
    const setRadius = (r) => {
      state.radius = Math.max(6, Math.min(120, r))
      apply()
    }
    dom.addEventListener('mousedown', (e) => {
      state.dragging = true
      state.x = e.clientX
      state.y = e.clientY
    })
    window.addEventListener('mouseup', () => { state.dragging = false })
    window.addEventListener('mousemove', (e) => {
      if (!state.dragging) return
      state.theta -= (e.clientX - state.x) * 0.01
      state.phi = Math.max(0.08, Math.min(Math.PI - 0.08, state.phi - (e.clientY - state.y) * 0.01))
      state.x = e.clientX
      state.y = e.clientY
      apply()
    })
    dom.addEventListener('wheel', (e) => {
      e.preventDefault()
      setRadius(state.radius * (1 + Math.sign(e.deltaY) * 0.1))
    }, { passive: false })
    // touch
    dom.addEventListener('touchstart', (e) => {
      const t = e.touches[0]
      state.dragging = true
      state.x = t.clientX
      state.y = t.clientY
    }, { passive: true })
    dom.addEventListener('touchend', () => { state.dragging = false })
    dom.addEventListener('touchmove', (e) => {
      if (!state.dragging) return
      const t = e.touches[0]
      state.theta -= (t.clientX - state.x) * 0.01
      state.phi = Math.max(0.08, Math.min(Math.PI - 0.08, state.phi - (t.clientY - state.y) * 0.01))
      state.x = t.clientX
      state.y = t.clientY
      apply()
      e.preventDefault()
    }, { passive: false })
    return { setRadius, apply, state }
  }

  const createViewer = (mount, data, opts = {}) => {
    const width = mount.clientWidth
    const height = mount.clientHeight
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xf6f7f9)
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 500)

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    renderer.setSize(width, height)
    mount.appendChild(renderer.domElement)

    scene.add(new THREE.AmbientLight(0xffffff, 0.72))
    const key = new THREE.DirectionalLight(0xffffff, 0.85)
    key.position.set(18, 26, 22)
    scene.add(key)
    const fill = new THREE.DirectionalLight(0xffffff, 0.35)
    fill.position.set(-20, -10, -14)
    scene.add(fill)

    const mesh = buildMesh(data, opts.color || FACE_COLORS.shell, opts.opacity == null ? 1 : opts.opacity)
    scene.add(mesh)
    const boundsGroup = buildBoundsBox(data.bounds)
    scene.add(boundsGroup)

    const orbit = attachOrbit(camera, renderer.domElement)
    // fit: radius from the largest outer extent
    const maxExtent = Math.max(
      data.bounds[1][0] - data.bounds[0][0],
      data.bounds[1][1] - data.bounds[0][1],
      data.bounds[1][2] - data.bounds[0][2]
    )
    orbit.setRadius(maxExtent * 1.9)

    const render = () => renderer.render(scene, camera)
    render()

    // keep the canvas matched to its mount size; camera orbit is unaffected,
    // so the model and its outer bounds never move while resizing.
    const onResize = () => {
      const w = mount.clientWidth
      const h = mount.clientHeight
      if (!w || !h) return
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
      render()
    }
    window.addEventListener('resize', onResize)
    ;(function loop () {
      requestAnimationFrame(loop)
      render()
    })()

      let current = mesh
      return {
        setOpacity (o) {
          current.material.opacity = o
          current.material.transparent = o < 1
          current.material.needsUpdate = true
        },
        showBounds (on) {
          boundsGroup.visible = on
        },
        setModel (newData, color) {
          scene.remove(current)
          current.geometry.dispose()
          current.material.dispose()
          current = buildMesh(newData, color, current.userData.baseOpacity)
          scene.add(current)
        }
      }
  }

  window.HollowViewer = { createViewer, FACE_COLORS }
})()
