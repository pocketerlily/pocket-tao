export async function request(name, fetch, url, { method, headers, body, signal }) {
  const response = await fetch(url, {
    method, body, signal, redirect: 'manual',
    headers: { ...headers, 'User-Agent': 'pocket-integrations/0.1' },
  });
  if (!response.ok) {
    await response.body?.cancel();
    const { status } = response;
    throw Object.assign(new Error(`${name}_http_${status}`), { status });
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.byteLength;
    if (size > 4 * 1024 * 1024) throw new Error(`${name}_response_too_large`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

export function jsonApi(name, baseUrl, fetch, authorization) {
  return async (path, signal, body) => {
    const headers = { Authorization: authorization };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const bytes = await request(name, fetch, baseUrl.replace(/\/$/, '') + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers, signal, body: JSON.stringify(body),
    });
    return JSON.parse(bytes.toString());
  };
}
