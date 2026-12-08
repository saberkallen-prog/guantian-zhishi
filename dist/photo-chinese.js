/* Local Chinese annotations; no external requests. */
(()=>{'use strict';
  const $=s=>document.querySelector(s),NS='http://www.w3.org/2000/svg',options=['visible','all','names','star-names','predicted'];
  let modelPromise=null,result=null,association=null,selectedStar=null,selectedGroup=null,bound=false,generation=0;
  const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
  const svg=(tag,attrs,text)=>{const n=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))n.setAttribute(k,String(v));if(text)n.textContent=text;return n;};
  const checked=id=>$('#chinese-'+id).checked,changed=()=>window.dispatchEvent(new Event('photo-annotation-change'));
  function state(){return {options:Object.fromEntries(options.map(k=>[k,checked(k)])),selectedStar,selectedGroup,search:$('#chinese-search').value};}
  function available(s){return s.method!=='projected'||checked('predicted');}
  function model(){if(!modelPromise)modelPromise=Promise.all(['data/chinese-asterisms.json','data/photo-hip-index.json'].map(async p=>{const r=await fetch(p);if(!r.ok)throw Error('本地星名目录未加载，请通过预览服务打开页面。');return r.json();})).then(([c,i])=>PhotoChineseModel(c,i)).catch(e=>{modelPromise=null;throw e;});return modelPromise;}
  function describe(g){const h=g.hierarchy;return `${h.symbol?h.symbol+'｜':''}${h.enclosure?'所属垣：'+h.enclosure+'｜':''}所属宿：${h.mansion||(h.enclosure?'不适用':'待核对')}｜所属星官：${h.asterism}`;}
  function activeGroups(){if(!association)return [];const star=association.stars.find(s=>s.id===selectedStar);return association.asterisms.filter(g=>g.id===selectedGroup||star?.groupIds.includes(g.id));}
  function select(star,group){selectedStar=star;selectedGroup=group;information();draw();changed();}
  function memberButton(s){const b=node('button',s.label+(s.method==='projected'?' · 推算':''));b.type='button';b.onclick=()=>select(s.id,null);return b;}
  function information(){
    const box=$('#chinese-selected');box.replaceChildren();const star=association?.stars.find(s=>s.id===selectedStar),gs=activeGroups();$('#chinese-focus').disabled=!bound||(!star&&!gs.length);
    if(star){box.append(node('strong',`当前恒星：${star.label}`),node('p',star.id));box.append(node('p',star.method==='projected'?'根据坐标模型推算的位置，尚未在照片中检测确认。':star.method==='positional'?`已对应匹配点；目录坐标差 ${star.separationArcsec.toFixed(2)} 角秒。`:'依据解算器返回的 HIP 编号对应。'));}
    else if(gs.length)box.append(node('strong','星官：'+gs[0].hierarchy.asterism));
    for(const g of gs){box.append(node('p',describe(g)),node('p',`主体成员匹配 ${g.matchedMemberIds.length}/${g.totalMembers} 颗`));const row=node('div');row.className='actions';for(const id of g.relatedIds){const s=association.stars.find(s=>s.id===id);if(s&&available(s))row.append(memberButton(s));}box.append(row);}
  }
  function render(){
    if(!association)return;const s=association.stats;
    $('#chinese-status').textContent=`匹配到 ${s.chinese} 颗中文恒星，${s.projected} 颗可推算位置。${bound?'点击图中星官名称或圆环查看成员。':'选择对应照片并确认关联后，即可叠加标注。'} ${association.projection.note}`;
    $('#chinese-predicted').disabled=!association.projection.available;
    const list=$('#chinese-list'),query=$('#chinese-search').value.trim().toLowerCase();list.replaceChildren();
    for(const g of association.asterisms){
      const members=g.relatedIds.map(id=>association.stars.find(s=>s.id===id)).filter(s=>s&&available(s));if(!members.length)continue;
      if(query&&![g.name,g.hierarchy.asterism,...members.flatMap(s=>[s.label,s.id])].some(s=>s.toLowerCase().includes(query)))continue;
      const card=node('div');card.className='photo-group';const title=node('button',g.hierarchy.asterism);title.type='button';title.className='photo-group-title';title.onclick=()=>{select(null,g.id);focus();};card.append(title,node('span',`主体匹配 ${g.matchedMemberIds.length}/${g.totalMembers}`));
      const details=node('details');details.append(node('summary','查看成员'),node('p',describe(g)));const row=node('div');row.className='actions';for(const s of members)row.append(memberButton(s));details.append(row);card.append(details);list.append(card);
    }
    for(const s of association.stars.filter(s=>s.hasChineseEntry&&!s.groupIds.length&&available(s)&&(!query||[s.label,s.id].some(t=>t.toLowerCase().includes(query)))))list.append(memberButton(s));
    if(!list.children.length)list.append(node('p','当前筛选下没有可显示的星官。可开启推算位置，或检查目录覆盖范围。'));information();draw();
  }
  function button(n,fn,label){n.setAttribute('role','button');n.setAttribute('tabindex','0');n.setAttribute('aria-label',label);n.style.pointerEvents='auto';n.style.cursor='pointer';n.onclick=fn;n.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fn();}};return n;}
  function draw(){
    const layer=$('#chinese-overlay'),visible=!!association&&bound&&checked('visible');
    layer.replaceChildren();
    // SVG does not reflect HTMLElement.hidden. Remove the actual attribute so
    // the shared [hidden]{display:none!important} rule stops hiding the overlay.
    layer.toggleAttribute('hidden',!visible);
    if(!visible)return;
    const {width,height}=association.image;layer.setAttribute('viewBox',`0 0 ${width} ${height}`);layer.setAttribute('preserveAspectRatio','none');
    const unit=width/(layer.getBoundingClientRect().width||width),font=15*unit,byId=new Map(association.stars.filter(available).map(s=>[s.id,s]));
    const chosen=new Set(activeGroups().map(g=>g.id)),hasSelection=chosen.size>0||!!selectedStar;
    const active=association.asterisms.filter(g=>(checked('all')||chosen.has(g.id))&&g.relatedIds.some(id=>byId.has(id))).sort((a,b)=>Number(chosen.has(b.id))-Number(chosen.has(a.id))||b.matchedMemberIds.length-a.matchedMemberIds.length);
    const boxes=[],seen=new Set();
    function label(text,x,y,size,color,action,force=false){
      const tw=size*(text.length+1),th=size*1.35;if(tw>width)return;
      for(const [px,py]of [[x,y-size],[x,y+size*1.8],[x+tw*.55,y],[x-tw*.55,y]]){
        const bx=Math.max(tw/2+unit,Math.min(width-tw/2-unit,px)),by=Math.max(th,Math.min(height-unit,py)),rect=[bx-tw/2,by-th,bx+tw/2,by+size*.25];
        if(!force&&boxes.some(b=>rect[0]<b[2]&&rect[2]>b[0]&&rect[1]<b[3]&&rect[3]>b[1]))continue;
        boxes.push(rect);const n=svg('text',{x:bx,y:by,fill:color,'font-size':size,'text-anchor':'middle','font-family':'Microsoft YaHei, PingFang SC, sans-serif','paint-order':'stroke',stroke:'#071018','stroke-width':3*unit,'stroke-linejoin':'round'},text);if(action)button(n,action,text);layer.append(n);return;
      }
    }
    for(const g of active){const highlight=chosen.has(g.id),opacity=hasSelection&&!highlight ? .25 : .75;
      for(const path of g.paths){if(!byId.has(path.a)||!byId.has(path.b))continue;const key=[path.a,path.b].sort().join('/');if(seen.has(key))continue;seen.add(key);let d='',prev=null;
        for(const p of path.points){if(!p||![p.x,p.y].every(Number.isFinite)){prev=null;continue;}const jump=prev&&Math.hypot(p.x-prev.x,p.y-prev.y)>Math.hypot(width,height);d+=(prev&&!jump?'L':'M')+(p.x+.5)+','+(p.y+.5)+' ';prev=p;}
        if(d)layer.append(svg('path',{d,fill:'none',stroke:highlight?'#ffe2a0':'#85c8cc','stroke-width':highlight?2.3:1.3,'vector-effect':'non-scaling-stroke',opacity,'stroke-dasharray':path.projected?'6 5':'none'}));
      }
    }
    for(const s of byId.values()){if(!s.hasChineseEntry)continue;const selected=s.id===selectedStar,lit=selected||s.groupIds.some(id=>chosen.has(id)),opacity=hasSelection&&!lit ? .3 : 1;
      const marker=svg('circle',{cx:s.x+.5,cy:s.y+.5,r:(selected?6:lit?4.5:3.3)*unit,fill:'#0b182344',stroke:selected?'#ffffff':s.method==='projected'?'#b4bcc8':'#f5ce7e','stroke-width':selected?2:1,'vector-effect':'non-scaling-stroke','stroke-dasharray':s.method==='projected'?'3 3':'none',opacity});marker.append(svg('title',{},s.label+(s.method==='projected'?'（推算位置）':'')));layer.append(button(marker,()=>select(s.id,null),s.label));
    }
    if(checked('names'))for(const g of active){const ss=g.relatedIds.map(id=>byId.get(id)).filter(Boolean);if(!ss.length)continue;const x=ss.reduce((v,s)=>v+s.x+.5,0)/ss.length,y=ss.reduce((v,s)=>v+s.y+.5,0)/ss.length;label(g.hierarchy.asterism,x,y,font*1.2,chosen.has(g.id)?'#ffe2a0':'#abd8df',()=>select(null,g.id),chosen.has(g.id));}
    const labelled=[...byId.values()].filter(s=>s.hasChineseEntry&&(checked('star-names')||s.id===selectedStar||s.groupIds.some(id=>chosen.has(id)))).sort((a,b)=>Number(b.id===selectedStar)-Number(a.id===selectedStar));
    for(const s of labelled)label(s.label,s.x+.5,s.y+.5,font,s.id===selectedStar?'#ffffff':'#f8d997',()=>select(s.id,null),s.id===selectedStar);
  }
  function focus(){if(!bound||!association)return;const gs=activeGroups();let ids=new Set(gs.flatMap(g=>g.relatedIds));if(!ids.size&&selectedStar)ids.add(selectedStar);window.PhotoViewer?.focus(association.stars.filter(s=>ids.has(s.id)&&available(s)));changed();}
  async function match(){const job=result,version=generation;if(!job)return;$('#match-chinese').disabled=true;$('#chinese-status').textContent='正在生成本地中文标注…';try{const m=await model();if(version!==generation)return;association=m.associate(job);job.association=association;render();changed();}catch(e){if(version===generation)$('#chinese-status').textContent='中文标注暂未生成：'+e.message;}finally{if(version===generation)$('#match-chinese').disabled=false;}}
  function reset(next=null,photoBound=false,saved=null){generation++;result=next;association=null;selectedStar=saved?.selectedStar||null;selectedGroup=saved?.selectedGroup||null;bound=photoBound;
    for(const k of options)$('#chinese-'+k).checked=typeof saved?.options?.[k]==='boolean'?saved.options[k]:['visible','all','names'].includes(k);
    $('#chinese-search').value=typeof saved?.search==='string'?saved.search:'';$('#chinese-overlay').replaceChildren();$('#chinese-overlay').setAttribute('hidden','');$('#chinese-list').replaceChildren();$('#chinese-selected').replaceChildren();$('#chinese-status').textContent='';$('#chinese-focus').disabled=true;$('#chinese-predicted').disabled=false;$('#match-chinese').disabled=!['skysolver','tetra3'].includes(result?.provider);if(!$('#match-chinese').disabled)match();
  }
  $('#match-chinese').onclick=match;for(const k of options)$('#chinese-'+k).onchange=()=>{if(k==='predicted'&&selectedStar&&association?.stars.find(s=>s.id===selectedStar)?.method==='projected')selectedStar=null;render();changed();};
  $('#chinese-search').oninput=()=>{render();changed();};$('#chinese-clear').onclick=()=>select(null,null);$('#chinese-focus').onclick=focus;
  window.PhotoChinese={setResult:reset,clear:()=>reset(),state,redraw:draw,setBound(v){bound=v;render();changed();}};
})();
