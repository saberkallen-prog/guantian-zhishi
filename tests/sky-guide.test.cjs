const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Readable}=require('node:stream');
const {EventEmitter}=require('node:events');
const {handleSkyGuide,targetNotes,observationNotes}=require('../server/sky-guide.cjs');
async function ask(body,headers={}){
  const req=Readable.from([Buffer.from(JSON.stringify(body))]);req.method='POST';req.headers={host:'127.0.0.1:4173',origin:'http://127.0.0.1:4173','content-type':'application/json',...headers};
  const res=new EventEmitter();res.writeHead=s=>{res.status=s;};res.end=s=>{res.data=JSON.parse(s);};await handleSkyGuide(req,res);return res;
}
test('Tianji context is derived from the local catalogue, with Beidou distinct from Dou mansion',()=>{
  const n=targetNotes({kind:'star',id:'HIP 58001'});
  assert.equal(n.当前目标.名称,'天玑');assert.equal(n.当前目标.编号,'HIP 58001');
  const g=n.关联星官.find(g=>g.名称==='北斗');assert.ok(g);assert.equal(g.所属垣,'紫微垣');assert.equal(g.主体成员数,7);assert.match(g.所属宿,/不属二十八宿/);
  assert.equal(targetNotes({kind:'star',id:'__proto__'}),null);
});
test('invalid dates and arbitrary observer text cannot become authoritative context',()=>{
  assert.throws(()=>observationNotes({city:'hangzhou',date:'2026-02-30',minutes:100}));
  assert.throws(()=>observationNotes({city:'invented',date:'2026-03-20',minutes:100}));
  assert.equal(observationNotes({city:'hangzhou',date:'2026-03-20',minutes:1200}).北京时间,'20:00');
});
test('sky guide uses the project key over the environment and sends selected catalogue facts and history',async t=>{
  t.mock.method(require('node:fs/promises'),'readFile',async()=> 'DEEPSEEK_API_KEY=test-only\n');
  const previous=process.env.DEEPSEEK_API_KEY;process.env.DEEPSEEK_API_KEY='stale-environment-key';
  t.mock.method(global,'fetch',async(url,options)=>{
    assert.equal(url,'https://api.deepseek.com/chat/completions');
    const payload=JSON.parse(options.body);assert.equal(options.headers.Authorization,'Bearer test-only');assert.match(payload.messages[0].content,/天玑/);assert.match(payload.messages[0].content,/紫微垣/);assert.doesNotMatch(payload.messages[0].content,/伪造所属宿/);
    assert.equal(payload.tools,undefined);
    assert.deepEqual(payload.messages.slice(1).map(m=>m.role),['user','assistant','user']);
    assert.equal(payload.messages.at(-1).content,'它属于斗宿吗？');
    return Response.json({choices:[{message:{content:'模拟科普回答'}}]});
  });
  try{
    const r=await ask({target:{kind:'star',id:'HIP 58001',mansion:'伪造所属宿'},question:'它属于斗宿吗？',history:[{question:'介绍它',answer:'上轮模拟回答'}],observation:{city:'hangzhou',date:'2026-03-20',minutes:1200}});
    assert.equal(r.status,200);assert.equal(r.data.answer,'模拟科普回答');assert.equal(global.fetch.mock.callCount(),1);
  }finally{if(previous===undefined)delete process.env.DEEPSEEK_API_KEY;else process.env.DEEPSEEK_API_KEY=previous;}
});
test('web search returns only usable citations and distinguishes an unused tool',async t=>{
  t.mock.method(require('node:fs/promises'),'readFile',async()=> 'DEEPSEEK_API_KEY=test-only\n');
  let useSearch=true;
  t.mock.method(global,'fetch',async(url,options)=>{
    const payload=JSON.parse(options.body);
    assert.deepEqual(payload.tools,[{type:'deepseek_web_search'}]);
    assert.match(payload.messages[0].content,/用户已开启网页搜索/);
    const message={content:'模拟回答'};
    if(useSearch){
      message.annotations=[
        {type:'url_citation',url_citation:{url:'https://example.com/text',title:'模拟古籍资料'}},
        {type:'url_citation',url_citation:{url:'https://example.com/text',title:'重复引用'}},
        {type:'url_citation',url_citation:{url:'javascript:alert(1)',title:'无效链接'}}
      ];
    }
    return Response.json({choices:[{message}]});
  });
  const question={target:{kind:'star',id:'HIP 58001'},question:'查找古籍中的名称记载',webSearch:true};
  const answer=await ask(question);
  assert.equal(answer.status,200);
  assert.deepEqual(answer.data.webSearch,{status:'searched',sources:[{url:'https://example.com/text',title:'模拟古籍资料'}]});
  useSearch=false;
  assert.deepEqual((await ask(question)).data.webSearch,{status:'not_used',sources:[]});
});
test('invalid target, oversized question and cross-origin requests do not call the AI',async t=>{
  t.mock.method(global,'fetch',()=>{throw Error('must not call provider');});
  assert.equal((await ask({target:{kind:'star',id:'HIP nonexistent'},question:'你好'})).status,400);
  assert.equal((await ask({target:{kind:'star',id:'HIP 58001'},question:'字'.repeat(401)})).status,400);
  assert.equal((await ask({target:{kind:'star',id:'HIP 58001'},question:'介绍它'},{origin:'https://example.com'})).status,403);
  assert.equal(global.fetch.mock.callCount(),0);
});
