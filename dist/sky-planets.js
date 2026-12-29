(() => {
  'use strict';

  const ancientSource = {
    title: '中科院新疆天文台 · 中国古代对五星的认识',
    url: 'https://xao.cas.cn/xwdt/kxpj/202404/t20240426_7135733.html'
  };
  const shiji = section => ({
    title: `《史记·天官书》${section}条`,
    url: 'https://zh.wikisource.org/zh-hans/史記/卷027'
  });

  const bodies = [
    {
      id: 'sun', english: 'Sun', name: '太阳', aliases: ['日', '日轮'], category: '恒星',
      stellar: true, temperature: 5772, radiusSolar: 1, spectralType: 'G2 V',
      history: '古人用圭表量正午的日影。在今天的杭州和北京，一年中正午的表影在夏至前后最短，冬至前后最长。比较影长，就能追踪季节的变化。',
      science: '太阳是离地球最近的恒星。核心的氢聚变成氦，释放能量。我们看到的明亮圆面叫光球，温度相对低的黑子在周围亮光的衬托下显得更暗。',
      feature: '转动太阳，找找成群出现的暗斑。模型用颗粒和黑子示意光球的明暗变化，黑子位置由程序生成。',
      sources: [
        { title: '圭表测影与节气', url: 'https://www.bjcc.gov.cn/article/600594306.html' },
        { title: 'NASA · 太阳', url: 'https://science.nasa.gov/sun/facts/' },
        { title: 'NASA · 太阳黑子', url: 'https://science.nasa.gov/sun/sunspots/' }
      ]
    },
    {
      id: 'moon', english: 'Moon', name: '月球', aliases: ['月亮', '月', '太阴'], category: '地球的天然卫星',
      history: '中国传统历法以朔所在的日子为初一。朔时日月黄经相同，月球朝向地球的一面几乎全暗。约半个月后迎来望，也就是满月。两次朔平均相隔约 29.53 天。',
      science: '月球靠反射阳光发亮。它自转一周和绕地球公转一周都约需 27.3 天，所以我们总看到大致相同的一面。月球背面也有白天和黑夜。',
      feature: '对比正面与背面，看看哪里有更多深色平原。古老的熔岩冷却后形成了这些“月海”，较亮的区域多为高地。',
      sources: [
        { title: '香港天文台 · 农历历法', url: 'https://www.hko.gov.hk/sc/education/astronomy-and-time/time-service/00413-the-chinese-agricultural-calendar-explained.html' },
        { title: 'NASA · 月球', url: 'https://science.nasa.gov/moon/facts/' },
        { title: 'NASA · 月面影像', url: 'https://science.nasa.gov/svs/cgi-moon-kit/' }
      ]
    },
    {
      id: 'mercury', english: 'Mercury', name: '水星', ancientName: '辰星', aliases: [],
      history: '《史记·天官书》以“辰星”记载水星。从地球看，水星始终在太阳附近，通常要在日出前的东方或日落后的西方低空寻找。',
      feature: '拖动球体，看看水星表面密集的撞击坑。',
      sources: [shiji('辰星'), ancientSource]
    },
    {
      id: 'venus', english: 'Venus', name: '金星', ancientName: '太白', aliases: ['启明', '长庚'],
      history: '古人称金星为太白。它出现在清晨东方时称启明，出现在黄昏西方时称长庚。两个名字对应同一颗行星在不同观测时段的表现。',
      feature: '模型呈现金星的云层。浓厚的大气和云层遮住了下方的岩石地表。',
      sources: [shiji('太白'), ancientSource]
    },
    {
      id: 'mars', english: 'Mars', name: '火星', ancientName: '荧惑', aliases: [],
      history: '古人称火星为荧惑，并记录它在恒星背景中的移动。“荧惑守心”描述火星在心宿附近逗留一段时间的天象。',
      feature: '拖动寻找深色地形与明亮极区。火星地表富含氧化铁，因此常呈红褐色。',
      sources: [shiji('荧惑'), ancientSource]
    },
    {
      id: 'jupiter', english: 'Jupiter', name: '木星', ancientName: '岁星', aliases: [],
      history: '木星约十二年沿恒星背景运行一周。古人借助它经过的天区纪年，因此称它为岁星。',
      feature: '转动球体，观察木星平行的云带和大红斑。大红斑是木星大气中的大型风暴。',
      sources: [shiji('岁星'), ancientSource]
    },
    {
      id: 'saturn', english: 'Saturn', name: '土星', ancientName: '镇星', aliases: ['填星'],
      history: '土星在恒星背景中缓慢移动，《史记·天官书》称它为填星，也常写作镇星。现代测得土星绕太阳一周约需 29.4 个地球年。',
      feature: '向上或向下拖动，比较从正面和侧面看到的土星环。土星环主要由大小不一的冰粒组成。',
      sources: [shiji('填星'), ancientSource, { title: 'NASA · 土星观测资料', url: 'https://science.nasa.gov/saturn/facts/' }],
      rings: true
    },
    {
      id: 'uranus', english: 'Uranus', name: '天王星', aliases: [],
      history: '天王星属于现代太阳系行星分类。赫歇尔在 1781 年用望远镜观测到它，它随后被认定为行星。',
      feature: '模型展示天王星的青蓝色大气。它的大气中含有甲烷。',
      sources: [{ title: 'NASA · 天王星的发现', url: 'https://science.nasa.gov/uranus/facts/' }]
    },
    {
      id: 'neptune', english: 'Neptune', name: '海王星', aliases: [],
      history: '海王星属于现代太阳系行星分类。天文学家根据天王星轨道的偏差推算它的位置，并在 1846 年通过望远镜确认。',
      feature: '模型展示海王星的外层大气与云纹。贴图色彩经过调整。',
      sources: [{ title: 'NASA · 海王星的发现', url: 'https://science.nasa.gov/neptune/neptune-facts/' }]
    }
  ];

  const byName = new Map(bodies.map(body => [body.english.toLowerCase(), body]));
  window.SkyPlanets = {
    fromDesignations(names) {
      return names.map(name => byName.get(name.replace(/^NAME\s+/i, '').trim().toLowerCase())).find(Boolean);
    },
    search(query) {
      const key = query.trim().toLowerCase();
      if (!key) return [];
      return bodies.filter(planet => [planet.name, planet.english, planet.ancientName, ...planet.aliases]
        .some(name => name?.toLowerCase().includes(key)));
    }
  };
})();
