const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
function createLocalSolver({root,runWorker}={}){
  let busy=false;
  const python=process.env.TETRA3_PYTHON||path.join(root,'.local/tetra3-venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
  const run=runWorker||((bytes,check=false)=>new Promise((resolve,reject)=>{
    if(!fs.existsSync(python))return reject(Error('本地解析器尚未安装，请运行 python tools/setup-tetra3.py。'));
    const child=spawn(python,[path.join(root,'server/tetra3_worker.py'),...(check?['--check']:[])],{cwd:root,windowsHide:true,stdio:['pipe','pipe','ignore'],env:{...process.env,PYTHONIOENCODING:'utf-8'}});
    let stdout='',settled=false;
    const timer=setTimeout(()=>{child.kill();finish(Error('本地解析超时，请使用星点更清晰、视野适合的照片。'));},check?30000:60000);
    function finish(error,data){if(settled)return;settled=true;clearTimeout(timer);error?reject(error):resolve(data);}
    child.on('error',()=>finish(Error('无法启动本地 Python 解析器。')));
    child.stdout.on('data',d=>{stdout+=d;if(stdout.length>4*1024*1024){child.kill();finish(Error('本地结果超过大小限制。'));}});
    child.on('close',code=>{if(settled)return;try{const data=JSON.parse(stdout);if(code||data.status==='error')return finish(Error(data.message||'本地解析器执行失败。'));finish(null,data);}catch{finish(Error('本地解析器返回了无效结果。'));}});
    child.stdin.on('error',()=>{});child.stdin.end(bytes||Buffer.alloc(0));
  }));
  function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
  return async(req,res,url)=>{
    if(!url.pathname.startsWith('/api/local-solver/'))return false;
    try{
      const host=new URL('http://'+req.headers.host);
      if(!['127.0.0.1','localhost','[::1]'].includes(host.hostname)||(req.headers.origin&&req.headers.origin!==host.origin)){send(res,403,{error:'仅允许本机同源访问。'});return true;}
      if(req.method==='GET'&&url.pathname==='/api/local-solver/config'){
        try{send(res,200,await run(null,true));}catch(e){send(res,200,{available:false,provider:'tetra3',message:e.message});}return true;
      }
      if(req.method!=='POST'||url.pathname!=='/api/local-solver/solve'){send(res,404,{error:'接口不存在。'});return true;}
      if(busy){send(res,429,{error:'本地已有解析任务，请等待完成。'});return true;}
      const limit=12*1024*1024;if(Number(req.headers['content-length'])>limit){send(res,413,{error:'图片超过12 MB。'});return true;}
      busy=true;
      try{
        let size=0;const chunks=[];
        for await(const chunk of req){size+=chunk.length;if(size>limit){send(res,413,{error:'图片超过12 MB。'});return true;}chunks.push(chunk);}
        const bytes=Buffer.concat(chunks);
        const jpeg=bytes.length>3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
        const png=bytes.length>8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
        if(!jpeg&&!png){send(res,415,{error:'请选择JPEG或PNG照片。'});return true;}
        send(res,200,await run(bytes,false));
      }finally{busy=false;}
    }catch(e){send(res,503,{error:e.message||'本地解析失败。'});}return true;
  };
}
module.exports={createLocalSolver};
