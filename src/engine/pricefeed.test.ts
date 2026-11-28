/**
 * Pricefeed regression tests — the on-device BOM failure class.
 * React Native's response.json() does NOT strip UTF-8 BOMs (browsers do,
 * per the fetch spec), so PSA's BOM-prefixed POST responses parse fine in
 * browser QA and crash on the phone. These tests simulate RN behavior
 * faithfully: text() returns raw body including any BOM.
 */
import { fetchLatestPrices } from './pricefeed';

const META = {
  variables: [
    { code: 'Geolocation', values: ['000000000'], valueTexts: ['PHILIPPINES'] },
    { code: 'Commodity', values: ['0'], valueTexts: ['RICE, REGULAR-MILLED, 1 KG'] },
    { code: 'Year', values: ['7', '8'], valueTexts: ['2025', '2026'] },
    { code: 'Period', values: ['0', '9'], valueTexts: ['January', 'October'] },
  ],
};

const DATA = {
  columns: [
    { code: 'Geolocation', text: 'Geolocation' },
    { code: 'Commodity', text: 'Commodity' },
    { code: 'Year', text: 'Year' },
    { code: 'Period', text: 'Period' },
    { code: 'values', text: 'values' },
  ],
  data: [
    { key: ['000000000', '0', '7', '0'], values: ['41.50'] },
    { key: ['000000000', '0', '8', '9'], values: ['49.90'] },
  ],
};

function mockFetch(bom: boolean) {
  return jest.fn(async (url: any, init?: any) => {
    const isPost = init?.method === 'POST';
    const payload = JSON.stringify(isPost ? DATA : META);
    const prefix = bom && isPost ? '\ufeff' : '';
    return {
      ok: true,
      status: 200,
      text: async () => prefix + payload,
      json: async () => JSON.parse(prefix + payload), // throws on BOM — RN behavior
    } as any;
  });
}

describe('pricefeed', () => {
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('parses BOM-prefixed POST responses (the on-device failure)', async () => {
    global.fetch = mockFetch(true) as any;
    const result = await fetchLatestPrices({ pacingMs: 0, retryDelayMs: 0 });
    expect(result.ok).toBe(true);
    expect(result.prices.rice).toBeCloseTo(49.9, 2);
    expect(result.period).toBe('October 2026');
  });

  it('picks the newest month, not the first', async () => {
    global.fetch = mockFetch(false) as any;
    const result = await fetchLatestPrices({ pacingMs: 0, retryDelayMs: 0 });
    // October 2026 (49.90) is newer than January 2025 (41.50)
    expect(result.prices.rice).toBeCloseTo(49.9, 2);
  });

  it('fails friendly on HTML error pages, not with a raw parse error', async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => '<!DOCTYPE html><html>maintenance</html>',
    })) as any;
    const result = await fetchLatestPrices({ pacingMs: 0, retryDelayMs: 0 });
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/non-JSON|down|blocking/);
    expect(result.error).not.toMatch(/JSON Parse|Unexpected token/);
  });
});
