const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { networkInterfaces } = require('node:os');
const { randomBytes } = require('node:crypto');
const { handleTermGuide, handleGuideSettings } = require('./server/term-guide.cjs');
const { handleSkyGuide } = require('./server/sky-guide.cjs');
const { createAstrometry } = require('./server/astrometry.cjs');
const { createLocalSolver } = require('./server/local-solver.cjs');
const { createSkySolver } = require('./server/skysolver.cjs');
const { restartWithProxy } = require('./server/preview-network.cjs');
const root = path.join(__dirname, 'dist');
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.svg':'image/svg+xml', '.ttf':'font/ttf', '.wasm':'application/wasm', '.json':'application/json; charset=utf-8', '.md':'text/plain; charset=utf-8', '.txt':'text/plain; charset=utf-8', '.zip':'application/zip' };

function createServer(options = {}, share, shared = false) {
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
      await handleTermGuide(req, res, shared ? share : undefined);
      return;
    }
    if (!shared && pathname === '/api/guide-settings') {
      await handleGuideSettings(req, res, share);
      return;
    }
    if (shared && pathname.startsWith('/api/')) {
      res.writeHead(404).end('Not found');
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
  const args = process.argv.slice(2);
  const portOption = args.find(arg => arg.startsWith('--port='));
  const port = portOption ? Number(portOption.slice('--port='.length)) : Number(process.env.PORT || 4191);
  const shareAddress = args.find(arg => arg.startsWith('--share='))?.slice('--share='.length);
  let share;
  if (shareAddress !== undefined) {
    const interfaces = Object.values(networkInterfaces()).flat();
    const privateAddress = /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(shareAddress);
    if (!privateAddress || !interfaces.some(info => !info.internal && info.family === 'IPv4' && info.address === shareAddress)) {
      throw new Error('--share 需要本机局域网网卡的 IPv4 地址。');
    }
    share = { address: shareAddress, token: randomBytes(18).toString('hex') };
  }
  const server = createServer({}, share);
  server.listen(port, '127.0.0.1', () => {
    const activePort = server.address().port;
    console.log(`Local: http://127.0.0.1:${activePort}`);
    if (!share) return;
    const sharedServer = createServer({}, share, true);
    sharedServer.on('error', error => console.error('局域网共享启动失败：' + error.code));
    sharedServer.listen(activePort, share.address, () => {
      share.port = activePort;
      console.log(`LAN: http://${share.address}:${activePort} （在本机共用设置中复制链接）`);
    });
  });
}
