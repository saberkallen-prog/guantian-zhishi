/* Shared transport for the existing term guide and the sky guide. */
const fs = require('node:fs/promises');
const path = require('node:path');
const { parseEnv } = require('node:util');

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
  return parseEnv(await readConfig()).DEEPSEEK_API_KEY?.trim() || process.env.DEEPSEEK_API_KEY?.trim() || '';
}
function reply(res, status, data) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}
async function readInput(req) {
  const chunks = []; let bytes = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 48 * 1024) { req.resume(); throw new RangeError('请求过长'); }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function validTurn(turn) { return turn && typeof turn.question === 'string' && turn.question.length <= 400 && typeof turn.answer === 'string' && turn.answer.length <= 4000; }

function webSearchDetails(message) {
  const sources = new Map();
  for (const annotation of Array.isArray(message.annotations) ? message.annotations : []) {
    if (annotation?.type !== 'url_citation') continue;
    const { url, title } = annotation.url_citation || {};
    if (typeof url !== 'string' || url.length > 2048) continue;
    let link;
    try { link = new URL(url); } catch { continue; }
    if (!['https:', 'http:'].includes(link.protocol) || link.username || link.password) continue;
    if (!sources.has(link.href)) {
      sources.set(link.href, { url: link.href, title: (typeof title === 'string' ? title.trim().slice(0, 160) : '') || link.hostname });
    }
    if (sources.size >= 8) break;
  }

  let status = sources.size ? 'searched' : 'not_used';
  if (!sources.size && Array.isArray(message.server_tool_calls)) {
    for (const step of message.server_tool_calls) {
      for (const call of Array.isArray(step?.calls) ? step.calls : []) {
        if (call?.type !== 'deepseek_web_search') continue;
        if (call.status === 'completed') status = 'searched';
        else if (call.status === 'failed' && status === 'not_used') status = 'failed';
      }
    }
  }
  return { status, sources: [...sources.values()] };
}

async function respondWithGuide(req, res, messages, key, { webSearch = false } = {}) {
  const controller = new AbortController();
  const onClose = () => controller.abort(); res.once('close', onClose);
  const timeout = setTimeout(() => controller.abort(), webSearch ? 75000 : 45000);
  try {
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({
        model: 'deepseek-flash', messages, thinking: { type: 'disabled' }, max_tokens: 700, stream: false,
        ...(webSearch ? { tools: [{ type: 'deepseek_web_search' }] } : {})
      }),
      signal: controller.signal
    });
    if (!response.ok) {
      await response.body?.cancel();
      const hints = { 401: 'DeepSeek 未接受当前密钥，请检查配置后再次提问。', 402: 'DeepSeek 账户余额不足，请检查 API 账户余额。', 429: 'DeepSeek 请求较多，请稍后再试。' };
      const fallback = webSearch ? 'DeepSeek 网页搜索请求失败，请稍后重试或关闭网页搜索。' : 'DeepSeek 暂时无法回答，请稍后再试。';
      return reply(res, 502, { error: hints[response.status] || fallback });
    }
    const result = await response.json();
    if (result.error) return reply(res, 502, { error: webSearch ? 'DeepSeek 未完成网页搜索回答，请重新提问。' : 'DeepSeek 未完成回答，请重新提问。' });
    const message = result.choices?.[0]?.message;
    const answer = message?.content;
    if (typeof answer !== 'string' || !answer.trim()) return reply(res, 502, { error: 'DeepSeek 未返回回答，请重新提问。' });
    const data = { answer: answer.trim() };
    if (webSearch) data.webSearch = webSearchDetails(message);
    return reply(res, 200, data);
  } catch {
    return reply(res, controller.signal.aborted ? 504 : 502, { error: controller.signal.aborted ? '回答超时，请重新提问。' : '未能连接 DeepSeek，请检查网络后重试。' });
  } finally { clearTimeout(timeout); res.removeListener('close', onClose); }
}
module.exports = { configPath, readConfig, readKey, reply, readInput, validTurn, respondWithGuide };
