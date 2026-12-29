window.createGuibiao = function(setPosition, stopPlayback) {
  const {getTerm, getSolarState} = window.FarmModel;
  const $ = id => document.getElementById(id);
  const panel=$('guibiao'), canvas=$('shadow-diagram'), ctx=canvas.getContext('2d');
  const slider=$('gb-date'), year=$('gb-year'), ray=$('gb-ray');
  const {sin,cos,PI,hypot}=Math, rad=PI/180;
  let solar, yaw=.53, pitch=.355, light=true, drag;
  let render3d,zoom=1;
  import('./guibiao-3d.js').then(m=>{
    render3d=m.instrument(canvas);draw();
  }).catch(err=>console.warn('圭表使用兼容视图',err));
  canvas.addEventListener('wheel',e=>{
    if(!render3d||(!document.fullscreenElement&&!e.ctrlKey))return;
    e.preventDefault();zoom=Math.min(2.2,Math.max(.75,zoom*Math.exp(-e.deltaY*.001)));draw();
  },{passive:false});
  for(const [id,k] of [['gb-in',1.16],['gb-out',.86]])$(id).onclick=()=>{
    zoom=Math.max(.75,Math.min(2.2,zoom*k));draw();
  };
  const pad=n=>String(n).padStart(2,'0');
  function clock(m){return Math.floor(m/60)+'时'+pad(m%60)+'分'}
  function draw(){
    if(!solar)return;
    // At local solar noon the shadow at 35° N always points north.
    const x=solar.shadowRatio,y=0,length=x;
    $('noon-altitude').textContent=solar.noonAltitude.toFixed(1)+'°';
    $('shadow-length').textContent=length.toFixed(2)+' m';
    canvas.dataset.shadow=length.toFixed(3);
    const W=canvas.clientWidth,H=canvas.clientHeight;
    if(!W||!H)return;
    const pin=$('gb-pin');
    if(render3d?.(W,H,x,y,yaw,pitch,light,zoom)){
      const [a,b]=canvas.dataset.ndc.split(',').map(Number);
      const px=(1+a)*W/2,py=(1-b)*H/2;
      pin.hidden=!light||px<9||px>W-9||py<9||py>H-9;
      if(!pin.hidden){
        pin.style.left=px+'px';pin.style.top=py+'px';
        const tag=pin.firstElementChild;
        tag.textContent='影长 '+(100*length).toFixed(1)+' 厘米';
        tag.style.left=(px>W-136?-128:px<136?14:yaw<0?-128:14)+'px';
        pin.classList.toggle('below',py<105);
      }
      return;
    }
    pin.hidden=true;
    const dpi=Math.min(devicePixelRatio,2);
    if(canvas.width!==Math.round(W*dpi)||canvas.height!==Math.round(H*dpi)){
      canvas.width=Math.round(W*dpi);canvas.height=Math.round(H*dpi);
    }
    const c=ctx;c.setTransform(dpi,0,0,dpi,0,0);c.clearRect(0,0,W,H);
    const C=cos(yaw),S=sin(yaw),P=sin(pitch),Q=cos(pitch);
    const origin=[0,0,0], top=[0,0,1], end=[x,y,0];
    const k=.62/hypot(1,length), sun=[-k*x,-k*y,1+k];
    const project=([a,b,z])=>[a*C+b*S,-(a*S-b*C)*P-z*Q];
    const bounds=[sun,end,top].map(project);
    const left=Math.min(-1.72,...bounds.map(p=>p[0])),right=Math.max(1.72,...bounds.map(p=>p[0]));
    const high=Math.min(-1.73*P,...bounds.map(p=>p[1])),low=Math.max(1.73*P+.12,...bounds.map(p=>p[1]));
    const scale=Math.min((W-66)/(right-left),(H-156)/(low-high));
    const ox=W/2-scale*(right+left)/2,oy=H/2-scale*(low+high)/2;
    function pt(v){const [a,b]=project(v);return [ox+scale*a,oy+scale*b]}
    function path(points,fill,stroke,width=1){
      c.beginPath();points.forEach((p,i)=>i?c.lineTo(...pt(p)):c.moveTo(...pt(p)));
      if(fill){c.closePath();c.fillStyle=fill;c.fill()}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
    }
    function dot(v,r,color){c.fillStyle=color;c.beginPath();c.arc(...pt(v),r,0,2*PI);c.fill()}
    function text(v,t,size,color,dy=0){
      const [a,b]=pt(v);c.font='500 '+size+'px "Microsoft YaHei",sans-serif';
      c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(t,a,b+dy);
    }
    // Distant ridgelines behind the observation platform.
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(0,H);
      for(let i=0;i<=W+3;i+=3){
        const u=i/W*12+j*4;
        c.lineTo(i,H*(.39+j*.064+.028*sin(u)+.018*sin(u*2.8)+.006*sin(u*9)+.003*sin(u*19)));
      }
      c.lineTo(W,H);c.fillStyle=['#88a69826','#74988a22','#688c8021'][j];c.fill();
    }
    function disc(r,z,fill,stroke,width=1){
      c.beginPath();c.ellipse(...pt([0,0,z]),r*scale,r*scale*P,0,0,2*PI);
      if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
    }
    // Extend the measuring plane for shadows beyond the rim.
    if(length>1.62){
      c.save();
      c.globalAlpha=Math.min(1,(length-1.62)*3);
      const point=(a,b)=>[(x*a-y*b)/length,(y*a+x*b)/length,0];
      const far=length+.16;
      path([point(1.5,-.22),point(far,-.22),point(far,.22),point(1.5,.22)],'#efeddbcc','#a59c78');
      for(let i=17;i/10<far;i++){
        path([point(i/10,-.21),point(i/10,i%5?-.12:.15)],null,'#9a906e');
      }
      c.restore();
    }
    const stone=c.createLinearGradient(ox-scale,oy-scale,ox+scale,oy+scale);
    stone.addColorStop(0,'#fffcef');stone.addColorStop(1,'#dbd9bd');
    c.shadowColor='#18392f44';c.shadowBlur=18;c.shadowOffsetY=9;
    disc(1.68,-.10,'#526f60');c.shadowBlur=0;c.shadowOffsetY=0;
    for(let i=9;i>0;i--)disc(1.68,-i/100,i===7?'#d2b975':'#789083');
    disc(1.68,0,stone,'#9e9d78');disc(1.62,0,null,'#ae925b',1.6);disc(1.39,0,null,'#aa996e');
    for(const r of [.5,1,1.5])disc(r,0,null,'#92876850');
    const polar=(a,r)=>[cos(a)*r,sin(a)*r,0];
    for(let i=0;i<120;i++){
      const a=i*PI/60;
      path([polar(a,1.4),polar(a,i%5?1.45:1.5)],null,'#9b8a62',i%5?.7:1.5);
      if(i%30===0)path([origin,polar(a,1.38)],null,'#98896577');
    }
    for(let i=0;i<4;i++){
      const v=polar(i*PI/2,i===0?1.83:1.535);
      dot(v,10,'#f4edd6');text(v,'北东南西'[i],14,'#385647');
    }
    // Bronze measuring strip. Tick marks lie on the same plane as the foot.
    path([[-.09,-.135,0],[1.68,-.135,0],[1.68,.135,0],[-.09,.135,0]],'#316154','#997539',1.5);
    for(let i=0;i<=33;i++){
      const a=i*.05;path([[a,-.13,0],[a,i%10===0?.11:i%2===0?-.01:-.065,0]],null,'#ffe8a9',i%10===0?1.8:.85);
      if(i&&i%10===0&&scale>102&&pitch>.33&&hypot(x-a,y-.25)*scale>62) text([a,.25,0],(a.toFixed(1))+'m',11,'#476357',6);
    }
    // Cast the silhouette of a narrow vertical shaft onto the horizontal plane.
    const dx=-.036*y/length,dy=.036*x/length;
    path([[dx,dy,0],[x+dx,y+dy,0],[x-dx,y-dy,0],[-dx,-dy,0]],'#112d2bd9');
    path([origin,end],null,'#0c2425',2);
    if(light){
      c.setLineDash([5,4]);path([sun,top,end],null,'#bd7925',1.7);c.setLineDash([]);
      const g=c.createRadialGradient(...pt(sun),0,...pt(sun),39);
      g.addColorStop(0,'#ffcf5bea');g.addColorStop(1,'#ffcf5b00');
      dot(sun,39,g);dot(sun,14,'#fff8d3');dot(sun,12,'#edae42');
    }
    dot(end,5,'#fff6db');dot(end,3.6,'#bb582c');
    // Turned bronze post, built from rings along the vertical axis.
    function shaft(z1,z2,r,colours){
      const w=Math.max(2,r*scale),g=c.createLinearGradient(ox-w,0,ox+w,0);
      colours.forEach((s,i)=>g.addColorStop(i/(colours.length-1),s));
      const a=pt([0,0,z1])[1],b=pt([0,0,z2])[1];
      disc(w/scale,z1,g);c.fillStyle=g;c.fillRect(ox-w,b,2*w,a-b);disc(w/scale,z2,colours[1]);
    }
    const gold=['#825328','#f4d388','#ac733b'],bronze=['#183b35','#578373','#234237','#132e2a'];
    shaft(0,.045,.105,bronze);shaft(.045,.075,.078,gold);shaft(.075,.98,.036,bronze);
    for(const z of [.1,.15,.88,.93,.975])shaft(z,z+.021,.045,gold);
    disc(.036,1,'#ffdc84');
    const [ex,ey]=pt(end);
    const ty=ey+(ey>oy+scale*P*1.26?-26:26);
    const tx=Math.max(40,Math.min(W-40,ex+(ex>=ox?36:-36)));
    c.fillStyle='#153f36';c.beginPath();c.roundRect(tx-34,ty-12,68,24,7);c.fill();
    c.font='bold 13px sans-serif';c.fillStyle='#fff7d9';c.fillText(length.toFixed(2)+' m',tx,ty);
  }
  // HKO 2026 calendar, bounded by the preceding winter solstice and next Minor Cold.
  // The orbit starts at Beginning of Spring (0), the calendar starts in January.
  const anchors=[-10,5,20,35,49,64,79,95,110,125,141,156,172,188,204,219,235,250,266,281,296,311,326,341,356,370];
  function positionFor(day){
    const i=anchors.findIndex(d=>d>day)-1;
    const fraction=(day-anchors[i])/(anchors[i+1]-anchors[i]);
    return ((i+21)%24)+fraction;
  }
  function dayFor(pos){
    let i=(Math.floor(pos)+3)%24;
    const f=pos-Math.floor(pos);
    if(i===0&&f<10.5/15)i=24;
    return Math.min(365,Math.max(1,Math.round(anchors[i]+f*(anchors[i+1]-anchors[i]))));
  }
  let playing = null, paused = false;
  function stopAnnual(){
    cancelAnimationFrame(playing);
    playing = null;
    paused = false;
    year.textContent='▷ 播放全年';
    year.setAttribute('aria-pressed','false');
  }
  function toggleCalendar(){
    if(playing !== null){
      stopAnnual();
      paused = true;
      return;
    }
    const first = paused && +slider.value < 365 ? +slider.value : 1;
    stopPlayback();
    year.textContent='Ⅱ 暂停播放';
    year.setAttribute('aria-pressed','true');
    const start=performance.now();
    let previous=0;
    function tick(now){
      const day=Math.min(365,first+Math.floor((now-start)/65));
      if(day!==previous){
        previous=day;
        setPosition(positionFor(day),day);
      }
      if(day===365)stopAnnual();
      else playing=requestAnimationFrame(tick);
    }
    playing=requestAnimationFrame(tick);
  }
  function chooseDay(day){
    stopPlayback();
    setPosition(positionFor(day),day);
  }
  function update(pos,day=dayFor(pos)){
    solar=getSolarState(pos);
    const from=getTerm(Math.floor(pos)),to=getTerm(Math.ceil(pos));
    const label=from.index===to.index?from.name:from.name+' → '+to.name;
    const dt=new Date(Date.UTC(2026,0,day));
    const date=(dt.getUTCMonth()+1)+'月'+dt.getUTCDate()+'日';
    slider.value=day;
    slider.setAttribute('aria-valuetext',date+'，'+label);
    $('gb-day').textContent=date;
    $('shadow-term-label').textContent=label+' · 正午';
    $('gb-prev').disabled=day===1;
    $('gb-next').disabled=day===365;
    $('daylight').textContent=clock(Math.round(solar.daylight*60));
    panel.querySelectorAll('[data-season]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.season)===pos%24));
    draw();
  }
  slider.oninput=()=>chooseDay(+slider.value);
  $('gb-prev').onclick=()=>chooseDay(+slider.value-1);
  $('gb-next').onclick=()=>chooseDay(+slider.value+1);
  year.onclick=toggleCalendar;
  ray.onclick=()=>{light=!light;ray.setAttribute('aria-pressed',light);draw()};
  function view(a,b){yaw=a;pitch=Math.max(.14,Math.min(PI/2,b));draw()}
  $('gb-side').onclick=()=>{zoom=1;view(0,.14)};
  $('gb-above').onclick=()=>{zoom=1;view(render3d?-PI/2:PI/2,PI/2)};
  $('gb-home').onclick=()=>{zoom=1;view(.53,.355)};
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]};
  canvas.onpointermove=e=>{if(drag&&canvas.hasPointerCapture(e.pointerId))view(drag[2]+(e.clientX-drag[0])*.008,drag[3]+(e.clientY-drag[1])*.006)};
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onkeydown=e=>{
    const move={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]}[e.key];
    if(move){e.preventDefault();view(yaw+move[0],pitch+move[1])}
  };
  $('gb-full').onclick=()=>document.fullscreenElement?document.exitFullscreen():panel.requestFullscreen();
  document.addEventListener('fullscreenchange',()=>$('gb-full').textContent=document.fullscreenElement?'退出全屏':'⛶ 全屏演示');
  new ResizeObserver(draw).observe(canvas);
  if(location.hash==='#guibiao')window.addEventListener('load',()=>panel.scrollIntoView({block:'center',behavior:'instant'}));
  return {update,stopYear:stopAnnual};
};
