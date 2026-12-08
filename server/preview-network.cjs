// Use the user's existing proxy, never a bundled or third-party proxy service.
const {execFileSync,spawnSync}=require('node:child_process');
function windowsProxy(){
  if(process.platform!=='win32')return '';
  try{
    const text=execFileSync('reg.exe',['query','HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings'],{encoding:'utf8',windowsHide:true,timeout:3000});
    if(!/ProxyEnable\s+REG_DWORD\s+0x1\b/.test(text))return '';
    return text.match(/ProxyServer\s+REG_SZ\s+([^\r\n]+)/)?.[1].trim()||'';
  }catch{return '';}
}
function selectProxy(env,system=''){
  if(env.ASTROMETRY_PROXY==='direct')return '';
  let proxy=env.ASTROMETRY_PROXY||env.https_proxy||env.HTTPS_PROXY||env.http_proxy||env.HTTP_PROXY||system;
  if(!proxy)return '';
  if(proxy.includes('='))proxy=proxy.split(';').find(x=>x.trim().startsWith('https='))?.split('=').slice(1).join('=')||'';
  if(!proxy)return '';
  if(!proxy.includes('://'))proxy='http://'+proxy;
  try{const u=new URL(proxy);return ['http:','https:'].includes(u.protocol)?u.href:'';}catch{return '';}
}
function directLaunch(env,args){
  const cleaned={...env,NODE_USE_ENV_PROXY:'0',NO_PROXY:'*',no_proxy:'*'};
  for(const name of Object.keys(cleaned))if(/^(https?|all)_proxy$/i.test(name))delete cleaned[name];
  cleaned.NODE_OPTIONS=(env.NODE_OPTIONS||'').replace(/(?:"|')?--use[-_]env[-_]proxy(?:"|')?(?=\s|$)/g,'').trim();
  return {env:cleaned,args:args.filter(x=>!/^--use[-_]env[-_]proxy$/.test(x))};
}
function networkMode(){
  const enabled=process.env.NODE_USE_ENV_PROXY==='1'||process.execArgv.some(x=>/^--use[-_]env[-_]proxy$/.test(x))||/--use[-_]env[-_]proxy/.test(process.env.NODE_OPTIONS||'');
  return enabled?'environment-proxy':'direct';
}
function restartWithProxy(entry){
  // Explicit direct mode must take precedence over inherited Node proxy flags.
  if(process.env.ASTROMETRY_PROXY==='direct'){
    const clean=directLaunch(process.env,process.execArgv);
    if(networkMode()!=='direct'||Object.keys(process.env).some(k=>/^(https?|all)_proxy$/i.test(k))){
      const child=spawnSync(process.execPath,[...clean.args,entry,...process.argv.slice(2)],{stdio:'inherit',windowsHide:true,env:clean.env});
      process.exitCode=child.status??1;return true;
    }
    console.log('Network: direct (Node proxy disabled; OS/VPN routing is unchanged).');return false;
  }
  if(process.env.NODE_USE_ENV_PROXY==='1'||process.execArgv.includes('--use-env-proxy'))return false;
  const proxy=selectProxy(process.env,windowsProxy());if(!proxy)return false;
  if(!process.allowedNodeEnvironmentFlags.has('--use-env-proxy')){
    console.warn('Proxy detected: use Node.js 24.5+ to enable proxy support.');return false;
  }
  const bypass=[process.env.no_proxy||process.env.NO_PROXY||'','localhost','127.0.0.1','::1'].filter(Boolean).join(',');
  console.log('Network: using your configured proxy; localhost bypasses the proxy.');
  const child=spawnSync(process.execPath,[...process.execArgv,'--use-env-proxy',entry,...process.argv.slice(2)],{stdio:'inherit',windowsHide:true,env:{...process.env,HTTPS_PROXY:proxy,https_proxy:proxy,NO_PROXY:bypass,no_proxy:bypass,NODE_USE_ENV_PROXY:'1'}});
  process.exitCode=child.status??1;return true;
}
module.exports={restartWithProxy,selectProxy,directLaunch,networkMode};
