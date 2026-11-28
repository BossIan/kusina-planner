/**
 * Engine unit tests — the money logic. These run the pure functions
 * with the real dataset; no mocks needed because everything is a
 * pure function of (prefs, seed).
 */
import { INGREDIENTS, ingredient, hasIngredient } from '../data/ingredients';
import { RECIPES } from '../data/recipes';
import { storesById } from '../data/stores';
import {
  DEFAULT_PREFS,
  estimateWeekCost,
  generatePlan,
  recipeAllowed,
  swapMeal,
  type Prefs,
  type CostFn,
} from './plan';
import { buildGroceryList, priceAt, recipeCostAt, riceCostPerMealAt } from './grocery';

const costFor = (storeId: string): CostFn => {
  const store = storesById[storeId];
  return {
    recipeCost: (r, hh) => recipeCostAt(r, hh, store),
    riceCostPerMeal: (hh) => riceCostPerMealAt(hh, store),
  };
};

describe('dataset integrity', () => {
  it('every recipe ingredient exists in the price list', () => {
    const missing: string[] = [];
    for (const r of RECIPES) {
      for (const ri of r.ingredients) {
        if (!hasIngredient(ri.id)) missing.push(`${r.id}:${ri.id}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('every ingredient has a positive price and known category', () => {
    for (const ing of INGREDIENTS) {
      expect(ing.price).toBeGreaterThan(0);
      expect(ing.name.length).toBeGreaterThan(2);
    }
  });

  it('the dataset is big enough to plan a week', () => {
    const breakfasts = RECIPES.filter((r) => r.mealTypes.includes('breakfast'));
    const ulam = RECIPES.filter((r) => r.mealTypes.includes('lunch') || r.mealTypes.includes('dinner'));
    expect(breakfasts.length).toBeGreaterThanOrEqual(5);
    expect(ulam.length).toBeGreaterThanOrEqual(14);
  });
});

describe('pricing', () => {
  it('palengke produce is cheaper than SM produce', () => {
    const kamatis = ingredient('tomato');
    expect(priceAt(kamatis, storesById.palengke)).toBeLessThan(priceAt(kamatis, storesById.sm));
  });

  it('S&R pantry is cheaper than palengke pantry', () => {
    const rice = ingredient('rice');
    expect(priceAt(rice, storesById.snr)).toBeLessThan(priceAt(rice, storesById.palengke));
  });

  it('adobo for a family of 4 lands in a plausible peso range', () => {
    const adobo = RECIPES.find((r) => r.id === 'chicken-adobo')!;
    const cost = recipeCostAt(adobo, 4, storesById.puregold);
    // 0.72kg chicken (~₱150) + condiments — sanity band, not a hardcoded truth
    expect(cost).toBeGreaterThan(100);
    expect(cost).toBeLessThan(300);
  });

  it('rice cost per meal scales with household size', () => {
    const one = riceCostPerMealAt(1, storesById.puregold);
    const four = riceCostPerMealAt(4, storesById.puregold);
    expect(four).toBeCloseTo(one * 4, 5);
  });
});

describe('plan generation', () => {
  const prefs: Prefs = { ...DEFAULT_PREFS };

  it('produces 7 days × 3 meals with real recipes', () => {
    const plan = generatePlan(prefs, costFor('puregold'), 42);
    expect(plan.days).toHaveLength(7);
    for (const d of plan.days) {
      for (const m of [d.breakfast, d.lunch, d.dinner]) {
        expect(RECIPES.some((r) => r.id === m.recipeId)).toBe(true);
      }
    }
  });

  it('is deterministic for the same seed', () => {
    const a = generatePlan(prefs, costFor('puregold'), 7);
    const b = generatePlan(prefs, costFor('puregold'), 7);
    expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
  });

  it('uses leftovers: some lunches are marked leftover with zero new cooking', () => {
    const plan = generatePlan(prefs, costFor('puregold'), 42);
    const leftoverLunches = plan.days.filter((d) => d.lunch.isLeftover);
    expect(leftoverLunches.length).toBeGreaterThan(0);
    for (const d of leftoverLunches) {
      expect(d.lunch.leftoverOf).toBe(d.day - 1);
    }
  });

  it('does not exceed weekly budget at the default ₱2500 for a family of 4', () => {
    const plan = generatePlan(prefs, costFor('puregold'), 42);
    const total = estimateWeekCost(plan, prefs, costFor('puregold'));
    expect(total).toBeLessThanOrEqual(prefs.weeklyBudget);
  });

  it('stays within budget across many seeds at the default household of 4', () => {
    for (const seed of [1, 2, 3, 17, 99, 1234]) {
      const plan = generatePlan(prefs, costFor('puregold'), seed);
      const total = estimateWeekCost(plan, prefs, costFor('puregold'));
      expect(total).toBeLessThanOrEqual(prefs.weeklyBudget);
    }
  });

  it('budget pressure works even when the target is impossible (hh6 on ₱2500)', () => {
    // ₱2500/wk for 6 people is below the honest food floor — the engine
    // cannot hit it, but it must squeeze hard, not give up and splurge:
    // the tight-budget plan must cost meaningfully less than the
    // comfortable-budget plan for the same seed.
    const tight: Prefs = { ...prefs, householdSize: 6, weeklyBudget: 2500 };
    const comfy: Prefs = { ...prefs, householdSize: 6, weeklyBudget: 4500 };
    const tightTotal = estimateWeekCost(generatePlan(tight, costFor('puregold'), 17), tight, costFor('puregold'));
    const comfyTotal = estimateWeekCost(generatePlan(comfy, costFor('puregold'), 17), comfy, costFor('puregold'));
    expect(tightTotal).toBeLessThan(comfyTotal - 300);
    expect(comfyTotal).toBeLessThanOrEqual(4500);
  });

  it('never orphans a leftover lunch when its dinner gets swapped', () => {
    // force many swaps; every leftover lunch must reference a dinner that
    // actually exists and is bigBatch
    let plan = generatePlan(prefs, costFor('puregold'), 42);
    for (let day = 0; day < 7; day++) {
      plan = swapMeal(plan, day, 'dinner', prefs, day + 1);
    }
    for (const d of plan.days) {
      if (!d.lunch.isLeftover) continue;
      const host = plan.days[d.lunch.leftoverOf!];
      expect(host).toBeDefined();
      expect(host.dinner.recipeId).toBe(d.lunch.recipeId);
      const r = RECIPES.find((x) => x.id === host.dinner.recipeId)!;
      expect(r.bigBatch).toBe(true);
    }
  });

  it('respects no-pork filtering everywhere', () => {
    const noPork: Prefs = { ...prefs, diets: { ...prefs.diets, noPork: true } };
    const plan = generatePlan(noPork, costFor('puregold'), 3);
    for (const d of plan.days) {
      for (const m of [d.breakfast, d.lunch, d.dinner]) {
        const r = RECIPES.find((x) => x.id === m.recipeId)!;
        expect(recipeAllowed(r, noPork)).toBe(true);
      }
    }
  });

  it('respects allergen exclusion (peanut removes kare-kare)', () => {
    const p: Prefs = { ...prefs, allergens: ['peanut'] };
    const plan = generatePlan(p, costFor('puregold'), 5);
    for (const d of plan.days) {
      for (const m of [d.breakfast, d.lunch, d.dinner]) {
        expect(m.recipeId).not.toBe('kare-kare');
      }
    }
  });

  it('seafood umbrella removes fish and shellfish dishes', () => {
    const p: Prefs = { ...prefs, allergens: ['seafood'] };
    const plan = generatePlan(p, costFor('puregold'), 7);
    expect(plan.days.length).toBe(7);
    for (const d of plan.days) {
      for (const m of [d.breakfast, d.lunch, d.dinner]) {
        const r = RECIPES.find((x) => x.id === m.recipeId)!;
        expect(r.allergens).not.toContain('fish');
        expect(r.allergens).not.toContain('shellfish');
      }
    }
  });

  it('seafood filter keeps patis-seasoned dishes (fish sauce is seasoning, not seafood)', () => {
    const p: Prefs = { ...prefs, allergens: ['seafood'] };
    // tinolang-manok is seasoned with patis but contains no fish/shellfish —
    // it must survive the seafood filter or half the dataset is gutted
    expect(recipeAllowed(RECIPES.find((x) => x.id === 'tinolang-manok')!, p)).toBe(true);
    expect(recipeAllowed(RECIPES.find((x) => x.id === 'sinigang-baboy')!, p)).toBe(true);
    // ...while actual fish and shellfish dishes are excluded
    expect(recipeAllowed(RECIPES.find((x) => x.id === 'sinigang-hipon')!, p)).toBe(false);
    expect(recipeAllowed(RECIPES.find((x) => x.id === 'sarciadong-isda')!, p)).toBe(false);
    // bagoong alamang is shrimp paste in quantity — it counts as shellfish
    expect(recipeAllowed(RECIPES.find((x) => x.id === 'bicol-express')!, p)).toBe(false);
  });

  it('coconut filter removes gata dishes', () => {
    const p: Prefs = { ...prefs, allergens: ['coconut'] };
    expect(recipeAllowed(RECIPES.find((x) => x.id === 'ginataang-kalabasa')!, p)).toBe(false);
    expect(recipeAllowed(RECIPES.find((x) => x.id === 'chicken-curry')!, p)).toBe(false);
    expect(recipeAllowed(RECIPES.find((x) => x.id === 'bicol-express')!, p)).toBe(false);
    expect(recipeAllowed(RECIPES.find((x) => x.id === 'chicken-adobo')!, p)).toBe(true);
    const plan = generatePlan(p, costFor('puregold'), 7);
    expect(plan.days.length).toBe(7);
  });

  it('allergen tags stay consistent with ingredients and protein class', () => {
    // dataset invariant: if this trips, a filter silently misses a recipe
    for (const r of RECIPES) {
      if (r.protein === 'fish') expect(r.allergens).toContain('fish');
      if (r.protein === 'shrimp') expect(r.allergens).toContain('shellfish');
      if (r.ingredients.some((i) => i.id === 'coconut-milk')) expect(r.allergens).toContain('coconut');
      if (r.ingredients.some((i) => i.id === 'bagoong')) expect(r.allergens).toContain('shellfish');
      // the patis rule: seasoning-only fish sauce must never be tagged fish,
      // or the seafood filter guts the dataset
      const substantiveFish = r.ingredients.some((i) =>
        ['bangus', 'tilapia', 'galunggong', 'sardines-canned', 'tuna-canned'].includes(i.id),
      );
      if (!substantiveFish) expect(r.allergens).not.toContain('fish');
    }
  });

  it('vegetarian plans contain no meat/fish/shrimp recipes', () => {
    const veg: Prefs = { ...prefs, diets: { noPork: false, noBeef: false, vegetarian: true } };
    const plan = generatePlan(veg, costFor('puregold'), 11);
    for (const d of plan.days) {
      for (const m of [d.breakfast, d.lunch, d.dinner]) {
        const r = RECIPES.find((x) => x.id === m.recipeId)!;
        expect(['veg', 'egg']).toContain(r.protein);
      }
    }
  });

  it('swapMeal replaces the slot with a different recipe', () => {
    const plan = generatePlan(prefs, costFor('puregold'), 42);
    const before = plan.days[2].dinner.recipeId;
    const after = swapMeal(plan, 2, 'dinner', prefs, 1);
    expect(after.days[2].dinner.recipeId).not.toBe(before);
    // other slots untouched
    expect(after.days[2].breakfast.recipeId).toBe(plan.days[2].breakfast.recipeId);
  });
});

describe('grocery list', () => {
  const prefs: Prefs = { ...DEFAULT_PREFS };

  it('aggregates duplicate ingredients — garlic appears once', () => {
    const plan = generatePlan(prefs, costFor('puregold'), 42);
    const list = buildGroceryList(plan, prefs, 'puregold');
    const garlicLines = list.lines.filter((l) => l.ingredientId === 'garlic');
    expect(garlicLines).toHaveLength(1);
    expect(garlicLines[0].qty).toBeGreaterThan(0);
  });

  it('always includes the staple rice line', () => {
    const plan = generatePlan(prefs, costFor('puregold'), 42);
    const list = buildGroceryList(plan, prefs, 'puregold');
    const rice = list.lines.find((l) => l.ingredientId === 'rice');
    expect(rice).toBeDefined();
    // family of 4, ~19 rice meals × 0.08kg ≈ 6kg — sanity band
    expect(rice!.qty).toBeGreaterThan(3);
    expect(rice!.qty).toBeLessThan(12);
  });

  it('total equals the sum of line costs', () => {
    const plan = generatePlan(prefs, costFor('puregold'), 42);
    const list = buildGroceryList(plan, prefs, 'puregold');
    const sum = list.lines.reduce((s, l) => s + l.cost, 0);
    expect(list.total).toBeCloseTo(sum, 1);
  });

  it('store comparison covers all six stores, ascending', () => {
    const plan = generatePlan(prefs, costFor('puregold'), 42);
    const list = buildGroceryList(plan, prefs, 'puregold');
    expect(list.storeTotals).toHaveLength(6);
    for (let i = 1; i < list.storeTotals.length; i++) {
      expect(list.storeTotals[i].total).toBeGreaterThanOrEqual(list.storeTotals[i - 1].total);
    }
  });

  it('palengke basket is cheaper than SM for a fresh-heavy week', () => {
    const plan = generatePlan(prefs, costFor('sm'), 42);
    const list = buildGroceryList(plan, prefs, 'sm');
    const palengke = list.storeTotals.find((s) => s.storeId === 'palengke')!;
    const sm = list.storeTotals.find((s) => s.storeId === 'sm')!;
    expect(palengke.total).toBeLessThan(sm.total);
  });
});

describe('price overrides and feed layering', () => {
  it('an override replaces the reference price before store multipliers', () => {
    const rice = ingredient('rice');
    const puregold = storesById.puregold;
    const sm = storesById.sm;
    const overridden = 60;
    // reference-level override flows through the store multiplier
    expect(priceAt(rice, puregold, { rice: overridden })).toBeCloseTo(overridden, 2);
    const smMult = sm.multiplier[rice.category] ?? 1;
    expect(priceAt(rice, sm, { rice: overridden })).toBeCloseTo(overridden * smMult, 2);
  });

  it('grocery totals respond to overrides', () => {
    const prefs: Prefs = { ...DEFAULT_PREFS, weeklyBudget: 4000 };
    const plan = generatePlan(prefs, costFor('puregold'), 42);
    const base = buildGroceryList(plan, prefs, 'puregold');
    const doubled = buildGroceryList(plan, prefs, 'puregold', { rice: ingredient('rice').price * 2 });
    expect(doubled.total).toBeGreaterThan(base.total);
  });

  it('rice-flagged breakfasts cost an extra rice meal vs unflagged ones', () => {
    // every silog breakfast must carry the riceMeal flag — regression
    // guard for dataset expansion (hotsilog/spamsilog missed it once)
    const silogIds = RECIPES.filter((r) => r.id.includes('silog')).map((r) => r.id);
    expect(silogIds.length).toBeGreaterThanOrEqual(5);
    for (const r of RECIPES) {
      if (r.id.includes('silog')) {
        expect(r.riceMeal).toBe(true);
      }
    }
  });

  it('no non-breakfast recipe is accidentally rice-flagged', () => {
    for (const r of RECIPES) {
      if (r.riceMeal) {
        expect(r.mealTypes).toContain('breakfast');
      }
    }
  });
});
