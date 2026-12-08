/* SkySolver TAN / TAN-SIP, zero-based pixel centres. Unknown projections fail closed.
   Reference: https://skysolver.app/api-docs (WCS and SIP conventions). */
(function(root){'use strict';
  const rad=Math.PI/180;
  function terms(a){return Array.isArray(a)&&a.length<=100&&a.every(t=>Array.isArray(t)&&t.length===3&&t.every(Number.isFinite)&&Number.isInteger(t[0])&&Number.isInteger(t[1])&&t[0]>=0&&t[1]>=0&&t[0]+t[1]<=9);}
  function poly(ts,x,y){let v=0,dx=0,dy=0;for(const [p,q,c]of ts){v+=c*x**p*y**q;if(p)dx+=c*p*x**(p-1)*y**q;if(q)dy+=c*q*x**p*y**(q-1);}return [v,dx,dy];}
  function create(solution){
    const w=solution?.wcs;if(!w)return null;
    if(w.ctype&&!['RA---TAN','RA---TAN-SIP'].includes(w.ctype))return null;
    if(!Array.isArray(w.crval)||w.crval.length!==2||!w.crval.every(Number.isFinite)||!Array.isArray(w.crpix)||w.crpix.length!==2||!w.crpix.every(Number.isFinite)||!Array.isArray(w.cd)||w.cd.length!==2||!w.cd.every(r=>Array.isArray(r)&&r.length===2&&r.every(Number.isFinite)))return null;
    const [[a,b],[c,d]]=w.cd,det=a*d-b*c;if(Math.abs(det)<1e-18)return null;
    const A=w.sip?.a||[],B=w.sip?.b||[];if(!terms(A)||!terms(B))return null;
    const ra0=w.crval[0]*rad,de0=w.crval[1]*rad;
    return {kind:A.length||B.length?'TAN-SIP':'TAN',project(ra,dec){
      if(![ra,dec].every(Number.isFinite)||Math.abs(dec)>90)return null;
      const dl=ra*rad-ra0,de=dec*rad,den=Math.sin(de0)*Math.sin(de)+Math.cos(de0)*Math.cos(de)*Math.cos(dl);
      if(den<=1e-8)return null;
      const xi=Math.cos(de)*Math.sin(dl)/den/rad,eta=(Math.cos(de0)*Math.sin(de)-Math.sin(de0)*Math.cos(de)*Math.cos(dl))/den/rad;
      const U=(d*xi-b*eta)/det,V=(-c*xi+a*eta)/det;let u=U,v=V;
      // Invert forward SIP with its Jacobian; do not rely on approximate inverse coefficients.
      for(let i=0;i<25;i++){
        const pa=poly(A,u,v),pb=poly(B,u,v),fu=u+pa[0]-U,fv=v+pb[0]-V;
        if(![u,v,fu,fv].every(Number.isFinite)||Math.max(Math.abs(u),Math.abs(v))>1e8)return null;
        if(Math.hypot(fu,fv)<1e-5)return {x:u+w.crpix[0],y:v+w.crpix[1]};
        const j=(1+pa[1])*(1+pb[2])-pa[2]*pb[1];if(Math.abs(j)<1e-12)return null;
        u-=((1+pb[2])*fu-pa[2]*fv)/j;v-=(-pb[1]*fu+(1+pa[1])*fv)/j;
      }return null;
    }};
  }
  // Sample the shorter great-circle arc, letting callers clip to the image rectangle.
  function arc(projector,a,b){
    const vec=s=>[Math.cos(s.dec*rad)*Math.cos(s.ra*rad),Math.cos(s.dec*rad)*Math.sin(s.ra*rad),Math.sin(s.dec*rad)];
    const av=vec(a),bv=vec(b),angle=Math.acos(Math.max(-1,Math.min(1,av.reduce((s,v,i)=>s+v*bv[i],0))));
    if(angle>Math.PI-.001)return [];
    const n=Math.max(2,Math.min(128,Math.ceil(angle/rad*4))),points=[];
    for(let i=0;i<=n;i++){const t=i/n,wa=angle<1e-8?1-t:Math.sin((1-t)*angle)/Math.sin(angle),wb=angle<1e-8?t:Math.sin(t*angle)/Math.sin(angle);const v=av.map((x,j)=>x*wa+bv[j]*wb);points.push(projector.project(Math.atan2(v[1],v[0])/rad,Math.atan2(v[2],Math.hypot(v[0],v[1]))/rad));}return points;
  }
  root.PhotoProjection={create,arc};
})(typeof window==='undefined'?globalThis:window);
