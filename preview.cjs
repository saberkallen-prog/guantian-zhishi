const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {createAstrometry}=require('./server/astrometry.cjs');
const root = path.join(__dirname, 'dist');
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.webp':'image/webp', '.svg':'image/svg+xml', '.wasm':'application/wasm', '.json':'application/json; charset=utf-8', '.md':'text/plain; charset=utf-8', '.txt':'text/plain; charset=utf-8', '.zip':'application/zip' };
function createServer(options={}){
const api=createAstrometry({root:__dirname,...options});
const local=require('./server/local-solver.cjs').createLocalSolver({root:__dirname,...options});
const skySolver=require('./server/skysolver.cjs').createSkySolver(options);
return http.createServer(async (req,res) => {
  let url,pathname;
  try{url=new URL(req.url,'http://localhost');pathname=decodeURIComponent(url.pathname);}catch{res.writeHead(400);res.end('Bad request');return;}
  if(await api(req,res,url))return;
  if(await local(req,res,url))return;
  if(await skySolver(req,res,url))return;
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
  const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root + path.sep)) {res.writeHead(403);res.end();return;}
  fs.readFile(file,(error,data) => {
    if(error){res.writeHead(404);res.end('Not found');return;}
    res.writeHead(200,{'Content-Type':types[path.extname(file)] || 'application/octet-stream','Cache-Control':'no-store'});res.end(data);
  });
});
}
module.exports={createServer};
if(require.main===module&&!require('./server/preview-network.cjs').restartWithProxy(__filename)){const port=Number(process.env.PORT||4173);createServer().listen(port,'127.0.0.1',() => console.log(`Local: http://127.0.0.1:${port}`));}
