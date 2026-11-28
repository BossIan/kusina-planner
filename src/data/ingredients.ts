/**
 * Philippine ingredient price list — reference prices in 2026 pesos at
 * Puregold-level everyday retail. Store comparison is applied as category
 * multipliers on top of these (see stores.ts).
 *
 * Anchoring: items covered by the PSA OpenSTAT retail series are aligned
 * to the October-2026 national averages — the offline fallback is the last
 * official baseline, not a guess. Branded/packaged goods (cans, packs,
 * condiments) are hand-priced at supermarket shelf level as of the same
 * month; the CPI layer in pricefeed.ts ages those forward and depends on
 * that anchoring — re-baseline them only together with CPI_BASE.
 *
 * Base units: 'kg' priced per kilo, 'piece' priced per piece, 'liter' per
 * liter, 'pack'/'can'/'bundle' priced per unit as labeled. Recipe quantities
 * and grocery aggregation both work in these base units, so combining
 * duplicates is exact.
 */

import type { Category } from './stores';

export interface IngredientDef {
  id: string;
  name: string;
  category: Category;
  unit: 'kg' | 'piece' | 'liter' | 'pack' | 'can' | 'bundle';
  /** reference price in pesos per base unit */
  price: number;
  /** what one purchase unit looks like — for display in the list */
  packNote?: string;
}

export const INGREDIENTS: IngredientDef[] = [
  // ── pantry staples ─────────────────────────────────────────────
  { id: 'rice', name: 'Rice (regular milled)', category: 'pantry', unit: 'kg', price: 50, packNote: 'sold per kilo or 5/10/25 kg sacks' },
  { id: 'pancit-bihon', name: 'Pancit bihon (rice sticks)', category: 'pantry', unit: 'pack', price: 32, packNote: '227 g pack' },
  { id: 'pancit-canton', name: 'Pancit canton (flour sticks)', category: 'pantry', unit: 'pack', price: 30, packNote: '227 g pack' },
  { id: 'misua', name: 'Misua noodles', category: 'pantry', unit: 'pack', price: 24, packNote: '160 g pack' },
  { id: 'macaroni', name: 'Elbow macaroni', category: 'pantry', unit: 'pack', price: 38, packNote: '400 g pack' },
  { id: 'munggo', name: 'Munggo (mung beans)', category: 'pantry', unit: 'kg', price: 125, packNote: 'sold per kilo, ¼–½ kg typical' },
  { id: 'sticky-rice', name: 'Malagkit (glutinous rice)', category: 'pantry', unit: 'kg', price: 60 },
  { id: 'cocoa-tablea', name: 'Tablea / cocoa powder', category: 'pantry', unit: 'pack', price: 55, packNote: '200 g' },
  { id: 'sugar', name: 'Sugar', category: 'pantry', unit: 'kg', price: 78 },
  { id: 'salt', name: 'Salt', category: 'pantry', unit: 'pack', price: 18, packNote: '500 g' },
  { id: 'pepper', name: 'Ground black pepper', category: 'pantry', unit: 'pack', price: 25, packNote: '30 g' },
  { id: 'flour', name: 'All-purpose flour', category: 'pantry', unit: 'kg', price: 55 },
  { id: 'cornstarch', name: 'Cornstarch', category: 'pantry', unit: 'pack', price: 28, packNote: '200 g' },
  { id: 'lumpia-wrapper', name: 'Lumpia wrapper', category: 'pantry', unit: 'pack', price: 45, packNote: '25–30 pcs' },
  { id: 'breadcrumbs', name: 'Breadcrumbs', category: 'pantry', unit: 'pack', price: 35, packNote: '200 g' },
  { id: 'oats', name: 'Rolled oats', category: 'pantry', unit: 'pack', price: 85, packNote: '500 g' },
  { id: 'evap-milk', name: 'Evaporated milk', category: 'can', unit: 'can', price: 32, packNote: '370 ml' },
  { id: 'coconut-milk', name: 'Gata (coconut milk)', category: 'can', unit: 'can', price: 48, packNote: '400 ml can' },
  { id: 'sardines-canned', name: 'Sardines in tomato sauce', category: 'can', unit: 'can', price: 22, packNote: '155 g can' },
  { id: 'spam', name: 'Spam (luncheon meat)', category: 'can', unit: 'can', price: 175, packNote: '340 g — the treat can' },
  { id: 'pineapple-tidbits', name: 'Pineapple tidbits', category: 'can', unit: 'can', price: 55, packNote: '432 g, juice included' },
  { id: 'liver-spread', name: 'Liver spread', category: 'can', unit: 'can', price: 38, packNote: '165 g — caldereta essential' },
  { id: 'green-peas-canned', name: 'Green peas', category: 'can', unit: 'can', price: 42, packNote: '400 g can' },
  { id: 'corned-beef', name: 'Corned beef', category: 'can', unit: 'can', price: 58, packNote: '210 g can' },
  { id: 'tomato-sauce', name: 'Tomato sauce', category: 'can', unit: 'can', price: 24, packNote: '250 g' },
  { id: 'tomato-paste', name: 'Tomato paste', category: 'can', unit: 'can', price: 30, packNote: '150 g' },
  { id: 'sinigang-mix', name: 'Sinigang mix (tamarind)', category: 'pantry', unit: 'pack', price: 18, packNote: '40 g — optional shortcut; fresh sampalok cheaper' },
  { id: 'curry-powder', name: 'Curry powder', category: 'pantry', unit: 'pack', price: 28, packNote: '35 g' },
  { id: 'annatto-oil', name: 'Atsuete (annatto) oil/seeds', category: 'pantry', unit: 'pack', price: 22, packNote: 'small pack' },

  // ── condiments (the Filipino flavor base) ──────────────────────
  { id: 'soy-sauce', name: 'Toyo (soy sauce)', category: 'condiments', unit: 'liter', price: 65, packNote: 'sold 350 ml–1 L' },
  { id: 'vinegar', name: 'Suka (cane vinegar)', category: 'condiments', unit: 'liter', price: 45, packNote: '385 ml–1 L' },
  { id: 'patis', name: 'Patis (fish sauce)', category: 'condiments', unit: 'liter', price: 70, packNote: '300 ml–1 L' },
  { id: 'bagoong', name: 'Bagoong alamang (shrimp paste)', category: 'condiments', unit: 'pack', price: 42, packNote: '250 g jar' },
  { id: 'cooking-oil', name: 'Cooking oil', category: 'condiments', unit: 'liter', price: 105 },
  { id: 'banana-ketchup', name: 'Banana ketchup', category: 'condiments', unit: 'pack', price: 32, packNote: '320 g' },
  { id: 'oyster-sauce', name: 'Oyster sauce', category: 'condiments', unit: 'pack', price: 45, packNote: '255 g' },
  { id: 'peanut-butter', name: 'Peanut butter', category: 'condiments', unit: 'pack', price: 78, packNote: '340 g' },
  { id: 'calamansi', name: 'Calamansi', category: 'produce', unit: 'kg', price: 82, packNote: '¼ kg is plenty' },

  // ── meat ───────────────────────────────────────────────────────
  { id: 'chicken-whole', name: 'Whole chicken', category: 'meat', unit: 'kg', price: 213 },
  { id: 'chicken-breast', name: 'Chicken breast fillet', category: 'meat', unit: 'kg', price: 223 },
  { id: 'chicken-thigh', name: 'Chicken thigh/leg quarters', category: 'meat', unit: 'kg', price: 204 },
  { id: 'pork-liempo', name: 'Pork liempo (belly)', category: 'meat', unit: 'kg', price: 332 },
  { id: 'pork-kasim', name: 'Pork kasim (shoulder)', category: 'meat', unit: 'kg', price: 316 },
  { id: 'ground-pork', name: 'Ground pork', category: 'meat', unit: 'kg', price: 320 },
  { id: 'ground-beef', name: 'Ground beef', category: 'meat', unit: 'kg', price: 420 },
  { id: 'beef-stew', name: 'Beef for stewing (batangas cut)', category: 'meat', unit: 'kg', price: 375 },
  { id: 'pork-chop', name: 'Pork chops', category: 'meat', unit: 'kg', price: 304 },
  { id: 'tapa-beef', name: 'Beef tapa (marinated)', category: 'meat', unit: 'kg', price: 460, packNote: 'or make from beef sirloin' },
  { id: 'longganisa', name: 'Longganisa', category: 'meat', unit: 'kg', price: 320, packNote: 'vigan/lucban style' },
  { id: 'tocino', name: 'Tocino', category: 'meat', unit: 'kg', price: 330 },
  { id: 'hotdog', name: 'Hotdogs', category: 'meat', unit: 'pack', price: 95, packNote: '250 g, 6 pcs' },

  // ── seafood ────────────────────────────────────────────────────
  { id: 'bangus', name: 'Bangus (milkfish)', category: 'seafood', unit: 'kg', price: 242 },
  { id: 'tilapia', name: 'Tilapia', category: 'seafood', unit: 'kg', price: 183 },
  { id: 'galunggong', name: 'Galunggong (mackerel scad)', category: 'seafood', unit: 'kg', price: 237 },
  { id: 'hipon', name: 'Hipon (shrimp)', category: 'seafood', unit: 'kg', price: 398 },
  { id: 'pusit', name: 'Pusit (squid)', category: 'seafood', unit: 'kg', price: 341 },

  // ── dairy & eggs ───────────────────────────────────────────────
  { id: 'eggs', name: 'Eggs', category: 'dairy-eggs', unit: 'piece', price: 9, packNote: '~₱108/dozen' },
  { id: 'margarine', name: 'Margarine/butter', category: 'dairy-eggs', unit: 'pack', price: 60, packNote: '200 g' },
  { id: 'cheese', name: 'Cheese (edam/queso de bola style)', category: 'dairy-eggs', unit: 'pack', price: 95, packNote: '165 g block' },

  // ── bread ──────────────────────────────────────────────────────
  { id: 'pandesal', name: 'Pandesal', category: 'bread', unit: 'piece', price: 4, packNote: 'per piece, bags of 10' },

  // ── produce: aromatics ─────────────────────────────────────────
  { id: 'garlic', name: 'Bawang (garlic)', category: 'produce', unit: 'kg', price: 153, packNote: 'a head ≈ 50 g' },
  { id: 'onion', name: 'Sibuyas (onion)', category: 'produce', unit: 'kg', price: 161 },
  { id: 'red-onion', name: 'Red onion / shallots', category: 'produce', unit: 'kg', price: 143 },
  { id: 'ginger', name: 'Luya (ginger)', category: 'produce', unit: 'kg', price: 151, packNote: 'a thumb ≈ 30 g' },
  { id: 'tomato', name: 'Kamatis (tomato)', category: 'produce', unit: 'kg', price: 109 },
  { id: 'scallion', name: 'Green onions', category: 'produce', unit: 'bundle', price: 25 },

  // ── produce: vegetables ────────────────────────────────────────
  { id: 'kangkong', name: 'Kangkong (water spinach)', category: 'produce', unit: 'bundle', price: 20 },
  { id: 'pechay', name: 'Pechay (bok choy)', category: 'produce', unit: 'bundle', price: 35 },
  { id: 'malunggay', name: 'Malunggay (moringa)', category: 'produce', unit: 'bundle', price: 18 },
  { id: 'talong', name: 'Talong (eggplant)', category: 'produce', unit: 'kg', price: 96 },
  { id: 'ampalaya', name: 'Ampalaya (bitter melon)', category: 'produce', unit: 'kg', price: 115 },
  { id: 'sitaw', name: 'Sitaw (string beans)', category: 'produce', unit: 'kg', price: 112 },
  { id: 'kalabasa', name: 'Kalabasa (squash)', category: 'produce', unit: 'kg', price: 50 },
  { id: 'sayote', name: 'Sayote (chayote)', category: 'produce', unit: 'kg', price: 71 },
  { id: 'upo', name: 'Upo (bottle gourd)', category: 'produce', unit: 'kg', price: 55 },
  { id: 'green-papaya', name: 'Green papaya', category: 'produce', unit: 'kg', price: 61 },
  { id: 'labanos', name: 'Labanos (radish)', category: 'produce', unit: 'kg', price: 131 },
  { id: 'potato', name: 'Patatas (potato)', category: 'produce', unit: 'kg', price: 152 },
  { id: 'carrot', name: 'Carrots', category: 'produce', unit: 'kg', price: 130 },
  { id: 'cabbage', name: 'Repolyo (cabbage)', category: 'produce', unit: 'kg', price: 138 },
  { id: 'baguio-beans', name: 'Baguio beans (green beans)', category: 'produce', unit: 'kg', price: 157 },
  { id: 'bell-pepper', name: 'Bell pepper', category: 'produce', unit: 'kg', price: 160 },
  { id: 'gabi', name: 'Gabi (taro)', category: 'produce', unit: 'kg', price: 72 },
  { id: 'okra', name: 'Okra', category: 'produce', unit: 'kg', price: 101 },
  { id: 'sili-green', name: 'Siling haba (long chili)', category: 'produce', unit: 'kg', price: 140, packNote: 'a few pieces at a time' },
  { id: 'tofu', name: 'Tokwa (tofu)', category: 'produce', unit: 'pack', price: 35, packNote: '250 g block' },
  { id: 'togue', name: 'Togue (mung bean sprouts)', category: 'produce', unit: 'kg', price: 60, packNote: '¼ kg is a lot' },
  { id: 'banana-saba', name: 'Saba banana (plantain)', category: 'produce', unit: 'kg', price: 52 },
  { id: 'lemon', name: 'Lemon', category: 'produce', unit: 'piece', price: 20 },
];

const byId = new Map(INGREDIENTS.map((i) => [i.id, i]));

export function ingredient(id: string): IngredientDef {
  const found = byId.get(id);
  if (!found) throw new Error(`unknown ingredient: ${id}`);
  return found;
}

export function hasIngredient(id: string): boolean {
  return byId.has(id);
}
