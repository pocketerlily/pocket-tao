import { openai } from './openai.mjs';

const endpoint = 'https://api.engy.ai/v1';

export function engy({ apiKey, baseUrl = endpoint, fetch = globalThis.fetch }) {
  const client = openai('engy', apiKey, baseUrl, fetch);
  return {
    models: client.models,
    async chat(body, { signal, requireProof } = {}) {
      if (requireProof) body = { ...body, provider: { require_proof: true } };
      return client.chat(body, { signal });
    },
  };
}
