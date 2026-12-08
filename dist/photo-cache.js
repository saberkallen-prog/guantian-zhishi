/* One local browser record. No photo/result is sent over the network here. */
(()=>{'use strict';let dbPromise=null,queue=Promise.resolve();
  function db(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open('guantian-photo',1);r.onupgradeneeded=()=>r.result.createObjectStore('recent');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('本地缓存被其他页面占用。'));}).catch(e=>{dbPromise=null;throw e;});return dbPromise;}
  async function transaction(mode,action){const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction('recent',mode),r=action(t.objectStore('recent'));let value;r.onsuccess=()=>{value=r.result;};t.oncomplete=()=>resolve(value);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('本地保存中断。'));});}
  window.PhotoCache={read:()=>transaction('readonly',s=>s.get('last')),save(value){queue=queue.catch(()=>{}).then(()=>transaction('readwrite',s=>s.put(value,'last')));return queue;},clear(){queue=queue.catch(()=>{}).then(()=>transaction('readwrite',s=>s.delete('last')));return queue;}};
})();
