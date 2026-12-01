/**
 * App state — onboarding prefs, the generated week plan, grocery
 * check-offs. Persisted to AsyncStorage so the week survives restarts.
 *
 * React 19 + RN 0.88: plain useSyncExternalStore pattern, no external
 * state library needed at this scale.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import {
  DEFAULT_PREFS,
  generatePlan,
  swapMeal,
  type CostFn,
  type Prefs,
  type WeekPlan,
  type MealType,
} from '../engine/plan';
import { recipeCostAt, riceCostPerMealAt, type PriceOverrides, type PriceRanges } from '../engine/grocery';
import { recipeWithEdits, validRecipeIngredients, type RecipeEdits } from '../engine/recipe-ingredients';
import type { RecipeIngredient } from '../data/recipes';
import { fetchLatestPrices, type PriceSource } from '../engine/pricefeed';
import { storesById } from '../data/stores';

export interface PriceFeed {
  /** ISO time of the successful fetch */
  updatedAt: string;
  /** PSA data period, e.g. "October 2026" */
  period: string;
  /** ingredientId -> pesos per base unit, national monthly average or CPI-adjusted */
  prices: PriceOverrides;
  ranges?: PriceRanges;
  /** ingredientId -> how its feed price was derived (psa market data, nearest-cut proxy, or cpi indexation).
   * Optional: feeds persisted before this field existed lack it — read with ?? {} and treat unknowns as 'psa'. */
  sources?: Record<string, PriceSource>;
}

export interface AppState {
  hydrated: boolean;
  onboarded: boolean;
  storeId: string;
  prefs: Prefs;
  plan: WeekPlan | null;
  seed: number;
  /** grocery line ingredientIds the user has checked off */
  checked: Record<string, boolean>;
  /** user-corrected reference prices, ingredientId -> pesos per base unit */
  priceOverrides: PriceOverrides;
  /** latest online price pull from the PSA OpenSTAT feed */
  priceFeed: PriceFeed | null;
  recipeEdits: RecipeEdits;
  /** transient — true while an online update is in flight */
  priceUpdating: boolean;
  /** last online update failure message, transient */
  priceUpdateError: string | null;
  /** monotonic swap counter — feeds the swap rng so repeated taps explore
   * the pool instead of ping-ponging between two deterministic picks.
   * Transient: not persisted, a fresh session simply re-walks the pool. */
  swapCount: number;
  /** last plan-generation failure (filter combos with zero eligible recipes),
   * transient — surfaced in settings/onboarding instead of crashing */
  planError: string | null;
}

const STORAGE_KEY = 'kusina-planner/v1';
const LEGACY_STORAGE_KEY = 'neateat-ph/v1';

let state: AppState = {
  hydrated: false,
  onboarded: false,
  storeId: 'puregold',
  prefs: DEFAULT_PREFS,
  plan: null,
  seed: 42,
  checked: {},
  priceOverrides: {},
  priceFeed: null,
  recipeEdits: {},
  priceUpdating: false,
  priceUpdateError: null,
  swapCount: 0,
  planError: null,
};

const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
  persist();
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;
function persist() {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    const { onboarded, storeId, prefs, plan, seed, checked, priceOverrides, priceFeed, recipeEdits } = state;
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ onboarded, storeId, prefs, plan, seed, checked, priceOverrides, priceFeed, recipeEdits }),
    ).catch(() => {});
  }, 250);
}

export async function hydrate(): Promise<void> {
  try {
    let raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      raw = await AsyncStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) AsyncStorage.setItem(STORAGE_KEY, raw).catch(() => {});
    }
    if (raw) {
      const saved = JSON.parse(raw);
      state = { ...state, ...saved, hydrated: true };
    } else {
      state = { ...state, hydrated: true };
    }
  } catch {
    state = { ...state, hydrated: true };
  }
  for (const l of listeners) l();
}

export function getState(): AppState {
  return state;
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state,
  );
}

/* ── actions ────────────────────────────────────────────────────── */

/**
 * generatePlan throws when filters leave zero eligible recipes. That must
 * NEVER escape into a UI event handler — an uncaught throw there crashes
 * the app. Every call site goes through this: on failure the previous
 * plan/prefs stay untouched and the user gets a readable planError.
 */
function tryGenerate(prefs: Prefs, storeId: string, seed: number): WeekPlan | null {
  try {
    return generatePlan(prefs, realCostFn(storeId), seed);
  } catch (e) {
    state = {
      ...state,
      planError: e instanceof Error ? e.message : 'could not build a plan for these preferences',
    };
    return null;
  }
}

export function completeOnboarding(storeId: string, prefs: Prefs) {
  const plan = tryGenerate(prefs, storeId, state.seed);
  if (!plan) {
    // stay in onboarding — the wizard shows planError next to the filters
    emit();
    return;
  }
  state = { ...state, onboarded: true, storeId, prefs, plan, checked: {}, planError: null };
  emit();
}

export function regeneratePlan() {
  if (!state.onboarded) return;
  const seed = state.seed + 1;
  const plan = tryGenerate(state.prefs, state.storeId, seed);
  if (!plan) {
    emit();
    return;
  }
  state = { ...state, seed, plan, checked: {}, planError: null };
  emit();
}

export function swapSlot(day: number, slot: MealType) {
  if (!state.plan) return;
  // swapCount increments per tap and feeds the rng seed — without it the
  // seed was constant per slot, so repeated swaps walked the identical
  // candidate sequence and ping-ponged between two recipes forever
  const swapCount = state.swapCount + 1;
  state = {
    ...state,
    swapCount,
    plan: swapMeal(state.plan, day, slot, state.prefs, state.seed + day + swapCount),
  };
  emit();
}

export function setStore(storeId: string) {
  state = { ...state, storeId };
  emit();
}

export function updatePrefs(patch: Partial<Prefs>) {
  const prefs = { ...state.prefs, ...patch };
  const plan = tryGenerate(prefs, state.storeId, state.seed);
  if (!plan) {
    // the new filter combination is impossible — prefs stay as they were,
    // so the toggle the user just flipped visibly snaps back off
    emit();
    return;
  }
  state = { ...state, prefs, plan, checked: {}, planError: null };
  emit();
}

export function toggleChecked(ingredientId: string) {
  state = {
    ...state,
    checked: { ...state.checked, [ingredientId]: !state.checked[ingredientId] },
  };
  emit();
}

export function setPriceOverride(ingredientId: string, price: number | null) {
  const priceOverrides = { ...state.priceOverrides };
  if (price === null || !(price > 0)) {
    delete priceOverrides[ingredientId];
  } else {
    priceOverrides[ingredientId] = price;
  }
  state = { ...state, priceOverrides };
  emit();
}

export function clearPriceOverrides() {
  state = { ...state, priceOverrides: {} };
  emit();
}

export function setRecipeIngredients(recipeId: string, items: RecipeIngredient[]) {
  if (!validRecipeIngredients(recipeId, items)) return false;
  state = { ...state, recipeEdits: { ...state.recipeEdits, [recipeId]: items.map((item) => ({ ...item })) } };
  emit();
  return true;
}

export function resetRecipeIngredients(recipeId: string) {
  const recipeEdits = { ...state.recipeEdits };
  delete recipeEdits[recipeId];
  state = { ...state, recipeEdits };
  emit();
}

/**
 * Pull fresh prices from the PSA OpenSTAT feed. Updates every cost
 * display in place — the current plan's structure is untouched (users
 * keep their swaps); regenerating re-plans against the new prices.
 */
export async function updatePricesOnline(): Promise<boolean> {
  // no lockout guard on purpose: the background auto-update fires on every
  // launch until a feed lands — if it wedged the flag (a hung fetch on a
  // flaky network), the manual button would be dead for the whole session.
  // Concurrent runs are harmless: they fetch the same data, last write wins.
  state = { ...state, priceUpdating: true, priceUpdateError: null };
  emit();
  try {
    const result = await fetchLatestPrices();
    if (!result.ok) {
      state = { ...state, priceUpdating: false, priceUpdateError: result.error ?? 'feed unreachable' };
      emit();
      return false;
    }
    state = {
      ...state,
      priceUpdating: false,
      priceUpdateError: null,
      priceFeed: {
        updatedAt: new Date().toISOString(),
        period: result.period,
        prices: result.prices,
        ranges: result.ranges,
        sources: result.sources,
      },
    };
    emit();
    return true;
  } catch (e) {
    state = {
      ...state,
      priceUpdating: false,
      priceUpdateError: e instanceof Error ? e.message : 'network error',
    };
    emit();
    return false;
  }
}

export function clearPriceFeed() {
  state = { ...state, priceFeed: null };
  emit();
}

/**
 * Resolved price layer for every cost calculation: PSA feed prices
 * replace reference prices, manual user corrections sit on top.
 */
export function effectiveOverrides(s: AppState = state): PriceOverrides {
  return { ...(s.priceFeed?.prices ?? {}), ...s.priceOverrides };
}

export function effectiveRanges(s: AppState = state): PriceRanges {
  const ranges = { ...(s.priceFeed?.ranges ?? {}) };
  for (const [id, price] of Object.entries(s.priceOverrides)) ranges[id] = { min: price, max: price };
  return ranges;
}

/** auto-update cadence — the PSA publishes monthly; weekly checks are plenty */
const FEED_STALE_MS = 7 * 24 * 3600 * 1000;

/** silent background refresh on app start, at most weekly, failures swallowed */
export function maybeAutoUpdatePrices() {
  if (state.priceUpdating) return;
  const last = state.priceFeed?.updatedAt;
  if (last && Date.now() - new Date(last).getTime() < FEED_STALE_MS) return;
  updatePricesOnline().catch(() => {});
}

export function resetAll() {
  state = { ...state, onboarded: false, plan: null, checked: {}, prefs: DEFAULT_PREFS, recipeEdits: {} };
  emit();
}

/** store-adjusted cost function for plan generation — includes feed + user price overrides */
export function realCostFn(storeId: string): CostFn {
  const store = storesById[storeId] ?? storesById.puregold;
  const overrides = effectiveOverrides();
  const ranges = effectiveRanges();
  return {
    recipeCost: (r, hh) => recipeCostAt(recipeWithEdits(r, state.recipeEdits ?? {}), hh, store, overrides, ranges),
    riceCostPerMeal: (hh) => riceCostPerMealAt(hh, store, overrides, ranges),
  };
}
