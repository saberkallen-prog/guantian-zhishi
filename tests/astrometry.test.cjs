const test=require('node:test'),assert=require('node:assert/strict');
const {createServer}=require('../preview.cjs');
const image=Buffer.from([137,80,78,71,13,10,26,10,0,0]); // Protocol fixture, not a real photo.
async function fixture(t,fetchImpl,key='secret-test-key'){
  let time=10000;const server=createServer({keyProvider:()=>key,fetchImpl,now:()=>time});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections();}));
  const base=`http://127.0.0.1:${server.address().port}`;
  return {base,next:()=>time+=6000,upload:(headers={})=>fetch(base+'/api/astrometry/upload',{method:'POST',headers:{'Content-Type':'image/png','X-Upload-Consent':'yes',...headers},body:image})};
}
const response=data=>new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}});
test('online protocol: private multipart upload, queued/null jobs, success, reusable result contract',async t=>{
  let queried=0,uploaded=0;
  const ctx=await fixture(t,async(url,opt)=>{
    assert.ok(url.startsWith('https://nova.astrometry.net/api/'));
    if(url.endsWith('/login')){assert.equal(JSON.parse(opt.body.get('request-json')).apikey,'secret-test-key');return response({status:'success',session:'private-session'});}
    if(url.endsWith('/upload')){uploaded++;const params=JSON.parse(opt.body.get('request-json'));assert.equal(params.publicly_visible,'n');assert.equal(params.allow_commercial_use,'n');assert.equal(params.allow_modifications,'n');assert.equal(params.session,'private-session');assert.equal(opt.body.get('file').name,'sky.png');return response({status:'success',subid:123});}
    if(url.endsWith('/submissions/123'))return response(++queried===1?{jobs:[null],processing_finished:null}:{jobs:[456],processing_finished:'done'});
    if(url.endsWith('/jobs/456'))return response({status:'success'});
    if(url.endsWith('/info/'))return response({calibration:{ra:240,dec:-20,pixscale:70,radius:20,orientation:30},objects_in_field:['HIP 78401'],machine_tags:[]});
    throw Error('unexpected endpoint');
  });
  const r=await ctx.upload();assert.equal(r.status,202);const job=await r.json();assert.equal(job.submissionId,123);
  const get=()=>fetch(ctx.base+'/api/astrometry/jobs/'+job.id).then(r=>r.json());
  assert.equal((await get()).status,'queued');ctx.next();const result=await get();assert.equal(result.status,'success');assert.equal(result.result.calibration.ra,240);
  assert.equal(result.result.association.status,'not_started');assert.ok(result.result.links.wcs.endsWith('/456'));
  assert.equal(JSON.stringify(result).includes('secret-test-key'),false);assert.equal(JSON.stringify(result).includes('private-session'),false);assert.equal(uploaded,1);
  assert.equal((await get()).status,'success');
});
test('no key and no consent fail without sending data',async t=>{
  let calls=0;const c=await fixture(t,async()=>{calls++;},'');
  assert.equal((await c.upload()).status,503);assert.equal((await c.upload({'X-Upload-Consent':'no'})).status,400);assert.equal(calls,0);
  assert.deepEqual(await fetch(c.base+'/api/astrometry/config').then(r=>r.json()),{configured:false,mode:'online',provider:'https://nova.astrometry.net'});
});
test('reject cross-origin requests and unsupported image payloads',async t=>{
  let calls=0;const c=await fixture(t,async()=>{calls++;});
  assert.equal((await c.upload({Origin:'https://unrelated.example'})).status,403);
  const r=await fetch(c.base+'/api/astrometry/upload',{method:'POST',headers:{'X-Upload-Consent':'yes'},body:'not an image'});assert.equal(r.status,415);assert.equal(calls,0);
});
test('finished submission with failed job becomes explicit failure',async t=>{
  const c=await fixture(t,async url=>response(url.endsWith('/login')?{status:'success',session:'s'}:url.endsWith('/upload')?{subid:2}:url.includes('/submissions/')?{jobs:[3],processing_finished:'done'}:{status:'failure'}));
  const j=await c.upload().then(r=>r.json());const result=await fetch(c.base+'/api/astrometry/jobs/'+j.id).then(r=>r.json());assert.equal(result.status,'failure');assert.equal(result.result,null);
});
test('upstream login errors are sanitized and never auto-upload',async t=>{
  let calls=0;const c=await fixture(t,async()=>{calls++;return response({status:'error',errormessage:'secret-test-key'});});
  const r=await c.upload();assert.equal(r.status,502);assert.equal((await r.text()).includes('secret-test-key'),false);assert.equal(calls,1);
});
test('connection failures return an actionable error, not a false success',async t=>{
  const c=await fixture(t,async()=>{throw Error('network secret-test-key');});const r=await c.upload();assert.equal(r.status,502);assert.equal((await r.text()).includes('secret-test-key'),false);
});
test('unknown local job after server restart returns 404',async t=>{
  const c=await fixture(t,async()=>{throw Error('should not contact upstream');});const r=await fetch(c.base+'/api/astrometry/jobs/00000000-0000-0000-0000-000000000000');assert.equal(r.status,404);
});
test('photo page and source assets are available but local credentials are not served',async t=>{
  const c=await fixture(t,async()=>{});assert.equal((await fetch(c.base+'/photo.html')).status,200);assert.equal((await fetch(c.base+'/photo.js')).status,200);assert.equal((await fetch(c.base+'/.local/astrometry.json')).status,404);
});
