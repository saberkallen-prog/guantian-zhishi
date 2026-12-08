// In-process resource smoke test. Exiting closes only this test's own preview server.
require('../preview.cjs').createServer().listen(4173,'127.0.0.1');
(async()=>{
  const paths=['sky.html','sky.js','asterism-model.js','sky-catalogue.css',
    'assets/fonts/GuantianChinese.ttf','assets/fonts/OFL.txt',
    'data/chinese-asterisms.js','data/chinese-asterisms.json',
    'data/chinese-star-mapping.csv','data/chinese-asterism-list.csv',
    'vendor/stellarium/stellarium-web-engine.wasm','sky-sources.html',
    'vendor/stellarium/engine-source.zip','source/guantian-source.zip'];
  for(const path of paths){
    const response=await fetch('http://127.0.0.1:4173/'+path);
    if(!response.ok)throw Error(`${path}: HTTP ${response.status}`);
    if(!(await response.arrayBuffer()).byteLength)throw Error(`Empty asset: ${path}`);
  }
  console.log(`PASS: ${paths.length} local resources served over HTTP`);process.exit(0);
})().catch(error=>{console.error(error);process.exit(1);});
