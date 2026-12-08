(()=>{'use strict';
const $=s=>document.querySelector(s);let configured=false,uploading=false,prepared=null,previewURL=null,current=null,timer=null,polling=false,selectionVersion=0;
const storageKey='guantian-photo-submission-v1';
let imageMeta=null,photoBound=false,loadingCache=true,cacheTimer=null;
async function fingerprint(blob){try{return [...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(v=>v.toString(16).padStart(2,'0')).join('');}catch{return null;}}
function saveRecent(){
  if(loadingCache||(!prepared&&!current))return;
  const snapshot=structuredClone({version:2,savedAt:Date.now(),photo:prepared,imageMeta,job:current,bound:photoBound,mode:$('#solver-mode').value,annotations:window.PhotoChinese?.state(),view:window.PhotoViewer?.state()});
  return window.PhotoCache.save(snapshot).then(()=>{$('#cache-status').textContent='已保存在此浏览器。切换页面或刷新后可恢复照片与结果；清除浏览器网站数据会删除记录。';}).catch(()=>{$('#cache-status').textContent='浏览器本地保存失败或空间不足，请下载结果JSON和解算用图后再离开。';});
}
function scheduleSave(){clearTimeout(cacheTimer);cacheTimer=setTimeout(saveRecent,300);}
function showPhoto(blob,meta){prepared=blob;imageMeta=meta;if(previewURL)URL.revokeObjectURL(previewURL);previewURL=URL.createObjectURL(blob);$('#photo-preview').src=previewURL;$('#preview-wrap').hidden=false;window.PhotoViewer.setImage(meta.width,meta.height);$('#download-photo').disabled=false;}
function updateBinding(){const show=!!prepared&&current?.status==='success'&&['skysolver','tetra3'].includes(current.provider)&&!photoBound;$('#bind-photo-panel').hidden=!show;$('#bind-photo-confirm').checked=false;$('#bind-photo-status').textContent=show?'关联只在本地进行，不会上传照片或重新解算。':'';}
let localReady=false;
let skyReady=false,networkLabel='',overlayURL=null;
const isLocal=()=>$('#solver-mode').value==='local';
const isSky=()=>$('#solver-mode').value==='skysolver';
let queryErrors=0,queryGeneration=0;
const stateNames={queued:'已提交，等待服务器分配任务…',solving:'正在解析恒星排列…',success:'解析成功。',failure:'未能解析这张照片。'};
async function api(url,options){const r=await fetch(url,options);let data;try{data=await r.json();}catch{throw Error('本地 API 不可用，请重新运行 node preview.cjs 后刷新页面。');}if(!r.ok){const e=Error((data.error||'请求失败')+(data.retryAfter?` 请等待至少${data.retryAfter}秒。`:''));e.status=r.status;e.stage=data.stage;throw e;}return data;}
function refreshButton(){$('#submit-photo').disabled=loadingCache||!(isLocal()?localReady:isSky()?skyReady:configured)||!prepared||uploading;$('#submit-photo').textContent=isLocal()?'在本机解析':isSky()?'发送到SkySolver解析':'上传并解析';}
function updateMode(){const local=isLocal(),sky=isSky();$('#consent').required=!local;$('.consent').hidden=local;$('.consent').lastChild.textContent=`我同意将处理后的照片发送给 ${sky?'skysolver.app':'nova.astrometry.net'} 进行解析。`;$('.consent').nextElementSibling.hidden=local;$('.consent').nextElementSibling.textContent=sky?'本次会发送处理后的照片。SkySolver官方声明仅在内存处理、不保存图片和结果。本浏览器会保存最近一次照片与结果，便于返回恢复。':'请求设为不公开，并禁止商业使用和修改；这不表示第三方不保存图片。本浏览器会保存最近一次照片与结果，便于返回恢复。';$('#local-note').hidden=!local;$('#setup').hidden=local||sky;$('#service-status').textContent=local?'本地Python模式，不依赖在线服务。':sky?'SkySolver无需API Key。'+networkLabel:(configured?'Astrometry.net API 已配置。':'尚未配置Astrometry.net API Key。')+networkLabel;refreshButton();}
$('#solver-mode').addEventListener('change',()=>{stop();$('#consent').checked=false;updateMode();scheduleSave();});
function stop(){queryGeneration++;clearTimeout(timer);timer=null;polling=false;$('#stop-poll').hidden=true;$('#resume-poll').hidden=!current||['tetra3','skysolver'].includes(current.provider)||current.status==='success';}
function link(parent,label,url){const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';parent.append(a);}
function display(job,options={}){current=job;try{if(['tetra3','skysolver'].includes(job.provider))sessionStorage.removeItem(storageKey);else sessionStorage.setItem(storageKey,JSON.stringify({id:job.id,submissionId:job.submissionId,submissionUrl:job.submissionUrl,status:job.status}));}catch{}
  photoBound=job.status==='success'&&!!prepared&&(options.bound??!job.imported);
  window.PhotoChinese?.setResult(job.status==='success'?job.result:null,photoBound,options.annotations);updateBinding();saveRecent();
  $('#job-status').textContent=job.message||stateNames[job.status]||'正在查询…';$('#submission-link').hidden=false;$('#submission-link').href=job.submissionUrl;$('#submission-link').textContent='在官方查看提交';
  $('#submission-link').hidden=!job.submissionUrl;
  if(job.status!=='success'||!job.result){$('#result').hidden=true;return;}
  $('#result').hidden=false;const c=job.result.calibration,box=$('#calibration');box.replaceChildren();
  const fields=job.provider==='tetra3'?[['ra','中心赤经','°'],['dec','中心赤纬','°'],['horizontalFov','水平视野','°'],['roll','tetra3旋转角','°']]:[['ra','中心赤经','°'],['dec','中心赤纬','°'],['orientation','图像旋转角','°'],['pixscale','像素尺度','角秒/像素'],['radius','视野半径','°']];
  for(const [key,label,unit]of fields){const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=Number.isFinite(c[key])?`${c[key].toFixed(4)} ${unit}`:'未提供';row.append(dt,dd);box.append(row);}
  $('#objects').replaceChildren();for(const name of job.result.objectsInField){const li=document.createElement('li');li.textContent=String(name);$('#objects').append(li);}if(!job.result.objectsInField.length)$('#objects').textContent='已确定天空方向，但服务没有返回目录目标名称。';
  if(job.provider==='tetra3'){
    $('#objects').replaceChildren();const match=job.result.matches;
    for(const id of match?.catalogIds||[]){const li=document.createElement('li');li.textContent=(match.catalog==='hip_main'?'HIP ':match.catalog+' ')+(Array.isArray(id)?id.join('-'):id);$('#objects').append(li);}
    const p=document.createElement('p');p.textContent=`匹配星点：${job.result.diagnostics.Matches}；残差：${Number(job.result.diagnostics.RMSE).toFixed(2)}角秒。匹配点坐标与目录编号可下载JSON；本地结果暂不提供WCS文件。`;$('#objects').append(p);
  }
  $('#objects').previousElementSibling.textContent=job.provider==='tetra3'?'下面列出解算器返回的HIP编号，中文标注与成员列表显示在照片旁。':'这些是服务返回的视野内目录目标，不代表每一个都已在照片中逐星检测确认。';
  $('#objects').previousElementSibling.previousElementSibling.textContent=job.provider==='tetra3'?'已匹配的恒星':'视野内的目录目标';
  $('#result > p.note:last-child').textContent=job.provider==='tetra3'?'可在下方匹配本地中文目录，完成后再次下载JSON可保留关联结果。':'已保留WCS与对应点文件入口；Astrometry.net结果的中文关联尚未接入。';
  $('#result-links').replaceChildren();for(const [key,label]of [['annotatedImage','官方标注图'],['wcs','WCS 文件'],['correspondences','匹配对应点'],['annotations','原始目录标注']])if(job.result.links[key])link($('#result-links'),label,job.result.links[key]);
  if(job.provider==='skysolver'){
    $('#objects').textContent=`实际匹配${job.result.diagnostics.matches??job.result.matches.stars.length}个星点（Gaia DR3），残差${Number(job.result.diagnostics.rms_px).toFixed(3)}像素。完整匹配点请下载JSON。`;
    $('#objects').previousElementSibling.textContent='这些是参与解算的Gaia匹配点，中文标注与成员列表显示在下方照片区域。';$('#objects').previousElementSibling.previousElementSibling.textContent='匹配星点';
    $('#result > p.note:last-child').textContent='已保留坐标模型与匹配点。官方标注采用西方星座；本地中文匹配在下方单独显示，匹配后再次下载JSON可保留关联结果。';
    if(job.result.solution.fits_header){const b=document.createElement('button');b.textContent='下载FITS WCS头';b.type='button';b.onclick=()=>download(job.result.solution.fits_header,'skysolver-wcs.hdr','text/plain');$('#result-links').append(b);}
    $('#annotate-photo').hidden=!!job.imported||!job.id||!photoBound;$('#annotation-state').textContent='可另外请求官方西方星座标注。中文标注在本地生成。';
  }
}
function download(content,name,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function clearOverlay(){window.PhotoChinese?.clear();if(overlayURL)URL.revokeObjectURL(overlayURL);overlayURL=null;$('#sky-overlay').hidden=true;$('#sky-overlay').removeAttribute('src');$('#overlay-control').hidden=true;$('#annotate-photo').hidden=true;$('#annotation-state').textContent='';}
$('#overlay-toggle').addEventListener('change',()=>{$('#sky-overlay').hidden=!$('#overlay-toggle').checked;});
$('#annotate-photo').addEventListener('click',async()=>{const job=current;if(job?.provider!=='skysolver')return;$('#annotate-photo').disabled=true;$('#annotation-state').textContent='正在生成官方标注…';try{const data=await api('/api/skysolver/annotations/'+job.id,{method:'POST'});if(current!==job||!prepared)return;if(overlayURL)URL.revokeObjectURL(overlayURL);overlayURL=URL.createObjectURL(new Blob([data.svg],{type:'image/svg+xml'}));$('#sky-overlay').src=overlayURL;$('#sky-overlay').hidden=false;$('#overlay-toggle').checked=true;$('#overlay-control').hidden=false;$('#annotation-state').textContent='Powered by SkySolver.app · 官方西方星座标注，尚未转换为中国星官。';}catch(e){if(current===job)$('#annotation-state').textContent='解算已成功，标注暂不可用：'+e.message;}finally{$('#annotate-photo').disabled=false;}});
async function poll(){if(!polling||!current)return;const selected=current,generation=queryGeneration;try{const job=await api('/api/astrometry/submissions/'+selected.submissionId);if(!polling||current!==selected||generation!==queryGeneration)return;queryErrors=0;display(job);if(['success','failure'].includes(job.status)){stop();return;}timer=setTimeout(poll,6000);}catch(e){if(!polling||current!==selected||generation!==queryGeneration)return;if((!e.status||e.status>=500)&&++queryErrors<=2){const seconds=queryErrors*10;$('#job-status').textContent=`暂时未能读取官方结果，${seconds}秒后自动重试（${queryErrors}/2）。已上传的照片无需重传。`;timer=setTimeout(poll,seconds*1000);return;}stop();$('#job-status').textContent=e.message+' 可点击“继续查询”，无需重复上传。';}}
function start(){stop();queryErrors=0;polling=true;$('#job-status').textContent='正在读取官方结果…';$('#stop-poll').hidden=false;$('#resume-poll').hidden=true;poll();}
function recover(submissionId){if(uploading)return;if(!Number.isSafeInteger(submissionId)||submissionId<1)return;stop();display({submissionId,status:'queued',submissionUrl:`https://nova.astrometry.net/status/${submissionId}`,imported:true},{bound:false});$('#submission-number').value=submissionId;start();}
$('#recover-form').addEventListener('submit',e=>{e.preventDefault();recover(Number($('#submission-number').value));});
$('#stop-poll').addEventListener('click',()=>{stop();$('#job-status').textContent='本页已停止查询，服务器上的任务仍可能继续。';});$('#resume-poll').addEventListener('click',start);
$('#photo-file').addEventListener('change',async()=>{const version=++selectionVersion;stop();const keep=current?.status==='success'?current:null;const saved=window.PhotoChinese?.state();photoBound=false;clearOverlay();prepared=null;imageMeta=null;$('#download-photo').disabled=true;refreshButton();$('#consent').checked=false;$('#preview-wrap').hidden=true;updateBinding();const f=$('#photo-file').files[0];if(!f)return;
  try{if(!['image/jpeg','image/png'].includes(f.type)||f.size>12*1024*1024)throw Error('请选择不超过12 MB的JPEG或PNG照片。');
    const bitmap=await createImageBitmap(f,{imageOrientation:'from-image'});const scale=Math.min(1,3072/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));if(!blob)throw Error('图片转换失败');const sha256=await fingerprint(blob);if(version!==selectionVersion)return;showPhoto(blob,{width:canvas.width,height:canvas.height,name:f.name,sha256});
    if(keep){const identity=keep.result.photoIdentity?.sha256;keep.imported=true;display(keep,{bound:!!identity&&identity===sha256,annotations:saved});}else {current=null;$('#result').hidden=true;}refreshButton();saveRecent();
  }catch(e){if(version===selectionVersion)$('#job-status').textContent=e.message;}
});
$('#upload-form').addEventListener('submit',async e=>{e.preventDefault();const local=isLocal(),sky=isSky();if(loadingCache||!prepared||uploading||(!local&&!$('#consent').checked))return;stop();current=null;photoBound=false;clearOverlay();updateBinding();uploading=true;refreshButton();$('#photo-file').disabled=true;$('#import-solution').disabled=true;$('#clear-photo-cache').disabled=true;$('#solver-mode').disabled=true;$('#result').hidden=true;$('#resume-poll').hidden=true;$('#submission-link').hidden=true;$('#job-status').textContent=local?'正在本机提取星点并匹配星表，请稍候…':`正在发送到 ${sky?'SkySolver':'Astrometry.net'}，请勿重复提交…`;saveRecent();
  try{const job=await api(local?'/api/local-solver/solve':sky?'/api/skysolver/solve':'/api/astrometry/upload',{method:'POST',headers:{'Content-Type':'image/jpeg',...(!local?{'X-Upload-Consent':'yes'}:{})},body:prepared});if(job.result)job.result.photoIdentity={...imageMeta};display(job);if(local||sky)stop();else start();if(job.status==='success')$('#photo-workspace').scrollIntoView({block:'start'});}
  catch(error){$('#job-status').textContent=error.message+(local?' 照片没有发送到外部网站。':sky||error.stage?'':' 本次未获得提交确认，请先到官网核对。');$('#resume-poll').hidden=true;}
  finally{uploading=false;$('#photo-file').disabled=false;$('#import-solution').disabled=false;$('#clear-photo-cache').disabled=false;$('#solver-mode').disabled=false;refreshButton();}
});
$('#download-result').addEventListener('click',()=>{if(!current?.result)return;download(JSON.stringify(current,null,2),current.provider==='skysolver'?'skysolver-result.json':current.provider==='tetra3'?'tetra3-result.json':`astrometry-${current.submissionId}.json`,'application/json');});
$('#import-solution').addEventListener('change',async()=>{
  if(uploading)return;const file=$('#import-solution').files[0],version=selectionVersion;if(!file)return;
  try{
    if(file.size>8*1024*1024)throw Error('解析JSON不得超过8 MB。');
    const d=JSON.parse(await file.text());if(uploading||version!==selectionVersion||file!==$('#import-solution').files[0])return;
    const r=d?.result;
    if(d?.status!=='success'||!r||!['skysolver','tetra3'].includes(r.provider)||!r.matches||!r.calibration||typeof r.calibration!=='object')throw Error('请选择本项目下载的SkySolver或tetra3成功结果JSON。');
    if(![r.image?.width,r.image?.height].every(n=>Number.isSafeInteger(n)&&n>0&&n<=100000))throw Error('解析结果缺少有效图像尺寸。');
    const rows=r.provider==='skysolver'?r.matches.stars:r.matches.catalogIds;
    if(!Array.isArray(rows)||rows.length>20000)throw Error('解析结果缺少有效匹配点。');
    if(r.provider==='tetra3'&&(r.matches.catalog!=='hip_main'||!Array.isArray(r.matches.centroidsYX)||!Array.isArray(r.matches.starsRaDecMagnitude)))throw Error('本地结果缺少HIP编号与像素坐标。');
    // Imported files provide data, never executable links or markup.
    r.links={};r.objectsInField=[];r.diagnostics=r.diagnostics&&typeof r.diagnostics==='object'?r.diagnostics:{};
    r.solution=r.solution&&typeof r.solution==='object'?r.solution:{};
    if(typeof r.solution.fits_header!=='string')delete r.solution.fits_header;
    stop();clearOverlay();const same=!!prepared&&!!imageMeta?.sha256&&r.photoIdentity?.sha256===imageMeta.sha256;display({status:'success',provider:r.provider,result:r,imported:true,message:'已导入本地结果。中文标注在本地生成，选择对应照片后即可叠加。'},{bound:same});$('#annotate-photo').hidden=true;
  }catch(e){$('#chinese-status').textContent=e.message;}
});
api('/api/skysolver/config').then(c=>{skyReady=c.available;refreshButton();}).catch(()=>{if(isSky())$('#service-status').textContent='SkySolver本地接口不可用，请重启预览服务后刷新。';});
api('/api/local-solver/config').then(c=>{localReady=c.available;$('#local-status').textContent=localReady?`本地备选已就绪（${c.database.min_fov}°–${c.database.max_fov}°视野），在线连接失败时可切换使用。`:c.message;refreshButton();}).catch(()=>{$('#local-status').textContent='本地解析接口不可用，请重启预览服务后刷新。';});
api('/api/astrometry/config').then(c=>{configured=c.configured;networkLabel=c.networkMode==='direct'?'连接模式：Node 直连。':c.networkMode==='environment-proxy'?'连接模式：Node 代理模式。':'';$('#setup').open=!configured;updateMode();}).catch(e=>{if(!isSky()&&!isLocal())$('#service-status').textContent=e.message;});
$('#bind-photo').onclick=()=>{if(!prepared||!current?.result)return;if(!$('#bind-photo-confirm').checked){$('#bind-photo-status').textContent='请先确认照片与结果对应，避免标注落在错误照片上。';return;}const size=current.result.image,ratio=imageMeta.width/imageMeta.height;if(Math.abs(ratio/(size.width/size.height)-1)>.003){$('#bind-photo-status').textContent='照片长宽比与解算结果不一致，请选择未经裁剪、方向一致的原照片。';return;}photoBound=true;window.PhotoChinese.setBound(true);updateBinding();saveRecent();};
$('#download-photo').onclick=()=>{if(prepared)download(prepared,'guantian-solved-photo.jpg','image/jpeg');};
$('#clear-photo-cache').onclick=async()=>{if(uploading)return;selectionVersion++;clearTimeout(cacheTimer);loadingCache=true;stop();current=null;prepared=null;imageMeta=null;photoBound=false;clearOverlay();$('#preview-wrap').hidden=true;$('#result').hidden=true;$('#photo-file').value='';$('#import-solution').value='';$('#download-photo').disabled=true;if(previewURL)URL.revokeObjectURL(previewURL);previewURL=null;updateBinding();try{sessionStorage.removeItem(storageKey);await window.PhotoCache.clear();$('#cache-status').textContent='本地照片与结果已清除。';$('#job-status').textContent='还没有上传照片。';}catch{$('#cache-status').textContent='清除本地记录失败，可在浏览器设置中清除此站点的数据。';}finally{loadingCache=false;refreshButton();}};
window.addEventListener('photo-annotation-change',scheduleSave);
window.addEventListener('photo-view-change',scheduleSave);
// Finish the last local write before ordinary in-project navigation.
document.addEventListener('click',async e=>{const a=e.target.closest('a[href]');if(!a||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||a.target||a.hasAttribute('download'))return;const dest=new URL(a.href,location.href);if(dest.origin!==location.origin||dest.pathname===location.pathname||(!prepared&&!current)||loadingCache)return;e.preventDefault();clearTimeout(cacheTimer);await saveRecent();location.assign(dest.href);});
updateMode();$('#photo-file').disabled=true;$('#import-solution').disabled=true;$('#clear-photo-cache').disabled=true;
(async()=>{try{const saved=await window.PhotoCache.read();if(saved?.version===2){if(saved.photo instanceof Blob&&saved.imageMeta?.width>0&&saved.imageMeta?.height>0)showPhoto(saved.photo,saved.imageMeta);if(['local','online','skysolver'].includes(saved.mode))$('#solver-mode').value=saved.mode;if(saved.job){const job=saved.job;job.imported=true;display(job,{bound:!!saved.bound,annotations:saved.annotations});}if(saved.view)requestAnimationFrame(()=>window.PhotoViewer.restore(saved.view));$('#cache-status').textContent='已恢复最近一次照片、结果与标注设置，无需重新上传。';}}catch{$('#cache-status').textContent='未能读取浏览器本地记录，可导入已下载的JSON与对应照片。';}finally{loadingCache=false;$('#photo-file').disabled=false;$('#import-solution').disabled=false;$('#clear-photo-cache').disabled=false;updateMode();try{const requested=Number(new URLSearchParams(location.search).get('submission'));const previous=JSON.parse(sessionStorage.getItem(storageKey)||'null');if(requested)recover(requested);else if(!current&&previous?.submissionId)recover(previous.submissionId);}catch{}}})();
window.addEventListener('pagehide',()=>{stop();clearTimeout(cacheTimer);saveRecent();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(cacheTimer);saveRecent();}});
})();
