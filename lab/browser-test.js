const puppeteer = require('puppeteer')
const http = require('http')
const fs = require('fs')
const path = require('path')

const libDirs = require('child_process')
  .execSync('find /tmp/chromelibs/root -name "*.so*" -printf "%h\\n" | sort -u | tr "\\n" ":"')
  .toString()
const home = '/tmp/fakehome'
fs.mkdirSync(path.join(home, '.fonts'), { recursive: true })
for (const f of fs.readdirSync('/tmp/cjkfont/root/usr/share/fonts/opentype/noto')) {
  const dest = path.join(home, '.fonts', f)
  if (!fs.existsSync(dest)) {
    fs.symlinkSync(
      path.join('/tmp/cjkfont/root/usr/share/fonts/opentype/noto', f),
      dest)
  }
}

const root = path.join(__dirname, 'web')
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css'
}
const server = http.createServer((req, res) => {
  const file = path.join(root, req.url === '/' ? 'index.html' : req.url.split('?')[0])
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end('not found'); return }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' })
    res.end(buf)
  })
})

;(async () => {
  await new Promise((r) => server.listen(8765, r))
  const browser = await puppeteer.launch({
    headless: 'new',
    env: { ...process.env, LD_LIBRARY_PATH: libDirs, HOME: home },
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--use-gl=swiftshader',
      '--enable-webgl',
      '--font-render-hinting=none'
    ]
  })
  const page = await browser.newPage()
  await page.setViewport({ width: 1500, height: 2200, deviceScaleFactor: 1 })
  const errors = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message))
  page.on('requestfailed', (r) => errors.push('REQFAIL: ' + r.url() + ' ' + (r.failure()?.errorText || '')))
  await page.goto('http://localhost:8765/', { waitUntil: 'load', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 1500))

  const checks = await page.evaluate(() => {
    const canvases = [...document.querySelectorAll('canvas')].map((c) => ({ w: c.width, h: c.height }))
    const text = document.body.innerText
    const has = (s) => text.includes(s)
    return {
      canvases,
      volumes: {
        v512: has('512.0000000000001'),
        v488: has('487.9999999999997'),
        v281: has('280.9999999999999'),
        v737: has('737.3333333333334'),
        v800: has('800.0000000000001'),
        v1000: has('999.9999999999999'),
        v8: has('7.999999999999999')
      },
      faces: { f6: has('面数 <b>6</b>') || text.includes('面数 6'), f26: has('26'), f12: has('12') },
      bounds: {
        x: has('x -10 → 10'),
        y: has('y -5 → 5'),
        z: has('z -2 → 2'),
        cube: has('-5 → 5'),
        small: has('-1 → 1')
      },
      tabs: [...document.querySelectorAll('#tr-tabs button')].map((b) => b.textContent.trim()),
      activeTab: document.querySelector('#tr-tabs button.active')?.textContent.trim()
    }
  })
  console.log(JSON.stringify(checks, null, 1))

  await page.screenshot({ path: path.join(__dirname, 'shot-default.png') })

  // switch to uniform tab and screenshot
  await page.click('#tr-tabs button[data-variant="uniform"]')
  await new Promise((r) => setTimeout(r, 600))
  const uniform = await page.evaluate(() => ({
    active: document.querySelector('#tr-tabs button.active')?.textContent.trim(),
    ok: document.body.innerText.includes('0.500000 ~ 0.500000'),
    note: document.querySelector('#meta-tr .note')?.textContent.slice(0, 60)
  }))
  console.log('uniform tab:', JSON.stringify(uniform))
  await page.screenshot({ path: path.join(__dirname, 'shot-uniform.png') })

  // variant 2: primitive radius 0.5 -> thin corners (0.3536 / 0.2887), volume 239.1666...
  await page.click('#tr-tabs button[data-variant="primitive"]')
  await new Promise((r) => setTimeout(r, 400))
  const primitive = await page.evaluate(() => ({
    active: document.querySelector('#tr-tabs button.active')?.textContent.trim(),
    volumeOk: document.body.innerText.includes('239.16666666666657'),
    thinChamfer: document.body.innerText.includes('0.353553 ~ 0.353553'),
    thinCorner: document.body.innerText.includes('0.288675 ~ 0.288675')
  }))
  console.log('primitive tab:', JSON.stringify(primitive))

  // opacity and bounds toggles on the straight hollow panel
  const toggleChecks = await page.evaluate(async () => {
    const panel = document.getElementById('panel-tl')
    const opacityBtn = panel.querySelector('[data-action="opacity"]')
    const boundsBtn = panel.querySelector('[data-action="bounds"]')
    opacityBtn.click()
    boundsBtn.click()
    await new Promise((r) => setTimeout(r, 100))
    const mesh = window.__viewers['panel-tl']
    return {
      opacityLabel: opacityBtn.textContent,
      boundsLabel: boundsBtn.textContent,
      boundsHidden: boundsBtn.dataset.on === '0'
    }
  })
  console.log('toggles:', JSON.stringify(toggleChecks))

  // rotate one panel via simulated drag on its canvas
  const canvas = await page.$('#view-tl canvas')
  const box = await canvas.boundingBox()
  await page.mouse.move(box.x + 100, box.y + 100)
  await page.mouse.down()
  await page.mouse.move(box.x + 180, box.y + 140, { steps: 8 })
  await page.mouse.up()
  await new Promise((r) => setTimeout(r, 400))
  await page.screenshot({ path: path.join(__dirname, 'shot-rotated.png') })

  console.log('console errors:', errors.length ? errors : 'none')
  await browser.close()
  server.close()
})().catch((e) => { console.error(e); process.exit(1) })
