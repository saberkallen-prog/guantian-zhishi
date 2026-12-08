/* Layered precipitation and animated, code-native natural close-ups. */
(() => {
  const random=n=>{const x=Math.sin(n*127.1+31.7)*43758.5453;return x-Math.floor(x);};
  function flake(ctx,x,y,r,angle,opacity){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.strokeStyle=`rgba(253,255,249,${opacity})`;ctx.lineWidth=Math.max(.7,r*.085);ctx.lineCap='round';
    for(let arm=0;arm<6;arm++){ctx.rotate(Math.PI/3);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-r);for(const p of [.48,.73]){ctx.moveTo(0,-r*p);ctx.lineTo(-r*.20,-r*(p+.13));ctx.moveTo(0,-r*p);ctx.lineTo(r*.20,-r*(p+.13));}ctx.stroke();}ctx.restore();
  }
  function drawAtmosphere(ctx,w,h,time,profile,still=false,options={}){
    const {rain,snow}=profile;
    const densityScale=options.densityScale??1;
    const night=Boolean(options.night);
    if(rain>.005){
      ctx.fillStyle=night?`rgba(18,38,40,${rain*.22})`:`rgba(39,70,64,${rain*.13})`;ctx.fillRect(0,0,w,h);
      const dropCount=Math.floor(180*rain*densityScale);
      for(let i=0;i<dropCount;i++){
        const depth=.3+random(i+8)*.7;
        const y=(random(i+14)*h+(still?0:time*(175+depth*150)))%(h+60)-30;
        const x=(random(i+4)*w-(still?0:time*35))%w;
        ctx.strokeStyle=night?`rgba(185,218,214,${.24+depth*.35})`:`rgba(221,241,231,${.25+depth*.4})`;ctx.lineWidth=.4+depth*1.1;
        ctx.beginPath();ctx.moveTo((x+w)%w,y);ctx.lineTo((x+w)%w-5*depth,y+12+depth*22);ctx.stroke();
      }
      const rippleCount=options.surfaceWater?Math.floor(15*rain*densityScale):0;
      for(let i=0;i<rippleCount;i++){
        const phase=still?.5:(time*.8+random(i+9))%1;
        ctx.strokeStyle=night?`rgba(188,224,218,${(1-phase)*.28})`:`rgba(235,249,236,${(1-phase)*.32})`;ctx.lineWidth=.8;
        ctx.beginPath();ctx.ellipse(random(i+84)*w,h*(.56+random(i+98)*.43),2+phase*12,1+phase*3,0,0,Math.PI*2);ctx.stroke();
      }
    }
    if(snow>.005){
      ctx.fillStyle=night?`rgba(28,48,54,${snow*.20})`:`rgba(216,232,231,${snow*.16})`;ctx.fillRect(0,0,w,h);
      const flakeCount=Math.floor(175*snow*densityScale);
      for(let i=0;i<flakeCount;i++){
        const depth=.2+random(i+54)*.8;
        const y=(random(i+14)*h+(still?0:time*(18+depth*33)))%(h+40)-20;
        const x=random(i+4)*w+(still?0:Math.sin(time*.6+i)*18);
        if(depth>.87)flake(ctx,x,y,3+depth*3,time*.2+i,.75);
        else {ctx.fillStyle=`rgba(250,254,249,${.38+depth*.55})`;ctx.beginPath();ctx.arc(x,y,1+depth*2,0,Math.PI*2);ctx.fill();}
      }
    }
  }
  window.FarmWeather={drawAtmosphere};
})();
