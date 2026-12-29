/* Local Stellarium integration. The rendering engine and catalogues are vendored. */
(()=>{
  'use strict';
  const $=s=>document.querySelector(s),M=window.SkyModel,params=new URLSearchParams(location.search);
  const data=window.ChineseSkyData,A=window.AsterismModel(data),highlighted=new Map();
  let term=params.has('term')?Number(params.get('term')):3;if(!Number.isInteger(term)||term<0||term>23)term=3;
  if (params.get('region') === 'north') $('#city').value = 'beijing';
  let stel=null,selected=null,playing=false,last=0,simTime=0,ready=false;
  $('#date').value=M.termDate(term);
  const clearSelection=document.createElement('button');clearSelection.textContent='清除选择';clearSelection.disabled=true;clearSelection.addEventListener('click',()=>{stel.core.selection=null;showObject(null);});$('.view-tools').append(clearSelection);
  $('#catalogue-summary').textContent=`已收录 ${data.stats.asterisms} 个星官（${data.stats.singleStarAsterisms} 个单星星官）。${data.stats.completeAsterisms} 个成员全部匹配；其余保留缺项说明。`;
  function highlight(object){
    const ids=new Set(A.highlightIds(object));
    for(const [id,con] of highlighted){if(!ids.has(id)){con.highlighted=false;con.destroy();highlighted.delete(id);}}
    for(const id of ids){if(highlighted.has(id))continue;const con=stel.getObj(id);if(con){con.highlighted=true;highlighted.set(id,con);}}
  }
  function renderGroups(object){
    const container=$('#star-buttons');container.replaceChildren();container.setAttribute('aria-label','当前关联星官的成员');$('#asterism-info').replaceChildren();
    for(const g of A.groupsFor(object)){
      const details=document.createElement('details'),summary=document.createElement('summary');
      details.open=true;
      summary.textContent=`星官：${A.hierarchy(g).asterism} · ${g.members.length} 星${g.kind==='single'?' · 单星标记':''}`;details.append(summary);
      const p=document.createElement('p');p.className='note';
      p.textContent=`${A.classification(g)}。${object.groups.includes(g.id)?'当前恒星是图形成员。':'当前天体通过名称关联（如增星），不是原始连线成员。'}${g.missingMembers.length?` 本地星表缺 ${g.missingMembers.length} 个成员，显示已匹配部分，不跨越缺项补线。`:''}`;details.append(p);
      for(const id of g.members){const s=A.objects[id],b=document.createElement('button');b.className='member-button';b.textContent=`${s.displayName||s.names[0]||id}${s.matched?'':'（未匹配）'}`;b.classList.toggle('selected',object.id===id);b.setAttribute('aria-pressed',String(object.id===id));b.title=[id,...s.modernNames].join(' / ');b.disabled=!s.matched;b.addEventListener('click',()=>focusStar({hip:Number(id.slice(4))}));details.append(b);}
      container.append(details);
    }
  }
  function renderHierarchy(object,group=null){
    const box=$('#object-kind');box.replaceChildren();
    const rows=group?[group]:A.groupsFor(object);
    function row(label,value){const line=document.createElement('span');line.className='hierarchy-row';const key=document.createElement('span');key.className='hierarchy-key';key.textContent=label+'：';line.append(key,document.createTextNode(value));box.append(line);}
    if(!rows.length)row('所属星官','本版本暂无对应资料');
    for(const g of rows){const h=A.hierarchy(g);
      if(h.symbol)row('所属四象',h.symbol);
      if(h.enclosure){row('所属垣',h.enclosure);row('所属宿','不属二十八宿，归入三垣');}
      else row('所属宿',h.mansion||'归属待核对');
      row(object&&!object.groups.includes(g.id)?'命名关联星官':'所属星官',h.asterism);
    }
    if(object)row(object.id.startsWith('HIP ')?'当前恒星':'当前天体',object.displayName||object.names[0]||object.id);
  }
  $('#sky-search').addEventListener('input',()=>{
    const results=$('#search-results');results.replaceChildren();
    const query=$('#sky-search').value,found=A.search(query);
    if(query.trim()&&!found.length){results.textContent='没有找到对应名称或编号。';return;}
    for(const item of found){const b=document.createElement('button');b.textContent=`${item.label} · ${item.kind==='group'?'星官':item.id}`;
      b.addEventListener('click',()=>{if(!ready){$('#search-status').textContent='星表准备中，请稍后再试。';return;}
        const g=item.kind==='group'?A.groups.get(item.id):null;
        const id=g?g.members.find(k=>A.objects[k].matched):item.id;
        if(!id||!A.objects[id]?.matched){
          stel.core.selection=null;selected=null;highlight(null);$('#star-facts').hidden=true;$('#visibility-note').textContent='';
          const entry=A.objects[id];$('#object-name').textContent=item.label;
          renderHierarchy(entry,g);
          $('#object-description').textContent=g?`${g.englishName}。本版本仅有星官名称，未提供可绘制的成员和连线，待补充核对。`:`中国星名：${entry.names.join('、')||entry.englishNames.join('、')}。`;
          $('#modern-names').textContent=entry?`现代标识：${entry.modernNames.join(' / ')}`:'';renderGroups(entry);
          window.SkyGuide?.setTarget(g?{kind:'group',id:g.id}:entry?{kind:'star',id:entry.id}:null);
          $('#search-status').textContent='资料已显示；暂不能在天空定位。';return;
        }
        focusStar({hip:Number(id.slice(4))});$('#search-status').textContent=g?`已定位 ${g.name} 的一个成员；展开下方星官可查看全部成员。`:'';
      });results.append(b);
    }
  });
  function dateValid(){return $('#date').checkValidity()&&Number.isFinite(M.toUTC($('#date').value,$('#time').value));}
  function reflect(){
    const city=M.cities[$('#city').value],minutes=Number($('#time').value),clock=`${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`;
    $('#time-output').value=clock;$('#clock-label').textContent=`${$('#date').value} ${clock} · UTC+8`;
    $('#place-label').textContent=`${city.name} · 北纬${city.lat.toFixed(2)}°`;
    window.updateJourney(term, $('#city').value === 'beijing' ? 'north' : 'south');
    $('#sky-term').textContent = term >= 0 ? FarmModel.getTerm(term).name + '附近' : '自选日期';
    document.querySelectorAll('[data-term]').forEach(b=>b.classList.toggle('selected',Number(b.dataset.term)===term));
  }
  function pause(){playing=false;if(stel)stel.core.time_speed=0;$('#play').textContent='播放时间';$('#play').setAttribute('aria-pressed','false');}
  function applyTime(){if(!dateValid())return;pause();simTime=M.toUTC($('#date').value,$('#time').value);if(stel)stel.observer.utc=stel.date2MJD(simTime);reflect();updateFacts();}
  function resetNorth(){if(!stel)return;stel.core.lock=null;stel.observer.yaw=0;stel.observer.pitch=35*stel.D2R;stel.zoomTo(90*stel.D2R,0);}
  function updateFacts(){
    if(!stel||!selected)return;
    try{
      const v=selected.getInfo('radec'),observed=stel.convertFrame(stel.observer,'ICRF','OBSERVED',v),alt=stel.c2s(observed)[1]*stel.R2D,mag=selected.getInfo('vmag');
      $('#star-alt').textContent=`${alt.toFixed(1)}°`;$('#star-mag').textContent=Number.isFinite(mag)?mag.toFixed(2):'—';
      $('#visibility-note').textContent=alt<0?'当前目标在地平线以下。可改变时刻，或暂时关闭地景观察其位置。':'当前目标在地平线上方；实际肉眼可见度还取决于日光、天气和光污染。';
    }catch{ $('#visibility-note').textContent='目标坐标正在加载。'; }
  }
  function showObject(obj){
    selected=obj;
    if(!obj){window.SkyGuide?.setTarget(null);highlight(null);$('#object-name').textContent='选择一颗星';$('#object-kind').textContent='星官与恒星';$('#object-description').textContent='点击天空中的恒星，或搜索中国星名、星官名及 HIP 编号。';$('#star-facts').hidden=true;renderGroups(null);$('#modern-names').textContent='';$('#visibility-note').textContent='';return;}
    let names=[];try{names=obj.designations();}catch{}
    const known=M.stars.find(s=>names.some(n=>n===`HIP ${s.hip}`));
    const entry=A.objectFor(names),groups=A.groupsFor(entry);highlight(entry);renderGroups(entry);
    window.SkyGuide?.setTarget(entry?{kind:'star',id:entry.id}:null);
    $('#object-name').textContent=known?.name||entry?.displayName||entry?.names[0]||(names[0]||'已选天体').replace(/^NAME /,'');
    renderHierarchy(entry);
    $('#object-description').textContent=entry?`中国星名：${entry.names.join('、')||entry.englishNames.join('、')||'原资料未提供'}。${groups.some(g=>g.kind==='single')?'单星星官以圆环表示。':'展开所属星官可查看成员。'}`:'当前数据版本未收录此天体的中国星官对应关系。';
    $('#modern-names').textContent=`现代标识：${(entry?.modernNames||names).join(' / ')||'暂无'}`;
    $('#star-id').textContent=known?`HIP ${known.hip}`:(names.find(n=>n.startsWith('HIP '))||'—');
    $('#star-facts').hidden=false;updateFacts();
  }
  function focusStar(star){
    if(!stel)return;const obj=stel.getObj(`HIP ${star.hip}`);
    if(!obj){$('#save-status').textContent='星表正在准备，请稍后再试。';return;}
    pause();stel.core.selection=obj;
    // Look at a fixed horizon direction, rather than locking onto a star during playback.
    stel.core.lock=null;stel.lookAt(stel.convertFrame(stel.observer,'ICRF','OBSERVED',obj.getInfo('radec')),matchMedia('(prefers-reduced-motion: reduce)').matches?0:0.7);
    stel.zoomTo(65*stel.D2R,0.5);showObject(obj);
  }
  $('#date').addEventListener('change',()=>{if(!dateValid()){ $('#date').reportValidity();return;}term=-1;applyTime();$('#term-note').textContent='当前为自选日期。所有时刻均按北京时间（UTC+8）显示。';});
  $('#time').addEventListener('input',applyTime);
  $('#city').addEventListener('change',()=>{const c=M.cities[$('#city').value];if(stel){stel.observer.latitude=c.lat*stel.D2R;stel.observer.longitude=c.lon*stel.D2R;}applyTime();});
  const comparisonMinutes = 21 * 60;
  function compareDipper(nextTerm) {
    term = nextTerm;
    if (term >= 0) $('#date').value = M.termDate(term);
    $('#time').value = comparisonMinutes;
    applyTime();
    resetNorth();
    // Keep one horizon frame across seasons, with room for the high summer stars.
    stel.observer.pitch = 44 * stel.D2R;
    stel.zoomTo(105 * stel.D2R, 0);
    const star = stel.getObj('HIP ' + M.stars[3].hip);
    stel.core.selection = star;
    showObject(star);
    $('#compare-note').textContent = '晚上九点，面向北方。部分星星可能在地平线下。';
    $('#term-note').textContent = '四季对比使用 2026 年节气附近的示例日期，固定在北京时间 21:00。';
  }
  $('#compare-dipper').addEventListener('click', () => compareDipper(term));
  document.querySelectorAll('[data-term]').forEach(button => {
    button.addEventListener('click', () => compareDipper(Number(button.dataset.term)));
  });
  $('#now').addEventListener('click',()=>{const n=M.fromUTC(Date.now());$('#date').value=n.date;$('#time').value=n.minutes;term=-1;applyTime();$('#term-note').textContent='当前真实日期与时刻；时间显示精确到分钟。';});
  $('#north').addEventListener('click',resetNorth);$('#find-dipper').addEventListener('click',()=>focusStar(M.stars[3]));
  $('#zoom-in').addEventListener('click',()=>stel.zoomTo(Math.max(10*stel.D2R,stel.core.fov*.8),.2));$('#zoom-out').addEventListener('click',()=>stel.zoomTo(Math.min(120*stel.D2R,stel.core.fov/ .8),.2));
  $('#play').addEventListener('click',()=>{if(!stel||!dateValid())return;if(playing){pause();return;}stel.core.lock=null;playing=true;simTime=M.toUTC($('#date').value,$('#time').value);last=performance.now();$('#play').textContent='暂停播放';$('#play').setAttribute('aria-pressed','true');});
  function tick(t){if(playing&&stel){simTime+=Math.min(t-last,100)*600;const n=M.fromUTC(simTime);if(n.date>'2100-12-31'){pause();return;}if (n.date !== $('#date').value) term = -1;$('#date').value=n.date;$('#time').value=n.minutes;stel.observer.utc=stel.date2MJD(simTime);reflect();}last=t;requestAnimationFrame(tick);}requestAnimationFrame(tick);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  const toggles={lines:()=>{stel.core.constellations.lines_visible=$('#lines').checked;stel.core.constellations.labels_visible=$('#lines').checked;},atmosphere:()=>stel.core.atmosphere.visible=$('#atmosphere').checked,landscape:()=>stel.core.landscapes.visible=$('#landscape').checked,grid:()=>stel.core.lines.azimuthal.visible=$('#grid').checked};
  Object.keys(toggles).forEach(id=>$('#'+id).addEventListener('change',()=>{if(stel)toggles[id]();}));
  $('#save-note').addEventListener('click',()=>{try{let records=JSON.parse(localStorage.getItem('guantian-sky-journal-v1')||'[]');if(!Array.isArray(records))records=[];records.push({date:$('#date').value,minutes:Number($('#time').value),city:$('#city').value,target:$('#object-name').textContent,savedAt:new Date().toISOString()});localStorage.setItem('guantian-sky-journal-v1',JSON.stringify(records));$('#save-status').textContent=`已保存在此浏览器，共 ${records.length} 次观天记录。`;}catch{$('#save-status').textContent='浏览器未能保存记录，请检查存储设置。';}});
  $('#about-open').addEventListener('click',()=>$('#about').showModal());$('#about-close').addEventListener('click',()=>$('#about').close());
  $('#sky-canvas').addEventListener('keydown',e=>{if(!stel)return;const delta={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,5],ArrowDown:[0,-5]}[e.key];if(delta){e.preventDefault();stel.core.lock=null;stel.observer.yaw+=delta[0]*stel.D2R;stel.observer.pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,stel.observer.pitch+delta[1]*stel.D2R));}});
  function fail(message){$('#loading').hidden=false;$('#load-message').textContent=message;$('#retry').hidden=false;$('#engine-status').textContent='引擎未就绪';}
  reflect();applyTime();
  if(location.protocol==='file:'){fail('请运行项目中的 node preview.cjs，再通过本地网址打开。WASM 资源需要 HTTP 服务加载。');return;}
  if(typeof StelWebEngine!=='function'){fail('未找到本地引擎文件，请检查 vendor/stellarium 中的构建产物。');return;}
  const watchdog=setTimeout(()=>{if(!ready)fail('加载超时。请检查浏览器是否支持 WebGL，以及本地资源是否完整。');},30000);
  try{
    StelWebEngine({canvas:$('#sky-canvas'),translateFn:(domain,text)=>({Sun:'太阳',Moon:'月球',Mercury:'水星',Venus:'金星',Mars:'火星',Jupiter:'木星',Saturn:'土星',Uranus:'天王星',Neptune:'海王星',N:'北',S:'南',E:'东',W:'西'}[text]||text),wasmFile:new URL('vendor/stellarium/stellarium-web-engine.wasm',location.href).href,onAbort:()=>fail('天文引擎启动失败，请尝试支持 WebGL 的浏览器。'),async onReady(engine){
      stel=engine;window.guantianSky={engine,getState:()=>({ready,date:$('#date').value,city:$('#city').value,minutes:Number($('#time').value),playing})};
      try{const font=new URL('assets/fonts/GuantianChinese.ttf',location.href).href;await stel.setFont('regular',font);await stel.setFont('bold',font);}catch(error){clearTimeout(watchdog);fail('中文字体加载失败，请刷新页面或检查本地字体资源。');return;}
      const base=new URL('vendor/stellarium/skydata/',location.href).href,c=stel.core,city=M.cities[$('#city').value];
      c.time_speed=0;stel.observer.latitude=city.lat*stel.D2R;stel.observer.longitude=city.lon*stel.D2R;
      c.stars.addDataSource({url:base+'stars'});c.skycultures.addDataSource({url:base+'skycultures/guantian',key:'guantian'});c.skycultures.current_id='guantian';
      c.skycultures.name_format_style=1;
      c.landscapes.addDataSource({url:base+'landscapes/guereins',key:'guereins'});c.milkyway.addDataSource({url:base+'surveys/milkyway'});
      c.planets.addDataSource({url:base+'surveys/sso/moon',key:'moon'});c.planets.addDataSource({url:base+'surveys/sso/sun',key:'sun'});
      c.constellations.labels_visible=false;c.constellations.images_visible=false;c.constellations.show_only_pointed=false;Object.values(toggles).forEach(fn=>fn());
      applyTime();resetNorth();stel.change((obj,attr)=>{if(obj.path==='core'&&attr==='selection')showObject(c.selection);});
      const check=setInterval(()=>{const probe=stel.getObj('HIP 59774'),culture=stel.getObj('CON chinese 039');if(!probe||!culture){probe?.destroy();culture?.destroy();return;}probe.destroy();culture.destroy();clearInterval(check);clearTimeout(watchdog);ready=true;$('#loading').hidden=true;
        if (location.hash === '#dipper' && term >= 0 && Number($('#time').value) === comparisonMinutes) compareDipper(term);
        $('#engine-status').textContent='本地引擎 · 中国星官资料 · 无需 API Key';document.querySelectorAll('.view-tools button,#star-buttons button,#play,#save-note,#compare-dipper,.dipper-view [data-term]').forEach(b=>b.disabled=false);},300);
      setTimeout(()=>{if(!ready){clearInterval(check);fail('引擎已启动，但基础星表尚未就绪，请检查本地 skydata 资源。');}},28000);
      setInterval(updateFacts,1000);
    }});
  }catch(error){console.error(error);fail('引擎初始化失败：'+error.message);}
})();
