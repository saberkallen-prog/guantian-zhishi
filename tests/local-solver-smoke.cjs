// Requires `python tools/setup-tetra3.py`; uses upstream sample images, never user photos.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {createServer}=require('../preview.cjs');
const root=path.resolve(__dirname,'..');
const python=path.join(root,'.local/tetra3-venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
const convert=`from PIL import Image
import numpy as np,sys,io
a=np.asarray(Image.open(sys.argv[1]))
if a.dtype != np.uint8: a=np.clip(a.astype(float)/a.max()*255,0,255).astype('uint8')
out=io.BytesIO();Image.fromarray(a).save(out,format='JPEG',quality=95);sys.stdout.buffer.write(out.getvalue())`;
const server=createServer({fetchImpl:()=>{throw Error('must not contact online service');}});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${server.address().port}/api/local-solver`;
  try{
    const config=await fetch(base+'/config').then(r=>r.json());assert.equal(config.available,true);assert.equal(config.database.star_catalog,'hip_main');
    const dir=path.join(root,'.local/tetra3-source/examples/data');
    for(const name of fs.readdirSync(dir).filter(x=>x.endsWith('.tiff'))){
      const bytes=execFileSync(python,['-c',convert,path.join(dir,name)],{windowsHide:true,maxBuffer:12*1024*1024});
      const res=await fetch(base+'/solve',{method:'POST',body:bytes});assert.equal(res.status,200);
      const data=await res.json();assert.equal(data.status,'success');
      const result=data.result;assert.ok(result.diagnostics.Matches>=6);assert.ok(result.calibration.ra>=0&&result.calibration.ra<360);assert.equal(result.matches.catalogIds.length,result.diagnostics.Matches);
      assert.equal(result.association.status,'not_started');console.log(name,JSON.stringify({matches:result.diagnostics.Matches,ra:result.calibration.ra,dec:result.calibration.dec,fov:result.calibration.horizontalFov}));
    }
    const blank=execFileSync(python,['-c',"from PIL import Image;import sys;Image.new('L',(512,512)).save(sys.stdout.buffer,format='PNG')"],{windowsHide:true});
    const d=await fetch(base+'/solve',{method:'POST',body:blank}).then(r=>r.json());assert.equal(d.status,'failure');assert.equal(d.result,null);
    console.log('Real Python + local HTTP: two JPEG samples solved; blank image correctly rejected.');
  }finally{server.close();server.closeAllConnections();}
})().catch(e=>{console.error(e);process.exitCode=1;});
