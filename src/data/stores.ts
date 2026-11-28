/**
 * Philippine grocery stores — the neateat "pick your store" step, localized.
 *
 * Pricing model: one reference price list (see ingredients.ts — priced at
 * Puregold-level everyday retail, 2026 pesos) × per-store per-category
 * multipliers. This keeps the dataset honest and maintainable while making
 * the Compare feature real: wet markets win on fresh produce/meat/fish,
 * warehouse clubs win on pantry bulk, convenience-tier supermarkets cost
 * more across the board.
 */

export type Category =
  | 'produce'
  | 'meat'
  | 'seafood'
  | 'dairy-eggs'
  | 'pantry'
  | 'condiments'
  | 'frozen'
  | 'bread'
  | 'can';

export interface StoreDef {
  id: string;
  name: string;
  /** short form for inline mention */
  shortName: string;
  tagline: string;
  type: 'supermarket' | 'hypermarket' | 'wetmarket' | 'warehouse';
  /** longer explainer for onboarding */
  note: string;
  /** one-line positioning statement */
  strength: string;
  /** category multiplier vs the reference price list (1.0 = reference) */
  multiplier: Partial<Record<Category, number>>;
  defaultMultiplier: number;
}

export const STORE_ORDER = ['puregold', 'sm', 'robinsons', 'landers', 'snr', 'palengke'] as const;

export const storesById: Record<string, StoreDef> = {
  puregold: {
    id: 'puregold',
    name: 'Puregold',
    shortName: 'Puregold',
    tagline: 'Everyday low prices',
    type: 'supermarket',
    note: 'The reference price list. Ubiquitous, cheap pantry staples — the everyday supermarket default.',
    strength: 'Best all-rounder for packaged goods',
    multiplier: {},
    defaultMultiplier: 1.0,
  },
  sm: {
    id: 'sm',
    name: 'SM Supermarket',
    shortName: 'SM',
    tagline: 'Inside every SM mall',
    type: 'hypermarket',
    note: 'Widest selection in the country; produce and pantry run a few percent higher than Puregold.',
    strength: 'Widest selection, mall convenience',
    multiplier: { produce: 1.1, meat: 1.05, seafood: 1.08, pantry: 1.05, 'dairy-eggs': 1.05, bread: 1.05 },
    defaultMultiplier: 1.05,
  },
  robinsons: {
    id: 'robinsons',
    name: 'Robinsons Supermarket',
    shortName: 'Robinsons',
    tagline: 'Fresh picks, mall convenience',
    type: 'hypermarket',
    note: 'Comparable to SM with slightly better produce pricing.',
    strength: 'Mall convenience, decent produce',
    multiplier: { produce: 1.05, meat: 1.05, seafood: 1.05, pantry: 1.05 },
    defaultMultiplier: 1.04,
  },
  landers: {
    id: 'landers',
    name: 'Landers Superstore',
    shortName: 'Landers',
    tagline: 'Membership bulk buying',
    type: 'warehouse',
    note: 'Meat and pantry cheaper in bulk; produce slightly pricier. Membership required.',
    strength: 'Bulk meat and pantry savings',
    multiplier: { meat: 0.92, pantry: 0.9, 'dairy-eggs': 0.93, produce: 1.08, seafood: 1.0, frozen: 0.95 },
    defaultMultiplier: 0.97,
  },
  snr: {
    id: 'snr',
    name: 'S&R Membership Shopping',
    shortName: 'S&R',
    tagline: 'Imported + bulk',
    type: 'warehouse',
    note: 'Great for pantry and frozen bulk; fresh produce is not the draw. Membership required.',
    strength: 'Cheapest packaged bulk',
    multiplier: { pantry: 0.88, frozen: 0.9, 'dairy-eggs': 0.95, produce: 1.12, meat: 0.98, bread: 1.1 },
    defaultMultiplier: 0.98,
  },
  palengke: {
    id: 'palengke',
    name: 'Palengke (wet market)',
    shortName: 'Palengke',
    tagline: 'Fresh, cheapest, cash',
    type: 'wetmarket',
    note: 'Cheapest fresh food in the country. Bring cash, go early. Packaged goods cost more at the market stalls — heavy pantry shopping still favors a supermarket.',
    strength: 'Unbeatable fresh produce, meat, fish',
    multiplier: {
      produce: 0.78,
      meat: 0.88,
      seafood: 0.82,
      'dairy-eggs': 0.95,
      pantry: 1.15,
      condiments: 1.1,
      frozen: 1.2,
      bread: 1.0,
      can: 1.15,
    },
    defaultMultiplier: 0.9,
  },
};

/** back-compat singular lookup */
export const storeById = (id: string): StoreDef => storesById[id] ?? storesById.puregold;

export const priceMultiplier = (store: StoreDef, category: Category): number =>
  store.multiplier[category] ?? store.defaultMultiplier;
