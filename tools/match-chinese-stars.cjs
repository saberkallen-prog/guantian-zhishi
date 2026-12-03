// Resolve the source HIP identifiers against the actual bundled WASM/star catalogue.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),base=path.join(root,'dist/vendor/stellarium');
const source=JSON.parse(fs.readFileSync(path.join(root,'data-sources/chinese/index.json'),'utf8'));
const ids=new Set(Object.keys(source.common_names).filter(x=>x.startsWith('HIP ')));
source.constellations.forEach(g=>g.lines.flat().forEach(hip=>ids.add(`HIP ${hip}`)));
let pending=0;
global.XMLHttpRequest=class{
  open(method,url){this.url=url;}
  send(){pending++;setImmediate(()=>{try{const file=path.resolve(base,this.url.split('?')[0]);if(!file.startsWith(base+path.sep))throw Error('outside catalogue');const b=fs.readFileSync(file);this.response=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);this.status=200;}catch{this.status=404;}pending--;this.onload();});}
  abort(){this.onabort?.();}
};
const timeout=setTimeout(()=>{console.error('Catalogue match timed out');process.exit(1);},60000);
require(path.join(base,'stellarium-web-engine.js'))({wasmBinary:fs.readFileSync(path.join(base,'stellarium-web-engine.wasm')),onReady(stel){
  stel.core.stars.addDataSource({url:'skydata/stars'});
  let tries=0,previous=-1,stable=0;
  const timer=setInterval(()=>{
    stel._core_update();
    // Listing loads all bundled all-sky tiles, including targets outside the viewport.
    const objects=stel.core.stars.listObjs(stel.observer,20,()=>true);
    objects.forEach(o=>o.destroy());
    const matches={};
    for(const id of ids){const o=stel.getObj(id);if(!o)continue;matches[id]={designations:o.designations(),magnitude:o.getInfo('vmag')};o.destroy();}
    const count=Object.keys(matches).length;stable=count===previous&&!pending?stable+1:0;previous=count;
    if(++tries<10||stable<5)return;
    fs.writeFileSync(path.join(root,'data-sources/chinese/engine-matches.json'),JSON.stringify({engineRevision:'2103935134e09ba1715171241769fce03cebebe4',requested:ids.size,matched:count,stars:matches},null,2)+'\n');
    clearInterval(timer);clearTimeout(timeout);console.log(`${count}/${ids.size} HIP identifiers matched against bundled engine`);process.exit(0);
  },150);
}});
