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
    if(url.endsWith('/info/'))return response({status:'success',calibration:{ra:240,dec:-20,pixscale:70,radius:20,orientation:30},objects_in_field:['HIP 78401'],machine_tags:[]});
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
  const config=await fetch(c.base+'/api/astrometry/config').then(r=>r.json());
  assert.equal(config.configured,false);assert.equal(config.provider,'https://nova.astrometry.net');assert.ok(['direct','environment-proxy'].includes(config.networkMode));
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

test('Nova None timestamp and preprocessing completion never fail queued jobs',async t=>{
  const snapshots=[
    {jobs:[],processing_finished:'None'},
    {jobs:[null],processing_finished:'2026-12-07 15:18:00'},
    {jobs:[456,null],processing_finished:'2026-12-07 15:18:00'},
    {jobs:[789],job_calibrations:[[789,12]],processing_finished:'2026-12-07 15:18:00'}
  ];let calls=0;
  const c=await fixture(t,async(url,opt)=>{
    assert.equal(opt.method,'GET');calls++;
    if(url.endsWith('/submissions/123'))return response(snapshots.shift());
    if(url.endsWith('/jobs/456/info/'))return response({status:'failure'});
    if(url.endsWith('/jobs/789/info/'))return response({status:'success',calibration:{ra:240,dec:-20}});
    throw Error('unexpected endpoint');
  },'');
  const get=()=>fetch(c.base+'/api/astrometry/submissions/123').then(r=>r.json());
  const initial=await get();assert.equal(initial.status,'queued');
  assert.equal((await get()).id,initial.id);assert.equal(calls,1);
  c.next();assert.equal((await get()).status,'queued');
  c.next();assert.equal((await get()).status,'solving');
  c.next();const solved=await get();assert.equal(solved.status,'success');assert.equal(solved.jobId,789);
});

test('existing submission can be restored without upload and failed state can be rechecked',async t=>{
  let solved=false;
  const c=await fixture(t,async(url,opt)=>{
    assert.equal(opt.method,'GET');
    if(url.endsWith('/submissions/16664673'))return response({jobs:[17500473]});
    if(url.endsWith('/info/'))return response({status:solved?'success':'failure',calibration:{ra:10,dec:40}});
    throw Error('must not upload or log in');
  },'');
  const get=()=>fetch(c.base+'/api/astrometry/submissions/16664673').then(r=>r.json());
  assert.equal((await get()).status,'failure');solved=true;c.next();
  const result=await get();assert.equal(result.status,'success');assert.equal(result.message,'');
  assert.equal((await fetch(c.base+'/api/astrometry/submissions/99999999999999999999')).status,400);
});

test('read-only network failures retry, and status is read from info in two successful requests',async t=>{
  let attempts=0;const paths=[];
  const c=await fixture(t,async(url,opt)=>{
    assert.equal(opt.method,'GET');paths.push(url);attempts++;
    if(attempts===1)throw Error('temporary connection timeout');
    if(url.endsWith('/submissions/123'))return response({jobs:[456]});
    if(url.endsWith('/jobs/456/info/'))return response({status:'success',calibration:{ra:10,dec:40}});
    throw Error('unexpected redundant request');
  });
  const result=await fetch(c.base+'/api/astrometry/submissions/123').then(r=>r.json());
  assert.equal(result.status,'success');assert.equal(attempts,3);assert.equal(paths[0],paths[1]);
});

test('persistent network errors return an error without inventing a solve failure or resubmitting',async t=>{
  let calls=0;const c=await fixture(t,async()=>{calls++;throw Error('private details');});
  const r=await fetch(c.base+'/api/astrometry/submissions/123');assert.equal(r.status,502);assert.equal(calls,2);
  const data=await r.json();assert.equal(data.status,undefined);assert.ok(!JSON.stringify(data).includes('private details'));
  calls=0;assert.equal((await c.upload()).status,502);assert.equal(calls,1);
});

test('proxy selection respects explicit configuration and supports Windows HTTPS settings',()=>{
  const {selectProxy}=require('../server/preview-network.cjs');
  assert.equal(selectProxy({},'127.0.0.1:7897'),'http://127.0.0.1:7897/');
  assert.equal(selectProxy({},'http=127.0.0.1:1;https=127.0.0.1:2'),'http://127.0.0.1:2/');
  assert.equal(selectProxy({HTTPS_PROXY:'http://localhost:3'},'localhost:4'),'http://localhost:3/');
  assert.equal(selectProxy({ASTROMETRY_PROXY:'direct'},'localhost:4'),'');
  assert.equal(selectProxy({ASTROMETRY_PROXY:'socks5://localhost:5'}),'');
});

test('explicit direct clears inherited proxy flags and variables without changing parent environment',()=>{
  const {directLaunch}=require('../server/preview-network.cjs');
  const env={ASTROMETRY_PROXY:'direct',NODE_USE_ENV_PROXY:'1',HTTPS_PROXY:'http://localhost:1234',http_proxy:'http://localhost:1234',ALL_PROXY:'socks5://localhost:1',NODE_OPTIONS:'--trace-warnings --use-env-proxy',KEEP:'yes'};
  const clean=directLaunch(env,['--use-env-proxy','--trace-warnings']);
  assert.equal(clean.env.NODE_USE_ENV_PROXY,'0');assert.equal(clean.env.NO_PROXY,'*');assert.equal(clean.env.HTTPS_PROXY,undefined);assert.equal(clean.env.ALL_PROXY,undefined);
  assert.equal(clean.env.NODE_OPTIONS,'--trace-warnings');assert.equal(clean.env.KEEP,'yes');assert.deepEqual(clean.args,['--trace-warnings']);assert.equal(env.NODE_USE_ENV_PROXY,'1');
});

test('login failures mean no image was sent; upload connection failure is explicitly uncertain',async t=>{
  let loginFails=true,uploadCalls=0;
  const c=await fixture(t,async url=>{
    if(url.endsWith('/login')){if(loginFails)throw Error('network');return response({status:'success',session:'s'});}
    uploadCalls++;throw Error('network');
  });
  let result=await c.upload().then(r=>r.json());assert.equal(result.stage,'login');assert.equal(uploadCalls,0);
  loginFails=false;result=await c.upload().then(r=>r.json());assert.equal(result.stage,'upload');assert.equal(uploadCalls,1);
});
