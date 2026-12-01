/**
 * Online price updates — the real thing, zero infrastructure.
 *
 * The Philippine Statistics Authority publishes two monthly series through
 * OpenSTAT's PXWeb API — public, no key, CC-BY government data. The app
 * queries it directly: no scraping, no server of ours, nothing to host.
 *
 * Two layers, in precedence order:
 *
 *  1. RETAIL PRICES (DB/2M/2018NEW) — actual peso-per-kilo market averages
 *     for the fresh core: rice, vegetables, pork, beef, chicken, eggs,
 *     fish, shrimp, squid. A few ingredients are priced as their nearest
 *     cut (ground pork IS kasim ground — palengke grinds for free) and
 *     are labeled as proxies in the UI.
 *
 *  2. CPI SUBGROUP INDEXATION (DB/2M/PI/CPI) — branded/packaged goods
 *     (spam, canned sardines, soy sauce…) are tracked by NOBODY in
 *     machine-readable form: PSA doesn't track brands, DTI e-Presyo is
 *     dead infrastructure (TCP timeouts, Nov 2026), and no supermarket
 *     has a public API. What DOES exist is the CPI at COICOP subgroup
 *     level — "fish preparations", "vegetable oils", "salt, condiments
 *     and sauces" — the official measure of how those prices actually
 *     move. The bundled reference prices are anchored to a base month
 *     and aged forward by their subgroup's index: statistically honest,
 *     fully automatic, and labeled as what it is in the UI. Manual
 *     corrections still win over everything.
 *
 * Honest limits, surfaced in the UI: prices are monthly NATIONAL AVERAGES
 * or index-adjusted references, published with a lag — a trend-accurate
 * baseline, not today's shelf tag at a specific store.
 *
 * Implementation notes, hard-won from probing the API:
 *  - the server 403s bot-ish user agents — always send our own
 *  - response row keys are dimension CODES ('7','3'), not labels —
 *    metadata lookups are mandatory
 *  - missing observations come back as '.'
 *  - commodity matching is exact-label, never regex — variant-rich tables
 *    (three kinds of garlic, five kinds of potato) punish fuzzy matching
 */

import type { PriceOverrides, PriceRanges } from './grocery';
import { INGREDIENTS } from '../data/ingredients';

const API = 'https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/2M/2018NEW';
const UA = 'kusina-planner/1.0 (+https://expo.dev)';

/** how a feed price was derived — drives the provenance label in the UI */
export type PriceSource = 'psa' | 'psa-proxy' | 'cpi';

export interface FeedResult {
  ok: boolean;
  /** ingredientId -> pesos per base unit (national monthly average or CPI-adjusted) */
  prices: PriceOverrides;
  ranges: PriceRanges;
  /** ingredientId -> how its price was derived */
  sources: Record<string, PriceSource>;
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
      // green papaya is the same fruit, unripe — sold for tinola at the
      // same per-kilo price point as fresh papaya
      'FRESH FRUIT, PAPAYA, MEDIUM, 1 KG': 'green-papaya',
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

/**
 * Ingredients priced as their nearest PSA cut rather than a direct label.
 * ground pork IS kasim/pigue ground at the palengke for free; ground beef
 * is lean pure-meat beef ground. The label must appear in a fetched table
 * (the fetch pulls ALL commodities, so unmapped labels are available).
 * Provenance is honestly 'psa-proxy' in the UI.
 */
const PSA_PROXIES: Record<string, string> = {
  'ground-pork': 'FRESH PORK, KASIM, 1 KG',
  'ground-beef': 'FRESH BEEF, PURE MEAT, 1 KG',
};

/**
 * PSA quotes every vegetable per KILO, but wet markets sell leafy greens
 * by the bundle (tali) — and so does this app. Applying the per-kilo price
 * to a per-bundle unit overcosted these ingredients 2.5–7× (found in the
 * full-system review: a ₱69/kg kangkong price landed on a ₱20/bundle unit).
 *
 * The factors are implied bundle weights in kg, calibrated from two
 * independent observations — the hand-authored per-bundle reference prices
 * (real market knowledge) ÷ the PSA Oct-2026 per-kilo series. The leafy
 * bundle factors cluster tightly around 0.28 kg, which is exactly what a
 * wet-market tali weighs — the calibration is consistent, not circular.
 */
const KG_PER_UNIT: Record<string, number> = {
  kangkong: 0.3,
  malunggay: 0.27,
  pechay: 0.29,
  scallion: 0.14,
};

/* ── CPI subgroup indexation ──────────────────────────────────────
 * For ingredients nobody publishes peso prices for (branded/packaged
 * goods), age the bundled reference price forward by the official CPI
 * subgroup index. Reference prices are authored as of the base month
 * below — IF THEY ARE EVER RE-BASELINED, MOVE THE BASE. Factor starts
 * at 1.0 by construction and drifts with real measured inflation.
 */
const CPI_API = 'https://openstat.psa.gov.ph/PXWeb/api/v1/en/DB/2M/PI/CPI/2018NEW';
const CPI_TABLE = '0012M4ACP22.px';
const CPI_BASE = { year: '2026', month: 'Oct' };
const CPI_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** COICOP dimension codes in the CPI table -> what the subgroup covers */
const CPI_GROUPS = [
  '5', // rice
  '8', // flour of cereals
  '9', // bread and bakery products
  '10', // breakfast cereals
  '11', // macaroni, noodles, pasta products
  '15', // meat, dried/salted/smoked
  '17', // meat preparations
  '21', // fish preparations
  '23', // other seafood preparations
  '26', // other milk and cream
  '27', // non-animal milk
  '28', // cheese
  '33', // vegetable oils
  '35', // margarine
  '39', // citrus fruits, fresh
  '44', // fruit and nut preparations
  '47', // fruit-bearing vegetables, fresh
  '48', // green leguminous vegetables, fresh
  '51', // vegetable/tuber/pulse preparations
  '53', // cane and beet sugar
  '55', // nut butters and pastes
  '56', // chocolate, cocoa products
  '61', // salt, condiments and sauces
  '62', // spices, culinary herbs and seeds
] as const;

/** ingredientId -> COICOP subgroup code. Only ingredients with NO direct
 * or proxy retail coverage belong here — retail always wins. Assignments
 * are best-fit: tomato sauce is a cooking base (vegetable preparations),
 * patis is a condiment, canned gata is non-animal milk per COICOP. */
const CPI_MAP: Record<string, string> = {
  'sticky-rice': '5',
  flour: '8',
  cornstarch: '8',
  pandesal: '9',
  breadcrumbs: '9',
  'lumpia-wrapper': '9',
  oats: '10',
  'pancit-bihon': '11',
  'pancit-canton': '11',
  misua: '11',
  macaroni: '11',
  'tapa-beef': '15',
  tocino: '15',
  longganisa: '15',
  spam: '17',
  'corned-beef': '17',
  hotdog: '17',
  'liver-spread': '17',
  'sardines-canned': '21',
  bagoong: '23',
  'evap-milk': '26',
  'coconut-milk': '27',
  cheese: '28',
  'cooking-oil': '33',
  'annatto-oil': '33',
  margarine: '35',
  lemon: '39',
  'pineapple-tidbits': '44',
  'bell-pepper': '47',
  'sili-green': '47',
  togue: '48',
  tofu: '51',
  'green-peas-canned': '51',
  'tomato-paste': '51',
  'tomato-sauce': '51',
  sugar: '53',
  'peanut-butter': '55',
  'cocoa-tablea': '56',
  salt: '61',
  'soy-sauce': '61',
  vinegar: '61',
  patis: '61',
  'banana-ketchup': '61',
  'oyster-sauce': '61',
  'sinigang-mix': '61',
  pepper: '62',
  'curry-powder': '62',
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

interface PxMeta {
  variables: { code: string; values: string[]; valueTexts: string[] }[];
}

async function fetchJson(url: string, init?: RequestInit, timeoutMs = 12000): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  // the race-timeout timer must be captured and cleared: when fetch wins,
  // a dangling timer otherwise holds the event loop open for the full
  // timeout (leaked timers were force-killing the jest worker)
  let raceTimer: ReturnType<typeof setTimeout> | undefined;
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
      new Promise<never>((_, reject) => {
        raceTimer = setTimeout(() => reject(new Error('request timed out — server unreachable')), timeoutMs);
      }),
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
    if (raceTimer) clearTimeout(raceTimer);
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
  const ranges: PriceRanges = {};
  const sources: Record<string, PriceSource> = {};
  /** every observed commodity label across tables, for proxy lookups */
  const commodityObs = new Map<string, { ts: number; price: number; period: string }>();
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

      // commodity label -> newest observation. ALL labels are kept, not
      // just mapped ones — proxy ingredients price off unmapped labels
      // (e.g. ground beef off FRESH BEEF, PURE MEAT).
      const newest = new Map<string, { ts: number; price: number; period: string }>();
      for (const row of rows) {
        const label = lookup('Commodity', row.key[ciCommodity]);
        if (!label) continue;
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
      for (const [label, obs] of newest) commodityObs.set(label, obs);

      // Query only the latest available month per table across regions.
      // This keeps the request small and never mixes different months in
      // one range. A failed regional query leaves the national price intact.
      const latest = [...newest.values()].sort((a, b) => b.ts - a.ts)[0];
      const regionCodes = vars.Geolocation.values.filter((_: string, i: number) =>
        /^region\b/i.test(vars.Geolocation.valueTexts[i] ?? ''));
      if (latest && regionCodes.length > 1) {
        try {
          const [monthName, yearName] = latest.period.split(' ');
          const yearCode = vars.Year.values.find((v: string) => lookup('Year', v) === yearName);
          const monthCode = vars.Period.values.find((v: string) => lookup('Period', v) === monthName);
          if (yearCode && monthCode) {
            const regional = await fetchJson(`${API}/${table}`, {
              method: 'POST',
              headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
              body: JSON.stringify({ query: [
                { code: 'Geolocation', selection: { filter: 'item', values: regionCodes } },
                { code: 'Commodity', selection: { filter: 'all', values: ['*'] } },
                { code: 'Year', selection: { filter: 'item', values: [yearCode] } },
                { code: 'Period', selection: { filter: 'item', values: [monthCode] } },
              ], response: { format: 'json' } }),
            }, opts.timeoutMs);
            const regionalColumns: string[] = (regional.columns ?? []).map((c: { code: string }) => c.code);
            const commodityIndex = regionalColumns.indexOf('Commodity');
            const geoIndex = regionalColumns.indexOf('Geolocation');
            const observations = new Map<string, Map<string, number>>();
            if (commodityIndex >= 0 && geoIndex >= 0) {
              for (const row of regional.data ?? []) {
                const label = lookup('Commodity', row.key[commodityIndex]);
                const value = Number(row.values?.[0]);
                if (!label || !regionCodes.includes(row.key[geoIndex]) || !(value > 0)) continue;
                if (!observations.has(label)) observations.set(label, new Map());
                observations.get(label)!.set(row.key[geoIndex], value);
              }
            }
            for (const [label, id] of Object.entries(map)) {
              if (newest.get(label)?.ts !== latest.ts) continue;
              const values = [...(observations.get(label)?.values() ?? [])];
              if (values.length < 2) continue;
              const factor = KG_PER_UNIT[id] ?? 1;
              ranges[id] = {
                min: Math.round(Math.min(...values) * factor * 100) / 100,
                max: Math.round(Math.max(...values) * factor * 100) / 100,
              };
            }
            for (const [id, label] of Object.entries(PSA_PROXIES)) {
              if (newest.get(label)?.ts !== latest.ts) continue;
              const values = [...(observations.get(label)?.values() ?? [])];
              if (values.length >= 2) ranges[id] = {
                min: Math.round(Math.min(...values) * 100) / 100,
                max: Math.round(Math.max(...values) * 100) / 100,
              };
            }
          }
        } catch {
          // Regional variation is optional; the national feed must still land.
        }
      }

      for (const [label, id] of Object.entries(map)) {
        if (prices[id]) continue;
        const hit = newest.get(label);
        if (hit) {
          // convert per-kilo PSA prices into the ingredient's own base unit
          // (bundle for leafy greens — see KG_PER_UNIT); kg/piece pass through
          const unitFactor = KG_PER_UNIT[id] ?? 1;
          prices[id] = Math.round(hit.price * unitFactor * 100) / 100;
          sources[id] = 'psa';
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

  // proxy layer: nearest-cut pricing for ingredients with no direct label
  for (const [id, label] of Object.entries(PSA_PROXIES)) {
    if (prices[id]) continue; // a future direct mapping always wins
    const hit = commodityObs.get(label);
    if (hit) {
      prices[id] = Math.round(hit.price * 100) / 100;
      sources[id] = 'psa-proxy';
    }
  }

  // CPI layer: reference prices aged forward by official subgroup indices.
  // Independent of the retail tables — a CPI failure never costs retail data.
  try {
    if (pacingMs > 0) await new Promise((r) => setTimeout(r, pacingMs));
    const cpi = await fetchCpiFactors(opts.timeoutMs);
    if (cpi) {
      for (const [id, code] of Object.entries(CPI_MAP)) {
        if (prices[id]) continue; // retail data always beats indexation
        const factor = cpi.factors.get(code);
        const ref = INGREDIENTS.find((i) => i.id === id)?.price;
        if (factor && ref) {
          prices[id] = Math.round(ref * factor * 100) / 100;
          sources[id] = 'cpi';
        }
      }
    } else {
      errors.push('cpi: no usable index data');
    }
  } catch (e) {
    errors.push(`cpi: ${e instanceof Error ? e.message : String(e)}`);
  }

  const coverage = Object.keys(prices).length;
  if (coverage === 0) {
    return { ok: false, prices: {}, ranges: {}, sources: {}, period: '', coverage: 0, error: errors[0] ?? 'no data' };
  }
  return { ok: true, prices, ranges, sources, period: bestPeriod, coverage };
}

/**
 * Fetch the CPI subgroup indices and compute per-subgroup aging factors:
 * latest observed month ÷ the reference base month. Returns null when the
 * base month is missing — without it no honest factor can be computed.
 */
async function fetchCpiFactors(timeoutMs?: number): Promise<{ factors: Map<string, number>; period: string } | null> {
  const meta: PxMeta = await fetchJson(`${CPI_API}/${CPI_TABLE}`, undefined, timeoutMs);
  const vars = Object.fromEntries(meta.variables.map((v) => [v.code, v]));
  const geoCode = vars.Geolocation?.values[0]; // first entry is PHILIPPINES
  if (!geoCode) throw new Error('cpi geolocation missing');

  const yearVals = vars.Year.values;
  // the base year MUST be in the window or no factor can ever be computed —
  // a bare slice(-2) silently drops October 2026 once 2028 data publishes,
  // which would have killed the whole CPI layer with no error at all
  const lastYears = yearVals.slice(-2);
  const years = lastYears.includes(CPI_BASE.year) ? lastYears : [...lastYears, CPI_BASE.year];
  const periodVals = vars.Period.values.filter((_: string, i: number) => i < 12); // skip annual average

  const query = {
    query: [
      { code: 'Geolocation', selection: { filter: 'item', values: [geoCode] } },
      { code: 'Commodity Description', selection: { filter: 'item', values: [...CPI_GROUPS] } },
      { code: 'Year', selection: { filter: 'item', values: years } },
      { code: 'Period', selection: { filter: 'item', values: periodVals } },
    ],
    response: { format: 'json' },
  };

  const data = await fetchJson(
    `${CPI_API}/${CPI_TABLE}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(query),
    },
    timeoutMs,
  );

  const columns: string[] = (data.columns ?? []).map((c: any) => c.code);
  const rows: { key: string[]; values: (string | null)[] }[] = data.data ?? [];
  const ciCommodity = columns.indexOf('Commodity Description');
  const ciYear = columns.indexOf('Year');
  const ciPeriod = columns.indexOf('Period');
  if (ciCommodity < 0 || ciYear < 0 || ciPeriod < 0) throw new Error('unexpected cpi response shape');

  const lookup = (variable: string, code: string): string => {
    const idx = vars[variable].values.indexOf(code);
    return idx >= 0 ? vars[variable].valueTexts[idx] : '';
  };

  // subgroup code -> { newest, base } observations
  const obs = new Map<string, { newest?: { ts: number; index: number; period: string }; base?: number }>();
  for (const row of rows) {
    const code = row.key[ciCommodity];
    if (!CPI_GROUPS.includes(code as (typeof CPI_GROUPS)[number])) continue;
    const yearLabel = lookup('Year', row.key[ciYear]);
    const periodLabel = lookup('Period', row.key[ciPeriod]);
    const monthIdx = CPI_MONTHS.indexOf(periodLabel);
    if (monthIdx < 0 || !yearLabel) continue;
    const raw = row.values[0];
    if (raw === null || raw === undefined || raw === '.' || raw === '..') continue;
    const index = parseFloat(String(raw));
    if (!(index > 0)) continue;
    const ts = Number(yearLabel) * 100 + monthIdx;
    const entry = obs.get(code) ?? {};
    if (!entry.newest || ts > entry.newest.ts) {
      entry.newest = { ts, index, period: `${periodLabel} ${yearLabel}` };
    }
    if (yearLabel === CPI_BASE.year && periodLabel === CPI_BASE.month) {
      entry.base = index;
    }
    obs.set(code, entry);
  }

  const factors = new Map<string, number>();
  let period = '';
  for (const [code, entry] of obs) {
    if (entry.newest && entry.base) {
      factors.set(code, entry.newest.index / entry.base);
      if (!period) period = entry.newest.period;
    }
  }
  if (factors.size === 0) return null;
  return { factors, period };
}
