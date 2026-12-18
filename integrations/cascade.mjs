import { jsonApi } from './http.mjs';

const endpoint = 'https://ephemeris.cascade.industries/api/v1';

export function cascade({ apiKey, baseUrl = endpoint, fetch = globalThis.fetch }) {
  const json = jsonApi('cascade', baseUrl, fetch, `Bearer ${apiKey}`);
  return {
    async forecast({ values, freq, horizon, quantiles, signal }) {
      return json('/forecast', signal, { mode: 'route', series: [{ values, freq }], horizon, quantiles });
    },
  };
}
