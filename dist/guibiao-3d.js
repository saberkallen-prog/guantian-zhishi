import * as T from './three.module.min.js';
import {terrace} from './terrace.js';
export function instrument(canvas){
  const {renderer,scene,camera,V,layer,sun,texture,stone,pale,gold,bronze,edge,dark,water,mesh,box,metal}=terrace(canvas);
  function tube(x,y,z,r,h,mat){
    const m=mesh(new T.CylinderGeometry(r,r,h,32),mat,x,y,z);m.rotation.x=Math.PI/2;return m;
  }
  // Stepped stone plinth and recessed waist.
  for(const [y,w,h,d,mat,r] of [
    [-.324,2.38,.078,.84,stone,.019],[-.267,2.30,.045,.77,pale,.015],
    [-.229,2.22,.038,.695,stone,.012],[-.169,2.16,.093,.625,stone,.009],
    [-.112,2.23,.027,.708,pale,.009],[-.069,2.32,.068,.78,pale,.014],
    [-.029,2.16,.021,.59,dark,.007],[-.013,2.12,.022,.55,bronze,.005]
  ]) box(.86,y,0,w,h,d,mat,r);
  for(const sign of [-1,1]){
    for(let i=0;i<6;i++){
      const x=-.014+i*.35;
      box(x,-.17,sign*.314,.32,.076,.015,pale,.007);
      box(x,-.17,sign*.323,.295,.052,.008,stone,.005);
      box(x,-.17,sign*.329,.032,.032,.007,pale,.002).rotation.z=Math.PI/4;
    }
    box(.86,-.003,sign*.232,2.08,.008,.037,water,.003);
    for(const z of [.205,.258])box(.86,.002,sign*z,2.105,.009,.009,gold,.002);
    box(.86,-.026,sign*.295,2.15,.009,.008,edge,.002);
  }
  // North-south ruler with engraved subdivisions and a central reference line.
  const scale=texture(4096,768,(c,w,h)=>{
    c.fillStyle='#b69357';c.fillRect(0,0,w,h);
    c.fillStyle='#ebcc8b';c.fillRect(0,16,w,h-32);
    c.fillStyle='#3e2d1b';c.fillRect(0,h/2-3,w,6);
    c.textAlign='center';c.font='bold 100px serif';
    for(let i=0;i<=36;i++){
      const u=(.1+.05*i)*2048,b=i%10===0?216:i%2===0?130:75;
      c.fillRect(u-4,16,8,b);c.fillRect(u-4,h-b-16,8,b);
      if(i%10===0)c.fillText((i*.05).toFixed(1),u,325);
    }
    c.font='bold 110px serif';c.fillText('北',3980,320);c.fillText('→',3980,530);
  });
  const ruler=mesh(new T.PlaneGeometry(2,.36),new T.MeshStandardMaterial({map:scale,metalness:.08,roughness:.86}),.9,0,0,false);
  ruler.rotation.x=-Math.PI/2;
  // Only surfaces below the beam can receive its central projection.
  const receivers=scene.children.filter(m=>m.isMesh && (m.position.y<=.01 || m===ruler));
  const trace=new T.Raycaster();
  const beamCenter=V(0,1,0);
  scene.updateMatrixWorld(true);
  // Paired uprights leave the centre clear for the crossbar's noon shadow.
  for(const sign of [-1,1]){
    const z=sign*.146;
    for(const [y,w,h,d,mat] of [
      [.017,.174,.034,.112,bronze],[.042,.15,.017,.104,gold],[.068,.129,.04,.09,bronze],
      [.515,.079,.87,.068,bronze],[.101,.101,.022,.083,gold],[.139,.087,.01,.075,edge],
      [.879,.09,.012,.076,gold],[.91,.104,.024,.084,bronze],[.934,.133,.027,.097,gold],
      [.97,.155,.054,.106,bronze]
    ])box(0,y,z,w,h,d,mat,.004);
    for(const side of [-1,1]){
      box(.04,.505,z+side*.026,.003,.701,.004,gold);
      box(side*.031,.505,z+sign*.034,.004,.701,.003,gold);
    }
    for(let i=0;i<5;i++)box(0,.31+i*.096,z+sign*.036,.025,.025,.004,gold,.002).rotation.z=Math.PI/4;
    tube(0,1,z,.042,.091,bronze);
    tube(0,1,sign*.267,.028,.024,gold);
    tube(0,1,sign*.288,.018,.019,edge);
  }
  tube(0,1,0,.012,.53,gold);

  // Soft contact darkening immediately under the stone.
  const ao=texture(512,256,c=>{
    c.shadowBlur=21;c.shadowColor='#16180f';c.fillStyle='#16180f';c.fillRect(44,46,424,164);
  });
  const contact=mesh(new T.PlaneGeometry(2.86,1.30),new T.MeshBasicMaterial({map:ao,transparent:true,opacity:.61,depthWrite:false}),.86,-.362,0,false);
  contact.rotation.x=-Math.PI/2;
  const guide=new T.Group();scene.add(guide);
  function segment(color,size,gap){
    const line=new T.Line(new T.BufferGeometry().setFromPoints([V(),V()]),new T.LineDashedMaterial({color,dashSize:size,gapSize:gap}));
    guide.add(line);return (a,b)=>{
      const p=line.geometry.attributes.position;
      p.setXYZ(0,...a);p.setXYZ(1,...b);p.needsUpdate=true;line.computeLineDistances();line.frustumCulled=false;
    };
  }
  const beam=segment(0xe69220,.035,.019),measure=segment(0x802f13,.022,.012);
  const mark=mesh(new T.PlaneGeometry(.009,.344),new T.MeshBasicMaterial({color:0xc33518}),0,.001,0,false);
  mark.rotation.x=-Math.PI/2;
  const tip=new T.Mesh(new T.CircleGeometry(.014,32),new T.MeshBasicMaterial({color:0xc44516}));guide.add(tip);tip.rotation.x=-Math.PI/2;
  const orb=new T.Mesh(new T.SphereGeometry(.063,32,24),new T.MeshBasicMaterial({color:0xffbc39}));guide.add(orb);
  const halo=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,12,64,64,64);g.addColorStop(0,'#ffed9cee');g.addColorStop(1,'#ffbc3800');c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const glow=new T.Sprite(new T.SpriteMaterial({map:halo,transparent:true,depthWrite:false}));glow.scale.setScalar(.45);guide.add(glow);
  canvas.after(layer);canvas.style.opacity=0;
  canvas.dataset.renderer='webgl';
  layer.addEventListener('webglcontextlost',()=>{layer.remove();canvas.style.opacity=1;canvas.dataset.renderer='fallback'});
  let width,height;
  return function render(W,H,x,z,yaw,pitch,light,zoom){
    if(!layer.isConnected)return false;
    if(W!==width||H!==height){
      width=W;height=H;renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(W,H,false);
      camera.aspect=W/H;camera.updateProjectionMatrix();
    }
    const dir=V(-x,1,-z).normalize();
    sun.position.copy(dir).multiplyScalar(6);
    guide.visible=light;
    orb.position.copy(dir).multiplyScalar(.39).add(V(0,1,0));glow.position.copy(orb.position);
    const onScale=Math.abs(z)<=.18 && x>=0 && x<=1.8;
    trace.set(beamCenter,dir.clone().negate());
    const hit=trace.intersectObjects(receivers,false)[0];
    const target=hit?.point ?? V(x,0,z);
    mark.visible=light&&Math.abs(z)<1e-7;mark.position.x=x;
    tip.visible=onScale;
    tip.position.set(x,.0008,z);
    canvas.dataset.hit=target.toArray().map(n=>n.toFixed(4)).join(',');
    canvas.dataset.onScale=String(onScale);
    beam(orb.position.toArray(),target.toArray());
    measure([0,.0008,0],onScale?tip.position.toArray():[0,.0008,0]);
    // Include a smooth envelope for long shadows beyond the plinth.
    const cp=Math.cos(pitch),eye=V(Math.sin(yaw)*cp,Math.sin(pitch),Math.cos(yaw)*cp);
    const right=V(Math.cos(yaw),0,-Math.sin(yaw)),up=V().crossVectors(eye,right);
    const points=[V(0,1.40,0),V(-.39,1.21,0),V(0,1,.31),V(0,1,-.31)];
    for(const i of [-.33,2.05])for(const j of [-.42,.42])for(const k of [-.36,0])points.push(V(i,k,j));

    const spread=Math.min(1,Math.max(0,(Math.abs(z)-.18)/.38));
    const drop=.363*spread*spread*(3-2*spread);
    for(const dz of [-.3,.3])points.push(V(x*(1+drop),-drop,z*(1+drop)+dz));
    const center=V(.76,.31,0),t=Math.tan(camera.fov*Math.PI/360);
    let distance=0;
    for(const axis of [right,up]){
      const coords=points.map(p=>p.dot(axis));
      center.addScaledVector(axis,(Math.max(...coords)+Math.min(...coords))/2-center.dot(axis));
    }
    for(const p of points){
      const v=p.clone().sub(center);
      distance=Math.max(distance,v.dot(eye)+Math.max(Math.abs(v.dot(right))/(camera.aspect*.89),Math.abs(v.dot(up))/(1-109/H))/t);
    }
    camera.position.copy(center).addScaledVector(eye,distance/zoom);camera.up.copy(up);camera.lookAt(center);
    scene.fog.near=distance/zoom+1.26;scene.fog.far=distance/zoom+3.4;
    renderer.render(scene,camera);
    canvas.dataset.ndc=target.clone().project(camera).toArray().join(",");return true;
  };
}
