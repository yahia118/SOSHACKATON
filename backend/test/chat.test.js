// Chatbot "3am Khmayes": search-only mode (no API key), then the Claude path against a fake API server.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { search, corePassages } = require('../src/knowledge');

test('the sosve.tn knowledge base answers common questions', () => {
  assert.ok(search('وقتاش تأسست الجمعية في تونس', 1)[0].url.includes('notre-association'));
  assert.ok(search('كيفاش نتبرع؟', 1)[0].url.includes('presentation-don'));
  assert.ok(search('العودة المدرسية', 1)[0].text.includes('عودة مدرسية'));
  assert.ok(corePassages().some((p) => /دينار/.test(p.text)), 'home page passage about the 1 dinar operation');
});

test('without an API key: answers with a passage from sosve.tn and its link', async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const { ask } = require('../src/chatbot');
  const r = await ask('كيفاش نتبرع؟');
  assert.equal(r.mode, 'search');
  assert.match(r.answer, /\[1\]/);
  assert.match(r.sources[0].url, /^https:\/\/www\.sosve\.tn\//);
});

test('with an API key: sends the right request to Claude and links the cited pages', async () => {
  let seen = null;
  const fake = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      seen = { url: req.url, headers: req.headers, body: JSON.parse(body) };
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({
        id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5',
        content: [
          { type: 'thinking', thinking: '', signature: 'x' },
          { type: 'text', text: 'تأسست الجمعية في تونس سنة 1981 [1]. والله يعطيك الصحة على سؤالك!' },
        ],
        stop_reason: 'end_turn', stop_details: null,
        usage: { input_tokens: 10, output_tokens: 10 },
      }));
    });
  });
  await new Promise((r) => fake.listen(0, r));
  process.env.ANTHROPIC_API_KEY = 'test-key';
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${fake.address().port}`;
  try {
    const { ask } = require('../src/chatbot');
    const r = await ask('وقتاش تأسست الجمعية في تونس؟', [
      { role: 'assistant', content: 'عسلامة!' }, // dropped: history must start with the user
      { role: 'user', content: 'شنوة قرى الأطفال س و س؟' },
      { role: 'assistant', content: 'هي جمعية…' },
    ]);
    assert.equal(r.mode, 'ai');
    assert.match(r.answer, /1981 \[1\]/);
    assert.equal(r.sources.length, 1);
    assert.match(r.sources[0].url, /sosve\.tn/);

    assert.match(seen.url, /^\/v1\/messages/);
    assert.match(String(seen.headers['anthropic-beta']), /server-side-fallback-2026-07-01/);
    assert.equal(seen.body.model, 'claude-opus-5-5');
    assert.equal(seen.body.fallbacks, 'default');
    assert.equal(seen.body.output_config.effort, 'low');
    assert.equal(seen.body.thinking, undefined);
    assert.equal(seen.body.messages[0].role, 'user');
    const last = seen.body.messages.at(-1);
    assert.equal(last.role, 'user');
    assert.match(last.content, /<sources>[\s\S]*<source n="1"[\s\S]*sosve\.tn[\s\S]*<\/sources>[\s\S]*Question: وقتاش/);
    assert.match(seen.body.system, /rely on these excerpts and cite/);
    assert.match(seen.body.system, /talk about anything/);
  } finally {
    fake.close();
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_BASE_URL;
  }
});
