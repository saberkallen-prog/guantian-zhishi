/* Positional cross-match, not a claim of a Gaia/HIP catalogue identity cross-reference. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory;else root.PhotoChineseModel=factory;})(typeof window==='undefined'?globalThis:window,function(catalogue,index){
  'use strict';
  const rad=Math.PI/180,arcsec=180/Math.PI*3600;
  const stars=index.stars.map(([hip,ra,dec])=>({hip,ra,dec,v:vector(ra,dec)}));
  const groups=new Map(catalogue.asterisms.map(g=>[g.id,g]));
  const symbols=[['东方青龙','角亢氐房心尾箕'],['北方玄武','斗牛女虚危室壁'],['西方白虎','奎娄胃昴毕觜参'],['南方朱雀','井鬼柳星张翼轸']];
  function vector(ra,dec){return [Math.cos(dec*rad)*Math.cos(ra*rad),Math.cos(dec*rad)*Math.sin(ra*rad),Math.sin(dec*rad)];}
  function separation(a,b){const cross=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];return Math.atan2(Math.hypot(...cross),a[0]*b[0]+a[1]*b[1]+a[2]*b[2])*arcsec;}
  function hierarchy(g){
    const symbol=symbols.find(([,s])=>[...s].some(n=>g.name===n+'宿'));
    return {symbol:symbol?.[0]||null,mansion:symbol?g.name:null,enclosure:g.name==='北斗'?'紫微垣':null,asterism:symbol?g.name.slice(0,-1):g.name};
  }
  function associate(result){
    const positional=result.provider==='skysolver';
    const width=result.image?.width,height=result.image?.height;
    if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('结果缺少图像尺寸，无法关联像素位置。');
    if(!positional&&!(result.provider==='tetra3'&&result.matches?.catalog==='hip_main'))throw Error('当前结果尚无可用于中文匹配的星点或HIP编号。');
    const input=positional?(result.matches?.stars||[]):(result.matches?.catalogIds||[]).map((hip,i)=>{const p=result.matches.centroidsYX?.[i],s=result.matches.starsRaDecMagnitude?.[i];return [p?.[1]-.5,p?.[0]-.5,s?.[0],s?.[1],s?.[2],hip];});
    if(!Array.isArray(input)||input.length>20000)throw Error('匹配点格式不正确或数量过多。');
    const matches=[],ambiguous=[];let unmatched=0,invalid=0;
    for(let i=0;i<input.length;i++){
      if(!Array.isArray(input[i])){invalid++;continue;}
      const [x,y,ra,dec,,hip]=input[i];
      if(![x,y,ra,dec].every(Number.isFinite)||x<-.5||y<-.5||x>width-.5||y>height-.5||ra<0||ra>=360||dec< -90||dec>90){invalid++;continue;}
      const base={inputIndex:i,x,y,ra,dec};let picked,distance=null;
      if(positional){
        const v=vector(ra,dec);let first=null,second=null;
        // Compete against all indexed HIP stars, not only ones with Chinese names.
        for(const s of stars){const dot=v[0]*s.v[0]+v[1]*s.v[1]+v[2]*s.v[2];if(dot<Math.cos(120/3600*rad))continue;const d=separation(v,s.v);if(!first||d<first.d){second=first;first={s,d};}else if(!second||d<second.d)second={s,d};}
        if(!first||first.d>30){unmatched++;continue;}
        if(second&&second.d<=Math.max(30,first.d*3)){ambiguous.push({...base,reason:'nearby_competitors',candidates:[first,second].map(c=>({hip:c.s.hip,separationArcsec:c.d}))});continue;}
        picked=first.s.hip;distance=first.d;
      }else{if(!Number.isSafeInteger(hip)||hip<=0){invalid++;continue;}picked=hip;}
      const entry=catalogue.objects['HIP '+picked];
      matches.push({...base,hip:picked,id:'HIP '+picked,separationArcsec:distance,method:positional?'positional':'catalogue_id',
        label:entry?.displayName||entry?.names?.[0]||'HIP '+picked,hasChineseEntry:!!entry,
        groupIds:entry?[...new Set([...(entry.groups||[]),...(entry.nameGroups||[])])]:[]});
    }
    // Two observed points claiming one HIP are not automatically resolved by choosing one.
    const counts=new Map();for(const m of matches)counts.set(m.hip,(counts.get(m.hip)||0)+1);
    const accepted=matches.filter(m=>{if(counts.get(m.hip)>1){ambiguous.push({...m,reason:'duplicate_hip'});return false;}return true;});
    let projector=globalThis.PhotoProjection?.create(result.solution),projectionNote='';
    if(projector){
      const residuals=input.filter(p=>Array.isArray(p)&&p.slice(0,4).every(Number.isFinite)).slice(0,300).map(([x,y,ra,dec])=>{const p=projector.project(ra,dec);return p?Math.hypot(p.x-x,p.y-y):Infinity;});
      const rms=Math.sqrt(residuals.reduce((n,d)=>n+d*d,0)/residuals.length);
      const reported=Number(result.diagnostics?.rms_px);
      if(residuals.length<3||!Number.isFinite(rms)||rms>Math.max(3,Number.isFinite(reported)?reported*4:3)){projector=null;projectionNote='坐标模型与已有匹配点未通过一致性检查，暂仅标注匹配点。';}
    }else projectionNote=result.solution?.projection?'此全景或鱼眼模型暂仅显示已匹配点，连线只表示星官成员之间的关系。':'当前结果仅显示已有匹配点。';
    const byId=new Map(accepted.map(m=>[m.id,m])),predicted=[];
    if(projector)for(const s of stars){
      const id='HIP '+s.hip,entry=catalogue.objects[id];if(!entry||byId.has(id)||ambiguous.some(a=>a.hip===s.hip||a.candidates?.some(c=>c.hip===s.hip)))continue;
      const p=projector.project(s.ra,s.dec);if(!p||p.x<-.5||p.y<-.5||p.x>width-.5||p.y>height-.5)continue;
      const m={id,hip:s.hip,ra:s.ra,dec:s.dec,x:p.x,y:p.y,method:'projected',label:entry.displayName||entry.names?.[0]||id,hasChineseEntry:true,groupIds:[...new Set([...(entry.groups||[]),...(entry.nameGroups||[])])]};predicted.push(m);byId.set(id,m);
    }
    const drawn=[...accepted,...predicted];
    const asterisms=[];
    for(const g of groups.values()){
      const related=drawn.filter(m=>m.groupIds.includes(g.id));if(!related.length)continue;
      const members=g.members.filter(id=>byId.has(id)&&byId.get(id).method!=='projected');
      const segments=(g.runtimeLines||[]).filter(([a,b])=>byId.has('HIP '+a)&&byId.has('HIP '+b));
      const paths=segments.filter(([a,b])=>a!==b).map(([a,b])=>{
        const sa=byId.get('HIP '+a),sb=byId.get('HIP '+b);
        let points=projector?globalThis.PhotoProjection.arc(projector,sa,sb):[{x:sa.x,y:sa.y},{x:sb.x,y:sb.y}];
        if(points.length){points[0]={x:sa.x,y:sa.y};points[points.length-1]={x:sb.x,y:sb.y};}
        return {a:'HIP '+a,b:'HIP '+b,projected:sa.method==='projected'||sb.method==='projected',points};
      });
      asterisms.push({id:g.id,name:g.name,hierarchy:hierarchy(g),kind:g.kind,relatedIds:related.map(m=>m.id),matchedMemberIds:members,
        totalMembers:g.members.length,complete:g.members.length>0&&members.length===g.members.length,segments,paths});
    }
    return {schemaVersion:1,status:'matched',validation:'pending',method:positional?'angular_position':'HIP_catalogue_id',
      note:positional?'本地坐标匹配候选，尚未经本轮测试或逐星人工核对；不是官方Gaia–HIP交叉编号。':'按解算器返回的HIP编号连接中文目录；尚未经本轮测试。',
      thresholdArcsec:positional?30:null,indexSource:index.source,indexStats:index.stats,image:{width,height},
      projection:{available:!!projector,kind:projector?.kind||null,note:projectionNote},
      stats:{input:input.length,accepted:accepted.length,chinese:accepted.filter(m=>m.hasChineseEntry).length,projected:predicted.length,ambiguous:ambiguous.length,unmatched,invalid},
      stars:drawn,ambiguous,asterisms};
  }
  return {associate};
});
