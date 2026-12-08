/* Relationships are catalogue based. Asterisms and modern constellations are not synonyms. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory;else root.AsterismModel=factory;})(typeof window==='undefined'?globalThis:window,function(data){
  'use strict';
  const groups=new Map(data.asterisms.map(g=>[g.id,g]));
  const objects=data.objects;
  const mansions=[['东方青龙','角亢氐房心尾箕'],['北方玄武','斗牛女虚危室壁'],['西方白虎','奎娄胃昴毕觜参'],['南方朱雀','井鬼柳星张翼轸']];
  // Region membership is explicit: never infer a whole mansion from a nearby star.
  // The 28 names below identify principal asterisms, not the full region boundary.
  function hierarchy(group){
    const item=mansions.find(([,names])=>[...names].some(n=>group.name===n+'宿'));
    if(item)return {symbol:item[0],mansion:group.name,enclosure:null,asterism:group.name.slice(0,-1)};
    if(group.name==='北斗')return {symbol:null,mansion:null,enclosure:'紫微垣',asterism:group.name};
    return {symbol:null,mansion:null,enclosure:null,asterism:group.name};
  }
  function classification(group){const item=mansions.find(([,names])=>[...names].some(n=>group.name===n+'宿'));return item?`${item[0]} · 二十八宿主体星官`:'其他星官（非二十八宿主体）';}
  const normalize=s=>String(s).trim().toLocaleLowerCase().replace(/\s+/g,' ');
  function objectFor(names){return names.map(n=>objects[n]).find(Boolean)||null;}
  function groupsFor(object){return [...new Set([...(object?.groups||[]),...(object?.nameGroups||[])])].map(id=>groups.get(id)).filter(Boolean);}
  function highlightIds(object){return groupsFor(object).filter(g=>g.runtimeLines.length).map(g=>g.id);}
  const entries=[...data.asterisms.map(g=>({kind:'group',id:g.id,label:g.name,search:normalize([g.name,g.englishName,g.pronunciation,g.id,g.name==='北斗'?'北斗七星':''].join(' '))})),
    ...Object.values(objects).map(s=>({kind:'star',id:s.id,label:s.names.join(' / ')||s.englishNames[0]||s.id,search:normalize([s.id,...s.names,...s.englishNames,...s.modernNames,...(s.aliases||[])].join(' '))}))];
  function search(query,limit=15){const q=normalize(query);if(!q)return [];
    return entries.filter(e=>e.search.includes(q)).sort((a,b)=>(normalize(b.label)===q)-(normalize(a.label)===q)).slice(0,limit);}
  return {groups,objects,objectFor,groupsFor,highlightIds,search,classification,mansions,hierarchy};
});
