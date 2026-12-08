const { getTermInfo, getSolarState } = require('../dist/model.js');
const fs = require('node:fs/promises');
const path = require('node:path');
const { parseEnv } = require('node:util');
const { randomUUID, timingSafeEqual } = require('node:crypto');
const configPath = path.join(__dirname, '..', '.env');

async function readConfig() {
  try {
    return await fs.readFile(configPath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return '';
    throw error;
  }
}

async function readKey() {
  return process.env.DEEPSEEK_API_KEY?.trim() || parseEnv(await readConfig()).DEEPSEEK_API_KEY?.trim();
}

function reply(res, status, data) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

async function readInput(req) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 48 * 1024) {
      req.resume();
      throw new RangeError('请求过长');
    }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function validTurn(turn) {
  return turn && typeof turn.question === 'string' && turn.question.length <= 400 &&
    typeof turn.answer === 'string' && turn.answer.length <= 4000;
}

function fromLocalPage(req) {
  const host = req.headers.host || '';
  return /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host) &&
    (!req.headers.origin || req.headers.origin === 'http://' + host);
}

function hasInvite(req, share) {
  const token = req.headers['x-guide-invite'];
  const host = share.address + ':' + req.socket.localPort;
  return req.headers.host === host && (!req.headers.origin || req.headers.origin === 'http://' + host) &&
    typeof token === 'string' && /^[0-9a-f]{36}$/.test(token) &&
    timingSafeEqual(Buffer.from(token), Buffer.from(share.token));
}

function hasJsonBody(req) {
  return req.headers['content-type']?.split(';')[0].trim() === 'application/json';
}

async function handleGuideSettings(req, res, share) {
  if (req.socket.localAddress !== '127.0.0.1' || req.socket.remoteAddress !== '127.0.0.1' || !fromLocalPage(req)) {
    return reply(res, 403, { error: '请在主机上打开本机图鉴管理共用密钥。' });
  }
  if (req.method === 'GET') {
    try {
      const configured = Boolean(await readKey());
      const shareUrl = share?.port ? `http://${share.address}:${share.port}/terms.html#join=${share.token}` : '';
      return reply(res, 200, { configured, shareUrl, environmentOverride: Boolean(process.env.DEEPSEEK_API_KEY?.trim()) });
    } catch {
      return reply(res, 500, { error: '无法读取共用配置，请检查项目目录。' });
    }
  }
  if (req.method !== 'POST') return reply(res, 405, { error: '请在页面上保存共用密钥。' });
  if (!hasJsonBody(req)) return reply(res, 415, { error: '请使用 JSON 提交设置。' });
  if (process.env.DEEPSEEK_API_KEY?.trim()) {
    return reply(res, 409, { error: '当前服务使用启动环境中的密钥，请在启动环境中修改。' });
  }
  let input;
  try {
    input = await readInput(req);
  } catch {
    return reply(res, 400, { error: '配置格式有误。' });
  }
  const key = typeof input?.apiKey === 'string' ? input.apiKey.trim() : '';
  if (!/^sk-[A-Za-z0-9_-]{20,100}$/.test(key)) return reply(res, 400, { error: '请输入完整的 DeepSeek API 密钥。' });

  const temporary = configPath + '.' + randomUUID() + '.tmp';
  try {
    const current = await readConfig();
    const remainder = current.replace(/^(?:\uFEFF)?[ \t]*(?:export[ \t]+)?DEEPSEEK_API_KEY[ \t]*=[^\r\n]*(?:\r?\n|$)/gm, '');
    const separator = remainder && !remainder.endsWith('\n') ? '\n' : '';
    await fs.writeFile(temporary, remainder + separator + 'DEEPSEEK_API_KEY=' + key + '\n', { flag: 'wx', mode: 0o600 });
    await fs.rename(temporary, configPath);
    return reply(res, 200, { configured: true });
  } catch {
    return reply(res, 500, { error: '无法保存共用密钥，请检查项目目录写入权限。' });
  } finally {
    await fs.rm(temporary, { force: true }).catch(() => {});
  }
}

function termNotes(index) {
  const term = getTermInfo(index);
  const sun = getSolarState(index);
  return {
    节气: term.name, 季节: term.season, 常见公历日期范围: term.date, 太阳视黄经度数: term.longitude,
    名称含义: term.meaning, 物候: term.nature, 传统三候: term.phenology, 生活与农事: term.life,
    图鉴引文: term.classicQuote, 图鉴标注出处: term.classicSource,
    北纬35度当地正午一米表的教学模型影长米: Number(sun.shadowRatio.toFixed(2))
  };
}

async function handleTermGuide(req, res, share) {
  if (share && !hasInvite(req, share)) {
    return reply(res, 403, { error: '请用主机分享的完整链接打开图鉴，再试一次。' });
  }
  if (!share && !fromLocalPage(req)) {
    return reply(res, 403, { error: '请从本机图鉴页面提问。' });
  }
  if (req.method !== 'POST') return reply(res, 405, { error: '请通过图鉴的提问按钮提交问题。' });
  if (!hasJsonBody(req)) {
    return reply(res, 415, { error: '请使用 JSON 提交问题。' });
  }

  let input;
  try {
    input = await readInput(req);
  } catch (error) {
    return reply(res, error instanceof RangeError ? 413 : 400, { error: '提交的内容过长或格式有误。' });
  }
  const { termIndex, question, history = [], comparisonIndex = null } = input || {};
  if (!Number.isInteger(termIndex) || termIndex < 0 || termIndex > 23 ||
      typeof question !== 'string' || !question.trim() || question.length > 400 ||
      !Array.isArray(history) || history.length > 2 || !history.every(validTurn)) {
    return reply(res, 400, { error: '请选择一个节气，并输入 1 至 400 字的问题。' });
  }
  if (comparisonIndex !== null &&
      (!Number.isInteger(comparisonIndex) || comparisonIndex < 0 || comparisonIndex > 23 || comparisonIndex === termIndex)) {
    return reply(res, 400, { error: '请选择另一个节气进行对比。' });
  }
  let key;
  try {
    key = await readKey();
  } catch {
    return reply(res, 503, { error: '无法读取项目根目录的 .env 文件，请检查文件后重试。' });
  }
  if (!key) return reply(res, 503, { error: share ? '请让主机在「共用设置」中配置 DeepSeek 密钥。' : '请在「共用设置」中填入 DeepSeek 密钥，保存后再提问。' });

  const guidance = [
    '你为中学生讲解二十四节气。用简体中文直接回答，通常用两三小段和一个具体例子。区分传统物候、地域经验和现代天文定义。',
    '优先使用随附的图鉴资料，引用古籍时沿用给出的原文及出处。遇到资料不足、特定年份的交节时刻或实时天气时说明局限。回答用普通文本。',
    '学生问测验题时，用题中给出的正确答案核对学生的选择，讲清一个容易混淆的地方，给一句能记住的提示。',
    '当前图鉴资料：' + JSON.stringify(termNotes(termIndex))
  ];
  if (comparisonIndex !== null) {
    guidance.push('对比图鉴资料：' + JSON.stringify(termNotes(comparisonIndex)));
    guidance.push('比较时分别写清两个节气名称，引用各自的数据。若涉及正午日影，说明这是北纬 35°、一米表的教学模型。');
  }
  const messages = [{ role: 'system', content: guidance.join('\n') }];
  for (const turn of history) {
    messages.push({ role: 'user', content: turn.question }, { role: 'assistant', content: turn.answer });
  }
  messages.push({ role: 'user', content: question.trim() });

  const controller = new AbortController();
  res.once('close', () => controller.abort());
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({
        model: 'deepseek-flash', messages, thinking: { type: 'disabled' }, max_tokens: 700, stream: false
      }),
      signal: controller.signal
    });
    if (!response.ok) {
      await response.body?.cancel();
      const hints = {
        401: 'DeepSeek 未接受当前密钥，请检查配置后再次提问。',
        402: 'DeepSeek 账户余额不足，请检查 API 账户余额。',
        429: 'DeepSeek 请求较多，请稍后再试。'
      };
      return reply(res, 502, { error: hints[response.status] || 'DeepSeek 暂时无法回答，请稍后再试。' });
    }
    const result = await response.json();
    const answer = result.choices?.[0]?.message?.content;
    if (typeof answer !== 'string' || !answer.trim()) {
      return reply(res, 502, { error: 'DeepSeek 未返回回答，请重新提问。' });
    }
    return reply(res, 200, { answer: answer.trim() });
  } catch {
    return reply(res, controller.signal.aborted ? 504 : 502, {
      error: controller.signal.aborted ? '回答超时，请重新提问。' : '未能连接 DeepSeek，请检查网络后重试。'
    });
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { handleTermGuide, handleGuideSettings };
