import { createHash, createHmac } from 'node:crypto';
import { request } from './http.mjs';

const endpoint = 'https://s3.hippius.com';
const region = 'decentralized';
const algorithm = 'AWS4-HMAC-SHA256';
const hash = data => createHash('sha256').update(data).digest('hex');
const hmac = (key, data) => createHmac('sha256', key).update(data).digest();
const encode = value => encodeURIComponent(value).replace(/[!'()*]/g,
  char => '%' + char.charCodeAt(0).toString(16).toUpperCase());

export function hippius({ accessKeyId, secretAccessKey, baseUrl = endpoint, fetch = globalThis.fetch, now = Date.now }) {
  const base = new URL(baseUrl);

  function sign(method, bucket, key, body, contentType, expires) {
    const url = new URL(base);
    url.pathname = base.pathname.replace(/\/$/, '') + '/' + encode(bucket) + '/' + key.split('/').map(encode).join('/');
    const timestamp = new Date(now()).toISOString().replace(/[:-]|\.\d{3}/g, '');
    const date = timestamp.slice(0, 8);
    const scope = `${date}/${region}/s3/aws4_request`;
    const credential = `${accessKeyId}/${scope}`;
    const presigned = expires !== undefined;
    const payload = presigned ? 'UNSIGNED-PAYLOAD' : hash(body ?? '');
    const headers = { host: url.host };
    if (presigned) {
      url.search = `X-Amz-Algorithm=${algorithm}&X-Amz-Credential=${encode(credential)}` +
        `&X-Amz-Date=${timestamp}&X-Amz-Expires=${Math.min(expires, 604800)}&X-Amz-SignedHeaders=host`;
    } else {
      headers['x-amz-date'] = timestamp;
      headers['x-amz-content-sha256'] = payload;
      if (contentType) headers['content-type'] = contentType.trim().replace(/\s+/g, ' ');
    }

    const names = Object.keys(headers).sort();
    const signed = names.join(';');
    const canonicalHeaders = names.map(name => `${name}:${headers[name]}\n`).join('');
    const canonical = [method, url.pathname, url.search.slice(1), canonicalHeaders, signed, payload].join('\n');
    const toSign = [algorithm, timestamp, scope, hash(canonical)].join('\n');
    const signingKey = scope.split('/').reduce(hmac, 'AWS4' + secretAccessKey);
    const signature = hmac(signingKey, toSign).toString('hex');
    if (presigned) url.search += '&X-Amz-Signature=' + signature;
    else headers.Authorization = `${algorithm} Credential=${credential}, SignedHeaders=${signed}, Signature=${signature}`;
    return { url: url.href, headers };
  }

  return {
    async put(bucket, key, bytes, { contentType, signal } = {}) {
      const { url, headers } = sign('PUT', bucket, key, bytes, contentType);
      await request('hippius', fetch, url, { method: 'PUT', headers, body: bytes, signal });
    },
    async get(bucket, key, { signal } = {}) {
      const { url, headers } = sign('GET', bucket, key);
      const bytes = await request('hippius', fetch, url, { method: 'GET', headers, signal });
      return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    },
    async presignGet(bucket, key, expiresSeconds, { signal } = {}) {
      signal?.throwIfAborted();
      return sign('GET', bucket, key, undefined, undefined, expiresSeconds).url;
    },
  };
}
