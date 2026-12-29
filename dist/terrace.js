import * as T from './three.module.min.js';
import {RoundedBoxGeometry} from './RoundedBoxGeometry.js';

export function terrace(canvas,output){
  const renderer=new T.WebGLRenderer({canvas:output,antialias:true,alpha:true});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.03,40);
  const V=(...args)=>new T.Vector3(...args);
  const layer=renderer.domElement;
  layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  scene.background=new T.Color(0xe5e8da);
  scene.fog=new T.Fog(0xe5e8da,4.7,9);
  const sun=new T.DirectionalLight(0xffebc6,2.65);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-2.6,right:2.6,top:2.6,bottom:-2.6,near:.2,far:15});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.0018;sun.shadow.bias=-.00015;
  scene.add(sun,new T.HemisphereLight(0xfff9ed,0xa3aaa1,1.23));
  const fill=new T.DirectionalLight(0xd6edff,.64);fill.position.set(2,2,3);scene.add(fill);
  let seed=173;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  function texture(w,h,paint){
    const el=document.createElement('canvas');el.width=w;el.height=h;
    paint(el.getContext('2d'),w,h);
    const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;return map;
  }
  function grain(base,variation,spots){
    return texture(512,512,(c,w,h)=>{
      c.fillStyle=base;c.fillRect(0,0,w,h);
      for(let i=0;i<4200;i++){
        c.fillStyle=i%3?'#281f1210':spots;
        c.beginPath();c.ellipse(rand()*w,rand()*h,rand()*12,rand()*4,rand(),0,7);c.fill();
      }
      const im=c.getImageData(0,0,w,h);
      for(let i=0;i<im.data.length;i+=4){
        const v=(rand()-.5)*variation;
        for(let j=0;j<3;j++)im.data[i+j]+=v;
      }
      c.putImageData(im,0,0);
    });
  }
  const metal=(color,metalness=.3,roughness=.5)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const mottled=(map,metalness,bumpScale)=>new T.MeshStandardMaterial({map,bumpMap:map,bumpScale,metalness,roughness:.62});
  const bronze=mottled(grain('#36635a',37,'#84bb9838'),.46,.002);
  const stone=mottled(grain('#b7b3a1',40,'#fffce522'),.03,.004);
  const pale=mottled(grain('#d6cfb9',35,'#fffce522'),.04,.003);
  const gold=metal(0xd4a258,.53,.34),dark=metal(0x193731),edge=metal(0x865e32),water=metal(0x457e76,.22,.15);
  function mesh(geo,mat,x,y,z,cast=true){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;scene.add(m);return m;
  }
  const shapes=new Map();
  function box(x,y,z,w,h,d,mat,r=0,cast=true){
    const key=[w,h,d,r].join();
    if(!shapes.has(key))shapes.set(key,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d));
    return mesh(shapes.get(key),mat,x,y,z,cast);
  }
  function tube(x,y,z,r,h,mat){
    const m=mesh(new T.CylinderGeometry(r,r,h,32),mat,x,y,z);m.rotation.x=Math.PI/2;return m;
  }
  const floor=texture(1024,1024,(c,w,h)=>{
    for(let j=0;j<8;j++)for(let i=0;i<4;i++){
      c.fillStyle='hsl(48,10%,'+(67+rand()*7)+'%)';c.fillRect(i*256,j*128,256,128);
      c.strokeStyle='#8d9084';c.lineWidth=1.4;c.strokeRect(i*256,j*128,256,128);
    }
    for(let i=0;i<160000;i++){
      c.fillStyle=i%2?'#40392a20':'#ffffff26';c.fillRect(rand()*w,rand()*h,1.8,1.8);
    }
  });
  floor.wrapS=floor.wrapT=T.RepeatWrapping;floor.repeat.set(7,7);
  const pavement=mesh(new T.PlaneGeometry(25,25),mottled(floor,0,.004),0,-.363,0,false);
  pavement.rotation.x=-Math.PI/2;
  // Low carved balustrade at the far edge of the terrace.
  for(let i=-5;i<=6;i++){
    const a=i*1.04;
    box(a,-.073,-3.5,.145,.58,.145,pale,.012,false);
    box(a,.205,-3.5,.174,.048,.174,stone,.008,false);
    box(a,.243,-3.5,.138,.035,.138,pale,.008,false);
    mesh(new T.SphereGeometry(.079,12,10),pale,a,.318,-3.5,false);
    if(i<6){
      box(a+.52,-.23,-3.5,.91,.25,.078,stone,.01,false);
      box(a+.52,.083,-3.5,.94,.075,.11,pale,.014,false);
      box(a+.52,-.09,-3.5,.94,.049,.11,pale,.008,false);
      for(const offset of [.26,.78])box(a+offset,-.01,-3.5,.06,.16,.069,pale,.008,false);
    }
  }
  return {renderer,scene,camera,V,layer,sun,texture,stone,pale,gold,bronze,edge,dark,water,mesh,box,metal};
}
