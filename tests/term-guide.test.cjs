const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { EventEmitter } = require('node:events');
const { handleTermGuide, handleGuideSettings } = require('../server/term-guide.cjs');

async function ask(payload, { share, headers, socket, handler = handleTermGuide } = {}) {
  const req = Readable.from([Buffer.from(JSON.stringify(payload))]);
  req.method = 'POST';
  req.headers = { host: '127.0.0.1:4173', origin: 'http://127.0.0.1:4173', 'content-type': 'application/json', ...headers };
  req.socket = { localAddress: '127.0.0.1', remoteAddress: '127.0.0.1', localPort: 4173, ...socket };
  const res = new EventEmitter();
  res.writeHead = status => { res.status = status; };
  res.end = body => { res.data = JSON.parse(body); };
  await handler(req, res, share);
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
    t.mock.method(require('node:fs/promises'), 'readFile', async () => 'DEEPSEEK_API_KEY=\n');
    process.env.DEEPSEEK_API_KEY = 'test-fixture';
    const res = await ask({ termIndex: 8, question: '第一候是什么意思？', history: [{ question: '介绍芒种', answer: '它在小满之后。' }] });
    assert.equal(res.status, 200);
    assert.equal(res.data.answer, '测试回答');
    delete process.env.DEEPSEEK_API_KEY;
    const missing = await ask({ termIndex: 8, question: '介绍芒种' });
    assert.equal(missing.status, 503);
    assert.match(missing.data.error, /共用设置/);
    assert.equal(global.fetch.mock.callCount(), 1);
  } finally {
    if (previousKey === undefined) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = previousKey;
  }
});

test('a shared guest needs the invite and cannot save the host key', async t => {
  t.mock.method(require('node:fs/promises'), 'readFile', async () => 'DEEPSEEK_API_KEY=\n');
  const upstream = t.mock.method(global, 'fetch', async (url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer test-fixture');
    return Response.json({ choices: [{ message: { content: '共享回答' } }] });
  });
  const previousKey = process.env.DEEPSEEK_API_KEY;
  const share = { address: '192.168.1.10', token: 'a'.repeat(36) };
  const guest = {
    share,
    headers: { host: '192.168.1.10:4173', origin: 'http://192.168.1.10:4173' },
    socket: { localAddress: '192.168.1.10', remoteAddress: '192.168.1.11' }
  };
  const question = { termIndex: 8, question: '介绍芒种' };
  try {
    process.env.DEEPSEEK_API_KEY = 'test-fixture';
    assert.equal((await ask(question, guest)).status, 403);
    assert.equal((await ask(question, { ...guest, headers: { ...guest.headers, origin: 'http://other.test', 'x-guide-invite': share.token } })).status, 403);
    guest.headers['x-guide-invite'] = share.token;
    assert.equal((await ask({ apiKey: 'test-fixture' }, { ...guest, handler: handleGuideSettings })).status, 403);
    assert.equal((await ask(question, guest)).data.answer, '共享回答');
    assert.equal(upstream.mock.callCount(), 1);
  } finally {
    if (previousKey === undefined) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = previousKey;
  }
});

test('a comparison follow-up includes both terms and rejects invalid comparison indices', async t => {
  t.mock.method(require('node:fs/promises'), 'readFile', async () => 'DEEPSEEK_API_KEY=\n');
  const upstream = t.mock.method(global, 'fetch', async (url, options) => {
    const { messages } = JSON.parse(options.body);
    assert.match(messages[0].content, /当前图鉴资料：\{"节气":"芒种"/);
    assert.match(messages[0].content, /对比图鉴资料：\{"节气":"夏至"/);
    assert.equal(messages[1].content, '请比较芒种和夏至。');
    assert.equal(messages.at(-1).content, '正午影长有什么区别？');
    return Response.json({ choices: [{ message: { content: '测试对比' } }] });
  });
  const previousKey = process.env.DEEPSEEK_API_KEY;
  try {
    process.env.DEEPSEEK_API_KEY = 'test-fixture';
    const input = {
      termIndex: 8, comparisonIndex: 9, question: '正午影长有什么区别？',
      history: [{ question: '请比较芒种和夏至。', answer: '两者临近，但视黄经不同。' }]
    };
    const result = await ask(input);
    assert.equal(result.status, 200);
    for (const invalid of [8, 24, '9']) {
      assert.equal((await ask({ ...input, comparisonIndex: invalid })).status, 400);
    }
    assert.equal(upstream.mock.callCount(), 1);
  } finally {
    if (previousKey === undefined) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = previousKey;
  }
});
