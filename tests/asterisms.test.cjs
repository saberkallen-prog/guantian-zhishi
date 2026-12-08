const test=require('node:test'),assert=require('node:assert/strict');
const data=require('../dist/data/chinese-asterisms.json');
const raw=require('../data-sources/chinese/index.json');
const culture=require('../dist/vendor/stellarium/skydata/skycultures/guantian/index.json');
const A=require('../dist/asterism-model.js')(data);
test('information hierarchy separates Fang mansion, Fang asterism and Fang III',()=>{
  const star=data.objects['HIP 78401'];
  const group=A.groupsFor(star).find(g=>g.name==='房宿');
  assert.deepEqual(A.hierarchy(group),{symbol:'东方青龙',mansion:'房宿',enclosure:null,asterism:'房'});
  assert.equal(star.displayName,'房宿三');
  assert.equal(group.name,'房宿','original catalogue name remains unchanged');
  assert.equal(A.hierarchy(A.groupsFor(data.objects['HIP 67301'])[0]).enclosure,'紫微垣');
  assert.equal(A.hierarchy(A.groupsFor(data.objects['HIP 69673'])[0]).mansion,null,'unverified membership must not be guessed');
});
test('Chinese engine labels agree with the information card, including Arcturus and Alkaid',()=>{
  for(const id of ['HIP 69673','HIP 67301','HIP 32349']){
    assert.equal(culture.common_names[id][0].native,data.objects[id].displayName);
  }
  assert.equal(culture.common_names['HIP 69673'][0].native,'大角');
  assert.equal(culture.common_names['HIP 67301'][0].native,'摇光');
  assert.equal(culture.fallback_to_international_names,false);
});
test('28 mansion principal asterisms are distinguished from the 318 total asterisms',()=>{
  const principal=data.asterisms.filter(g=>A.classification(g).includes('主体星官'));
  assert.equal(principal.length,28);
  for(const [symbol] of A.mansions)assert.equal(principal.filter(g=>A.classification(g).startsWith(symbol)).length,7);
  assert.equal(A.groupsFor(data.objects['HIP 69673'])[0].name,'大角');
  assert.equal(A.groupsFor(data.objects['HIP 69673'])[0].members.length,1);
  assert.ok(A.classification(A.groupsFor(data.objects['HIP 69673'])[0]).startsWith('其他星官'));
  assert.ok(A.classification(A.groupsFor(data.objects['HIP 67301'])[0]).startsWith('其他星官'));
});
test('source scope is retained and empty shapes are not counted as complete',()=>{
  assert.equal(data.asterisms.length,raw.constellations.length);
  assert.equal(data.stats.asterisms,318);
  assert.equal(data.stats.completeAsterisms+data.stats.partialAsterisms+data.stats.unmappedAsterisms,318);
  assert.equal(data.stats.drawableAsterisms,culture.constellations.length);
  assert.equal(culture.highlight,undefined);
});
test('Yaoguang resolves by HIP and both spellings to Northern Dipper, not modern Ursa Major',()=>{
  const s=A.objectFor(['Alkaid','HIP 67301']);
  const groups=A.groupsFor(s);
  assert.equal(groups.length,1);assert.equal(groups[0].name,'北斗');assert.equal(groups[0].members.length,7);
  assert.deepEqual(A.highlightIds(s),['CON chinese 039']);
  assert.ok(A.search('瑶光').some(r=>r.id==='HIP 67301'));
  assert.ok(A.search('摇光').some(r=>r.id==='HIP 67301'));
  assert.ok(A.search('Alkaid').some(r=>r.id==='HIP 67301'));
  assert.ok(s.modernNames.includes('* eta UMa'));
});
test('single asterisms use one repeated endpoint; names remain Chinese',()=>{
  const s=A.objects['HIP 32349'];
  const g=A.groupsFor(s).find(g=>g.name==='天狼');
  assert.equal(g.kind,'single');assert.deepEqual(g.runtimeLines,[[32349,32349]]);
  assert.ok(A.objects['HIP 20889'].names.includes('毕宿一'));
  assert.deepEqual(A.highlightIds(null),[]);
  assert.equal(A.objectFor(['Mars']),null);
});
test('all runtime edges are original segments or isolated point markers, with matched HIP endpoints',()=>{
  for(const g of data.asterisms){
    const original=new Set(g.lines.flatMap(line=>line.slice(1).map((b,i)=>`${line[i]},${b}`)));
    for(const [a,b] of g.runtimeLines){
      assert.ok(A.objects[`HIP ${a}`].matched);assert.ok(A.objects[`HIP ${b}`].matched);
      assert.ok(a===b||original.has(`${a},${b}`),`invented edge in ${g.id}`);
    }
    for(const id of g.members)assert.ok(A.objects[id].groups.includes(g.id));
    assert.ok(g.runtimeLines.length<=64,'native engine segment capacity');
  }
});
test('source-only groups, missing stars and nonstellar targets remain distinguishable',()=>{
  assert.equal(data.asterisms.filter(g=>g.kind==='unmapped').length,6);
  assert.equal(A.objects['HIP 71652'].matched,false);
  assert.equal(A.objects['NAME Andromeda Galaxy'].matched,false);
  assert.ok(A.search('仙女').some(e=>e.id==='NAME Andromeda Galaxy')||A.objects['NAME Andromeda Galaxy'].names.length);
  const partial=data.asterisms.find(g=>g.name==='折威');assert.ok(partial.missingMembers.includes('HIP 71652'));
  assert.ok(partial.runtimeLines.length);
});
