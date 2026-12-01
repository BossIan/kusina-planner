/**
 * Pricefeed regression tests — the on-device BOM failure class.
 * React Native's response.json() does NOT strip UTF-8 BOMs (browsers do,
 * per the fetch spec), so PSA's BOM-prefixed POST responses parse fine in
 * browser QA and crash on the phone. These tests simulate RN behavior
 * faithfully: text() returns raw body including any BOM.
 */
import { fetchLatestPrices } from './pricefeed';
import { INGREDIENTS } from '../data/ingredients';

const META = {
  variables: [
    { code: 'Geolocation', values: ['000000000'], valueTexts: ['PHILIPPINES'] },
    { code: 'Commodity', values: ['0'], valueTexts: ['RICE, REGULAR-MILLED, 1 KG'] },
    { code: 'Year', values: ['7', '8'], valueTexts: ['2025', '2026'] },
    { code: 'Period', values: ['0', '9'], valueTexts: ['January', 'October'] },
  ],
};

/** livestock-table-shaped meta: kasim present so the ground-pork proxy can price off it */
const META_LIVESTOCK = {
  variables: [
    { code: 'Geolocation', values: ['000000000'], valueTexts: ['PHILIPPINES'] },
    {
      code: 'Commodity',
      values: ['0', '1'],
      valueTexts: ['FRESH PORK, KASIM, 1 KG', 'FRESH BEEF, PURE MEAT, 1 KG'],
    },
    { code: 'Year', values: ['7', '8'], valueTexts: ['2025', '2026'] },
    { code: 'Period', values: ['0', '9'], valueTexts: ['January', 'October'] },
  ],
};

const DATA_LIVESTOCK = {
  columns: [
    { code: 'Geolocation', text: 'Geolocation' },
    { code: 'Commodity', text: 'Commodity' },
    { code: 'Year', text: 'Year' },
    { code: 'Period', text: 'Period' },
    { code: 'values', text: 'values' },
  ],
  data: [
    { key: ['000000000', '0', '8', '9'], values: ['316.00'] },
    { key: ['000000000', '1', '8', '9'], values: ['456.03'] },
  ],
};

/** CPI-table-shaped meta/data: subgroup 61 (salt/condiments) base Oct 2026 = 100, Nov 2026 = 110 */
const META_CPI = {
  variables: [
    { code: 'Geolocation', values: ['0'], valueTexts: ['PHILIPPINES'] },
    { code: 'Commodity Description', values: ['61'], valueTexts: ['01.1.9.3 - Salt, condiments and sauces (ND)'] },
    { code: 'Year', values: ['8'], valueTexts: ['2026'] },
    { code: 'Period', values: ['9', '10'], valueTexts: ['Oct', 'Nov'] },
  ],
};

const DATA_CPI = {
  columns: [
    { code: 'Geolocation', text: 'Geolocation' },
    { code: 'Commodity Description', text: 'Commodity Description' },
    { code: 'Year', text: 'Year' },
    { code: 'Period', text: 'Period' },
    { code: 'values', text: 'values' },
  ],
  data: [
    { key: ['0', '61', '8', '9'], values: ['100.00'] },
    { key: ['0', '61', '8', '10'], values: ['110.00'] },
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

/** url-aware mock: CPI table, livestock table, and everything else (rice-only) */
function mockFetchFull() {
  return jest.fn(async (url: any, init?: any) => {
    const isPost = init?.method === 'POST';
    const u = String(url);
    let meta: any = META;
    let data: any = DATA;
    if (u.includes('/PI/CPI/')) {
      meta = META_CPI;
      data = DATA_CPI;
    } else if (u.includes('0042M4ARN09')) {
      meta = META_LIVESTOCK;
      data = DATA_LIVESTOCK;
    }
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify(isPost ? data : meta),
    } as any;
  });
}

describe('pricefeed', () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('builds an ingredient range from same-month regional PSA observations', async () => {
    globalThis.fetch = jest.fn(async (url: unknown, init?: RequestInit) => {
      const isPost = init?.method === 'POST';
      const isCpi = String(url).includes('/PI/CPI/');
      const meta = isCpi ? META_CPI : {
        ...META,
        variables: [
          { code: 'Geolocation', values: ['000000000', 'r1', 'r2'], valueTexts: ['PHILIPPINES', 'Region I', 'Region II'] },
          ...META.variables.slice(1),
        ],
      };
      const query = isPost ? JSON.parse(String(init?.body)) : null;
      const isRegional = query?.query?.[0]?.selection?.values?.includes('r1');
      const data = isCpi ? DATA_CPI : isRegional ? {
        ...DATA, data: [
          { key: ['r1', '0', '8', '9'], values: ['35.00'] },
          { key: ['r2', '0', '8', '9'], values: ['65.00'] },
        ],
      } : DATA;
      return { ok: true, status: 200, text: async () => JSON.stringify(isPost ? data : meta) } as Response;
    }) as typeof fetch;
    const result = await fetchLatestPrices({ pacingMs: 0, retryDelayMs: 0 });
    expect(result.prices.rice).toBe(49.9);
    expect(result.ranges.rice).toEqual({ min: 35, max: 65 });
  });

  it('parses BOM-prefixed POST responses (the on-device failure)', async () => {
    globalThis.fetch = mockFetch(true) as any;
    const result = await fetchLatestPrices({ pacingMs: 0, retryDelayMs: 0 });
    expect(result.ok).toBe(true);
    expect(result.prices.rice).toBeCloseTo(49.9, 2);
    expect(result.period).toBe('October 2026');
  });

  it('picks the newest month, not the first', async () => {
    globalThis.fetch = mockFetch(false) as any;
    const result = await fetchLatestPrices({ pacingMs: 0, retryDelayMs: 0 });
    // October 2026 (49.90) is newer than January 2025 (41.50)
    expect(result.prices.rice).toBeCloseTo(49.9, 2);
  });

  it('fails friendly on HTML error pages, not with a raw parse error', async () => {
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => '<!DOCTYPE html><html>maintenance</html>',
    })) as any;
    const result = await fetchLatestPrices({ pacingMs: 0, retryDelayMs: 0 });
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/non-JSON|down|blocking/);
    expect(result.error).not.toMatch(/JSON Parse|Unexpected token/);
  });

  it('times out a hung request instead of wedging forever', async () => {
    // a black-holed connection never settles — the Promise.race timeout
    // must fire regardless. Regression test for the 0ms paren slip that
    // microtask-fast mocks could not catch.
    globalThis.fetch = jest.fn(() => new Promise(() => {})) as any; // never resolves
    const start = Date.now();
    const result = await fetchLatestPrices({ pacingMs: 0, retryDelayMs: 0, timeoutMs: 60 });
    const elapsed = Date.now() - start;
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/timed out/);
    // 10 tables x 2 attempts x ~60ms — bounded, and crucially: it ENDS
    expect(elapsed).toBeLessThan(5000);
  }, 10000);

  it('prices proxy ingredients off their nearest cut with honest provenance', async () => {
    globalThis.fetch = mockFetchFull() as any;
    const result = await fetchLatestPrices({ pacingMs: 0, retryDelayMs: 0 });
    expect(result.ok).toBe(true);
    // ground pork is kasim ground — prices off the kasim observation
    expect(result.prices['ground-pork']).toBeCloseTo(316.0, 2);
    expect(result.sources['ground-pork']).toBe('psa-proxy');
    // ground beef off pure-meat beef
    expect(result.prices['ground-beef']).toBeCloseTo(456.03, 2);
    expect(result.sources['ground-beef']).toBe('psa-proxy');
    // kasim itself is a direct price
    expect(result.prices['pork-kasim']).toBeCloseTo(316.0, 2);
    expect(result.sources['pork-kasim']).toBe('psa');
  });

  it('ages uncovered reference prices by their CPI subgroup factor', async () => {
    globalThis.fetch = mockFetchFull() as any;
    const result = await fetchLatestPrices({ pacingMs: 0, retryDelayMs: 0 });
    // subgroup 61 (salt/condiments): base Oct 2026 = 100, latest Nov 2026 = 110 → factor 1.1
    const saltRef = INGREDIENTS.find((i) => i.id === 'salt')!.price;
    expect(result.prices.salt).toBeCloseTo(Math.round(saltRef * 1.1 * 100) / 100, 2);
    expect(result.sources.salt).toBe('cpi');
    // same subgroup covers the other condiments
    expect(result.sources['soy-sauce']).toBe('cpi');
    expect(result.sources.patis).toBe('cpi');
  });

  it('retail prices always beat indexation for the same ingredient', async () => {
    globalThis.fetch = mockFetchFull() as any;
    const result = await fetchLatestPrices({ pacingMs: 0, retryDelayMs: 0 });
    // rice has real market data — it must never be a CPI estimate
    expect(result.sources.rice).toBe('psa');
    expect(result.prices.rice).toBeCloseTo(49.9, 2);
  });

  it('keeps retail data when the CPI table fails — independent layers', async () => {
    globalThis.fetch = jest.fn(async (url: any, init?: any) => {
      if (String(url).includes('/PI/CPI/')) throw new Error('cpi server down');
      const isPost = init?.method === 'POST';
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify(isPost ? DATA : META),
      } as any;
    }) as any;
    const result = await fetchLatestPrices({ pacingMs: 0, retryDelayMs: 0 });
    expect(result.ok).toBe(true);
    expect(result.prices.rice).toBeCloseTo(49.9, 2);
    expect(result.sources.rice).toBe('psa');
    // cpi-covered ingredients simply stay absent — reference prices apply downstream
    expect(result.prices.salt).toBeUndefined();
  });

  it('converts per-kilo PSA prices into bundle units for leafy greens', async () => {
    // the on-device overcosting bug: kangkong is sold by the bundle (tali)
    // but PSA quotes per kilo — applying 68.91/kg to a per-bundle unit
    // overcosted it ~3.4x. The feed must multiply by the bundle weight.
    const META_LEAFY = {
      variables: [
        { code: 'Geolocation', values: ['000000000'], valueTexts: ['PHILIPPINES'] },
        { code: 'Commodity', values: ['0'], valueTexts: ['KANGKONG, 1 KG'] },
        { code: 'Year', values: ['8'], valueTexts: ['2026'] },
        { code: 'Period', values: ['9'], valueTexts: ['October'] },
      ],
    };
    const DATA_LEAFY = {
      columns: [
        { code: 'Geolocation', text: 'Geolocation' },
        { code: 'Commodity', text: 'Commodity' },
        { code: 'Year', text: 'Year' },
        { code: 'Period', text: 'Period' },
        { code: 'values', text: 'values' },
      ],
      data: [{ key: ['000000000', '0', '8', '9'], values: ['68.91'] }],
    };
    globalThis.fetch = jest.fn(async (url: any, init?: any) => {
      const isPost = init?.method === 'POST';
      const u = String(url);
      const leafy = u.includes('0042M4ARN06');
      const meta = leafy ? META_LEAFY : { variables: [] };
      const data = leafy
        ? DATA_LEAFY
        : { columns: DATA_LEAFY.columns, data: [] };
      if (u.includes('/PI/CPI/')) throw new Error('cpi not needed here');
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify(isPost ? data : meta),
      } as any;
    }) as any;
    const result = await fetchLatestPrices({ pacingMs: 0, retryDelayMs: 0 });
    expect(result.ok).toBe(true);
    // 68.91 per kilo x 0.30 kg per bundle = 20.67 per bundle — NOT 68.91
    expect(result.prices.kangkong).toBeCloseTo(20.67, 2);
    expect(result.prices.kangkong).toBeLessThan(30);
    // kg-priced ingredients are untouched by conversion
    expect(result.prices.rice).toBeUndefined(); // rice table empty in this mock — no accidental conversion
  });

});
