import * as T from './three.module.min.js';
import {terrace} from './terrace.js';

const $=id=>document.getElementById(id);
const panel=$('sundial'),canvas=$('sd-view'),slider=$('sd-time'),play=$('sd-play');
const {sin,cos,PI,atan2,hypot}=Math,rad=PI/180,lat=35*rad;
const pad=n=>String(n).padStart(2,'0');
const branches='子丑寅卯辰巳午未申酉戌亥';
const period=h=>branches[Math.floor((h+1)/2)%12];
// Hour lines of a horizontal dial run clockwise from true north.
function angle(h){
  const H=(h-12)*15*rad;
  return atan2(sin(lat)*sin(H),cos(H));
}
function build(){
  const {renderer,scene,camera,V,sun,texture,stone,pale,gold,bronze,dark,mesh,box}=terrace(canvas,canvas);
  function drum(y,h,r,m,b=r,n=128){
    return mesh(new T.CylinderGeometry(r,b,h,n),m,0,y,0);
  }
  drum(-.318,.09,.94,stone,.99,8);
  drum(-.252,.05,.91,pale,.93,8);
  drum(-.165,.13,.74,stone,.8,8);
  drum(-.085,.07,.95,pale,.84);
  drum(-.018,.09,1,bronze);
  drum(.032,.012,1.003,gold);
  drum(.065,.054,1,bronze);
  drum(.096,.009,.984,gold);
  for(let i=0;i<48;i++){
    const a=i*PI/24;
    const stud=mesh(new T.SphereGeometry(.009,10,8),gold,cos(a),.062,sin(a));
    stud.scale.y=1.4;
  }
  const face=texture(2048,2048,c=>{
    c.translate(1024,1024);
    const bg=c.createRadialGradient(0,0,0,0,0,1024);
    bg.addColorStop(0,'#f5e4be');bg.addColorStop(1,'#d8bd83');
    c.fillStyle=bg;c.fillRect(-1024,-1024,2048,2048);
    const ink='#183c37',red='#913b22',brass='#b28d4b';
    function ring(r,w,color){
      c.beginPath();c.arc(0,0,r,0,2*PI);c.lineWidth=w;c.strokeStyle=color;c.stroke();
    }
    function line(x,y,u,v,w,color){
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=w;c.stroke();
    }
    function label(t,x,y,sz,col){
      c.font='bold '+sz+'px "KaiTi","SimSun",serif';c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y);
    }
    ring(911,180,ink);ring(1000,6,brass);ring(975,3,brass);
    for(const r of [135,150,560,689,810,820])ring(r,4,'#80602e');
    for(let i=0;i<144;i++){
      c.save();c.rotate(i*PI/72);line(0,-985,0,-966,5,brass);c.restore();
    }
    for(let i=24;i<=72;i++){
      const h=i/4,a=angle(h);
      c.save();c.rotate(a);
      line(0,-(i%4===0?150:i%2===0?730:770),0,-810,i%4===0?6:4,h===12?red:ink);
      if(i%4===0){
        label(String(h),0,-887,83,'#fff2c8');
        if(h%2===0){c.fillStyle='#ebd4a4';c.fillRect(-41,-675,82,96);label(period(h),0,-627,76,red)}
      }
      c.restore();
    }
    label('西',-872,112,63,'#f9de97');label('东',872,112,63,'#f9de97');
    label('南',0,889,68,'#f9de97');
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      for(let i=0;i<4;i++){
        c.beginPath();c.moveTo(190,360+i*25);
        c.bezierCurveTo(340,430+i*24,330,210+i*30,514,192+i*26);
        c.strokeStyle='#916835';c.lineWidth=5;c.stroke();
      }
      c.restore();
    }
    label('日 晷',0,335,112,ink);
    label('北 緯 三 十 五 度',0,490,43,red);
    line(-105,94,105,94,4,brass);
  });
  const height=.102;
  const plate=mesh(new T.CircleGeometry(.967,160),new T.MeshStandardMaterial({map:face,roughness:.87}),0,height,0,false);
  // Local x is east, local y is north, local normal points up.
  plate.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,0,1),V(1,0,0),V(0,1,0)));
  const axis=V(cos(lat),sin(lat),0),foot=V(0,height,0);
  const shaft=(a,b,r1,r2,mat)=>{
    const mid=foot.clone().addScaledVector(axis,(a+b)/2);
    const rod=mesh(new T.CylinderGeometry(r2,r1,b-a,32),mat,...mid.toArray());
    rod.quaternion.setFromUnitVectors(V(0,1,0),axis);
  };
  drum(height+.014,.028,.093,bronze,.108);
  drum(height+.033,.011,.081,gold);
  shaft(.026,.71,.023,.014,dark);shaft(.085,.126,.03,.03,gold);
  shaft(.68,.711,.019,.019,gold);shaft(.711,.78,.015,0,gold);
  const dot=mesh(new T.CircleGeometry(.022,32),new T.MeshBasicMaterial({color:0xc33a19}),0,height+.003,0,false);
  dot.rotation.x=-PI/2;
  const rim=mesh(new T.RingGeometry(.022,.029,32),new T.MeshBasicMaterial({color:0xfff9dc}),0,height+.003,0,false);
  rim.rotation.x=-PI/2;
  const guide=box(0,height+.002,0,.62,.001,.007,new T.MeshBasicMaterial({color:0xb63919}),0,false);
  const sunTarget=V(0,height,0);
  let lastW,lastH;
  return (m,yaw,pitch,zoom,assist)=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    if(w!==lastW||h!==lastH){
      renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(w,h,false);
      camera.aspect=w/h;camera.updateProjectionMatrix();lastW=w;lastH=h;
    }
    const H=(m-720)*rad/4;
    const light=V(-sin(lat)*cos(H),cos(lat)*cos(H),-sin(H));
    sun.position.copy(light).multiplyScalar(6);
    // Project the polar tip onto the plane using the actual directional light.
    const shadow=axis.clone().addScaledVector(light,-axis.y/light.y).normalize();
    const a=atan2(shadow.z,shadow.x);
    canvas.dataset.angle=a/rad;
    dot.position.set(.758*shadow.x,height+.003,.758*shadow.z);
    rim.position.copy(dot.position);
    guide.rotation.y=-a;guide.position.set(.445*shadow.x,height+.002,.445*shadow.z);
    dot.visible=rim.visible=guide.visible=assist;
    const eye=V(-cos(yaw)*cos(pitch),sin(pitch),sin(yaw)*cos(pitch));
    camera.up.set(cos(yaw)*sin(pitch),cos(pitch),-sin(yaw)*sin(pitch));
    const d= Math.max(4.08/camera.aspect,3.87*(.68+.32*sin(pitch))/(1-100/h))/zoom;
    const center=sunTarget.clone();center.y-=.095*cos(pitch);
    camera.position.copy(center).addScaledVector(eye,d);camera.lookAt(center);
    scene.fog.near=d+1.2;scene.fog.far=d+4;
    renderer.render(scene,camera);
  };
}
let yaw=.42,pitch=.85,zoom=1,assist=true,frame=0,render,drag;
function draw(){
  const m=+slider.value,h=m/60,a=angle(h)/rad;
  const time=pad(Math.floor(h))+':'+pad(m%60);
  $('sd-clock').textContent=time;slider.setAttribute('aria-valuetext',time);
  $('sd-period').textContent=period(h)+'时';
  $('sd-direction').textContent=m===720?'正北':(a<0?'北偏西':'北偏东')+Math.abs(a).toFixed(1)+'°';
  panel.querySelectorAll('[data-hour]').forEach(el=>el.setAttribute('aria-pressed',Number(el.dataset.hour)===h));
  render?.(m,yaw,pitch,zoom,assist);
}
function stop(){paused=false;cancelAnimationFrame(frame);frame=0;play.textContent='▷ 播放一天'}
function setMinute(m){slider.value=m;draw()}
slider.oninput=()=>{stop();draw()};
for(const b of panel.querySelectorAll('[data-hour]'))b.onclick=()=>{stop();setMinute(60*b.dataset.hour)};
let paused=false;
play.onclick=()=>{
  if(frame){stop();paused=true;return}
  const start=performance.now(),from=paused&&+slider.value<1020?+slider.value:420;
  paused=false;play.textContent='Ⅱ 暂停';setMinute(from);
  function step(now){
    const m=Math.min(1020,from+Math.floor((now-start)/35));
    if(m!==+slider.value)setMinute(m);
    if(m<1020)frame=requestAnimationFrame(step);else stop();
  }
  frame=requestAnimationFrame(step);
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
function view(a,p,z=zoom){yaw=a;pitch=Math.min(PI/2,Math.max(.18,p));zoom=Math.max(.72,Math.min(1.9,z));draw()}
$('sd-top').onclick=()=>view(0,PI/2,1);
$('sd-reset').onclick=()=>view(.42,.85,1);
$('sd-plus').onclick=()=>view(yaw,pitch,zoom*1.15);
$('sd-minus').onclick=()=>view(yaw,pitch,zoom/1.15);
$('sd-guide').onclick=e=>{assist=!assist;e.currentTarget.setAttribute('aria-pressed',assist);draw()};
$('sd-full').onclick=()=>document.fullscreenElement?document.exitFullscreen():panel.requestFullscreen();
document.addEventListener('fullscreenchange',()=>$('sd-full').textContent=document.fullscreenElement===panel?'退出全屏':'⛶ 全屏演示');
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]};
canvas.onpointermove=e=>{if(drag&&canvas.hasPointerCapture(e.pointerId))view(drag[2]+(e.clientX-drag[0])*.008,drag[3]+(e.clientY-drag[1])*.006)};
canvas.onlostpointercapture=()=>drag=null;
canvas.onkeydown=e=>{
  const diff={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]}[e.key];
  if(diff){e.preventDefault();view(yaw+diff[0],pitch+diff[1])}
};
try{render=build();canvas.dataset.renderer='dial3d'}catch(err){
  console.error(err);canvas.insertAdjacentHTML('afterend','<p style="padding:80px 20px">浏览器未能启动三维渲染，请开启硬件加速后刷新。</p>');
}
new ResizeObserver(draw).observe(canvas);draw();
if(location.hash==='#sundial')window.addEventListener('load',()=>panel.scrollIntoView({block:'center',behavior:'instant'}));
