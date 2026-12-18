import { jsonApi } from './http.mjs';

const endpoint = 'https://constellation.api.cloud.macrocosmos.ai';

export function dataUniverse({ apiKey, baseUrl = endpoint, fetch = globalThis.fetch }) {
  const json = jsonApi('dataUniverse', baseUrl, fetch, `Bearer ${apiKey}`);
  return {
    async posts({ source, keywords, usernames, startDate, endDate, limit = 100, keywordMode = 'any', signal }) {
      const { data } = await json('/sn13.v1.Sn13Service/OnDemandData', signal, {
        source, keywords, usernames, start_date: startDate, end_date: endDate, limit, keyword_mode: keywordMode,
      });
      return data.map(({ uri, content, datetime, label }) => ({
        url: uri, text: content, createdAt: datetime, label,
      }));
    },
  };
}
