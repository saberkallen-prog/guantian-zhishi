const test=require('node:test'),assert=require('node:assert/strict');
const {createServer}=require('../preview.cjs');
const image=Buffer.from([137,80,78,71,13,10,26,10,0]);
async function fixture(t,runWorker){
  const server=createServer({runWorker,keyProvider:()=>'',fetchImpl:()=>{throw Error('Offline mode must not call Nova');}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>new Promise(r=>{server.close(r);server.closeAllConnections();}));
  const base=`http://127.0.0.1:${server.address().port}/api/local-solver`;
  return {base,post:(body=image,headers={})=>fetch(base+'/solve',{method:'POST',body,headers})};
}
test('local solve requires no API key or external-upload consent and preserves original catalogue IDs',async t=>{
  const c=await fixture(t,async(bytes,check)=>check?{available:true,database:{min_fov:10,max_fov:30}}:{status:'success',provider:'tetra3',result:{matches:{catalog:'hip_main',catalogIds:[67301]},association:{status:'not_started'}}});
  assert.equal((await fetch(c.base+'/config').then(r=>r.json())).available,true);
  const r=await c.post();assert.equal(r.status,200);const d=await r.json();assert.equal(d.result.matches.catalog,'hip_main');assert.equal(d.result.association.status,'not_started');
});
test('local solve rejects cross-origin and unsupported image bytes before running Python',async t=>{
  let calls=0;const c=await fixture(t,async()=>{calls++;});
  assert.equal((await c.post(image,{Origin:'https://other.example'})).status,403);
  assert.equal((await c.post('invalid')).status,415);assert.equal(calls,0);
});
test('missing runtime remains unavailable instead of falling back to external upload',async t=>{
  const c=await fixture(t,async()=>{throw Error('runtime missing');});
  assert.equal((await fetch(c.base+'/config').then(r=>r.json())).available,false);
  assert.equal((await c.post()).status,503);
});
test('no local match is an explicit failure, not a fabricated solution',async t=>{
  const c=await fixture(t,async()=>({status:'failure',provider:'tetra3',result:null}));
  const d=await c.post().then(r=>r.json());assert.equal(d.status,'failure');assert.equal(d.result,null);
});
test('local worker accepts only one solve at a time and releases the slot after completion',async t=>{
  let release,entered;const started=new Promise(r=>entered=r);
  const c=await fixture(t,()=>new Promise(r=>{release=r;entered();}));
  const first=c.post();await started;assert.equal((await c.post()).status,429);
  release({status:'failure',provider:'tetra3'});assert.equal((await first).status,200);
});
