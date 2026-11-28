/**
 * Online price updates — the real thing, zero infrastructure.
 *
 * The Philippine Statistics Authority publishes monthly average retail
 * prices through OpenSTAT's PXWeb API — public, no key, CC-BY government
 * data. The app queries it directly: no scraping, no server of ours,
 * nothing to host. Coverage: the fresh-food core — rice, vegetables,
 * pork, beef, chicken, eggs, fish, shrimp, squid. Not covered: branded
 * packaged goods (spam, corned beef…) — PSA doesn't track brands;
 * those keep reference prices.
 *
 * Honest limits, surfaced in the UI: prices are monthly NATIONAL AVERAGES
 * across outlets, published with a lag — a trend-accurate baseline,
 * not today's shelf tag at a specific store.
 *
 * Implementation notes, hard-won from probing the API:
 *  - the server 403s bot-ish user agents — always send our own
 *  - response row keys are dimension CODES ('7','3'), not labels —
 *    metadata lookups are mandatory
 *  - missing observations come back as '.'
 *  - commodity matching is exact-label, never regex — variant-rich tables
 *    (three kinds of garlic, five kinds of potato) punish fuzzy matching
 */

import type { PriceOverrides } from './grocery';

const API = 'https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/2M/2018NEW';
const UA = 'neateat-ph/1.0 (+https://expo.dev)';

export interface FeedResult {
  ok: boolean;
  /** ingredientId -> pesos per base unit (national monthly average) */
  prices: PriceOverrides;
  /** human-readable data period, e.g. "October 2026" */
  period: string;
  /** how many ingredients got fresh prices */
  coverage: number;
  error?: string;
}

/** exact PSA commodity labels per table -> our ingredient id */
const TABLES: { table: string; map: Record<string, string> }[] = [
  {
    table: '0042M4ARN01.px', // cereals
    map: { 'RICE, REGULAR-MILLED, 1 KG': 'rice' },
  },
  {
    table: '0042M4ARN02.px', // rootcrops
    map: {
      'CARROT, 1 KG': 'carrot',
      'RADDISH (LABANOS), 1 KG': 'labanos',
      'POTATO, 1 KG': 'potato',
      'GABI TUBERS, 1 KG': 'gabi',
    },
  },
  {
    table: '0042M4ARN03.px', // beans and legumes
    map: {
      'MONGGO, GREEN, 1 KG': 'munggo',
      'STRING BEANS, 1 KG': 'sitaw',
      'BAGUIO BEANS, 1 KG': 'baguio-beans',
    },
  },
  {
    table: '0042M4ARN04.px', // condiments
    map: {
      'GARLIC, LOCAL, 1 KG': 'garlic',
      'ONION RED CREOLE (BERMUDA RED), 1 KG': 'red-onion',
      'ONION WHITE (YELLOW GRANEX), 1 KG': 'onion',
      'GINGER, LOOSE, 1 KG': 'ginger',
    },
  },
  {
    table: '0042M4ARN05.px', // fruit vegetables
    map: {
      'TOMATO, 1 KG': 'tomato',
      'EGGPLANT, LONG, PURPLE, 1 KG': 'talong',
      'BITTER GOURD (AMPALAYA), FRUIT, 1 KG': 'ampalaya',
      'CHAYOTE, 1 KG': 'sayote',
      'COMMON GOURD (UPO), 1 KG': 'upo',
      'SQUASH, 1 KG': 'kalabasa',
      'OKRA, 1 KG': 'okra',
    },
  },
  {
    table: '0042M4ARN06.px', // leafy vegetables
    map: {
      'KANGKONG, 1 KG': 'kangkong',
      'MALUNGGAY, 1 KG': 'malunggay',
      'PECHAY, NATIVE, 1 KG': 'pechay',
      'CABBAGE, 1 KG': 'cabbage',
      'ONION LEAVES, 1 KG': 'scallion',
    },
  },
  {
    table: '0042M4ARN07.px', // fruits
    map: {
      'FRESH FRUIT, BANANA, SABA, MEDIUM, 1 KG': 'banana-saba',
      'CALAMANSI, LOOSE, 1 KG': 'calamansi',
    },
  },
  {
    table: '0042M4ARN09.px', // livestock
    map: {
      'FRESH PORK, LIEMPO, 1 KG': 'pork-liempo',
      'FRESH PORK, KASIM, 1 KG': 'pork-kasim',
      'FRESH PORK, PORK CHOP, 1 KG': 'pork-chop',
      'FRESH BEEF, MEAT WITH BONES, 1 KG': 'beef-stew',
    },
  },
  {
    table: '0042M4ARN10.px', // poultry
    map: {
      'FRESH CHICKEN, FULLY DRESSED, BROILER, 1 KG': 'chicken-whole',
      'FRESH CHICKEN, BREAST, 1 KG': 'chicken-breast',
      'FRESH CHICKEN, LEGS, 1 KG': 'chicken-thigh',
      'FRESH EGG, CHICKEN, MEDIUM, 1 PC': 'eggs',
    },
  },
  {
    table: '0042M4ARN11.px', // fish and seafood
    map: {
      'FRESH FISH, TILAPIA, MEDIUM, 1 KG': 'tilapia',
      'FRESH FISH, MILKFISH, BANGUS, MEDIUM, 1 KG': 'bangus',
      'FRESH FISH, ROUND SCAD, GALUNGGONG, MEDIUM, 1 KG': 'galunggong',
      'FRESH SHRIMP, PUTI, MEDIUM, 1 KG': 'hipon',
      'FRESH SQUID, MEDIUM, 1 KG': 'pusit',
    },
  },
];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

interface PxMeta {
  variables: { code: string; values: string[]; valueTexts: string[] }[];
}

async function fetchJson(url: string, init?: RequestInit, timeoutMs = 12000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // Promise.race, not just AbortController: an aborted fetch is not
    // guaranteed to settle on every RN version/network state — a black-holed
    // connection could wedge the caller forever (and with it the updating
    // flag). The race ALWAYS settles; the abort is just socket cleanup.
    const res = await Promise.race([
      fetch(url, {
        ...init,
        signal: controller.signal,
        headers: { 'User-Agent': UA, ...(init?.headers ?? {}) },
      }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('request timed out — server unreachable')), timeoutMs)),
    ]);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // parse manually: PSA POST responses carry a UTF-8 BOM. Browsers strip
    // it inside response.json() per the fetch spec — React Native does NOT,
    // and JSON.parse chokes on it. Broke on-device while browser QA passed.
    const text = await res.text();
    const cleaned = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
    const trimmed = cleaned.trimStart();
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      throw new Error('server returned a non-JSON page — likely down or blocking');
    }
    return JSON.parse(trimmed);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Pull the latest PSA retail prices for every mapped commodity.
 * Per table: one metadata GET + one data POST (all commodities, national
 * level, latest two years). Latest non-null month wins per commodity.
 */
export async function fetchLatestPrices(opts: { pacingMs?: number; retryDelayMs?: number; timeoutMs?: number } = {}): Promise<FeedResult> {
  const pacingMs = opts.pacingMs ?? 400;
  const retryDelayMs = opts.retryDelayMs ?? 800;
  const prices: PriceOverrides = {};
  let bestTs = -1;
  let bestPeriod = '';
  const errors: string[] = [];

  let firstTable = true;
  for (const { table, map } of TABLES) {
    // the PSA server is a government machine under real load — it
    // throttles rapid request bursts (observed in QA: tables mid-sequence
    // failing while the same queries succeed solo). Pace the tables and
    // retry once; partial coverage is still better than none and is
    // honestly displayed.
    if (!firstTable && pacingMs > 0) await new Promise((r) => setTimeout(r, pacingMs));
    firstTable = false;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
      const meta: PxMeta = await fetchJson(`${API}/${table}`, undefined, opts.timeoutMs);
      const vars = Object.fromEntries(meta.variables.map((v) => [v.code, v]));
      if (!vars.Geolocation?.values.includes('000000000')) throw new Error('national geolocation missing');

      const yearVals = vars.Year.values;
      const lastYears = yearVals.slice(-2);
      const periodVals = vars.Period.values.filter((_, i) => i < 12); // months, skip Annual

      const query = {
        query: [
          { code: 'Geolocation', selection: { filter: 'item', values: ['000000000'] } },
          { code: 'Commodity', selection: { filter: 'all', values: ['*'] } },
          { code: 'Year', selection: { filter: 'item', values: lastYears } },
          { code: 'Period', selection: { filter: 'item', values: periodVals } },
        ],
        response: { format: 'json' },
      };

      const data = await fetchJson(
        `${API}/${table}`,
        {
          method: 'POST',
          // text/plain is a CORS-safelisted content type: no preflight, so
          // browser builds can query the API too — the server parses the
          // JSON body regardless. Verified against the live API.
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify(query),
        },
        opts.timeoutMs,
      );

      const columns: string[] = (data.columns ?? []).map((c: any) => c.code);
      const rows: { key: string[]; values: (string | null)[] }[] = data.data ?? [];
      const ciCommodity = columns.indexOf('Commodity');
      const ciYear = columns.indexOf('Year');
      const ciPeriod = columns.indexOf('Period');
      if (ciCommodity < 0 || ciYear < 0 || ciPeriod < 0) throw new Error('unexpected response shape');

      // code -> label lookups from metadata
      const lookup = (variable: string, code: string): string => {
        const idx = vars[variable].values.indexOf(code);
        return idx >= 0 ? vars[variable].valueTexts[idx] : '';
      };

      // commodity label -> newest observation
      const newest = new Map<string, { ts: number; price: number; period: string }>();
      for (const row of rows) {
        const label = lookup('Commodity', row.key[ciCommodity]);
        if (!label || !(label in map)) continue;
        const yearLabel = lookup('Year', row.key[ciYear]);
        const periodLabel = lookup('Period', row.key[ciPeriod]);
        const monthIdx = MONTHS.indexOf(periodLabel);
        if (monthIdx < 0 || !yearLabel) continue;
        const raw = row.values[0];
        if (raw === null || raw === undefined || raw === '.' || raw === '..') continue;
        const price = parseFloat(String(raw));
        if (!(price > 0)) continue;
        const ts = Number(yearLabel) * 100 + monthIdx;
        const prev = newest.get(label);
        if (!prev || ts > prev.ts) {
          newest.set(label, { ts, price, period: `${periodLabel} ${yearLabel}` });
        }
      }

      for (const [label, id] of Object.entries(map)) {
        if (prices[id]) continue;
        const hit = newest.get(label);
        if (hit) {
          prices[id] = Math.round(hit.price * 100) / 100;
          if (hit.ts > bestTs) {
            bestTs = hit.ts;
            bestPeriod = hit.period;
          }
        }
      }
        break; // table succeeded — no retry
      } catch (e) {
        if (attempt === 1) {
          errors.push(`${table}: ${e instanceof Error ? e.message : String(e)}`);
        } else {
          await new Promise((r) => setTimeout(r, retryDelayMs));
        }
      }
    }
  }

  const coverage = Object.keys(prices).length;
  if (coverage === 0) {
    return { ok: false, prices: {}, period: '', coverage: 0, error: errors[0] ?? 'no data' };
  }
  return { ok: true, prices, period: bestPeriod, coverage };
}
