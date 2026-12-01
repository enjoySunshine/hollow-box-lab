// Tiny static server for the workbench page: npm run serve, then open
// http://localhost:8765/
const http = require('http')
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, 'web')
const port = Number(process.env.PORT) || 8765
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.json': 'application/json'
}

http.createServer((req, res) => {
  const urlPath = req.url.split('?')[0]
  const file = path.join(root, urlPath === '/' ? 'index.html' : urlPath)
  if (!file.startsWith(root)) {
    res.writeHead(403); res.end('forbidden'); return
  }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end('not found'); return }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' })
    res.end(buf)
  })
}).listen(port, () => console.log(`hollow-box-lab serving ${root} at http://localhost:${port}/`))
