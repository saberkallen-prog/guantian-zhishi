/* Relationships are catalogue based. Asterisms and modern constellations are not synonyms. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory;else root.AsterismModel=factory;})(typeof window==='undefined'?globalThis:window,function(data){
  'use strict';
  const groups=new Map(data.asterisms.map(g=>[g.id,g]));
  const objects=data.objects;
  const normalize=s=>String(s).trim().toLocaleLowerCase().replace(/\s+/g,' ');
  function objectFor(names){return names.map(n=>objects[n]).find(Boolean)||null;}
  function groupsFor(object){return [...new Set([...(object?.groups||[]),...(object?.nameGroups||[])])].map(id=>groups.get(id)).filter(Boolean);}
  function highlightIds(object){return groupsFor(object).filter(g=>g.runtimeLines.length).map(g=>g.id);}
  const entries=[...data.asterisms.map(g=>({kind:'group',id:g.id,label:g.name,search:normalize([g.name,g.englishName,g.pronunciation,g.id,g.name==='北斗'?'北斗七星':''].join(' '))})),
    ...Object.values(objects).map(s=>({kind:'star',id:s.id,label:s.names.join(' / ')||s.englishNames[0]||s.id,search:normalize([s.id,...s.names,...s.englishNames,...s.modernNames,...(s.aliases||[])].join(' '))}))];
  function search(query,limit=15){const q=normalize(query);if(!q)return [];
    return entries.filter(e=>e.search.includes(q)).sort((a,b)=>(normalize(b.label)===q)-(normalize(a.label)===q)).slice(0,limit);}
  return {groups,objects,objectFor,groupsFor,highlightIds,search};
});
