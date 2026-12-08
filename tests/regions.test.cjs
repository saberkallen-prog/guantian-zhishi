const { test } = require('node:test');
const assert = require('node:assert/strict');
const { getFarmView, getLandscapeBlend, getPlantInspection, getWeatherProfile } = require('../dist/model.js');

test('the same 芒种 shows rice transplanting in Jiangnan and wheat harvest in Huabei', () => {
  const south = getFarmView(8, 'south');
  const north = getFarmView(8, 'north');
  assert.equal(south.crop, 'rice');
  assert.equal(north.crop, 'wheat');
  assert.equal(south.harvest, null);
  assert.ok(north.harvest.progress > 0 && north.harvest.progress < 1);
});

test('wheat is cut at full height before summer corn emerges, then wheat returns for winter', () => {
  const ready = getFarmView(7.75, 'north');
  const cutting = getFarmView(8.2, 'north');
  assert.equal(ready.state.height, cutting.state.height);
  assert.ok(cutting.harvest.progress > ready.harvest.progress);
  assert.equal(getFarmView(8.8, 'north').state.height, 0);
  assert.equal(getFarmView(10, 'north').crop, 'corn');
  assert.ok(getFarmView(10, 'north').state.height < getFarmView(12, 'north').state.height);
  assert.equal(getFarmView(16, 'north').state.height, 0);
  assert.equal(getFarmView(20, 'north').crop, 'wheat');
  assert.ok(getFarmView(20, 'north').state.height > 0);
});

test('rice harvest progresses across the standing field and leaves stubble', () => {
  const before = getFarmView(16, 'south');
  const during = getFarmView(17, 'south');
  const after = getFarmView(18, 'south');
  assert.equal(during.state.height, before.state.height);
  assert.ok(during.harvest.progress > before.harvest.progress);
  assert.equal(after.state.height, 0);
  assert.ok(after.state.stubble > 0);
});

test('auto weather varies by farm region and respects manual overrides', () => {
  assert.ok(getWeatherProfile(5, 'auto', 'south').rain > getWeatherProfile(5, 'auto', 'north').rain);
  assert.ok(getWeatherProfile(20, 'auto', 'north').snow > getWeatherProfile(20, 'auto', 'south').snow);
  assert.deepEqual(getWeatherProfile(20, 'clear', 'north'), { rain: 0, snow: 0 });
  assert.ok(getWeatherProfile(5, 'snow', 'south').snow > 0);
});

test('crops and keyframes return to the same state at the annual loop seam', () => {
  for (const region of ['south', 'north']) {
    const start = getFarmView(0, region);
    const end = getFarmView(24, region);
    assert.equal(start.crop, end.crop);
    assert.deepEqual(start.state, end.state);
  }
});

test('rice inspection explains the empty field before showing nursery seedlings and later growth', () => {
  const beforeSowing = getPlantInspection(1, 'rice');
  assert.equal(beforeSowing.variant, 'empty');
  assert.equal(beforeSowing.label, '尚未育秧');
  assert.match(beforeSowing.detail, /点击「育秧」.*谷雨/);
  const seedlings = getPlantInspection(5, 'rice');
  const early = getPlantInspection(10, 'rice');
  const later = getPlantInspection(10.5, 'rice');
  const ripe = getPlantInspection(16, 'rice');
  const cut = getPlantInspection(17.5, 'rice');
  assert.equal(seedlings.variant, 'seedbed');
  assert.ok(seedlings.state.nursery > 0);
  assert.ok(early.state.height < later.state.height && later.state.height < ripe.state.height);
  assert.equal(ripe.state.grain, 1);
  assert.equal(cut.variant, 'stubble');
  assert.equal(cut.state.height, 0);
});

test('the inspected crop stays selected when another crop takes over the northern field', () => {
  assert.equal(getPlantInspection(13, 'wheat').variant, 'empty');
  assert.equal(getPlantInspection(20, 'wheat').variant, 'standing');
  assert.equal(getPlantInspection(5, 'corn').variant, 'empty');
  assert.equal(getPlantInspection(13, 'corn').variant, 'standing');
  assert.equal(getPlantInspection(16, 'corn').variant, 'stubble');
});

test('inspection photos blend during growth and match the crop after harvest', () => {
  const seasons = { rice: [5, 12, 16, 18], wheat: [20, 5, 7.75, 8.7], corn: [9, 12, 15, 16] };
  for (const [crop, positions] of Object.entries(seasons)) {
    assert.deepEqual(positions.map(position => getPlantInspection(position, crop).photoStage), [0, 1, 2, 3]);
  }
  const intermediate = getPlantInspection(9.5, 'rice').photoStage;
  assert.ok(intermediate > 0 && intermediate < 1);
  assert.equal(getPlantInspection(5, 'corn').photoStage, null);
});

test('landscape crossfades across nearby terms and from winter into spring', () => {
  assert.deepEqual(getLandscapeBlend(10), { from: 'summer', to: 'autumn', mix: 0 });
  const early = getLandscapeBlend(11.25);
  const late = getLandscapeBlend(13.75);
  assert.equal(early.from, 'summer');
  assert.equal(early.to, 'autumn');
  assert.ok(0 < early.mix && early.mix < late.mix && late.mix < 1);
  assert.deepEqual(getLandscapeBlend(24), getLandscapeBlend(0));
  assert.equal(getLandscapeBlend(23).to, 'spring');
  assert.equal(getLandscapeBlend(0).from, 'winter');
});
