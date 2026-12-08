const crypto=require('node:crypto');
const BASE='https://skysolver.app/api/v1';
class SkyError extends Error{constructor(status,message,retryAfter){super(message);this.status=status;this.retryAfter=retryAfter;}}
function createSkySolver({fetchImpl=fetch,now=Date.now}={}){
  const records=new Map();let busy=false;
  function send(res,status,data,retryAfter){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...(retryAfter?{'Retry-After':String(retryAfter)}:{})});res.end(JSON.stringify(data));}
  async function post(endpoint,data,svg=false){
    let r,text;
    try{
      r=await fetchImpl(BASE+endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(60000)});
      // Bound remote output before retaining it in memory.
      const chunks=[];let length=0;
      for await(const part of r.body){length+=part.length;if(length>8*1024*1024)throw new SkyError(502,'SkySolver结果超过大小限制。');chunks.push(Buffer.from(part));}
      text=Buffer.concat(chunks).toString('utf8');
    }catch(e){if(e instanceof SkyError)throw e;throw new SkyError(502,'连接SkySolver超时或中断。请求未自动重发，请稍后再试或选择本地解析。');}
    if(!r.ok){
      const retry=Number(r.headers.get('retry-after'));
      if(r.status===429)throw new SkyError(429,'SkySolver繁忙或已达到请求限额，请按提示等待后再试。',Number.isFinite(retry)&&retry>0?Math.ceil(retry):60);
      throw new SkyError(r.status>=500?503:400,`SkySolver拒绝本次请求（HTTP ${r.status}）。请检查图片格式或稍后重试。`);
    }
    if(svg){if(!text.includes('<svg'))throw new SkyError(502,'SkySolver未返回有效标注图。');return text;}
    try{return JSON.parse(text);}catch{throw new SkyError(502,'SkySolver返回的结果无法读取。');}
  }
  function prune(){for(const [id,r] of records)if(now()-r.created>30*60*1000)records.delete(id);while(records.size>=10)records.delete(records.keys().next().value);}
  return async(req,res,url)=>{
    if(!url.pathname.startsWith('/api/skysolver/'))return false;
    try{
      const host=new URL('http://'+req.headers.host);
      if(!['127.0.0.1','localhost','[::1]'].includes(host.hostname)||(req.headers.origin&&req.headers.origin!==host.origin))throw new SkyError(403,'仅允许本机同源访问。');
      if(req.method==='GET'&&url.pathname==='/api/skysolver/config'){send(res,200,{available:true,provider:'skysolver',requiresKey:false});return true;}
      if(req.method==='POST'&&url.pathname==='/api/skysolver/solve'){
        if(req.headers['x-upload-consent']!=='yes')throw new SkyError(400,'请先确认将照片发送到SkySolver。');
        if(busy)throw new SkyError(429,'已有一张照片正在请求SkySolver，请等待完成。',5);
        if(Number(req.headers['content-length'])>12*1024*1024)throw new SkyError(413,'图片超过12 MB。');
        busy=true;
        try{
          let size=0;const chunks=[];for await(const part of req){size+=part.length;if(size>12*1024*1024)throw new SkyError(413,'图片超过12 MB。');chunks.push(part);}
          const bytes=Buffer.concat(chunks);
          const jpeg=bytes.length>3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
          const png=bytes.length>8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
          if(!jpeg&&!png)throw new SkyError(415,'请选择JPEG或PNG图片。');
          const solution=await post('/solve/image',{image:bytes.toString('base64'),time_limit_ms:12000,epoch:'J2000'});
          if(solution.solved===false){send(res,200,{provider:'skysolver',status:'failure',message:'SkySolver未找到可靠匹配。可换星点更清晰的照片，或尝试其他解析方式。',result:null});return true;}
          // All-sky projection solutions can legitimately have a null center and no FITS header.
          if(solution.solved!==true||!Number.isInteger(solution.width)||!Number.isInteger(solution.height)||(!solution.wcs&&!solution.projection))throw new SkyError(502,'SkySolver结果缺少有效的图像坐标模型。');
          const id=crypto.randomUUID();prune();records.set(id,{solution,created:now(),svg:null,pending:null});
          send(res,200,{id,provider:'skysolver',status:'success',message:'SkySolver解析成功。已保留坐标模型和匹配星点。',result:{schemaVersion:1,provider:'skysolver',
            calibration:{ra:solution.center?.ra??null,dec:solution.center?.dec??null,orientation:solution.rotation_deg??null,pixscale:solution.scale_arcsec??null,horizontalFov:solution.fov?.width_deg??null,verticalFov:solution.fov?.height_deg??null},
            image:{width:solution.width,height:solution.height,coordinates:'x,y; top-left pixel center (0,0)'},
            diagnostics:solution.stats||{},matches:{catalog:'Gaia DR3',columns:['x','y','ra','dec','magnitude'],stars:solution.matched||[]},
            solution,objectsInField:[],links:{},association:{status:'not_started',note:'Gaia匹配点尚未交叉匹配到HIP，官方西方星座标注不是中国星官。'}}});
        }finally{busy=false;}return true;
      }
      const match=url.pathname.match(/^\/api\/skysolver\/annotations\/([a-f0-9-]{36})$/);
      if(req.method==='POST'&&match){
        const r=records.get(match[1]);if(!r||now()-r.created>30*60*1000)throw new SkyError(410,'本地标注记录已过期，请保存解算JSON；服务重启后不会保留标注记录。');
        if(!r.svg){if(!r.pending)r.pending=post('/annotate',{solution:r.solution,format:'svg'} ,true).then(svg=>r.svg=svg).finally(()=>r.pending=null);await r.pending;}
        send(res,200,{svg:r.svg,provider:'skysolver'});return true;
      }
      throw new SkyError(404,'接口不存在。');
    }catch(e){send(res,e.status||500,{error:e.status?e.message:'SkySolver本地适配接口异常。',...(e.retryAfter?{retryAfter:e.retryAfter}:{})},e.retryAfter);return true;}
  };
}
module.exports={createSkySolver};
