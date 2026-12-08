/* Selection-aware astronomy questions. Selecting a star never sends an AI request. */
(()=>{'use strict';
  const $=s=>document.querySelector(s),A=window.AsterismModel(window.ChineseSkyData),M=window.SkyModel;
  $('#object-description').after($('#sky-guide'));
  const storage='guantian-sky-guide-v1',threads=new Map();let target=null,key='',pending=null;
  const form=$('#sky-guide-form'),input=$('#sky-guide-question'),log=$('#sky-guide-thread'),status=$('#sky-guide-status');
  const searchCheckbox=$('#sky-guide-web-search');

  function normalizeSearch(value) {
    if (!['searched', 'not_used', 'failed'].includes(value?.status)) return null;
    const sources=[];
    for (const source of Array.isArray(value.sources) ? value.sources.slice(0,8) : []) {
      if (typeof source?.url !== 'string' || source.url.length > 2048) continue;
      let link;
      try { link=new URL(source.url); } catch { continue; }
      if (!['https:', 'http:'].includes(link.protocol) || link.username || link.password) continue;
      sources.push({url:link.href,title:typeof source.title==='string' && source.title.trim() ? source.title.trim().slice(0,160) : link.hostname});
    }
    return {status:value.status,sources};
  }

  try {
    const saved=JSON.parse(sessionStorage.getItem(storage)||'[]');
    if (Array.isArray(saved)) for (const pair of saved.slice(-20)) {
      if (!Array.isArray(pair) || typeof pair[0]!=='string' || !pair[1]) continue;
      const {draft,turns}=pair[1];
      const entries=Array.isArray(turns) ? turns.filter(turn=>typeof turn?.question==='string'&&typeof turn.answer==='string').slice(-6) : [];
      threads.set(pair[0],{
        draft:typeof draft==='string' ? draft.slice(0,400) : '',
        turns:entries.map(turn=>({question:turn.question.slice(0,400),answer:turn.answer.slice(0,4000),webSearch:normalizeSearch(turn.webSearch)}))
      });
    }
  } catch { /* The guide is also available without browser storage. */ }
  function thread(){return threads.get(key);}
  function save(){if(key&&thread())thread().draft=input.value;while(threads.size>20)threads.delete(threads.keys().next().value);try{sessionStorage.setItem(storage,JSON.stringify([...threads]));}catch{/* Questions still work when browser storage is unavailable. */}}
  function controls(){form.querySelector('button').disabled=!target||!!pending;input.disabled=!target||!!pending;searchCheckbox.disabled=!target||!!pending;$('#sky-guide-cancel').hidden=!pending;$('#sky-guide-clear').disabled=!target;$('#sky-guide-suggestions').querySelectorAll('button').forEach(b=>b.disabled=!target||!!pending);}
  function stop(message=''){const old=pending;pending=null;old?.abort();status.textContent=message;controls();}
  function render(){
    log.replaceChildren();
    for(const turn of thread()?.turns||[]){
      const item=document.createElement('article'),question=document.createElement('strong');
      const label=document.createElement('small'),answer=document.createElement('p');
      question.textContent=turn.question;
      const searchLabels={searched:'已搜索网页',not_used:'本次未调用搜索',failed:'本次搜索失败'};
      label.textContent='AI回答 · DeepSeek'+(turn.webSearch?` · ${searchLabels[turn.webSearch.status]}`:'');
      answer.textContent=turn.answer;
      item.append(question,label,answer);

      const sources=turn.webSearch?.sources||[];
      if(sources.length){
        const heading=document.createElement('small'),links=document.createElement('ul');
        heading.textContent='回答引用的来源';
        links.className='sky-guide-sources';
        for(const source of sources){
          const entry=document.createElement('li'),link=document.createElement('a');
          link.href=source.url;link.textContent=source.title;link.target='_blank';link.rel='noopener noreferrer';
          entry.append(link);links.append(entry);
        }
        item.append(heading,links);
      }else if(turn.webSearch?.status==='searched'){
        const note=document.createElement('small');note.textContent='本次搜索未返回可引用的链接。';item.append(note);
      }
      log.append(item);
    }
    log.scrollTop=log.scrollHeight;
  }
  function setTarget(next){
    const entry=next?.kind==='star'?A.objects[next.id]:null,g=next?.kind==='group'?A.groups.get(next.id):null;
    if(!entry&&!g)next=null;
    const nextKey=next?`${next.kind}:${next.id}`:'';if(nextKey===key)return;
    save();stop();target=next;key=nextKey;
    if(key){const old=threads.get(key);threads.delete(key);threads.set(key,old||{draft:'',turns:[]});}
    input.value=thread()?.draft||'';render();
    const known=entry&&M.stars.find(s=>entry.id==='HIP '+s.hip),name=known?.name||entry?.displayName||entry?.names[0]||(g?A.hierarchy(g).asterism:'');
    $('#sky-guide-title').textContent=target?`问问AI · ${name}`:'问问AI · 星空向导';
    $('#sky-guide-context').textContent=target?`围绕当前${g?'星官':'天体'}“${name}”提问，会附带其本地星名、所属星官和当前模拟观测条件。`:'选中一颗已收录的恒星或星官后，可以询问它的名称、结构和天文知识。';
    input.placeholder=target?`例如：${name}的名字有什么含义？`:'先从星图中选择目标';
    const suggestions=$('#sky-guide-suggestions');suggestions.replaceChildren();
    if(target){const groups=g?[g]:A.groupsFor(entry),groupName=groups[0]&&A.hierarchy(groups[0]).asterism;
      const qs=[['认识它',`请介绍${name}，说明它是${g?'星官':'什么天体'}，有什么值得观察的特点。`],['名字由来',`${name}的中国星名有什么含义？请区分可核实的资料与传说。`],['怎样认星',groupName?`如何在星图里辨认${groupName}的形状${g?'':`，并找到${name}`}？`:`如何在星图里认识${name}？`],['古人如何观天',`${g?name:groupName||name}与古代观天、辨方向或季节有什么关系？说明适用条件。`]];
      for(const [label,q]of qs){const b=document.createElement('button');b.type='button';b.textContent=label;b.title=q;b.onclick=()=>{input.value=q;ask();};suggestions.append(b);}}
    controls();save();
  }
  async function ask(){
    if(!target||pending)return;const question=input.value.trim();if(!question){input.focus();return;}if(question.length>400){status.textContent='问题请控制在400字以内。';return;}
    const selectedKey=key,selectedTarget={kind:target.kind,id:target.id},record=thread(),request=new AbortController();
    const webSearch=searchCheckbox.checked;
    pending=request;save();controls();status.textContent=webSearch?'AI正在查找资料并回答…':'AI正在结合当前天体资料回答…';
    const timeout=setTimeout(()=>request.abort(),webSearch?85000:55000);
    try{
      if(location.protocol==='file:')throw Error('请运行 node preview.cjs，通过本地网址打开星图后提问。');
      const history=record.turns.slice(-2).map(({question,answer})=>({question,answer}));
      const observation={city:$('#city').value,date:$('#date').value,minutes:Number($('#time').value)};
      const response=await fetch('/api/sky-guide',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({target:selectedTarget,question,history,observation,webSearch}),
        signal:request.signal
      });
      if(!response.headers.get('content-type')?.includes('application/json'))throw Error('星空问答接口尚未加载，请重启 node preview.cjs 后再试。');
      const data=await response.json();if(!response.ok||typeof data.answer!=='string'||!data.answer.trim())throw Error(data.error||'暂未收到回答，请稍后再试。');
      if(pending!==request||key!==selectedKey)return;
      const searchResult=normalizeSearch(data.webSearch);
      if(webSearch&&!searchResult)throw Error('服务尚未启用网页搜索，请重启 node preview.cjs 后再试。');
      record.turns.push({question,answer:data.answer.slice(0,4000),webSearch:searchResult});
      record.turns=record.turns.slice(-6);if(input.value.trim()===question)input.value='';save();render();status.textContent='回答由AI生成，史料细节请结合出处核对。';
    }catch(e){if(pending===request&&key===selectedKey)status.textContent=request.signal.aborted?'等待超时，可重新提问。':e instanceof TypeError?'连接失败，请检查本地服务与网络后重试。':e.message;}
    finally{clearTimeout(timeout);if(pending===request){pending=null;controls();}}
  }
  form.onsubmit=e=>{e.preventDefault();ask();};input.oninput=save;
  $('#sky-guide-cancel').onclick=()=>stop('已停止等待本次回答。');
  $('#sky-guide-clear').onclick=()=>{stop();if(thread()){thread().turns=[];input.value='';save();render();}};
  window.addEventListener('pagehide',()=>{save();stop();});
  window.SkyGuide={setTarget};controls();
})();
