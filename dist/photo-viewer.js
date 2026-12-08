/* Photo and both annotation layers share one transform. */
(()=>{'use strict';const $=s=>document.querySelector(s),viewport=$('#photo-viewport'),stage=$('#photo-stage');
  let width=1,height=1,scale=1,base=1,x=0,y=0,drag=null,moved=false,frame=0;
  function paint(){stage.style.width=width+'px';stage.style.height=height+'px';stage.style.transform=`translate(${x}px,${y}px) scale(${scale})`;$('#photo-zoom').textContent=Math.round(scale/base*100)+'%';cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{window.PhotoChinese?.redraw();window.dispatchEvent(new Event('photo-view-change'));});}
  function fit(){if(!viewport.clientWidth)return;base=Math.min(viewport.clientWidth/width,viewport.clientHeight/height);scale=base;x=(viewport.clientWidth-width*scale)/2;y=(viewport.clientHeight-height*scale)/2;paint();}
  function zoom(f,cx=viewport.clientWidth/2,cy=viewport.clientHeight/2){const next=Math.max(base,Math.min(base*10,scale*f));x=cx-(cx-x)*next/scale;y=cy-(cy-y)*next/scale;scale=next;paint();}
  viewport.addEventListener('wheel',e=>{e.preventDefault();const r=viewport.getBoundingClientRect();zoom(Math.exp(-Math.max(-100,Math.min(100,e.deltaY))*.003),e.clientX-r.left,e.clientY-r.top);},{passive:false});
  viewport.addEventListener('pointerdown',e=>{if(e.button!==0||drag)return;drag={id:e.pointerId,px:e.clientX,py:e.clientY,x,y};moved=false;});
  viewport.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.px,dy=e.clientY-drag.py;if(Math.hypot(dx,dy)>4){moved=true;viewport.setPointerCapture(e.pointerId);}if(moved){x=drag.x+dx;y=drag.y+dy;paint();}});
  const end=e=>{if(drag?.id!==e.pointerId)return;drag=null;if(viewport.hasPointerCapture(e.pointerId))viewport.releasePointerCapture(e.pointerId);};
  viewport.addEventListener('pointerup',end);viewport.addEventListener('pointercancel',end);viewport.addEventListener('lostpointercapture',()=>{drag=null;});
  viewport.addEventListener('click',e=>{if(moved){e.preventDefault();e.stopPropagation();moved=false;}},true);
  viewport.addEventListener('keydown',e=>{if(e.target!==viewport)return;const step=45;if(e.key==='+'||e.key==='=')zoom(1.3);else if(e.key==='-')zoom(1/1.3);else if(e.key==='0')fit();else if(e.key.startsWith('Arrow')){if(e.key==='ArrowLeft')x+=step;if(e.key==='ArrowRight')x-=step;if(e.key==='ArrowUp')y+=step;if(e.key==='ArrowDown')y-=step;paint();}else return;e.preventDefault();});
  $('#photo-fit').onclick=fit;$('#photo-plus').onclick=()=>zoom(1.3);$('#photo-minus').onclick=()=>zoom(1/1.3);
  $('#photo-fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('#photo-workspace').requestFullscreen();}catch{$('#viewer-status').textContent='浏览器暂不支持全屏，请使用缩放按钮。';}};
  new ResizeObserver(fit).observe(viewport);
  window.PhotoViewer={setImage(w,h){width=w;height=h;fit();},fit,scale:()=>scale,state:()=>({zoom:scale/base,x:x/viewport.clientWidth,y:y/viewport.clientHeight}),restore(s){if(!s||![s.zoom,s.x,s.y].every(Number.isFinite))return;scale=base*Math.min(10,Math.max(1,s.zoom));x=s.x*viewport.clientWidth;y=s.y*viewport.clientHeight;paint();},focus(points){if(!points.length)return;const xs=points.map(p=>p.x+.5),ys=points.map(p=>p.y+.5),loX=Math.min(...xs),hiX=Math.max(...xs),loY=Math.min(...ys),hiY=Math.max(...ys);scale=Math.max(base,Math.min(base*5,viewport.clientWidth/(hiX-loX+width*.12),viewport.clientHeight/(hiY-loY+height*.12)));x=viewport.clientWidth/2-(loX+hiX)/2*scale;y=viewport.clientHeight/2-(loY+hiY)/2*scale;paint();}};
})();
