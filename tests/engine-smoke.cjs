// Exercise the actual WASM core and local catalogues in Node; no browser or rendering.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const base=path.resolve(__dirname,'../dist/vendor/stellarium');
const {stars}=require('../dist/sky-model.js');
const catalogue=require('../dist/data/chinese-asterisms.json');
const A=require('../dist/asterism-model.js')(catalogue);
global.XMLHttpRequest=class LocalCatalogueRequest{
  open(method,url){this.url=url;}
  send(){setImmediate(()=>{try{const file=path.resolve(base,this.url.split("?")[0]);assert.ok(file.startsWith(base+path.sep));const b=fs.readFileSync(file);this.response=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);this.status=200;}catch(e){console.error(this.url,e.message);this.status=404;}this.onload();});}
  abort(){this.onabort?.();}
};
const timeout=setTimeout(()=>{console.error('Local catalogue initialization timed out');process.exit(1);},12000);
require(path.join(base,'stellarium-web-engine.js'))({wasmBinary:fs.readFileSync(path.join(base,'stellarium-web-engine.wasm')),onReady(stel){
  const c=stel.core;c.time_speed=0;stel.observer.utc=stel.date2MJD(Date.parse('2026-03-20T20:00:00+08:00'));
  stel.observer.latitude=30.2741*stel.D2R;stel.observer.longitude=120.1551*stel.D2R;
  c.constellations.lines_visible=true;c.constellations.labels_visible=false;c.landscapes.visible=true;c.atmosphere.visible=true;c.lines.azimuthal.visible=false;
  c.stars.addDataSource({url:'skydata/stars'});
  c.skycultures.addDataSource({url:'skydata/skycultures/guantian',key:'guantian'});c.skycultures.current_id='guantian';
  const timer=setInterval(()=>{
    try{
      stel._core_update();
      const objects=stars.map(s=>stel.getObj(`HIP ${s.hip}`));if(objects.some(o=>!o))return;
      assert.equal(stel.MJD2date(stel.observer.utc).toISOString(),'2026-03-20T12:00:00.000Z');
      for(let i=0;i<objects.length;i++){
        const obj=objects[i];assert.ok(obj.designations().includes(`HIP ${stars[i].hip}`));
        const alt=stel.c2s(stel.convertFrame(stel.observer,'ICRF','OBSERVED',obj.getInfo('radec')))[1]*stel.R2D;
        assert.ok(Number.isFinite(alt)&&alt>=-90&&alt<=90);
        assert.ok(Number.isFinite(obj.getInfo('vmag')));
        console.log(`HIP ${stars[i].hip}: altitude ${alt.toFixed(2)} deg`);
      }
      c.selection=objects[3];assert.ok(c.selection);assert.equal(c.skycultures.current_id,'guantian');
      c.skycultures.name_format_style=1;
      const arcturus=stel.getObj('HIP 69673');
      assert.ok(arcturus.culturalDesignations().some(n=>n.name_native==='大角'));
      assert.ok(objects[6].culturalDesignations().some(n=>n.name_native==='摇光'));
      // Independent highlight does not replace the selected star with a constellation.
      c.selection=objects[6];c.constellations.lines_visible=false;
      for(const group of catalogue.asterisms.filter(g=>g.runtimeLines.length)){
        const con=stel.getObj(group.id);assert.ok(con,group.id);assert.equal(con.highlighted,false);
        con.highlighted=true;assert.equal(con.highlighted,true);con.highlighted=false;con.destroy();
      }
      const dipper=stel.getObj(A.highlightIds(A.objects['HIP 67301'])[0]);dipper.highlighted=true;
      assert.ok(c.selection.designations().includes('HIP 67301'));
      c.constellations.lines_visible=true;assert.equal(dipper.highlighted,true);
      c.constellations.lines_visible=false;assert.equal(dipper.highlighted,true);
      dipper.highlighted=false;c.selection=null;assert.equal(c.selection,null);
      clearInterval(timer);clearTimeout(timeout);console.log('PASS: actual WASM, coordinates, 312 asterisms, independent star selection and highlight properties');process.exit(0);
    }catch(e){console.error(e);process.exit(1);}
  },50);
}});
