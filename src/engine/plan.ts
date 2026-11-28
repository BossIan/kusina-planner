/**
 * Week-plan generator — the budget-aware heart of the app.
 *
 * Filipino meal structure baked in:
 *  - every lunch/dinner assumes rice (costed separately as a staple)
 *  - bigBatch ulam cooked at dinner may reappear as next day's lunch at
 *    zero additional grocery cost — the real household pattern
 *  - protein variety across the week (nobody eats pork 14 times)
 *
 * The generator is a deterministic constraint solver with a seeded RNG,
 * not random noise: same prefs → same plan, and unit-testable.
 */

import { RECIPES, type Recipe, type MealType } from '../data/recipes';

export type { MealType } from '../data/recipes';

export interface Prefs {
  householdSize: number;
  weeklyBudget: number; // pesos
  /** exclude these proteins/tags */
  diets: {
    noPork: boolean;
    noBeef: boolean;
    vegetarian: boolean;
  };
  /** exclude anything containing these allergens */
  allergens: string[]; // e.g. ['peanut','shellfish']
  /** allow the big-batch dinner→lunch leftover pattern */
  leftovers: boolean;
}

export const DEFAULT_PREFS: Prefs = {
  householdSize: 4,
  // ₱3,500 for 4 ≈ ₱875/person/week — the honest comfortable level at PSA
  // Oct-2026 prices. The austere floor is ~₱725/person; the old ₱2,500
  // default (₱625/person) sat below it, so every new user's first plan
  // opened over budget — the app's core promise broken on first use.
  weeklyBudget: 3500,
  diets: { noPork: false, noBeef: false, vegetarian: false },
  allergens: [],
  leftovers: true,
};

/**
 * Allergen filter choices, shared by onboarding and settings.
 * 'seafood' is the umbrella normal people mean — it expands to fish +
 * shellfish at filter time. Deliberately absent: sesame and tree nuts
 * (nothing in the dataset contains them — a filter that never changes
 * the plan would be decoration), and patis/fish sauce as a trigger
 * (it's a seasoning in half of Filipino cooking; counting it would gut
 * the dataset — see the note in recipes.ts).
 */
export const ALLERGEN_CHOICES: { value: string; label: string }[] = [
  { value: 'seafood', label: 'seafood (all)' },
  { value: 'fish', label: 'fish' },
  { value: 'shellfish', label: 'shellfish' },
  { value: 'peanut', label: 'peanut' },
  { value: 'egg', label: 'egg' },
  { value: 'dairy', label: 'dairy' },
  { value: 'soy', label: 'soy' },
  { value: 'gluten', label: 'gluten' },
  { value: 'coconut', label: 'coconut' },
];

/** umbrella allergen → the tags it covers (itself included) */
const ALLERGEN_EXPANSION: Record<string, string[]> = {
  seafood: ['seafood', 'fish', 'shellfish'],
};

/** user selections with umbrellas expanded to the recipe tags they cover */
export function expandAllergens(selected: string[]): string[] {
  const out = new Set<string>();
  for (const a of selected) {
    for (const t of ALLERGEN_EXPANSION[a] ?? [a]) out.add(t);
  }
  return [...out];
}

export interface PlannedMeal {
  recipeId: string;
  /** true when this slot is the leftover half of a bigBatch cook */
  isLeftover: boolean;
  /** the dinner slot index that cooked it, when isLeftover */
  leftoverOf?: number;
}

export interface DayPlan {
  day: number; // 0..6
  breakfast: PlannedMeal;
  lunch: PlannedMeal;
  dinner: PlannedMeal;
}

export interface WeekPlan {
  days: DayPlan[];
  /** recipeId -> number of times cooked (leftover servings don't count) */
  cookCounts: Record<string, number>;
}

/* ── deterministic RNG (mulberry32) ─────────────────────────────── */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function recipeAllowed(r: Recipe, prefs: Prefs): boolean {
  const { diets, allergens } = prefs;
  if (diets.vegetarian) {
    if (!['veg', 'egg'].includes(r.protein)) return false;
  }
  if (diets.noPork && (r.protein === 'pork' || r.ingredients.some((i) => i.id.startsWith('pork') || i.id === 'ground-pork' || i.id === 'longganisa' || i.id === 'tocino'))) {
    return false;
  }
  if (diets.noBeef && (r.protein === 'beef' || r.ingredients.some((i) => i.id.includes('beef') || i.id === 'corned-beef' || i.id === 'tapa-beef'))) {
    return false;
  }
  if (allergens.length) {
    const expanded = expandAllergens(allergens);
    if (r.allergens.some((a) => expanded.includes(a))) return false;
  }
  return true;
}

export interface CostFn {
  /** cost in pesos of a recipe for the household (scaled by servings) */
  recipeCost: (r: Recipe, householdSize: number) => number;
  /** rice cost for one rice-meal for the household */
  riceCostPerMeal: (householdSize: number) => number;
}

/**
 * Generate a 7-day plan. Pure function of (prefs, cost, seed) — the same
 * inputs always produce the same plan, which is what makes it testable.
 *
 * Strategy: draft meals under constraints, then if the estimated grocery
 * bill exceeds budget, iteratively swap the most expensive picks for
 * cheaper eligible ones. Cheap fillers (veg/egg dishes) act as the
 * pressure valve — exactly what a real household does at month's end.
 */
export function generatePlan(prefs: Prefs, cost: CostFn, seed = 42): WeekPlan {
  // generate several candidate weeks and keep the best one: fitting the
  // budget is mandatory, then maximize dish variety. deterministic per
  // seed — candidate k is derived from seed + k*7919 (prime stride).
  let best: WeekPlan | null = null;
  let bestScore = -1;
  for (let k = 0; k < 4; k++) {
    const candidate = generatePlanOnce(prefs, cost, seed + k * 7919);
    const distinct = distinctDishCount(candidate);
    const fitsBudget = estimateWeekCost(candidate, prefs, cost) <= prefs.weeklyBudget;
    const score = (fitsBudget ? 1000 : 0) + distinct;
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best!;
}

function distinctDishCount(plan: WeekPlan): number {
  const ids = new Set<string>();
  for (const d of plan.days) {
    for (const slot of ['breakfast', 'lunch', 'dinner'] as const) {
      if (!d[slot].isLeftover) ids.add(d[slot].recipeId);
    }
  }
  return ids.size;
}

function generatePlanOnce(prefs: Prefs, cost: CostFn, seed: number): WeekPlan {
  const rand = rng(seed);

  const breakfasts = RECIPES.filter((r) => r.mealTypes.includes('breakfast') && recipeAllowed(r, prefs));
  const lunchDinners = RECIPES.filter(
    (r) => (r.mealTypes.includes('lunch') || r.mealTypes.includes('dinner')) && recipeAllowed(r, prefs),
  );
  // Only truly empty pools are impossible. Repetition is fully supported
  // downstream (the fresh/pool fallback), so a small pool means a repetitive
  // week — honest, because that IS what these restrictions imply. The old
  // floor of 7 ulam crashed real-world combos (vegetarian + egg allergy +
  // seafood = 4 eligible ulam) hard enough to kill the app.
  if (breakfasts.length === 0 || lunchDinners.length === 0) {
    throw new Error('no eligible recipes for these preferences — loosen a diet or allergy filter');
  }

  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

  const days: DayPlan[] = [];
  const usedRecipes = new Set<string>();
  let lastProtein: string | null = null;

  const pickUlam = (): Recipe => {
    // prefer unused recipes and a protein different from the previous pick
    const fresh = lunchDinners.filter((r) => !usedRecipes.has(r.id));
    const pool = fresh.length > 0 ? fresh : lunchDinners;
    const offProtein = pool.filter((r) => r.protein !== lastProtein);
    const chosen = pick(offProtein.length > 0 ? offProtein : pool);
    return chosen;
  };

  for (let day = 0; day < 7; day++) {
    // prefer breakfasts not yet used this week — variety is free here
    const freshBreakfasts = breakfasts.filter((r) => !usedRecipes.has(r.id));
    const b = pick(freshBreakfasts.length > 0 ? freshBreakfasts : breakfasts);
    usedRecipes.add(b.id);
    const dinner = pickUlam();
    usedRecipes.add(dinner.id);

    let lunch: PlannedMeal;
    const prevDinner = day > 0 ? days[day - 1].dinner : null;
    const prevRecipe = prevDinner ? RECIPES.find((r) => r.id === prevDinner.recipeId) : null;
    if (
      prefs.leftovers &&
      day > 0 &&
      prevRecipe?.bigBatch &&
      !usedRecipes.has('__leftover__' + prevRecipe.id) &&
      rand() < 0.85
    ) {
      lunch = { recipeId: prevRecipe.id, isLeftover: true, leftoverOf: day - 1 };
      usedRecipes.add('__leftover__' + prevRecipe.id);
    } else {
      const lu = pickUlam();
      usedRecipes.add(lu.id);
      lunch = { recipeId: lu.id, isLeftover: false };
      lastProtein = lu.protein;
    }
    lastProtein = dinner.protein;

    days.push({
      day,
      breakfast: { recipeId: b.id, isLeftover: false },
      lunch,
      dinner: { recipeId: dinner.id, isLeftover: false },
    });
  }

  const plan: WeekPlan = { days, cookCounts: countCooks(days) };
  return rebalanceForBudget(plan, prefs, cost, rand);
}

function countCooks(days: DayPlan[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const d of days) {
    for (const m of [d.breakfast, d.lunch, d.dinner]) {
      if (!m.isLeftover) counts[m.recipeId] = (counts[m.recipeId] ?? 0) + 1;
    }
  }
  return counts;
}

/**
 * Estimated week grocery spend — recipe ingredients + rice.
 *
 * Leftover honesty: a dinner whose next-day lunch is its leftover must be
 * cooked as a DOUBLE batch — leftover lunches are not free, they are
 * pre-purchased at dinner. What they actually save is the second protein/
 * dish, cooking time, and waste — the classic household tradeoff.
 */
export function estimateWeekCost(plan: WeekPlan, prefs: Prefs, cost: CostFn): number {
  let total = 0;
  for (const d of plan.days) {
    const scaleDinner = hasLeftoverDependent(plan, d.day) ? 2 : 1;
    for (const slot of ['breakfast', 'lunch', 'dinner'] as const) {
      const meal = d[slot];
      if (meal.isLeftover) continue;
      const r = RECIPES.find((x) => x.id === meal.recipeId);
      if (!r) continue;
      const mult = slot === 'dinner' ? scaleDinner : 1;
      total += cost.recipeCost(r, prefs.householdSize) * mult;
    }
    total += cost.riceCostPerMeal(prefs.householdSize) * riceMealsForDay(d);
  }
  return total;
}

/**
 * Rice pairings for one day: lunch and dinner get staple rice unless the
 * dish IS the carb (pancit — nobody spoons rice next to noodles), plus
 * silog breakfasts. Leftover lunches inherit the dinner dish, so the
 * recipe lookup resolves correctly through the meal's recipeId either way.
 */
export function riceMealsForDay(d: DayPlan): number {
  let n = isRiceBreakfast(d.breakfast.recipeId) ? 1 : 0;
  for (const slot of ['lunch', 'dinner'] as const) {
    const r = RECIPES.find((x) => x.id === d[slot].recipeId);
    if (r && !r.noRice) n += 1;
  }
  return n;
}

/** true when day+1's lunch is the leftover of this day's dinner */
export function hasLeftoverDependent(plan: WeekPlan, day: number): boolean {
  const next = plan.days[day + 1];
  return !!next && next.lunch.isLeftover && next.lunch.leftoverOf === day;
}

function isRiceBreakfast(recipeId: string): boolean {
  return !!RECIPES.find((r) => r.id === recipeId)?.riceMeal;
}

/**
 * Replace one meal slot, cascading correctly into leftover dependents:
 * if the slot is a dinner whose next-day lunch eats its leftovers, the
 * dependent lunch either follows the replacement (when the replacement is
 * itself bigBatch — double batch logic still holds) or becomes a fresh
 * independent meal. Never leaves an orphaned leftover pointing at a
 * recipe nobody cooked.
 */
function replaceSlot(plan: WeekPlan, dayIdx: number, slot: MealType, newRecipeId: string, prefs: Prefs, rand: () => number): void {
  plan.days[dayIdx][slot] = { recipeId: newRecipeId, isLeftover: false };

  if (slot === 'dinner' && hasLeftoverDependent(plan, dayIdx)) {
    const replacement = RECIPES.find((r) => r.id === newRecipeId);
    if (replacement?.bigBatch) {
      plan.days[dayIdx + 1].lunch = { recipeId: newRecipeId, isLeftover: true, leftoverOf: dayIdx };
    } else {
      const pool = RECIPES.filter(
        (r) => (r.mealTypes.includes('lunch') || r.mealTypes.includes('dinner')) && recipeAllowed(r, prefs),
      );
      const fresh = pool[Math.floor(rand() * pool.length)];
      plan.days[dayIdx + 1].lunch = { recipeId: fresh.id, isLeftover: false };
    }
  }
  plan.cookCounts = countCooks(plan.days);
}

/**
 * Budget enforcement: while over budget, replace the most expensive
 * non-leftover cook with the cheapest eligible alternative. Cheap
 * bigBatch fillers are the pressure valve — exactly what a real household
 * does at month's end (munggo and sardines carry the tight weeks).
 * Fillers may repeat at most twice — tight budgets honestly repeat food.
 */
function rebalanceForBudget(plan: WeekPlan, prefs: Prefs, cost: CostFn, rand: () => number): WeekPlan {
  const budget = prefs.weeklyBudget;
  let current = estimateWeekCost(plan, prefs, cost);
  if (current <= budget) return plan;

  const ulamPool = RECIPES.filter(
    (r) => (r.mealTypes.includes('lunch') || r.mealTypes.includes('dinner')) && recipeAllowed(r, prefs),
  );
  const breakfastPool = RECIPES.filter((r) => r.mealTypes.includes('breakfast') && recipeAllowed(r, prefs));
  // value ranking: cost per meal-covered — bigBatch dishes cover two meals
  // when they carry a leftover, so their effective cost halves
  const byValue = [...ulamPool].sort((a, b) => {
    const va = cost.recipeCost(a, prefs.householdSize) / (a.bigBatch ? 2 : 1);
    const vb = cost.recipeCost(b, prefs.householdSize) / (b.bigBatch ? 2 : 1);
    return va - vb;
  });
  const ulamFillers = byValue.slice(0, 5);
  const breakfastFillers = [...breakfastPool]
    .sort((a, b) => cost.recipeCost(a, prefs.householdSize) - cost.recipeCost(b, prefs.householdSize))
    .slice(0, 3);
  // the repetition cap counts what is already in the plan, not just what
  // this pass introduces — otherwise initial-generation repeats go uncapped
  const fillerUses: Record<string, number> = {};
  for (const d of plan.days) {
    for (const slot of ['breakfast', 'lunch', 'dinner'] as const) {
      const meal = d[slot];
      if (!meal.isLeftover) fillerUses[meal.recipeId] = (fillerUses[meal.recipeId] ?? 0) + 1;
    }
  }

  for (let pass = 0; pass < 60 && current > budget; pass++) {
    let worst: { dayIdx: number; slot: MealType; effective: number } | null = null;
    for (const d of plan.days) {
      for (const slot of ['breakfast', 'lunch', 'dinner'] as const) {
        const meal = d[slot];
        if (meal.isLeftover) continue;
        const r = RECIPES.find((x) => x.id === meal.recipeId);
        if (!r) continue;
        const mult = slot === 'dinner' && hasLeftoverDependent(plan, d.day) ? 2 : 1;
        const c = cost.recipeCost(r, prefs.householdSize) * mult;
        if (!worst || c > worst.effective) worst = { dayIdx: d.day, slot, effective: c };
      }
    }
    if (!worst) break;

    const fillers = worst.slot === 'breakfast' ? breakfastFillers : ulamFillers;
    const currentRecipe = RECIPES.find((x) => x.id === plan.days[worst.dayIdx][worst.slot].recipeId)!;

    // simulate each candidate filler in the slot and keep the first that
    // strictly lowers the week total — the leftover cascade makes simple
    // per-slot arithmetic misleading, so measure the real thing
    let improved = false;
    for (const filler of fillers) {
      if (filler.id === currentRecipe.id) continue;
      if ((fillerUses[filler.id] ?? 0) >= 2) continue;
      const trial: WeekPlan = JSON.parse(JSON.stringify(plan));
      replaceSlot(trial, worst.dayIdx, worst.slot, filler.id, prefs, rand);
      const trialCost = estimateWeekCost(trial, prefs, cost);
      if (trialCost < current) {
        plan.days = trial.days;
        plan.cookCounts = trial.cookCounts;
        fillerUses[filler.id] = (fillerUses[filler.id] ?? 0) + 1;
        current = trialCost;
        improved = true;
        break;
      }
    }
    if (!improved) break;
  }
  return upgradeForVariety(plan, prefs, cost, rand);
}

/**
 * The mirror of rebalance: downward stripping can leave the week needlessly
 * austere (three champorado breakfasts, munggo twice). While there is
 * headroom under budget, swap repeated fillers back up into unused variety
 * dishes — the budget is a target to use well, not just a ceiling.
 * One careful pass, cheapest-slots-first, never exceeding budget.
 */
function upgradeForVariety(plan: WeekPlan, prefs: Prefs, cost: CostFn, rand: () => number): WeekPlan {
  let current = estimateWeekCost(plan, prefs, cost);
  let headroom = prefs.weeklyBudget - current;
  if (headroom < 80) return plan;

  const eligibleUlam = RECIPES.filter(
    (r) => (r.mealTypes.includes('lunch') || r.mealTypes.includes('dinner')) && recipeAllowed(r, prefs),
  );
  const eligibleBreakfast = RECIPES.filter((r) => r.mealTypes.includes('breakfast') && recipeAllowed(r, prefs));

  // count non-leftover uses; duplicates are the upgrade candidates
  const useCount = new Map<string, number>();
  for (const d of plan.days) {
    for (const slot of ['breakfast', 'lunch', 'dinner'] as const) {
      const meal = d[slot];
      if (!meal.isLeftover) useCount.set(meal.recipeId, (useCount.get(meal.recipeId) ?? 0) + 1);
    }
  }

  // gather slots that cook a repeated recipe, cheapest first
  const dupSlots: { dayIdx: number; slot: MealType; costNow: number }[] = [];
  for (const d of plan.days) {
    for (const slot of ['breakfast', 'lunch', 'dinner'] as const) {
      const meal = d[slot];
      if (meal.isLeftover) continue;
      if ((useCount.get(meal.recipeId) ?? 0) < 2) continue;
      const r = RECIPES.find((x) => x.id === meal.recipeId)!;
      dupSlots.push({ dayIdx: d.day, slot, costNow: cost.recipeCost(r, prefs.householdSize) });
    }
  }
  dupSlots.sort((a, b) => a.costNow - b.costNow);

  for (const target of dupSlots) {
    if (headroom < 50) break;
    const pool = (target.slot === 'breakfast' ? eligibleBreakfast : eligibleUlam).filter(
      (r) => !(useCount.get(r.id) ?? 0),
    );
    // prefer costlier, more interesting dishes the budget can absorb
    const ranked = [...pool].sort(
      (a, b) => cost.recipeCost(b, prefs.householdSize) - cost.recipeCost(a, prefs.householdSize),
    );
    for (const candidate of ranked.slice(0, 6)) {
      const trial: WeekPlan = JSON.parse(JSON.stringify(plan));
      replaceSlot(trial, target.dayIdx, target.slot, candidate.id, prefs, rand);
      const trialCost = estimateWeekCost(trial, prefs, cost);
      if (trialCost <= prefs.weeklyBudget && trialCost > current) {
        plan.days = trial.days;
        plan.cookCounts = trial.cookCounts;
        headroom = prefs.weeklyBudget - trialCost;
        current = trialCost;
        useCount.set(candidate.id, 1);
        break;
      }
    }
  }
  return plan;
}

/** swap a single slot — user-initiated, cascades leftover dependents */
export function swapMeal(plan: WeekPlan, day: number, slot: MealType, prefs: Prefs, seedBump = 1): WeekPlan {
  const rand = rng(1000 + day * 7 + seedBump * 131);
  const pool = RECIPES.filter(
    (r) =>
      (slot === 'breakfast' ? r.mealTypes.includes('breakfast') : r.mealTypes.includes('lunch') || r.mealTypes.includes('dinner')) &&
      recipeAllowed(r, prefs),
  );
  const currentId = plan.days[day][slot].recipeId;
  const candidates = pool.filter((r) => r.id !== currentId);
  if (!candidates.length) return plan;
  const replacement = candidates[Math.floor(rand() * candidates.length)];
  const next: WeekPlan = JSON.parse(JSON.stringify(plan));
  replaceSlot(next, day, slot, replacement.id, prefs, rand);
  return next;
}
