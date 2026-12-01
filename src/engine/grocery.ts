/**
 * Grocery aggregation — combines the week's ingredient quantities,
 * applies the selected store's category pricing, and produces the
 * costed shopping list with per-store comparison.
 */

import { RECIPES, type Recipe } from '../data/recipes';
import { ingredient, type IngredientDef } from '../data/ingredients';
import { STORE_ORDER, storesById, type StoreDef, type Category } from '../data/stores';
import { riceMealsForDay, type WeekPlan, type Prefs } from './plan';
import { recipeWithEdits, type RecipeEdits } from './recipe-ingredients';

const RICE_KG_PER_PERSON_MEAL = 0.08;

/**
 * User price overrides — ingredientId → reference price per base unit.
 * Overrides replace the REFERENCE (Puregold-level) price before store
 * multipliers apply: users correct the baseline they observe, and the
 * store comparison math stays coherent.
 */
export type PriceOverrides = Record<string, number>;
export type PriceRanges = Record<string, { min: number; max: number }>;

export function priceRangeAt(ing: IngredientDef, store: StoreDef, overrides?: PriceOverrides, ranges?: PriceRanges): { min: number; max: number } {
  const mult = store.multiplier[ing.category] ?? store.defaultMultiplier;
  const base = overrides?.[ing.id] ?? ing.price;
  const observed = ranges?.[ing.id];
  // A single reference price is not a measured interval. Until regional
  // observations arrive, show an explicitly estimated +/-10% shopping band.
  const min = observed ? Math.min(observed.min, base) : base * 0.9;
  const max = observed ? Math.max(observed.max, base) : base * 1.1;
  return { min: round2(min * mult), max: round2(max * mult) };
}

/** price of 1 base unit of an ingredient at a store */
export function priceAt(ing: IngredientDef, store: StoreDef, overrides?: PriceOverrides, ranges?: PriceRanges): number {
  // fall back to the store's DEFAULT multiplier for categories it doesn't
  // list explicitly — not to 1.0. Falling back to reference pricing made
  // SM/Robinsons/S&R look cheaper than they are in uncovered categories
  // (condiments, canned goods…) and compressed the whole store comparison.
  const mult = store.multiplier[ing.category] ?? store.defaultMultiplier;
  const base = overrides?.[ing.id] ?? ing.price;
  return ranges ? priceRangeAt(ing, store, overrides, ranges).max : round2(base * mult);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** scale a recipe's ingredient quantities to the household */
export function householdScale(r: Recipe, householdSize: number): number {
  return householdSize / r.servings;
}

export function recipeCostAt(r: Recipe, householdSize: number, store: StoreDef, overrides?: PriceOverrides, ranges?: PriceRanges): number {
  const scale = householdScale(r, householdSize);
  let total = 0;
  for (const ri of r.ingredients) {
    const ing = ingredient(ri.id);
    total += priceAt(ing, store, overrides, ranges) * ri.qty * scale;
  }
  return round2(total);
}

export function riceCostPerMealAt(householdSize: number, store: StoreDef, overrides?: PriceOverrides, ranges?: PriceRanges): number {
  const rice = ingredient('rice');
  return round2(priceAt(rice, store, overrides, ranges) * RICE_KG_PER_PERSON_MEAL * householdSize);
}

export interface GroceryLine {
  ingredientId: string;
  name: string;
  category: Category;
  qty: number;
  unit: string;
  /** display string like "1.4 kg" or "6 pcs" */
  qtyLabel: string;
  cost: number;
  costMin: number;
  /** what you'd actually buy at the store */
  packNote?: string;
}

export interface GroceryList {
  lines: GroceryLine[];
  byCategory: Record<string, GroceryLine[]>;
  total: number;
  /** same list priced at every store, ascending */
  storeTotals: { storeId: string; name: string; total: number }[];
  storeId: string;
}

/** aggregate the whole week into a shopping list at the given store */
export function buildGroceryList(plan: WeekPlan, prefs: Prefs, storeId: string, overrides?: PriceOverrides, ranges?: PriceRanges, edits: RecipeEdits = {}): GroceryList {
  const store = storesById[storeId] ?? storesById[STORE_ORDER[0]];
  const totals = new Map<string, number>(); // ingredientId -> qty in base units

  const add = (id: string, qty: number) => totals.set(id, (totals.get(id) ?? 0) + qty);

  // iterate meals directly so dinner batches feeding a leftover lunch
  // are doubled — matching the cost model in plan.ts
  for (const d of plan.days) {
    const dinnerDouble =
      plan.days[d.day + 1]?.lunch.isLeftover && plan.days[d.day + 1]?.lunch.leftoverOf === d.day;
    for (const slot of ['breakfast', 'lunch', 'dinner'] as const) {
      const meal = d[slot];
      if (meal.isLeftover) continue;
      const original = RECIPES.find((x) => x.id === meal.recipeId);
      if (!original) continue;
      const r = recipeWithEdits(original, edits);
      const mult = slot === 'dinner' && dinnerDouble ? 2 : 1;
      const scale = householdScale(r, prefs.householdSize) * mult;
      for (const ri of r.ingredients) {
        add(ri.id, ri.qty * scale);
      }
    }
  }

  // staple rice — tracked by meal, matching plan.ts cost logic exactly:
  // shared helper so the bill and the planner can never drift apart
  let riceMeals = 0;
  for (const d of plan.days) {
    riceMeals += riceMealsForDay(d);
  }
  add('rice', RICE_KG_PER_PERSON_MEAL * prefs.householdSize * riceMeals);

  const lines: GroceryLine[] = [];
  for (const [id, qty] of totals) {
    const ing = ingredient(id);
    const roundedQty = round2(qty);
    if (roundedQty <= 0) continue;
    lines.push({
      ingredientId: id,
      name: ing.name,
      category: ing.category,
      qty: roundedQty,
      unit: ing.unit,
      qtyLabel: formatQty(roundedQty, ing.unit),
      cost: round2(priceAt(ing, store, overrides, ranges) * roundedQty),
      costMin: round2(priceRangeAt(ing, store, overrides, ranges).min * roundedQty),
      packNote: ing.packNote,
    });
  }

  lines.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

  const byCategory: Record<string, GroceryLine[]> = {};
  for (const line of lines) {
    (byCategory[line.category] ??= []).push(line);
  }

  const total = round2(lines.reduce((s, l) => s + l.cost, 0));

  // price the identical basket at every store
  const storeTotals = STORE_ORDER.map((sid) => {
    const s = storesById[sid];
    let t = 0;
    for (const [id, qty] of totals) {
      const ing = ingredient(id);
      t += priceAt(ing, s, overrides, ranges) * round2(qty);
    }
    return { storeId: sid, name: s.name, total: round2(t) };
  }).sort((a, b) => a.total - b.total);

  return { lines, byCategory, total, storeTotals, storeId: store.id };
}

function formatQty(qty: number, unit: string): string {
  const round = (n: number) => (Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1));
  switch (unit) {
    case 'kg':
      return qty < 0.1 ? `${Math.round(qty * 1000)} g` : `${round(qty)} kg`;
    case 'liter':
      return qty < 0.25 ? `${Math.round(qty * 1000)} ml` : `${round(qty)} L`;
    case 'piece':
      return `${Math.ceil(qty)} pcs`;
    case 'pack':
      return qty <= 1 ? '1 pack' : `${round(qty)} packs`;
    case 'can':
      return qty <= 1 ? '1 can' : `${round(qty)} cans`;
    case 'bundle':
      return qty <= 1 ? '1 bundle' : `${round(qty)} bundles`;
    default:
      return `${round(qty)} ${unit}`;
  }
}

export function peso(n: number): string {
  return `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
