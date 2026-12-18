import { jsonApi } from './http.mjs';

export function openai(name, apiKey, baseUrl, fetch) {
  const json = jsonApi(name, baseUrl, fetch, `Bearer ${apiKey}`);
  return {
    async chat(body, { signal } = {}) {
      return json('/chat/completions', signal, { ...body, stream: false });
    },
    async models({ signal } = {}) {
      return (await json('/models', signal)).data;
    },
  };
}
