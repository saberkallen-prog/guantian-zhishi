const test=require('node:test');
const assert=require('node:assert/strict');
const sky=require('../dist/sky-model.js');
test('Beijing time converts to UTC independently of system timezone',()=>{
  assert.equal(new Date(sky.toUTC('2026-03-20',1200)).toISOString(),'2026-03-20T12:00:00.000Z');
  assert.equal(new Date(sky.toUTC('2026-03-20',0)).toISOString(),'2026-03-19T16:00:00.000Z');
});
test('playback rolls over dates at Beijing midnight',()=>{
  assert.deepEqual(sky.fromUTC(sky.toUTC('2026-12-31',1439)+60000),{date:'2027-01-01',minutes:0});
});
test('all existing solar-term indices have usable example dates',()=>{
  for(let i=0;i<24;i++)assert.ok(Number.isFinite(sky.toUTC(sky.termDate(i),1200)));
  assert.equal(sky.termDate(23),'2026-01-20');
  assert.throws(()=>sky.termDate(24),RangeError);
});
test('all northern dipper stars have unique catalogue identifiers',()=>{
  assert.equal(new Set(sky.stars.map(s=>s.hip)).size,7);
});
