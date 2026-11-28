# neateat PH

A Filipino localization of the neateat meal-planning concept: pick your store,
set a weekly budget, get a 7-day meal plan with a costed grocery list — built
around how the Philippines actually eats and shops.

## What makes it Filipino

- **Rice + ulam structure** — every lunch and dinner assumes rice, costed as a
  staple (~0.08 kg raw per person per rice meal). Silog breakfasts count as
  rice meals.
- **The palengke is a store** — alongside Puregold, SM, Robinsons, Landers and
  S&R. Per-store per-category price multipliers make the comparison real:
  wet markets win on produce/meat/fish, warehouse clubs win on packaged bulk.
- **59 real recipes** — silog breakfasts, adobo, sinigang, tinola, menudo,
  ginisang munggo, pancit, kare-kare… with honest quantities in base units
  so costs are computed, never hardcoded. Quantities scale to household size.
- **Leftover honesty** — big-batch ulam (adobo et al.) cooked tonight and
  eaten tomorrow lunch is the real household pattern. The model prices it
  correctly: the dinner batch is doubled, the lunch costs zero extra. No
  free-lunch accounting fiction.
- **Peso reality** — tight budgets produce repetitive weeks heavy on munggo,
  talong and sardines, because that is what tight weeks honestly look like.
  The budget hint in onboarding sets expectations per household size.

## Architecture

```
src/
  data/        stores, ingredient price list (2026 reference pesos), recipes
  engine/      plan.ts (generation, budget rebalance, variety upgrade),
               grocery.ts (aggregation, store pricing), plan.test.ts
  state/       store.ts — useSyncExternalStore + AsyncStorage persistence
  screens/     screen bodies (Onboarding, Week, Grocery, Cookbook, Settings, RecipeDetail)
  app/         expo-router routes only
```

### The planner

`generatePlan` is a pure deterministic function of `(prefs, costFn, seed)`:

1. draft 7 days with protein variety and leftover chaining
2. **rebalance down** — while over budget, simulate swapping the most
   expensive cook for cheap fillers (munggo, sardinas, talong…) and keep
   whatever strictly lowers the bill; big-batch fillers score double value
   because they cover two meals
3. **upgrade back up** — while headroom remains, swap repeated fillers into
   unused variety dishes; the budget is a target, not just a ceiling
4. multi-candidate: 4 seeds, keep the best variety score among budget-fit plans

## Verify

```bash
npx jest            # 35 engine tests — dataset integrity, pricing, budget, leftovers
npx tsc --noEmit    # typecheck
npx expo lint       # lint
npx expo start --web  # run it
```

## Prices — online updates

Settings → Update prices pulls the latest monthly average retail prices
straight from the **Philippine Statistics Authority OpenSTAT API** (public,
no key, official government data). ~39 fresh-ingredient prices — rice,
gulay, pork, beef, chicken, eggs, fish, shrimp, squid — replace the bundled
reference values, and every cost in the app recomputes. The app also checks
silently in the background at most once a week. Layering:

1. bundled reference prices — offline fallback
2. PSA feed prices — replace reference where covered
3. manual corrections — edit any price by hand; always win

Packaged/branded goods (spam, corned beef, tomato sauce…) are not tracked
by PSA and keep reference prices.

## Honest limitations

- PSA prices are national monthly averages published with a lag — a real
  baseline, not today's shelf tag at a specific store. The store
  multipliers are stylized, not audited.
- Vegetarian = no meat/fish/seafood dishes. Seasoning granularity: bagoong
  alamang counts as shellfish (it's shrimp paste in quantity) and the
  shellfish/seafood filters catch it — but patis (fish sauce) as a
  background seasoning is deliberately never tagged, because it seasons
  half of Filipino cooking and counting it would gut the dataset. Strict
  vegetarians and severe fish allergies: treat patis-seasoned vegetable
  dishes as unflagged.
- Allergen filters: seafood (umbrella for fish + shellfish), fish,
  shellfish, peanut, egg, dairy, soy, gluten, coconut. Sesame and tree
  nuts are absent because nothing in the dataset contains them.
- Recipe import, fridge scan and macro targeting (neateat US features) are
  not implemented — this is the core loop localized, not feature parity.
