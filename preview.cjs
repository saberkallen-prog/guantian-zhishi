const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { handleTermGuide } = require('./server/term-guide.cjs');
const { handleSkyGuide } = require('./server/sky-guide.cjs');
const { createAstrometry } = require('./server/astrometry.cjs');
const { createLocalSolver } = require('./server/local-solver.cjs');
const { createSkySolver } = require('./server/skysolver.cjs');
const { restartWithProxy } = require('./server/preview-network.cjs');
const root = path.join(__dirname, 'dist');
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.webp':'image/webp', '.svg':'image/svg+xml', '.ttf':'font/ttf', '.wasm':'application/wasm', '.json':'application/json; charset=utf-8', '.md':'text/plain; charset=utf-8', '.txt':'text/plain; charset=utf-8', '.zip':'application/zip' };

function createServer(options = {}) {
  const handleAstrometry = createAstrometry({ root: __dirname, ...options });
  const handleLocalSolver = createLocalSolver({ root: __dirname, ...options });
  const handleSkySolver = createSkySolver(options);
  return http.createServer(async (req, res) => {
    let url, pathname;
    try {
      url = new URL(req.url, 'http://localhost');
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400).end('Bad request');
      return;
    }
    if (pathname === '/api/term-guide') {
      await handleTermGuide(req, res);
      return;
    }
    if (pathname === '/api/sky-guide') {
      await handleSkyGuide(req, res);
      return;
    }
    if (await handleAstrometry(req, res, url)) return;
    if (await handleLocalSolver(req, res, url)) return;
    if (await handleSkySolver(req, res, url)) return;
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405).end();
      return;
    }
    const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    fs.readFile(file, (error, data) => {
      if (error) {
        res.writeHead(404).end('Not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': types[path.extname(file)] || 'application/octet-stream',
        'Cache-Control': 'no-store'
      }).end(data);
    });
  });
}

module.exports = { createServer };
if (require.main === module && !restartWithProxy(__filename)) {
  const portOption = process.argv.slice(2).find(arg => arg.startsWith('--port='));
  const port = portOption ? Number(portOption.slice('--port='.length)) : Number(process.env.PORT || 4173);
  const server = createServer();
  server.listen(port, '127.0.0.1', () => console.log(`Local: http://127.0.0.1:${server.address().port}`));
}
