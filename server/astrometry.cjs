// Online-only adapter. Credentials and Nova sessions never leave the local server.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const NOVA='https://nova.astrometry.net';
class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}
function createAstrometry({root,fetchImpl=fetch,keyProvider,now=Date.now}={}){
  const records=new Map();let uploading=false;
  const key=keyProvider||(()=>{if(process.env.ASTROMETRY_API_KEY)return process.env.ASTROMETRY_API_KEY.trim();try{return JSON.parse(fs.readFileSync(path.join(root,'.local/astrometry.json'),'utf8')).apiKey?.trim()||'';}catch{return '';}});
  async function call(endpoint,body){
    let r;
    for(let attempt=0;attempt<(body?1:2);attempt++){
      try{
        r=await fetchImpl(NOVA+'/api/'+endpoint,{method:body?'POST':'GET',body,redirect:'error',signal:AbortSignal.timeout(body?45000:20000)});
        if(!body&&attempt===0&&[502,503,504].includes(r.status)){await r.body?.cancel();continue;}
        break;
      }catch{
        if(!body&&attempt===0)continue;
        throw new ApiError(502,body?'连接 Astrometry.net 超时或中断。':'读取官方结果暂时失败（网络连接超时或中断），不代表照片解算失败。');
      }
    }
    if(!r.ok)throw new ApiError(502,`Astrometry.net 返回 HTTP ${r.status}，请稍后重试。`);
    let data;try{data=await r.json();}catch{throw new ApiError(502,'Astrometry.net 返回了无法读取的结果。');}
    if(data.status==='error')throw new ApiError(502,'Astrometry.net 拒绝了请求，请检查 API Key 或到官方网站查看状态。');
    return data;
  }
  function json(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
  function view(record){return {id:record.id,submissionId:record.submissionId,status:record.status,jobId:record.jobId||null,result:record.result||null,message:record.message||'',submissionUrl:`${NOVA}/status/${record.submissionId}`};}
  async function readImage(req){
    const limit=12*1024*1024;
    if(Number(req.headers['content-length'])>limit)throw new ApiError(413,'图片超过12 MB，请缩小后上传。');
    const chunks=[];let length=0;
    for await(const chunk of req){length+=chunk.length;if(length>limit)throw new ApiError(413,'图片超过12 MB，请缩小后上传。');chunks.push(chunk);}
    const bytes=Buffer.concat(chunks);
    const jpeg=bytes.length>3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
    const png=bytes.length>8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    if(!jpeg&&!png)throw new ApiError(415,'请上传 JPEG 或 PNG 星空照片。');
    return {bytes,type:jpeg?'image/jpeg':'image/png',name:jpeg?'sky.jpg':'sky.png'};
  }
  async function refresh(record){
    if(record.status==='success')return;
    if(record.pending)return record.pending;
    if(record.checked&&now()-record.checked<4000)return;
    record.pending=(async()=>{
      const sub=await call(`submissions/${record.submissionId}`);
      record.message='';
      const jobs=[...new Set([...(sub.jobs||[]),...(sub.job_calibrations||[]).map(x=>x[0])])].filter(x=>Number.isSafeInteger(x)&&x>0);
      let failed=0;
      for(const job of jobs){
        // info includes status and calibration, avoiding a separate status round trip.
        const info=await call(`jobs/${job}/info/`),c=info.calibration;
        if(info.status==='failure'){failed++;continue;}
        if(info.status!=='success')continue;
        if(!c||!Number.isFinite(c.ra)||!Number.isFinite(c.dec))throw new ApiError(502,'解析器已完成，但坐标结果尚不可用，请继续查询。');
        // A WCS file and correspondence table are preserved as handoff links; no guessed HIP matches.
        record.jobId=job;record.result={schemaVersion:1,provider:'astrometry.net',calibration:c,
          objectsInField:Array.isArray(info.objects_in_field)?info.objects_in_field:[],
          machineTags:Array.isArray(info.machine_tags)?info.machine_tags:[],
          links:{job:`${NOVA}/joblog/${job}`,wcs:`${NOVA}/wcs_file/${job}`,correspondences:`${NOVA}/corr_file/${job}`,annotations:`${NOVA}/api/jobs/${job}/annotations/`,annotatedImage:`${NOVA}/annotated_display/${job}`},
          association:{status:'not_started',note:'视野内目录目标不等于逐星检测结果；尚未关联中国星官。'}};
        record.status='success';return;
      }
      // Submission preprocessing finishing does not mean solve jobs have finished.
      // Nova serializes unset timestamps as the string "None" and may return null jobs.
      const pendingJobs=(sub.jobs||[]).some(x=>x==null);
      if((jobs.length>0&&!pendingJobs&&failed===jobs.length)||(!jobs.length&&sub.error_message)){record.status='failure';record.message='官方报告本次任务失败，可重新查询确认状态，或在官方查看详情。';}
      else record.status=jobs.length?'solving':'queued';
    })();
    try{await record.pending;record.checked=now();}finally{record.pending=null;}
  }
  return async function handle(req,res,url){
    if(!url.pathname.startsWith('/api/astrometry/'))return false;
    try{
      // Local-only endpoint. Prevent cross-origin pages using the configured key.
      const allowed=new Set(['127.0.0.1','localhost','[::1]']);
      const host=new URL('http://'+req.headers.host);
      if(!allowed.has(host.hostname))throw new ApiError(403,'仅允许本机访问。');
      if(req.headers.origin&&req.headers.origin!==host.origin)throw new ApiError(403,'不允许跨站请求。');
      if(req.method==='GET'&&url.pathname==='/api/astrometry/config'){json(res,200,{configured:!!key(),mode:'online',provider:NOVA,networkMode:require('./preview-network.cjs').networkMode()});return true;}
      const submission=url.pathname.match(/^\/api\/astrometry\/submissions\/([1-9][0-9]*)$/);
      if(req.method==='GET'&&submission){
        const submissionId=Number(submission[1]);
        if(!Number.isSafeInteger(submissionId))throw new ApiError(400,'提交编号无效。');
        let record=[...records.values()].find(r=>r.submissionId===submissionId);
        if(!record){
          record={id:crypto.randomUUID(),submissionId,status:'queued',created:now()};
          while(records.size>=30)records.delete(records.keys().next().value);
          records.set(record.id,record);
        }
        await refresh(record);json(res,200,view(record));return true;
      }
      if(req.method==='POST'&&url.pathname==='/api/astrometry/upload'){
        if(req.headers['x-upload-consent']!=='yes')throw new ApiError(400,'请先确认将照片发送到 Astrometry.net。');
        const apiKey=key();if(!apiKey)throw new ApiError(503,'尚未配置 API Key，请按页面说明配置本地服务。');
        if(uploading)throw new ApiError(429,'另一张照片正在上传，请稍后再试。');
        uploading=true;
        let stage='image';
        try{
          const img=await readImage(req);
          stage='login';
          const login=await call('login',new URLSearchParams({'request-json':JSON.stringify({apikey:apiKey})}));
          if(login.status!=='success'||!login.session)throw new ApiError(401,'API Key 验证失败，请检查配置。');
          const form=new FormData();form.set('request-json',JSON.stringify({session:login.session,publicly_visible:'n',allow_commercial_use:'n',allow_modifications:'n',downsample_factor:2,crpix_center:true}));
          form.set('file',new Blob([img.bytes],{type:img.type}),img.name);
          stage='upload';
          const uploaded=await call('upload',form);
          if(!Number.isSafeInteger(uploaded.subid)||uploaded.subid<1)throw new ApiError(502,'未收到有效提交编号，请先到官方网站确认是否已提交。');
          const record={id:crypto.randomUUID(),submissionId:uploaded.subid,status:'queued',created:now()};
          while(records.size>=30)records.delete(records.keys().next().value);
          records.set(record.id,record);json(res,202,view(record));
        }catch(e){
          e.stage=stage;
          if(e.status&&stage==='login')e.message='登录接口未成功，本次照片尚未发送。'+e.message;
          if(e.status&&stage==='upload')e.message='上传阶段未收到有效确认，提交结果未知，请到官网确认后再操作。'+e.message;
          throw e;
        }finally{uploading=false;}
        return true;
      }
      const match=url.pathname.match(/^\/api\/astrometry\/jobs\/([a-f0-9-]{36})$/);
      if(req.method==='GET'&&match){const record=records.get(match[1]);if(!record)throw new ApiError(404,'本地任务记录已失效。若已提交，请到官方网站查看，不要直接重复上传。');await refresh(record);json(res,200,view(record));return true;}
      throw new ApiError(404,'接口不存在。');
    }catch(e){json(res,e.status||500,{error:e.status?e.message:'本地服务处理失败。',...(e.stage?{stage:e.stage}:{})});return true;}
  };
}
module.exports={createAstrometry};
