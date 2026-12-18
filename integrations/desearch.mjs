import { jsonApi } from './http.mjs';

const endpoint = 'https://api.desearch.ai';

export function desearch({ apiKey, baseUrl = endpoint, fetch = globalThis.fetch }) {
  const json = jsonApi('desearch', baseUrl, fetch, apiKey);
  return {
    async search(query, { count = 10, signal } = {}) {
      const { results } = await json('/search', signal, { query, count });
      return results.map(({ url, title, highlights }) => ({
        url, title, description: highlights?.length ? highlights.join(' ') : title,
      }));
    },
    async xSearch(query, { sort = 'Top', signal } = {}) {
      const posts = await json('/twitter?' + new URLSearchParams({ query, sort }), signal);
      return posts.map(({ url, text, created_at, user, like_count }) => ({
        url, text, createdAt: created_at, username: user.username, likes: like_count,
      }));
    },
  };
}
