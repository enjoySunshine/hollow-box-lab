// Page wiring: four rotatable panels plus a reference strip of the three
// solids whose volumes/faces must stay unchanged.
/* global window, document, HollowLab, HollowViewer */
(function () {
  const data = HollowLab.build()

  const fmt = (n) => String(n)
  const fixed = (n, d = 6) => Number(n).toFixed(d)
  const boundsText = (b) =>
    `x ${b[0][0]} → ${b[1][0]} ｜ y ${b[0][1]} → ${b[1][1]} ｜ z ${b[0][2]} → ${b[1][2]}`

  const metricRow = (label, measured, mesh) => `
    <div class="metric">
      <span class="metric-label">${label}</span>
      <span class="metric-value">${fmt(measured)}</span>
      <span class="metric-check">同模型三角面复算 ${fmt(mesh)}</span>
    </div>`

  const bindPanel = (panelId, viewer) => {
    window.__viewers = window.__viewers || {}
    window.__viewers[panelId] = viewer
    const panel = document.getElementById(panelId)
    panel.querySelector('[data-action="opacity"]').addEventListener('click', (e) => {
      const transparent = e.target.dataset.on === '1'
      viewer.setOpacity(transparent ? 0.32 : 1)
      e.target.dataset.on = transparent ? '0' : '1'
      e.target.textContent = transparent ? '恢复不透明' : '半透明看内壁'
    })
    panel.querySelector('[data-action="bounds"]').addEventListener('click', (e) => {
      const hidden = e.target.dataset.on === '1'
      viewer.showBounds(hidden)
      e.target.dataset.on = hidden ? '0' : '1'
      e.target.textContent = hidden ? '显示外面范围框' : '隐藏外面范围框'
    })
  }

  // ---------- reference strip: the three unchanged solids ----------
  const refs = [
    { key: 'straightSolid', title: '实心直边盒 20×10×4（对照：未空心化）' },
    { key: 'cube10Solid', title: '实心正方体 边长 10' },
    { key: 'cube2Solid', title: '实心正方体 边长 2' }
  ]
  const refHost = document.getElementById('reference-strip')
  refs.forEach((r) => {
    const d = data[r.key]
    const card = document.createElement('div')
    card.className = 'ref-card'
    card.innerHTML = `
      <div class="ref-view" id="ref-${r.key}"></div>
      <div class="ref-title">${r.title}</div>
      <div class="ref-metric">体积 <b>${fmt(d.volume)}</b> ｜ 面数 <b>${d.faces}</b></div>
      <div class="ref-metric small">范围 ${boundsText(d.bounds)}</div>`
    refHost.appendChild(card)
    requestAnimationFrame(() =>
      HollowViewer.createViewer(card.querySelector(`#ref-${r.key}`), d,
        { color: HollowViewer.FACE_COLORS.solid, opacity: 0.95 }))
  })

  // ---------- top-left: straight hollow cuboid, wall 1 ----------
  const tl = data.straightHollow
  const tlViewer = HollowViewer.createViewer(document.getElementById('view-tl'), tl,
    { color: HollowViewer.FACE_COLORS.shell })
  bindPanel('panel-tl', tlViewer)
  document.getElementById('meta-tl').innerHTML =
    metricRow('体积', tl.volume, HollowLab.meshVolume(tl)) +
    `<div class="metric"><span class="metric-label">面数</span><span class="metric-value">${tl.faces}（外 6 + 内 6）</span></div>` +
    `<div class="metric"><span class="metric-label">六面壁厚</span><span class="metric-value">1（每面法向间距 = 1）</span></div>` +
    `<div class="metric"><span class="metric-label">外面范围</span><span class="metric-value small">${boundsText(tl.bounds)}</span></div>`

  // ---------- bottom-left: hollow cube side 10, wall 1 ----------
  const bl = data.cube10Hollow
  const blViewer = HollowViewer.createViewer(document.getElementById('view-bl'), bl,
    { color: HollowViewer.FACE_COLORS.shell })
  bindPanel('panel-bl', blViewer)
  document.getElementById('meta-bl').innerHTML =
    metricRow('体积', bl.volume, HollowLab.meshVolume(bl)) +
    `<div class="metric"><span class="metric-label">面数</span><span class="metric-value">${bl.faces}（外 6 + 内 6）</span></div>` +
    `<div class="metric"><span class="metric-label">六面壁厚</span><span class="metric-value">1</span></div>` +
    `<div class="metric"><span class="metric-label">外面范围</span><span class="metric-value small">${boundsText(bl.bounds)}</span></div>`

  // ---------- bottom-right: solid rounded cuboid ----------
  const br = data.roundedSolid
  const brViewer = HollowViewer.createViewer(document.getElementById('view-br'), br,
    { color: HollowViewer.FACE_COLORS.solid })
  bindPanel('panel-br', brViewer)
  document.getElementById('meta-br').innerHTML =
    metricRow('体积', br.volume, HollowLab.meshVolume(br)) +
    `<div class="metric"><span class="metric-label">面数</span><span class="metric-value">${br.faces}</span></div>` +
    `<div class="metric"><span class="metric-label">圆角半径 / 分段</span><span class="metric-value">1 / 4</span></div>` +
    `<div class="metric"><span class="metric-label">外面范围</span><span class="metric-value small">${boundsText(br.bounds)}</span></div>`

  // ---------- top-right: rounded hollow, three constructions ----------
  const variants = [
    {
      id: 'fixed',
      shell: data.roundedHollowFixedRadius,
      inner: data.fixedRadiusInner,
      color: HollowViewer.FACE_COLORS.shellAlt,
      note: '上周五打样的构造：内壳圆角半径仍取 1。直平面卡尺 = 0.5，但斜棱面法向厚度 0.707107、角顶面 0.866025，圆角和直边不是同一个数；该壳体积恰为 280.9999999999999。'
    },
    {
      id: 'primitive',
      shell: data.roundedHollowPrimitive,
      inner: data.primitiveInner,
      color: HollowViewer.FACE_COLORS.shellAlt,
      note: '把圆角原语半径改成 0.5、三边再各收 1：斜棱面只有 0.353553、角顶面只有 0.288675，圆角处反而更薄；体积 239.1666666666666。'
    },
    {
      id: 'uniform',
      shell: data.roundedHollowUniform,
      inner: data.uniformInner,
      color: HollowViewer.FACE_COLORS.shell,
      note: '整面等厚构造：内壳为 26 个面各自沿法线内移 0.5 后的等距实体（半空间交集 + 凸包）。26 个外面逐面卡尺全部 = 0.5，直边和圆角同一个数；该壳体积为 253.3638779189811。'
    }
  ]
  const trViewer = HollowViewer.createViewer(document.getElementById('view-tr'),
    variants[0].shell, { color: variants[0].color })
  bindPanel('panel-tr', trViewer)

  const thicknessTable = (s) => `
    <table class="thick">
      <thead><tr><th>面族</th><th>面数</th><th>卡尺法向厚度（最小 ~ 最大）</th><th>同族内是否均匀</th></tr></thead>
      <tbody>
        <tr><td>直平面</td><td>${s.flat.count}</td><td>${fixed(s.flat.min)} ~ ${fixed(s.flat.max)}</td>
          <td class="ok">同族均匀</td></tr>
        <tr><td>45° 斜棱面</td><td>${s.chamfer.count}</td><td>${fixed(s.chamfer.min)} ~ ${fixed(s.chamfer.max)}</td>
          <td class="ok">同族均匀</td></tr>
        <tr><td>三向角顶面</td><td>${s.corner.count}</td><td>${fixed(s.corner.min)} ~ ${fixed(s.corner.max)}</td>
          <td class="ok">同族均匀</td></tr>
      </tbody>
    </table>
    <p class="subline">三族之间厚度${s.allUniform ? '相同，整面等厚。' : '不同，整面不等厚（看上方全壳厚度区间）。'}</p>`

  const renderTr = (id) => {
    const v = variants.find((x) => x.id === id)
    trViewer.setModel(v.shell, v.color)
    const s = HollowLab.summarizeThickness(data.roundedSolid, v.inner)
    document.querySelectorAll('#tr-tabs button').forEach((b) =>
      b.classList.toggle('active', b.dataset.variant === id))
    document.getElementById('meta-tr').innerHTML =
      metricRow('体积', v.shell.volume, HollowLab.meshVolume(v.shell)) +
      `<div class="metric"><span class="metric-label">面数</span><span class="metric-value">${v.shell.faces}（外 26 + 内 26）</span></div>` +
      `<div class="metric"><span class="metric-label">外面范围</span><span class="metric-value small">${boundsText(v.shell.bounds)}</span></div>` +
      `<div class="metric"><span class="metric-label">全壳厚度区间</span>
        <span class="metric-value ${s.allUniform ? 'ok' : 'bad'}">${fixed(s.overallMin)} ~ ${fixed(s.overallMax)}</span>
        <span class="metric-check">26 个外面逐面测量</span></div>` +
      thicknessTable(s) +
      `<p class="note ${s.allUniform ? 'ok' : 'bad'}">${v.note}</p>`
  }
  document.querySelectorAll('#tr-tabs button').forEach((b) =>
    b.addEventListener('click', () => renderTr(b.dataset.variant)))
  renderTr('fixed')
})()
