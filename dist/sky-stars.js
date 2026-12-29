(() => {
  'use strict';

  const historicalSource = {
    title: '《史记·天官书》',
    url: 'https://zh.wikisource.org/zh-hans/史記/卷027'
  };
  const stars = [
    {
      hip: 58001, name: '天玑', english: 'Phecda',
      radiusSolar: 2.5, temperature: 9400, spectralType: 'A0 Ve',
      history: '天玑又名北斗三，是组成斗魁的四星之一。《天官书》索隐引《春秋运斗枢》时，将北斗第三星称作「璣」。',
      feature: '模型展示天玑主星，用平均半径作球形近似。约 9,400 K 是以论文的总光度和平均半径换算的代表温度，它的两极和赤道实际温度不同。',
      parameterSource: { title: 'Jones 等 · 北斗恒星干涉测量（表 6）', url: 'https://chara.gsu.edu/files/papers/Paper123.pdf#page=12' }
    },
    {
      hip: 69673, name: '大角', english: 'Arcturus',
      radiusSolar: 25.4, temperature: 4286, spectralType: 'K 型巨星',
      history: '大角也是一个单星星官。《史记·天官书》将它比作天王的帝廷，并记述它两旁各有三颗星，合称摄提。',
      feature: '大角是橙色巨星。它的有效温度低于太阳，半径约为太阳的 25.4 倍。',
      parameterSource: { title: 'Ramírez 与 Allende Prieto · 大角的基本参数', url: 'https://arxiv.org/abs/1109.4425' }
    },
    {
      hip: 80763, name: '心宿二', english: 'Antares',
      radiusSolar: 680, temperature: 3660, spectralType: 'M 型红超巨星',
      history: '心宿二又称大火，是心星官三颗星中居中的亮星。《史记·天官书》把心比作明堂，将其中的大星比作天王。',
      feature: '模型展示心宿二系统的红超巨主星。半径是论文根据角直径和距离给出的近似值。',
      parameterSource: { title: 'Ohnaka 等 · 心宿二干涉观测', url: 'https://arxiv.org/abs/1304.4800' }
    }
  ];
  const byDesignation = new Map(stars.map(star => [`HIP ${star.hip}`, {
    ...star, stellar: true, id: `HIP ${star.hip}`, sources: [historicalSource, star.parameterSource]
  }]));

  // Flower calibration with corrected coefficients from Torres (2010), tables 1 and 2.
  const calibration = { title: '恒星温度与热改正 · Torres', url: 'https://arxiv.org/abs/1008.3913' };
  const catalogue = { title: '本地恒星目录与估算方法', url: 'sky-sources.html#star-models' };
  const ordinaryStars = [3.979145106714099, -0.654992268598245, 1.740690042385095,
    -4.608815154057166, 6.792599779944473, -5.396909891322525, 2.192970376522490, -0.359495739295671];
  const supergiants = [4.012559732366214, -1.055043117465989, 2.133394538571825,
    -2.459769794654992, 1.349423943497744, -0.283942579112032];
  const cool = [-19053.7291496456, 15514.4866764412, -4212.78819301717, 381.476328422343];
  const warm = [-37051.0203809015, 38567.2629965804, -15065.1486316025, 2617.24637119416, -170.623810323864];
  const hot = [-118115.450538963, 137145.973583929, -63623.3812100225,
    14741.2923562646, -1705.87278406872, 78.873172180499];

  function polynomial(coefficients, x) {
    return coefficients.reduceRight((sum, coefficient) => sum * x + coefficient, 0);
  }

  function estimate({ BVMag, plx, spect_t }, magnitude) {
    if (!Number.isFinite(BVMag) || BVMag < -0.32 || BVMag > 1.8) return {};
    const isSupergiant = /(?:^|[^I])I(?:ab|a|b|$)/.test(spect_t || '');
    const logT = polynomial(isSupergiant ? supergiants : ordinaryStars, BVMag);
    const temperature = 10 ** logT;
    if (temperature < 3200 || temperature > 50000) return {};
    const result = { temperature: Math.round(temperature / 100) * 100 };
    if (!Number.isFinite(plx) || plx <= 0 || !Number.isFinite(magnitude)) return result;
    // The engine returns parallax in milliarcseconds and V in apparent magnitudes.
    const absoluteV = magnitude + 5 * Math.log10(plx) - 10;
    const correction = polynomial(logT < 3.7 ? cool : logT < 3.9 ? warm : hot, logT);
    const radius = 10 ** ((4.73 - absoluteV - correction) / 5) * (5772 / temperature) ** 2;
    if (radius >= 0.01 && radius <= 3000) result.radiusSolar = Number(radius.toPrecision(2));
    return result;
  }

  function catalogueModel(id, entry, parameters, magnitude, names) {
    const name = entry?.displayName || entry?.names[0] || names.find(n => n.startsWith('NAME '))?.slice(5) || names[0] || '未命名恒星';
    const values = estimate(parameters, magnitude);
    let feature = '目录缺少可用的颜色校准数据，使用中性颜色示意。';
    if (values.temperature) {
      feature = values.radiusSolar
        ? '温度由色指数估算，半径再结合视差和视星等推算。星际尘埃和伴星会影响结果。'
        : '温度由色指数估算。缺少可用的半径数据，仅展示颜色与表面纹理。';
    }
    return {
      id, name, stellar: true, ...values,
      english: !names.length || name === id ? '' : id, spectralType: parameters.spect_t || '',
      feature, sources: values.temperature ? [catalogue, calibration] : [catalogue]
    };
  }

  window.SkyStarModels = {
    forSelection(object, names, entry) {
      for (const name of names) {
        const star = byDesignation.get(name);
        if (star) return star;
      }
      let data, magnitude;
      try {
        data = object?.jsonData;
        if (data?.model === 'star') magnitude = object.getInfo('vmag');
      } catch { /* Catalogue identifiers can still identify the star. */ }
      const identifier = names.find(n => /^(HIP|GAIA) \d+$/i.test(n));
      if (data?.model !== 'star' && !identifier) return null;
      const id = identifier || names[0] || `star-${object.v}`;
      return catalogueModel(id, entry, data?.model_data || {}, magnitude, names);
    }
  };
})();
