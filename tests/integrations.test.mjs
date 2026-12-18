import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { SocketAddress } from 'node:net';
import test from 'node:test';
import { cascade, chutes, dataUniverse, desearch, engy, hippius } from '../integrations/index.mjs';

const apiKey = 'test-key';
const bearer = 'Bearer ' + apiKey;

async function fixture(t, ...replies) {
  const requests = [];
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    requests.push({ method: req.method, path: req.url, headers: req.headers, body: Buffer.concat(chunks) });
    const reply = replies.shift();
    if (typeof reply === 'function') return reply(req, res);
    res.end(Buffer.isBuffer(reply) ? reply : JSON.stringify(reply));
  });
  server.listen(0, new SocketAddress().address);
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const { address, port } = server.address();
  return { baseUrl: `http://${address}:${port}`, requests };
}

function checkRequest(req, method, path, auth, body) {
  assert.equal(req.method, method);
  assert.equal(req.path, path);
  assert.equal(req.headers.authorization, auth);
  assert.equal(req.headers['user-agent'], 'pocket-integrations/0.1');
  if (body === undefined) assert.equal(req.body.length, 0);
  else if (Buffer.isBuffer(body)) assert.deepEqual(req.body, body);
  else {
    assert.equal(req.headers['content-type'], 'application/json');
    assert.deepEqual(JSON.parse(req.body), body);
  }
}

const chat = { model: 'demo', messages: [{ role: 'user', content: 'Hello' }], stream: true };
const answer = { choices: [{ message: { content: 'Hi' } }] };
const models = [{ id: 'demo' }];

test('Chutes disables streaming and lists models', async t => {
  const { baseUrl, requests } = await fixture(t, answer, { data: models });
  const client = chutes({ apiKey, baseUrl: baseUrl + '/v1' });
  assert.deepEqual(await client.chat(chat), answer);
  assert.deepEqual(await client.models(), models);
  checkRequest(requests[0], 'POST', '/v1/chat/completions', bearer, { ...chat, stream: false });
  checkRequest(requests[1], 'GET', '/v1/models', bearer);
});

test('Engy requests proof only when asked and returns it unchanged', async t => {
  const proven = { ...answer, proof: 'example' };
  const { baseUrl, requests } = await fixture(t, proven, answer, { data: models });
  const client = engy({ apiKey, baseUrl });
  assert.deepEqual(await client.chat(chat, { requireProof: true }), proven);
  assert.deepEqual(await client.chat(chat), answer);
  assert.deepEqual(await client.models(), models);
  checkRequest(requests[0], 'POST', '/chat/completions', bearer, {
    ...chat, stream: false, provider: { require_proof: true },
  });
  checkRequest(requests[1], 'POST', '/chat/completions', bearer, { ...chat, stream: false });
  checkRequest(requests[2], 'GET', '/models', bearer);
});

test('Desearch maps highlights and X posts using the raw key', async t => {
  const results = [
    { url: '/a', title: 'A', highlights: ['one', 'two'], published_date: 'today' },
    { url: '/b', title: 'B', highlights: [] },
  ];
  const post = { id: '1', url: '/p', text: 'Hi', created_at: 'today', user: { username: 'alice' }, like_count: 7 };
  const { baseUrl, requests } = await fixture(t, { results }, [post]);
  const client = desearch({ apiKey, baseUrl });
  assert.deepEqual(await client.search('AI'), [
    { url: '/a', title: 'A', description: 'one two' },
    { url: '/b', title: 'B', description: 'B' },
  ]);
  assert.deepEqual(await client.xSearch('AI & ML'), [
    { url: '/p', text: 'Hi', createdAt: 'today', username: 'alice', likes: 7 },
  ]);
  checkRequest(requests[0], 'POST', '/search', apiKey, { query: 'AI', count: 10 });
  checkRequest(requests[1], 'GET', '/twitter?query=AI+%26+ML&sort=Top', apiKey);
});

test('Data Universe sends filters and defaults and maps posts', async t => {
  const data = [{ uri: '/1', content: 'Hello', datetime: 'today', label: 'news', user: 'alice' }];
  const { baseUrl, requests } = await fixture(t, { data, status: 'ok', meta: {} }, { data: [] });
  const client = dataUniverse({ apiKey, baseUrl });
  const path = '/sn13.v1.Sn13Service/OnDemandData';
  const filters = { source: 'X', keywords: ['news'], usernames: ['alice'] };
  assert.deepEqual(await client.posts({
    ...filters, startDate: '2026-01-01', endDate: '2026-01-02', limit: 5, keywordMode: 'all',
  }), [{ url: '/1', text: 'Hello', createdAt: 'today', label: 'news' }]);
  assert.deepEqual(await client.posts({ source: 'X' }), []);
  checkRequest(requests[0], 'POST', path, bearer, {
    ...filters, start_date: '2026-01-01', end_date: '2026-01-02', limit: 5, keyword_mode: 'all',
  });
  checkRequest(requests[1], 'POST', path, bearer, { source: 'X', limit: 100, keyword_mode: 'any' });
});

const timestamp = '20260102T030405Z';
const scope = '20260102/decentralized/s3/aws4_request';
const credential = 'sample/' + scope;
const objectPath = '/bucket/folder/a%20b%2B%21%23%25.bin';

function expectedSignature(canonicalRequest) {
  const dateKey = createHmac('sha256', 'AWS4secret').update('20260102').digest();
  const regionKey = createHmac('sha256', dateKey).update('decentralized').digest();
  const serviceKey = createHmac('sha256', regionKey).update('s3').digest();
  const signingKey = createHmac('sha256', serviceKey).update('aws4_request').digest();
  const digest = createHash('sha256').update(canonicalRequest).digest('hex');
  return createHmac('sha256', signingKey)
    .update(`AWS4-HMAC-SHA256\n${timestamp}\n${scope}\n${digest}`).digest('hex');
}

function verifyLink(req, res) {
  const [path, query] = req.url.split('?');
  const params = new URLSearchParams(query);
  const signature = params.get('X-Amz-Signature');
  params.delete('X-Amz-Signature');
  params.sort();
  const canonical = `${req.method}\n${path}\n${params}\nhost:${req.headers.host}\n\nhost\nUNSIGNED-PAYLOAD`;
  res.writeHead(signature === expectedSignature(canonical) ? 200 : 403).end();
}

test('Hippius signs uploads, downloads and expiring links', async t => {
  const bytes = Buffer.from([0, 1, 128, 255]);
  const { baseUrl, requests } = await fixture(t, (_, res) => res.writeHead(204).end(), bytes, verifyLink);
  const client = hippius({
    accessKeyId: 'sample', secretAccessKey: 'secret', baseUrl, now: () => new Date('2026-01-02T03:04:05Z'),
  });
  const key = 'folder/a b+!#%.bin';
  const contentType = 'application/octet-stream';
  await client.put('bucket', key, bytes, { contentType });
  assert.deepEqual(await client.get('bucket', key), new Uint8Array(bytes));
  const host = new URL(baseUrl).host;
  for (const [req, method, body] of [[requests[0], 'PUT', bytes], [requests[1], 'GET', undefined]]) {
    const digest = createHash('sha256').update(body ?? '').digest('hex');
    const type = body ? `content-type:${contentType}\n` : '';
    const names = (body ? 'content-type;' : '') + 'host;x-amz-content-sha256;x-amz-date';
    const canonical = `${method}\n${objectPath}\n\n${type}host:${host}\nx-amz-content-sha256:${digest}\n` +
      `x-amz-date:${timestamp}\n\n${names}\n${digest}`;
    const auth = `AWS4-HMAC-SHA256 Credential=${credential}, SignedHeaders=${names}, Signature=${expectedSignature(canonical)}`;
    checkRequest(req, method, objectPath, auth, body);
    assert.equal(req.headers['x-amz-content-sha256'], digest);
    assert.equal(req.headers['x-amz-date'], timestamp);
  }
  assert.equal(requests[0].headers['content-type'], contentType);

  const link = new URL(await client.presignGet('bucket', key, 604801));
  assert.equal(link.origin, baseUrl);
  assert.equal(link.pathname, objectPath);
  const params = Object.fromEntries(link.searchParams);
  assert.match(params['X-Amz-Signature'], /^[a-f0-9]{64}$/);
  delete params['X-Amz-Signature'];
  assert.deepEqual(params, {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': credential, 'X-Amz-Date': timestamp,
    'X-Amz-Expires': '604800', 'X-Amz-SignedHeaders': 'host',
  });
  const response = await fetch(link, { headers: { 'User-Agent': 'pocket-integrations/0.1' } });
  assert.equal(response.status, 200);
  checkRequest(requests[2], 'GET', objectPath + link.search, undefined);
});

test('Cascade routes a series with optional quantiles and preserves the forecast', async t => {
  const result = { predictions: [4, 5], model: 'sample' };
  const { baseUrl, requests } = await fixture(t, result, result);
  const client = cascade({ apiKey, baseUrl });
  const series = { values: [1, 2, 3], freq: 'D' };
  const quantiles = [0.1, 0.9];
  const body = { mode: 'route', series: [series], horizon: 2 };
  assert.deepEqual(await client.forecast({ ...series, horizon: 2, quantiles }), result);
  assert.deepEqual(await client.forecast({ ...series, horizon: 2 }), result);
  checkRequest(requests[0], 'POST', '/forecast', bearer, { ...body, quantiles });
  checkRequest(requests[1], 'POST', '/forecast', bearer, body);
});

test('HTTP errors include the adapter and status', async t => {
  const { baseUrl } = await fixture(t, (_, res) => res.writeHead(429).end());
  await assert.rejects(chutes({ apiKey, baseUrl }).models(), { message: 'chutes_http_429', status: 429 });
});

test('responses over 4 MiB are rejected before parsing', async t => {
  const { baseUrl } = await fixture(t, Buffer.alloc(4 * 1024 * 1024 + 1));
  await assert.rejects(chutes({ apiKey, baseUrl }).models(), { message: 'chutes_response_too_large' });
});
