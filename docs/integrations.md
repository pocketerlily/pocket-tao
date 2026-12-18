# Subnet integrations

Pocket runs on subnet 26 and draws on six other Bittensor subnets for what its
agents need: models, search, social data, storage and forecasting. The client
code for each one is in [`integrations/`](../integrations), one small file per
subnet, with no dependencies.

| Subnet | Netuid | What Pocket uses it for | Code |
| --- | --- | --- | --- |
| [Chutes](https://chutes.ai) | 64 | Model inference for agent steps | [`chutes.mjs`](../integrations/chutes.mjs) |
| [Engy](https://engy.ai) | 53 | Model inference, with optional model proof | [`engy.mjs`](../integrations/engy.mjs) |
| [Desearch](https://desearch.ai) | 22 | Web search and X search | [`desearch.mjs`](../integrations/desearch.mjs) |
| [Data Universe](https://datauniverse.macrocosmos.ai) | 13 | Posts from X and Reddit | [`data-universe.mjs`](../integrations/data-universe.mjs) |
| [Hippius](https://hippius.com) | 75 | Storage for agent files | [`hippius.mjs`](../integrations/hippius.mjs) |
| [Cascade](https://www.cascade.industries) | 91 | Time-series forecasts | [`cascade.mjs`](../integrations/cascade.mjs) |

Every adapter is a factory that takes your own credentials and returns a few
async functions. Each function accepts an optional `signal`. A response that is
not 2xx throws an error named `<adapter>_http_<status>` with a `status` field,
and a response body over 4 MiB is rejected.

```js
import { chutes, engy, desearch, dataUniverse, hippius, cascade } from './integrations/index.mjs';
```

## Models

### Chutes — subnet 64

Open models behind an OpenAI-compatible endpoint, `https://llm.chutes.ai/v1`.

```js
const models = chutes({ apiKey });
const reply = await models.chat({
  model: 'deepseek-ai/DeepSeek-V4.1-Flash-1017',
  messages: [{ role: 'user', content: 'Summarise this page in three lines.' }],
});
const catalogue = await models.models();
```

### Engy — subnet 53

Open models behind an OpenAI-compatible endpoint, `https://api.engy.ai/v1`.
Pass `requireProof` to ask for a proof of which model produced the answer; the
response then carries a top-level `proof`.

```js
const models = engy({ apiKey });
const reply = await models.chat(
  { model: 'deepseek-v4.1-flash', messages: [{ role: 'user', content: 'Hello' }] },
  { requireProof: true },
);
```

In Pocket, an agent's model tier can list more than one provider. If the first
one fails, the call falls back to the next.

## Search and data

### Desearch — subnet 22

Web search and X search, `https://api.desearch.ai`.

```js
const search = desearch({ apiKey });
const pages = await search.search('bittensor subnet 26', { count: 10 });
// [{ url, title, description }]
const posts = await search.xSearch('bittensor', { sort: 'Latest' });
// [{ url, text, createdAt, username, likes }]
```

Pocket's web-search tool can use Desearch as its provider. The agent sends a
query; the key stays on the platform side and never enters the agent's
computer.

### Data Universe — subnet 13

On-demand posts from X and Reddit,
`https://constellation.api.cloud.macrocosmos.ai`.

```js
const social = dataUniverse({ apiKey });
const posts = await social.posts({
  source: 'X',
  keywords: ['bittensor'],
  startDate: '2026-12-01',
  limit: 50,
});
// [{ url, text, createdAt, label }]
```

## Storage

### Hippius — subnet 75

S3-compatible object storage, `https://s3.hippius.com`, region `decentralized`,
path-style addressing, AWS Signature V4. The adapter signs requests itself.

```js
const store = hippius({ accessKeyId, secretAccessKey });
await store.put('my-bucket', 'reports/q4.pdf', bytes, { contentType: 'application/pdf' });
const file = await store.get('my-bucket', 'reports/q4.pdf');
const link = await store.presignGet('my-bucket', 'reports/q4.pdf', 3600);
```

## Forecasting

### Cascade — subnet 91

Time-series forecasts through Cascade's hosted Ephemeris API,
`https://ephemeris.cascade.industries/api/v1`.

```js
const forecaster = cascade({ apiKey });
const result = await forecaster.forecast({
  values: [112, 118, 132, 129, 121, 135, 148, 148, 136, 119, 104, 118],
  freq: 'D',
  horizon: 6,
  quantiles: [0.1, 0.5, 0.9],
});
```

## Tests

`tests/integrations.test.mjs` runs every adapter against a local HTTP server
and checks the request each one sends and the value it returns. It needs no
account and no network:

```bash
npm test
```
