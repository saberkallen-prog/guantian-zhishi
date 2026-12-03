/* Observation state uses an explicit UTC+08:00 clock, independent of host timezone. */
(function(root){
  const cities={hangzhou:{name:'杭州',lat:30.2741,lon:120.1551},beijing:{name:'北京',lat:39.9042,lon:116.4074},luoyang:{name:'洛阳',lat:34.6197,lon:112.4540}};
  const termDates=['02-04','02-18','03-05','03-20','04-05','04-20','05-05','05-21','06-05','06-21','07-07','07-23','08-07','08-23','09-07','09-23','10-08','10-23','11-07','11-22','12-07','12-22','01-05','01-20'];
  const stars=[
    {hip:54061,name:'天枢',part:'斗魁',text:'与天璇一起构成斗口的一侧。先辨认斗魁的四边形，再沿连线找到斗柄。'},
    {hip:53910,name:'天璇',part:'斗魁',text:'斗魁四星之一。观察它与天枢的相对位置，试着把七颗亮星连成完整的北斗。'},
    {hip:58001,name:'天玑',part:'斗魁',text:'斗魁四星之一。拖动天空不会改变恒星间的基本形状，但会改变画面中的朝向。'},
    {hip:59774,name:'天权',part:'斗魁',text:'位于斗魁与斗柄连接处。先记住这一处转折，再辨认向外延伸的三颗星。'},
    {hip:62956,name:'玉衡',part:'斗柄',text:'斗柄三星之一。固定地点和观测时刻，再比较不同日期的北斗朝向。'},
    {hip:65378,name:'开阳',part:'斗柄',text:'斗柄三星之一。它附近还有辅星；本版先聚焦北斗七颗主要恒星的辨认。'},
    {hip:67301,name:'摇光',part:'斗柄',text:'位于斗柄末端。斗柄方向会随时刻改变，不能只凭任意一刻的朝向判断季节。'}
  ];
  function toUTC(date,minutes){return Date.parse(`${date}T00:00:00+08:00`)+Number(minutes)*60000;}
  function fromUTC(ms){const d=new Date(ms+8*3600000);return {date:d.toISOString().slice(0,10),minutes:d.getUTCHours()*60+d.getUTCMinutes()};}
  function termDate(index,year=2026){if(!Number.isInteger(index)||index<0||index>23)throw new RangeError('Invalid solar term');return `${year}-${termDates[index]}`;}
  const api={cities,stars,toUTC,fromUTC,termDate};root.SkyModel=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
