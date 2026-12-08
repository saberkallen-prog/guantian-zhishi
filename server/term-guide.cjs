const { getTermInfo, getSolarState } = require('../dist/model.js');
const { readKey, reply, readInput, validTurn, respondWithGuide } = require('./guide-provider.cjs');

async function handleTermGuide(req, res) {
  const host = req.headers.host || '';
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host) ||
      (req.headers.origin && req.headers.origin !== 'http://' + host)) {
    return reply(res, 403, { error: '请从本机图鉴页面提问。' });
  }
  if (req.method !== 'POST') return reply(res, 405, { error: '请通过图鉴的提问按钮提交问题。' });
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    return reply(res, 415, { error: '请使用 JSON 提交问题。' });
  }

  let input;
  try {
    input = await readInput(req);
  } catch (error) {
    return reply(res, error instanceof RangeError ? 413 : 400, { error: '提交的内容过长或格式有误。' });
  }
  const { termIndex, question, history = [] } = input || {};
  if (!Number.isInteger(termIndex) || termIndex < 0 || termIndex > 23 ||
      typeof question !== 'string' || !question.trim() || question.length > 400 ||
      !Array.isArray(history) || history.length > 2 || !history.every(validTurn)) {
    return reply(res, 400, { error: '请选择一个节气，并输入 1 至 400 字的问题。' });
  }
  let key;
  try {
    key = await readKey();
  } catch {
    return reply(res, 503, { error: '无法读取项目根目录的 .env 文件，请检查文件后重试。' });
  }
  if (!key) return reply(res, 503, { error: 'DeepSeek 密钥尚未配置。在项目根目录的 .env 中填写 DEEPSEEK_API_KEY，保存后即可再次提问。' });

  const t = getTermInfo(termIndex);
  const sun = getSolarState(termIndex);
  const notes = {
    节气: t.name, 季节: t.season, 常见公历日期范围: t.date, 太阳视黄经度数: t.longitude,
    名称含义: t.meaning, 物候: t.nature, 传统三候: t.phenology, 生活与农事: t.life,
    图鉴引文: t.classicQuote, 图鉴标注出处: t.classicSource,
    北纬35度当地正午一米表的教学模型影长米: Number(sun.shadowRatio.toFixed(2))
  };
  const messages = [
    { role: 'system', content: '你为中学生讲解二十四节气。围绕当前节气，用简体中文直接回答，通常用两三小段和一个具体例子。区分传统物候、地域经验和现代天文定义。优先使用随附的图鉴资料，引用古籍时沿用给出的原文及出处。遇到资料不足、特定年份的交节时刻或实时天气时说明局限。回答用普通文本。\n当前图鉴资料：' + JSON.stringify(notes) }
  ];
  for (const turn of history) {
    messages.push({ role: 'user', content: turn.question }, { role: 'assistant', content: turn.answer });
  }
  messages.push({ role: 'user', content: question.trim() });

  return respondWithGuide(req, res, messages, key);
}

module.exports = { handleTermGuide };
