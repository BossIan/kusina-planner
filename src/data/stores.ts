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
  | 'bread';

export interface Store {
  id: string;
  name: string;
  tagline: string;
  type: 'supermarket' | 'hypermarket' | 'wetmarket' | 'warehouse';
  note: string;
  /** category multiplier vs the reference price list (1.0 = reference) */
  multipliers: Partial<Record<Category, number>>;
  defaultMultiplier: number;
}

export const STORES: Store[] = [
  {
    id: 'puregold',
    name: 'Puregold',
    tagline: 'Everyday low prices',
    type: 'supermarket',
    note: 'The reference price list. Ubiquitous, cheap pantry staples.',
    multipliers: {},
    defaultMultiplier: 1.0,
  },
  {
    id: 'sm',
    name: 'SM Supermarket',
    tagline: 'Inside every SM mall',
    type: 'hypermarket',
    note: 'Widest selection; produce and pantry run a few percent higher.',
    multipliers: { produce: 1.1, meat: 1.05, seafood: 1.08, pantry: 1.05, 'dairy-eggs': 1.05, bread: 1.05 },
    defaultMultiplier: 1.05,
  },
  {
    id: 'robinsons',
    name: 'Robinsons Supermarket',
    tagline: 'Fresh picks, mall convenience',
    type: 'hypermarket',
    note: 'Comparable to SM with slightly better produce pricing.',
    multipliers: { produce: 1.05, meat: 1.05, seafood: 1.05, pantry: 1.05 },
    defaultMultiplier: 1.04,
  },
  {
    id: 'landers',
    name: 'Landers Superstore',
    tagline: 'Membership bulk buying',
    type: 'warehouse',
    note: 'Meat and pantry cheaper in bulk; produce slightly pricier.',
    multipliers: { meat: 0.92, pantry: 0.9, 'dairy-eggs': 0.93, produce: 1.08, seafood: 1.0, frozen: 0.95 },
    defaultMultiplier: 0.97,
  },
  {
    id: 'snr',
    name: 'S&R Membership Shopping',
    tagline: 'Imported + bulk',
    type: 'warehouse',
    note: 'Great for pantry and frozen bulk; fresh produce is not the draw.',
    multipliers: { pantry: 0.88, frozen: 0.9, 'dairy-eggs': 0.95, produce: 1.12, meat: 0.98, bread: 1.1 },
    defaultMultiplier: 0.98,
  },
  {
    id: 'palengke',
    name: 'Palengke (wet market)',
    tagline: 'Fresh, cheapest, cash',
    type: 'wetmarket',
    note: 'Cheapest fresh food in the country. Bring cash, go early. Packaged goods cost more at the market stalls — heavy pantry shopping still favors a supermarket.',
    multipliers: {
      produce: 0.78,
      meat: 0.88,
      seafood: 0.82,
      'dairy-eggs': 0.95,
      pantry: 1.15,
      condiments: 1.1,
      frozen: 1.2,
      bread: 1.0,
    },
    defaultMultiplier: 0.9,
  },
];

export const storeById = (id: string): Store =>
  STORES.find((s) => s.id === id) ?? STORES[0];

export const priceMultiplier = (store: Store, category: Category): number =>
  store.multipliers[category] ?? store.defaultMultiplier;
