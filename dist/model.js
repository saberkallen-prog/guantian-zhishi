/* Shared field state, usable in the browser and Node's test runner. */
(function (root) {
  const names = ['立春','雨水','惊蛰','春分','清明','谷雨','立夏','小满','芒种','夏至','小暑','大暑','立秋','处暑','白露','秋分','寒露','霜降','立冬','小雪','大雪','冬至','小寒','大寒'];
  const english = ['Beginning of Spring','Rain Water','Awakening of Insects','Spring Equinox','Pure Brightness','Grain Rain','Beginning of Summer','Grain Buds','Grain in Ear','Summer Solstice','Minor Heat','Major Heat','Beginning of Autumn','End of Heat','White Dew','Autumn Equinox','Cold Dew','Frost’s Descent','Beginning of Winter','Minor Snow','Major Snow','Winter Solstice','Minor Cold','Major Cold'];
  const dates = ['02.03–05','02.18–20','03.05–07','03.20–22','04.04–06','04.19–21','05.05–07','05.20–22','06.05–07','06.21–22','07.06–08','07.22–24','08.07–09','08.22–24','09.07–09','09.22–24','10.08–09','10.23–24','11.07–08','11.22–23','12.06–08','12.21–23','01.05–07','01.20–21'];
  const descriptions = [
    '春意初动，田畴仍静。先把土地照料好，等待新一轮生长。',
    '雨水润泽田埂。观察沟渠与水土，为春耕留住一份从容。',
    '春雷与虫鸣渐近，田边开始热闹。翻整土地，也留意脚下的小生命。',
    '昼夜长短接近相等，春光渐盛。稻田的准备工作，也在此时慢慢展开。',
    '天清地明，草木舒展。整理田块与育秧用地，等一场适时的春雨。',
    '雨生百谷，绿意渐浓。一粒稻种在湿润的苗床里，开始它的一生。',
    '风暖昼长，秧苗萌发。细细的嫩叶，正为进入大田积蓄力量。',
    '万物渐满，秧色初成。让幼苗扎稳根，再迎接下一段生长。',
    '有芒之谷，忙有所种。趁着初夏的水光，把一行行秧苗安放进田。',
    '日长之至，绿意正盛。秧苗渐渐返青，一方水田开始写下夏天。',
    '温风入田，稻叶舒展。留意水层与叶色，看一株幼苗长成一丛。',
    '暑气渐盛，万物繁茂。稻株分蘖生长，田里的绿色愈发浓密。',
    '秋意尚浅，稻田仍绿。季节向前，作物也在静静积蓄新的力量。',
    '暑气渐退，稻株拔节。沿着田埂走一走，看看叶间藏着怎样的变化。',
    '清晨凝露，稻穗渐显。留意穗与花，把微小的生长记进手记。',
    '昼夜再度接近平分，稻穗逐渐充实。日光和时日，把青色慢慢酿成金黄。',
    '露气渐凉，稻浪染金。低垂的稻穗，回应着这一季耐心的照料。',
    '秋色将尽，收获入仓。留下一束稻穗，也留下来年播种的期待。',
    '冬意初起，田野归静。收整稻茬与田埂，让土地进入休养。',
    '寒气渐深，田畴疏淡。季节里的小雪，并不意味着每片田都会下雪。',
    '冬日渐深，稻田沉静。沿沟渠查看，记下土地休养时的模样。',
    '北半球白昼较短，日影渐长。空下来的田地，也在等待日光回转。',
    '小寒入岁，田野安眠。回望一年的生长，才懂得等待也是农事的一部分。',
    '寒尽将春，周而复始。把这一年的观察收好，再赴下一场春耕。'
  ];
  const phases = [
    { label:'春耕备田', field:'田地准备', action:'整备田地', feedback:'田埂已整好，等春雨来。', detail:'先整理田埂与沟渠，观察土壤和水源。这里展示的是稻作准备阶段，并不表示立春就要播种。' },
    { label:'苗床育秧', field:'稻种萌发', action:'播下稻种', feedback:'一粒稻种的旅程开始了。', detail:'稻种先在苗床中萌发、生长成秧苗。不同地区、品种和种植方式，育秧时间与方法都有差异。' },
    { label:'移栽返青', field:'秧苗入田', action:'体验插秧', feedback:'新秧入田，记下一份生长。', detail:'把育好的秧苗移入大田，留出适当空间。画面中的行列是交互示意，不作为种植密度或水深的指导。' },
    { label:'分蘖生长', field:'稻叶舒展', action:'疏通水渠', feedback:'水渠已疏通，静候稻叶舒展。', detail:'返青后的稻株会形成新的分蘖，稻田逐渐变得茂密。实际水分管理需要结合生育期、天气和田块条件。' },
    { label:'抽穗灌浆', field:'稻穗渐丰', action:'记录稻穗', feedback:'从青到金的变化，已记入手记。', detail:'抽穗后，籽粒逐步充实。此处用阶段切换表达生长过程，不意味着每年每块田都在同一天抽穗。' },
    { label:'成熟收获', field:'稻谷归仓', action:'体验收割', feedback:'一季稻香，收进今日手记。', detail:'稻谷成熟后适时收获。单季稻常在秋季成熟，具体日期因地区、品种、播期及当年天气而变化。' },
    { label:'冬闲养田', field:'稻田休养', action:'整理稻茬', feedback:'田地已收整，等待下一个春天。', detail:'收获后的田地进入另一种节奏。画面采用冬闲稻田作为示例，实际生产中也可能轮作其他作物。' }
  ];
  const phenology = [
    ['东风解冻','蛰虫始振','鱼陟负冰'],
    ['獭祭鱼','候雁北','草木萌动'],
    ['桃始华','仓庚鸣','鹰化为鸠'],
    ['玄鸟至','雷乃发声','始电'],
    ['桐始华','田鼠化为鴽','虹始见'],
    ['萍始生','鸣鸠拂其羽','戴胜降于桑'],
    ['蝼蝈鸣','蚯蚓出','王瓜生'],
    ['苦菜秀','靡草死','麦秋至'],
    ['螳螂生','鵙始鸣','反舌无声'],
    ['鹿角解','蜩始鸣','半夏生'],
    ['温风至','蟋蟀居宇','鹰始挚'],
    ['腐草为萤','土润溽暑','大雨时行'],
    ['凉风至','白露降','寒蝉鸣'],
    ['鹰乃祭鸟','天地始肃','禾乃登'],
    ['鸿雁来','玄鸟归','群鸟养羞'],
    ['雷始收声','蛰虫坯户','水始涸'],
    ['鸿雁来宾','雀入大水为蛤','菊有黄华'],
    ['豺乃祭兽','草木黄落','蛰虫咸俯'],
    ['水始冰','地始冻','雉入大水为蜃'],
    ['虹藏不见','天气上升地气下降','闭塞而成冬'],
    ['鹖鴠不鸣','虎始交','荔挺出'],
    ['蚯蚓结','麋角解','水泉动'],
    ['雁北乡','鹊始巢','雉始鸲'],
    ['鸡始乳','征鸟厉疾','水泽腹坚']
  ];
  const classicQuotes = [
    { quote:'立春之日，东风解冻，又五日蛰虫始振。', source:'《逸周书·时训解》' },
    { quote:'正月之中，气始而水泽流。', source:'《月令七十二候集解》' },
    { quote:'万物出乎震，震为雷，故曰惊蛰。', source:'《月令七十二候集解》' },
    { quote:'日中星鸟，以殷仲春。', source:'《尚书·尧典》' },
    { quote:'万物生长此时，皆清洁而明净，故谓之清明。', source:'《岁时百问》' },
    { quote:'雨生百谷，时雨乃降。', source:'《月令七十二候集解》' },
    { quote:'斗指东南，维为立夏，万物至此皆长大。', source:'《月令七十二候集解》' },
    { quote:'小满者，物至于此小得盈满。', source:'《月令七十二候集解》' },
    { quote:'五月节，谓有芒之种谷可稼种矣。', source:'《月令七十二候集解》' },
    { quote:'日永星火，以正仲夏。', source:'《尚书·尧典》' },
    { quote:'暑，热也，就热之中分为大小，月初为小。', source:'《月令七十二候集解》' },
    { quote:'六月中，暑气至此而极矣。', source:'《月令七十二候集解》' },
    { quote:'秋，揫也，物于此而揫敛也。', source:'《月令七十二候集解》' },
    { quote:'处，止也，暑气至此而止矣。', source:'《月令七十二候集解》' },
    { quote:'秋属金，金色白，阴气渐重，露凝而白也。', source:'《月令七十二候集解》' },
    { quote:'宵中星虚，以殷仲秋。', source:'《尚书·尧典》' },
    { quote:'九月节，露气寒冷，将凝结也。', source:'《月令七十二候集解》' },
    { quote:'九月中，气肃而凝，露结为霜矣。', source:'《月令七十二候集解》' },
    { quote:'冬，终也，万物收藏也。', source:'《月令七十二候集解》' },
    { quote:'十月中，雨下而为寒气所薄，故凝而为雪。', source:'《月令七十二候集解》' },
    { quote:'至此而雪盛也。', source:'《月令七十二候集解》' },
    { quote:'日短星昴，以正仲冬。', source:'《尚书·尧典》' },
    { quote:'十二月节，月初寒尚小也。', source:'《月令七十二候集解》' },
    { quote:'寒气之逆极，故谓大寒。', source:'《授时通考》' }
  ];
  function phaseFor(index) {
    if (index <= 4) return 0;
    if (index <= 6) return 1;
    if (index <= 9) return 2;
    if (index <= 13) return 3;
    if (index <= 15) return 4;
    if (index <= 17) return 5;
    return 6;
  }
  function getTerm(index) {
    const i = ((index % 24) + 24) % 24;
    const phase = phaseFor(i);
    return { index:i, name:names[i], english:english[i], date:dates[i], longitude:(315 + i * 15) % 360,
      season:['春','夏','秋','冬'][Math.floor(i / 6)], description:descriptions[i], phase,
      phenology:phenology[i], classicQuote:classicQuotes[i].quote, classicSource:classicQuotes[i].source,
      scene:i < 8 ? 'spring' : i < 16 ? 'summer' : i < 18 ? 'autumn' : 'winter', ...phases[phase] };
  }
  function recordObservation(records, index, note = '', region = 'south', position = index) {
    const term = getTerm(index);
    const cleanNote = typeof note === 'string' ? note.trim() : '';
    if (records.some(record => record.index === term.index)) return records;
    const viewing = region === 'north' ? getFarmView(position, region) : term;
    return [...records, {
      index:term.index, name:term.name, phase:viewing.label, action:viewing.action,
      ...(region === 'north' ? { region, position } : {}),
      ...(cleanNote ? { note:cleanNote } : {})
    }];
  }
  function updateObservationNote(records, index, note) {
    const term = getTerm(index);
    const cleanNote = typeof note === 'string' ? note.trim() : '';
    return records.map(record => record.index === term.index ? { ...record, note:cleanNote } : record);
  }
  function removeObservation(records, index) {
    const term = getTerm(index);
    return records.filter(record => record.index !== term.index);
  }
  // Artistic keyframes, not measured agronomic data. Interpolate them while scrubbing.
  const fieldFrames = [
    // height, density, grain, ripeness, water, stubble, frost, nursery
    [0,0,0,0,.18,0,0,0], [0,0,0,0,.28,0,0,0],
    [0,0,0,0,.40,0,0,0], [0,0,0,0,.54,0,0,0],
    [0,0,0,0,.72,0,0,.10], [0,0,0,0,.84,0,0,.40],
    [0,0,0,0,.94,0,0,.70], [.08,.24,0,0,.98,0,0,1],
    [.19,.48,0,0,.94,0,0,.65], [.30,.58,0,0,.90,0,0,.20],
    [.43,.68,0,0,.85,0,0,0], [.55,.78,0,0,.78,0,0,0],
    [.67,.88,0,0,.69,0,0,0], [.77,.95,.10,.01,.61,0,0,0],
    [.86,1,.45,.08,.52,0,0,0], [.96,1,.82,.37,.39,0,0,0],
    [1,1,1,.83,.24,0,0,0], [.52,.56,1,1,.09,.46,0,0],
    [0,0,0,1,.12,1,0,0], [0,0,0,1,.19,.92,.08,0],
    [0,0,0,1,.26,.84,.23,0], [0,0,0,1,.33,.76,.43,0],
    [0,0,0,1,.36,.68,.69,0], [0,0,0,1,.42,.59,.88,0]
  ];
  const fieldKeys = ['height','density','grain','ripeness','water','stubble','frost','nursery'];
  function getFieldState(position) {
    const value = Math.max(0,Math.min(23,position));
    const start = Math.floor(value);
    const end = Math.min(23,start + 1);
    const fraction = value - start;
    return Object.fromEntries(fieldKeys.map((key,i) => [key,fieldFrames[start][i] + (fieldFrames[end][i] - fieldFrames[start][i]) * fraction]));
  }
  const cropNames = { rice: '水稻', wheat: '冬小麦', corn: '夏玉米' };
  const harvestWindows = {
    rice: [16, 18],
    wheat: [7.75, 8.7],
    corn: [15.1, 16]
  };
  // Illustrative growth curves for the two crops sharing one northern plot.
  const northernCrops = {
    wheat: [
      [0, .14, .76, 0, 0], [2, .18, .8, 0, 0], [3, .34, .89, 0, 0],
      [4, .62, .96, .07, 0], [5, .85, 1, .46, .08], [6, .97, 1, .89, .25],
      [7, 1, 1, 1, .69], [7.75, 1, 1, 1, .98],
      [16, 0, 0, 0, 0], [16.5, 0, 0, 0, 0], [17, .06, .29, 0, 0],
      [18, .12, .68, 0, 0], [19, .16, .83, 0, 0], [22, .14, .76, 0, 0], [24, .14, .76, 0, 0]
    ],
    corn: [
      [8.82, 0, 0, 0, 0], [9, .07, .35, 0, 0], [10, .25, .76, 0, 0],
      [11, .52, .96, .03, 0], [12, .82, 1, .31, .05], [13, 1, 1, .66, .17],
      [14, 1, 1, .93, .56], [15.1, 1, 1, 1, .93]
    ]
  };
  const northStages = [
    [0, '麦苗越冬', '越冬麦苗保持低矮，待气温回升再返青。', 6],
    [2.3, '冬麦返青', '越冬后的麦苗重新生长，麦杆逐渐拔高。', 3],
    [4.6, '冬麦抽穗', '直立麦穗露出长芒，籽粒慢慢充实。', 4],
    [7.75, '麦熟开镰', '华北部分麦区在芒种前后收麦，给下茬夏玉米腾地。', 5],
    [8.7, '接茬播种', '收完麦，沿原来的田垄播下夏玉米。', 1],
    [9.6, '玉米生长', '玉米拔节，宽大的叶片从茎秆两侧展开。', 3],
    [12, '玉米结穗', '玉米慢慢结棒，饱满的籽粒藏在苞叶里。', 4],
    [15.1, '秋收玉米', '玉米成熟后分行收获，地上留下收后的茬口。', 5],
    [16, '秋播冬麦', '玉米收后整地播冬麦，新苗在入冬前扎根。', 1],
    [19.4, '麦苗越冬', '一场雪掠过田垄，低矮的麦苗从雪间露出。', 6]
  ];
  const southNotes = [
    '修整田埂，准备来年的播种和用水。',
    '秧苗先在苗床里长起来，再移进大田。',
    '将秧苗移入水田，不同播期对应不同的农时。',
    '稻株逐渐分蘖，水面之上铺开新绿。',
    '穗粒渐渐饱满，稻田由青转金。',
    '成熟的稻株沿田垄收下，收过的地方留下稻茬。',
    '收后的稻田进入休养期，稻茬留在田面。'
  ];
  const clampUnit = value => Math.min(1, Math.max(0, value));
  function getHarvest(position, crop) {
    const [start, end] = harvestWindows[crop];
    if (position < start || position > end) return null;
    return { start, end, progress: clampUnit((position - start) / (end - start)) };
  }
  function northernField(position, crop, harvest) {
    const frames = northernCrops[crop];
    const time = harvest?.start ?? position;
    const right = frames.findIndex(frame => frame[0] > time);
    const a = frames[right < 0 ? frames.length - 1 : Math.max(0, right - 1)];
    const b = frames[right < 0 ? frames.length - 1 : right];
    const progress = a[0] === b[0] ? 0 : clampUnit((time - a[0]) / (b[0] - a[0]));
    const [height, density, grain, ripeness] = a.slice(1).map((value, i) => value + (b[i + 1] - value) * progress);
    const residue = position >= 8.7 && position <= 10 ? .92 * clampUnit((10 - position) / 1.3)
      : position >= 16 && position <= 18 ? .9 * clampUnit((18 - position) / 2) : 0;
    return {
      height: harvest?.progress === 1 ? 0 : height, density, grain, ripeness,
      stubble: residue, water: 0, nursery: 0,
      frost: position < 2.3 ? .7 * clampUnit((2.3 - position) / 2.3)
        : clampUnit((position - 18.8) / 2.5) * (.85 - .15 * clampUnit((position - 21) / 3))
    };
  }
  function getFarmView(position, region = 'south') {
    const t = position === 24 ? 0 : Math.max(0, Math.min(23, position));
    if (region === 'north') {
      const crop = t > 8.7 && t <= 16 ? 'corn' : 'wheat';
      const harvest = getHarvest(t, crop);
      const [, label, detail, phase] = northStages.findLast(stage => (harvest?.start ?? t) >= stage[0]);
      return {
        crop, cropName: cropNames[crop], label, detail, phase, harvest,
        action: '记录田间观察', feedback: `已记下「${label}」。`,
        state: northernField(t, crop, harvest)
      };
    }
    const harvest = getHarvest(t, 'rice');
    const term = getTerm(harvest && harvest.progress < 1 ? Math.min(17, Math.round(t)) : Math.round(t));
    const state = getFieldState(t);
    if (harvest && harvest.progress < 1) {
      Object.assign(state, { height: 1, density: 1, grain: 1, ripeness: .83 + .17 * harvest.progress, stubble: 0 });
    }
    return {
      ...term, crop: 'rice', cropName: cropNames.rice, harvest, state,
      detail: southNotes[term.phase]
    };
  }
  function getPlantInspection(position, crop) {
    const t = Math.max(0, Math.min(23, position));
    const view = getFarmView(t, crop === 'rice' ? 'south' : 'north');
    let { state, label, detail } = view;
    let variant = 'standing';
    if (view.crop !== crop) {
      const [start, end] = harvestWindows[crop];
      const stubble = t > end ? clampUnit(1 - (t - end) / 1.8) : 0;
      const afterHarvest = t > start;
      state = { ...state, height: 0, density: 0, grain: 0, ripeness: 0, stubble };
      variant = stubble > .05 ? 'stubble' : 'empty';
      label = afterHarvest ? '本季已收获' : '尚未播种';
      detail = afterHarvest ? '这一茬已经收完，往回拖动可以看到收割前的植株。' : '往后拖到播种时段，就能看到新苗出土。';
    } else if (view.harvest && view.harvest.progress >= .55) {
      state = { ...state, height: 0, density: 0, stubble: 1 };
      variant = 'stubble';
      label = '已收割';
      detail = '穗粒和茎叶被收走，地面上还留着一小段茬口。';
    } else if (state.height <= .005) {
      variant = state.nursery > .02 ? 'seedbed' : state.stubble > .05 ? 'stubble' : 'empty';
      if (variant === 'seedbed') {
        label = '苗床育秧';
        detail = '细小的秧苗先在苗床里长高，随后移栽到水田。';
      } else if (crop === 'rice' && variant === 'empty') {
        label = '尚未育秧';
        detail = '这时在整田备水，田里还看不到稻苗。点击「育秧」，跳到谷雨看秧苗。';
      }
    }
    let photoStage = null;
    if (variant === 'stubble') photoStage = 3;
    else if (variant !== 'empty') {
      const leafGrowth = clampUnit((state.height - .22) / .38);
      const grainRipening = clampUnit((state.ripeness - .48) / .28);
      photoStage = leafGrowth + grainRipening;
    }
    return { state, label, detail, variant, photoStage, cropName: cropNames[crop] };
  }
  const landscapeStops = [
    [-3, 'winter'], [3, 'spring'], [10, 'summer'],
    [16, 'autumn'], [21, 'winter'], [27, 'spring']
  ];
  function getLandscapeBlend(position) {
    const t = ((position % 24) + 24) % 24;
    const next = landscapeStops.findIndex(([time]) => time > t);
    const [start, from] = landscapeStops[next - 1];
    const [end, to] = landscapeStops[next];
    const fraction = (t - start) / (end - start);
    return { from, to, mix: fraction * fraction * (3 - 2 * fraction) };
  }
  const termInfo = [
    ['“立”有开始之意，立春标记传统节气体系中春季的开始。它是季节的时间节点，不代表各地同时回暖。','日照渐长，许多地方开始出现草木萌动的迹象；北方此时仍可能十分寒冷。','人们迎春、备耕，寄望新一年的生长。实际春耕还要等待当地适宜的温度与土壤条件。'],
    ['雨水的名称反映降水与天气转暖的时序认识，不是当天必定下雨的天气预报。','从传统黄河流域的季节经验看，冰雪渐融、降雨渐增，草木开始恢复生机。','农事中留意水源、沟渠和土壤湿度。雨落秧叶的特写，是观察水与生长的一种方式。'],
    ['“蛰”指动物冬季潜藏的状态，惊蛰以春雷和生物活动增多描绘春日到来的景象。','气温回升有利于昆虫等生物恢复活动；并不是所有昆虫都由雷声直接惊醒。','可观察田边虫鸣、花芽与鸟类活动，把自然现象与逐渐推进的春耕联系起来。'],
    ['春分时太阳视黄经为0°，是现代黄经计量的起点，也是二十四节气的重要天文节点。','太阳直射赤道附近，全球大多数地区昼夜时长接近相等，此后北半球白昼继续变长。','传统生活中有踏青、观察春日草木等活动；不同地区的播种安排仍有早晚之别。'],
    ['清明以清朗明净的意象命名，是二十四节气之一，也与清明节的文化活动相联系。','许多地区草木舒展、春色渐盛，但天气仍可能有冷暖变化，雨水也因地区而异。','扫墓祭祖、踏青等习俗承载着人们对先人与自然的情感，农田中则继续进行春季管理。'],
    ['谷雨以雨水滋养谷物的意象命名，表达了春末降水与作物生长之间的密切关系。','春意渐深，许多地方降水和气温适宜草木生长；各地实际雨量并不一致。','传统农事重视适时播种、育苗和管理水土；本作品以苗床育秧展示这一阶段。'],
    ['立夏标记传统节气体系中夏季的开始；气象意义上的入夏还需要满足当地温度条件。','北半球白昼渐长，光照和温度条件发生变化，许多植物进入更旺盛的生长期。','留意秧苗、叶片和田间水层，理解照料作物需要随生育阶段调整，而非只看节气名称。'],
    ['小满常以部分夏熟作物籽粒开始充实、尚未完全成熟来解释，不能等同于所有作物成熟。','草木繁茂，不同地区的降水和作物状态各异，麦田与稻田可能处于不同的生育阶段。','北方麦作与南方稻作有各自农时；页面中的稻田仅选取一种示意，不概括全国农业。'],
    ['“芒”让人联想到有芒的谷类，芒种常与麦类收获、稻作播栽等繁忙农事相联系。','日光充足、暑意渐起，部分地区进入多雨时段，田间活动需要留意天气变化。','“忙”是这一时节的生活感受。本作品用插秧交互表现单季稻作中的移栽环节。'],
    ['夏至时太阳视黄经为90°，太阳直射点到达北回归线附近，是北半球的重要天文节点。','北半球大多数地区白昼在一年中较长。陆地和海洋蓄热存在滞后，夏至通常并非最热日。','古人可通过长期比较正午日影认识时序；在中原同一地点，夏至附近正午影子较短。'],
    ['小暑表示暑热渐盛，是对季节温度变化的概括，不是每个地方达到同一气温的日期。','温热天气中，植物、水面与昆虫构成夏日田园；降水多少仍取决于地区和当年天气。','人们注意防暑，田间则关注作物生长和水分管理；本作品中稻株继续长高、增加分蘖。'],
    ['大暑用更强的暑热意象描述盛夏，常与我国许多地区一年中较热的时段相联系。','高温、强降水等现象可能在不同地区出现，不能把同一种夏季天气套用到全国。','农事需要同时留意热、旱、涝等条件；观察稻株叶色，比仅凭一个节气判断生长更具体。'],
    ['立秋标记传统节气体系中秋季的开始，并不意味着酷热立即结束或所有地区马上入秋。','日照时长继续变化，许多地方仍有暑热。作物可能正处于继续生长或逐步成熟的阶段。','从田间叶片到逐渐显露的穗部，留意细节有助于认识季节与作物生育期的不同尺度。'],
    ['处暑的“处”有终止、退去的意味，名称表达暑气逐步消退的季节认识。','各地降温节奏不同，昼夜温差也会变化；秋意的到来不总与一个固定日期完全重合。','随着秋季推进，人们逐渐准备收获。田间管理仍要结合具体品种和实际生长情况。'],
    ['白露以清晨叶面可见的露水命名，反映空气、水汽与夜间冷却之间的联系。','当近地面物体冷却到适宜条件，水汽可凝结成露；露珠与从云中落下的雨滴形成方式不同。','早起观察叶尖水珠，辨别露与雨。本作品用叶面水珠特写呈现自然细节，不作实况观测。'],
    ['秋分时太阳视黄经为180°，与春分相对，是认识一年周期的另一重要天文节点。','太阳直射赤道附近，大多数地区昼夜接近等长，此后北半球白昼继续缩短。','许多地区正值秋收前后，但收获什么、何时收获，仍由当地作物和气候共同决定。'],
    ['寒露以更深的凉意和露水意象命名，表达深秋时节的自然感受，不表示露水必然结冰。','许多地方气温继续下降、秋色渐浓，叶面凝露与作物成熟等现象可成为观察线索。','页面以金黄稻穗表现这一阶段的收获意象，具体稻作成熟期会因播期和品种而变化。'],
    ['霜降反映深秋渐冷、部分地区可能出现霜的季节认识，节气当天并不一定有霜。','霜通常与近地面物体冷却及水汽凝华有关，不能简单理解成天空落下的白色小雨。','收整田地、储藏收获，也留意低温对植物的影响；这里用稻茬与渐淡的田景表现秋冬交替。'],
    ['立冬标记传统节气体系中冬季的开始，气象入冬时间则因纬度、海拔和天气而不同。','北半球白昼逐渐变短，许多地区进入更冷的时段，田野可能收获后休养，也可能种植冬作物。','本作品选择冬闲稻田作为示例；现实中，稻田也可能轮作油菜、小麦或其他作物。'],
    ['小雪以降雪的时序意象命名，表示寒意渐深；它与天气预报中的“小雪”降雪量等级不同。','是否下雪取决于当地温度、水汽等条件。南方不少地方此时仍不会出现降雪。','雪落稻茬的特写用于观察雪花和田野的质感，是艺术化天气演示，不是江南必然雪景。'],
    ['大雪延续对冬季降水与寒冷的认识，节气名称并不保证当天有大雪，更不表示各地同时降雪。','降雪需要适宜的温度和水汽条件。不同地区的积雪、植被与地表状态可能相差很大。','可以通过雪花飘落、附着枝叶的特写感受冬日；具体农事仍需遵循当地实际条件。'],
    ['冬至时太阳视黄经为270°，太阳直射点到达南回归线附近，是北半球重要的天文转折点。','北半球大多数地区白昼在一年中较短。冬至过后白昼渐长，但寒冷往往仍将持续。','古人重视冬至观测与授时。中原同一地点的正午日影在冬至附近较长，可与夏至比较。'],
    ['小寒表示冬季寒冷加深，名称的“小”不代表它一定比大寒温暖，各地情况并不相同。','在我国许多地方，这一时期接近一年中较冷的时段，具体冷暖还会受当年天气影响。','岁末生活中，人们防寒、储藏、回顾一年的劳作；田地中的休养也是年度循环的一部分。'],
    ['大寒是二十四节气中的最后一个节点，之后又到立春，展现节气体系周而复始的特点。','寒冬尚在，日照却已随冬至后的进程逐渐变化。寒冷与春日的准备可以同时存在。','收好观察手记，准备下一轮播种。认识节气，是认识周期，也是在变化中学习等待。']
  ];
  function getTermInfo(index) {
    const term=getTerm(index),[meaning,nature,life]=termInfo[term.index];
    return {...term,meaning,nature,life};
  }
  function getSolarState(position,latitude=35) {
    const longitude=((315+position*15)%360+360)%360;
    const rad=Math.PI/180;
    const declination=Math.asin(Math.sin(23.44*rad)*Math.sin(longitude*rad))/rad;
    const noonAltitude=90-Math.abs(latitude-declination);
    const hourAngle=Math.acos(Math.max(-1,Math.min(1,-Math.tan(latitude*rad)*Math.tan(declination*rad))));
    return {longitude,earthLongitude:(longitude+180)%360,declination,noonAltitude,shadowRatio:1/Math.tan(noonAltitude*rad),daylight:24*hourAngle/Math.PI};
  }
  function getSkyState(position) {
    const t = Math.max(0, Math.min(23, position));
    const index = Math.round(t);
    const dipperAngle = (((t * 15 - 45) % 360) + 360) % 360;
    const seasonIndex = Math.floor(index / 6);
    const directionLabels = ['斗柄东指 · 天下皆春','斗柄南指 · 天下皆夏','斗柄西指 · 天下皆秋','斗柄北指 · 天下皆冬'];
    const xiuGroups = [
      '东方苍龙七宿（角亢氐房心尾箕）初现',
      '东方苍龙七宿中天 · 心宿大火星耀',
      '北方玄武七宿（斗牛女虚危室壁）当空',
      '西方白虎（奎娄胃昴毕觜参）与冬夜星野'
    ];
    const skyNotes = [
      '《鹖冠子》载“斗柄东指，天下皆春”。春夜初昏，东方苍龙七宿的角宿自东方地平升起，古人以此印证春耕将兴。',
      '夏夜初昏斗柄南指，东方苍龙横亘天穹，心宿二（大火星）高悬南中天，对应江南水稻分蘖与盛夏生长。',
      '秋夜初昏斗柄西指，苍龙西沉、北方玄武当空。《尚书·尧典》“宵中星虚”，正是秋分稻穗转金之时。',
      '冬夜初昏斗柄北指，西方白虎与昴宿明亮可见。农田冬闲养地，夜空星象依然周行不息。'
    ];
    return {
      dipperAngle,
      seasonIndex,
      directionLabel: directionLabels[seasonIndex],
      xiuGroup: xiuGroups[seasonIndex],
      skyNote: skyNotes[seasonIndex],
      fireflies: t >= 8.5 && t <= 13.5 ? Math.max(0, 1 - Math.abs(t - 11) / 2.8) : 0
    };
  }
  const rainFrames=[0,.55,.22,.08,.40,.65,.10,.16,.48,.24,.10,.30,.05,0,0,0,0,0,.05,0,0,0,0,0];
  const snowFrames=[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,.30,.65,.44,.55,.60];
  const northRain = [0,0,.04,.12,.23,.13,.12,.05,0,.12,.48,.71,.38,.12,.08,0,0,.14,.05,0,0,0,0,0];
  const northSnow = [.24,.15,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,.04,.32,.83,.57,.66,.51];
  function getWeatherProfile(position,mode='auto',region='south') {
    if(mode==='rain')return {rain:.72,snow:0};
    if(mode==='snow')return {rain:0,snow:.72};
    if(mode==='clear')return {rain:0,snow:0};
    const t=Math.max(0,Math.min(23,position)),a=Math.floor(t),b=Math.min(23,a+1),f=t-a;
    const rain = region === 'north' ? northRain : rainFrames;
    const snow = region === 'north' ? northSnow : snowFrames;
    const snowIntensity = region === 'north' ? 1 : .38;
    return {rain:rain[a]+(rain[b]-rain[a])*f,snow:(snow[a]+(snow[b]-snow[a])*f)*snowIntensity};
  }
  const api = { getTerm, recordObservation, updateObservationNote, removeObservation, getFieldState, getFarmView, getPlantInspection, getLandscapeBlend, getTermInfo, getSolarState, getSkyState, getWeatherProfile, phases };
  if (typeof module !== 'undefined') module.exports = api;
  root.FarmModel = api;
})(globalThis);
