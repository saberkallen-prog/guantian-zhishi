(()=>{'use strict';
const $=s=>document.querySelector(s);let configured=false,uploading=false,prepared=null,previewURL=null,current=null,timer=null,polling=false,selectionVersion=0;
const storageKey='guantian-photo-submission-v1';
const stateNames={queued:'已提交，等待服务器分配任务…',solving:'正在解析恒星排列…',success:'解析成功。',failure:'未能解析这张照片。'};
async function api(url,options){const r=await fetch(url,options);let data;try{data=await r.json();}catch{throw Error('本地 API 不可用，请重新运行 node preview.cjs 后刷新页面。');}if(!r.ok)throw Error(data.error||'请求失败');return data;}
function refreshButton(){$('#submit-photo').disabled=!configured||!prepared||uploading;}
function stop(){clearTimeout(timer);timer=null;polling=false;$('#stop-poll').hidden=true;$('#resume-poll').hidden=!current||['success','failure'].includes(current.status);}
function link(parent,label,url){const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';parent.append(a);}
function display(job){current=job;try{sessionStorage.setItem(storageKey,JSON.stringify({id:job.id,submissionId:job.submissionId,submissionUrl:job.submissionUrl,status:job.status}));}catch{}
  $('#job-status').textContent=job.message||stateNames[job.status]||'正在查询…';$('#submission-link').hidden=false;$('#submission-link').href=job.submissionUrl;
  if(job.status!=='success'||!job.result){$('#result').hidden=true;return;}
  $('#result').hidden=false;const c=job.result.calibration,box=$('#calibration');box.replaceChildren();
  for(const [key,label,unit]of [['ra','中心赤经','°'],['dec','中心赤纬','°'],['orientation','图像旋转角','°'],['pixscale','像素尺度','角秒/像素'],['radius','视野半径','°']]){const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=Number.isFinite(c[key])?`${c[key].toFixed(4)} ${unit}`:'未提供';row.append(dt,dd);box.append(row);}
  $('#objects').replaceChildren();for(const name of job.result.objectsInField){const li=document.createElement('li');li.textContent=String(name);$('#objects').append(li);}if(!job.result.objectsInField.length)$('#objects').textContent='已确定天空方向，但服务没有返回目录目标名称。';
  $('#result-links').replaceChildren();for(const [key,label]of [['annotatedImage','官方标注图'],['wcs','WCS 文件'],['correspondences','匹配对应点'],['annotations','原始目录标注']])link($('#result-links'),label,job.result.links[key]);
}
async function poll(){if(!polling||!current)return;const id=current.id;try{const job=await api('/api/astrometry/jobs/'+id);if(!polling||current?.id!==id)return;display(job);if(['success','failure'].includes(job.status)){stop();return;}timer=setTimeout(poll,6000);}catch(e){if(current?.id!==id)return;stop();$('#job-status').textContent=e.message+' 可点击“继续查询”，无需重复上传。';}}
function start(){stop();polling=true;$('#stop-poll').hidden=false;$('#resume-poll').hidden=true;poll();}
$('#stop-poll').addEventListener('click',()=>{stop();$('#job-status').textContent='本页已停止查询，服务器上的任务仍可能继续。';});$('#resume-poll').addEventListener('click',start);
$('#photo-file').addEventListener('change',async()=>{const version=++selectionVersion;prepared=null;refreshButton();$('#consent').checked=false;$('#preview-wrap').hidden=true;const f=$('#photo-file').files[0];if(!f)return;
  try{if(!['image/jpeg','image/png'].includes(f.type)||f.size>12*1024*1024)throw Error('请选择不超过12 MB的JPEG或PNG照片。');
    const bitmap=await createImageBitmap(f,{imageOrientation:'from-image'});const scale=Math.min(1,3072/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));if(!blob)throw Error('图片转换失败');if(version!==selectionVersion)return;prepared=blob;if(previewURL)URL.revokeObjectURL(previewURL);previewURL=URL.createObjectURL(blob);$('#photo-preview').src=previewURL;$('#preview-wrap').hidden=false;refreshButton();
  }catch(e){if(version===selectionVersion)$('#job-status').textContent=e.message;}
});
$('#upload-form').addEventListener('submit',async e=>{e.preventDefault();if(!prepared||uploading||!$('#consent').checked)return;stop();uploading=true;refreshButton();$('#photo-file').disabled=true;$('#result').hidden=true;$('#resume-poll').hidden=true;$('#job-status').textContent='正在上传到 Astrometry.net，请勿重复提交…';
  try{const job=await api('/api/astrometry/upload',{method:'POST',headers:{'Content-Type':'image/jpeg','X-Upload-Consent':'yes'},body:prepared});display(job);start();}
  catch(error){$('#job-status').textContent=error.message+' 如果上传途中断网，请先到官方账户确认是否已收到照片。';$('#resume-poll').hidden=!current;}
  finally{uploading=false;$('#photo-file').disabled=false;refreshButton();}
});
$('#download-result').addEventListener('click',()=>{if(!current?.result)return;const url=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`astrometry-${current.submissionId}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
api('/api/astrometry/config').then(c=>{configured=c.configured;$('#service-status').textContent=configured?'在线 API 已配置，可以选择照片。':'尚未配置 API Key，请展开下方说明。';$('#setup').open=!configured;refreshButton();}).catch(e=>{$('#service-status').textContent=e.message;$('#setup').open=true;});
try{const previous=JSON.parse(sessionStorage.getItem(storageKey)||'null');if(previous?.id&&Number.isSafeInteger(previous.submissionId)){previous.submissionUrl=`https://nova.astrometry.net/status/${previous.submissionId}`;display(previous);start();}}catch{}
window.addEventListener('pagehide',stop);
})();
