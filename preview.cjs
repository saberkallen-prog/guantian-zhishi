const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { networkInterfaces } = require('node:os');
const { randomBytes } = require('node:crypto');
const { handleTermGuide, handleGuideSettings } = require('./server/term-guide.cjs');
const args = process.argv.slice(2);
const shareAddress = args.find(arg => arg.startsWith('--share='))?.slice('--share='.length);
const portOption = args.find(arg => arg.startsWith('--port='));
const port = portOption ? Number(portOption.slice('--port='.length)) : 4173;
let share;
if (shareAddress !== undefined) {
  const interfaces = Object.values(networkInterfaces()).flat();
  const privateAddress = /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(shareAddress);
  if (!privateAddress || !interfaces.some(info => !info.internal && info.family === 'IPv4' && info.address === shareAddress)) {
    throw new Error('--share 需要本机局域网网卡的 IPv4 地址。');
  }
  share = { address: shareAddress, token: randomBytes(18).toString('hex') };
}
const root = path.join(__dirname, 'dist');
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.webp':'image/webp', '.svg':'image/svg+xml', '.wasm':'application/wasm', '.json':'application/json; charset=utf-8', '.md':'text/plain; charset=utf-8', '.txt':'text/plain; charset=utf-8', '.zip':'application/zip' };

function serve(req, res, shared) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }
  if (pathname === '/api/term-guide') {
    void handleTermGuide(req, res, shared ? share : undefined);
    return;
  }
  if (pathname === '/api/guide-settings') {
    void handleGuideSettings(req, res, share);
    return;
  }
  const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root + path.sep)) {res.writeHead(403);res.end();return;}
  fs.readFile(file,(error,data) => {
    if(error){res.writeHead(404);res.end('Not found');return;}
    res.writeHead(200,{'Content-Type':types[path.extname(file)] || 'application/octet-stream','Cache-Control':'no-store'});res.end(data);
  });
}

const server = http.createServer((req, res) => serve(req, res, false));
server.listen(port, '127.0.0.1', () => {
  const activePort = server.address().port;
  console.log('Local: http://127.0.0.1:' + activePort);
  if (!share) return;
  const sharedServer = http.createServer((req, res) => serve(req, res, true));
  sharedServer.on('error', error => console.error('局域网共享启动失败：' + error.code));
  sharedServer.listen(activePort, share.address, () => {
    share.port = activePort;
    console.log(`LAN: http://${share.address}:${activePort} （在本机共用设置中复制链接）`);
  });
});
