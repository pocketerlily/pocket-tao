import { openai } from './openai.mjs';

const endpoint = 'https://llm.chutes.ai/v1';

export function chutes({ apiKey, baseUrl = endpoint, fetch = globalThis.fetch }) {
  return openai('chutes', apiKey, baseUrl, fetch);
}
