const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { EventEmitter } = require('node:events');
const { handleTermGuide } = require('../server/term-guide.cjs');

async function ask(payload) {
  const req = Readable.from([Buffer.from(JSON.stringify(payload))]);
  req.method = 'POST';
  req.headers = { host: '127.0.0.1:4173', origin: 'http://127.0.0.1:4173', 'content-type': 'application/json' };
  const res = new EventEmitter();
  res.writeHead = status => { res.status = status; };
  res.end = body => { res.data = JSON.parse(body); };
  await handleTermGuide(req, res);
  return res;
}

test('the guide sends the selected term and its follow-up conversation to DeepSeek', async t => {
  t.mock.method(global, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.deepseek.com/chat/completions');
    assert.equal(options.headers.Authorization, 'Bearer test-fixture');
    const { messages } = JSON.parse(options.body);
    assert.match(messages[0].content, /"节气":"芒种"/);
    assert.match(messages[0].content, /螳螂生/);
    assert.deepEqual(messages.slice(1).map(m => m.role), ['user', 'assistant', 'user']);
    assert.equal(messages.at(-1).content, '第一候是什么意思？');
    return Response.json({ choices: [{ message: { content: '测试回答' } }] });
  });
  const previousKey = process.env.DEEPSEEK_API_KEY;
  try {
    process.env.DEEPSEEK_API_KEY = 'test-fixture';
    const res = await ask({ termIndex: 8, question: '第一候是什么意思？', history: [{ question: '介绍芒种', answer: '它在小满之后。' }] });
    assert.equal(res.status, 200);
    assert.equal(res.data.answer, '测试回答');
    delete process.env.DEEPSEEK_API_KEY;
    t.mock.method(require('node:fs/promises'), 'readFile', async () => 'DEEPSEEK_API_KEY=\n');
    const missing = await ask({ termIndex: 8, question: '介绍芒种' });
    assert.equal(missing.status, 503);
    assert.match(missing.data.error, /密钥尚未配置/);
    assert.equal(global.fetch.mock.callCount(), 1);
  } finally {
    if (previousKey === undefined) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = previousKey;
  }
});
