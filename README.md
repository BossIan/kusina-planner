# Kusina Planner

A Filipino weekly meal-planning and grocery-budgeting app built with **Expo, React Native, TypeScript, and Expo Router**.

Choose where you shop, set a weekly food budget, and get a realistic seven-day Filipino meal plan with a costed grocery list before you leave the house.

## Highlights

- **7-day meal planner** built around the real rice + ulam structure of Filipino meals.
- **59 Filipino recipes** including silog breakfasts, adobo, sinigang, tinola, pancit, kare-kare, kaldereta, and budget vegetable dishes.
- **89-ingredient price model** with quantities, package notes, category-level store multipliers, and costed substitutions.
- **Live government price data** from the Philippine Statistics Authority OpenSTAT API, with CPI adjustment for branded goods where retail price feeds do not exist.
- **Honest price ranges** for location differences; recipe, grocery, and weekly totals consistently use the upper estimate.
- **Editable recipe ingredients** with persistent custom quantities, additions, removals, and one-tap reset to defaults.
- **Store comparison** across Puregold, SM, Robinsons, Landers, S&R, and the palengke.
- **Leftover-aware budgeting** — big-batch dinners that become tomorrow’s lunch are costed as double batches rather than pretending leftovers are free.
- **Custom food iconography** with scalable vector illustrations for Filipino produce that has no accurate emoji equivalent.
- **Fully typed deterministic planning engine** with regression coverage for pricing, budget pressure, leftovers, price feeds, edits, and icons.

## Screenshots

| Weekly plan | Grocery list | Recipe detail |
| --- | --- | --- |
| ![Weekly meal plan](docs/screenshots/01-week.png) | ![Costed grocery list](docs/screenshots/02-grocery.png) | ![Editable recipe ingredients](docs/screenshots/03-recipe.png) |

## Tech stack

- Expo SDK 58 / React Native 0.88 / React 19
- TypeScript
- Expo Router
- React Native SVG
- AsyncStorage persistence
- Jest + jest-expo
- EAS Build and EAS Update

## Architecture

```text
src/
  app/          Expo Router routes only
  components/   shared UI, recipe icons, produce vector artwork
  data/         stores, ingredients, recipes, lookup indexes
  engine/       deterministic planner, pricing, grocery aggregation, online price feed
  screens/      Onboarding, Week, Grocery, Cookbook, Settings, Recipe Detail
  state/        useSyncExternalStore app state + AsyncStorage persistence
```

The planning engine is a pure deterministic function of `(preferences, cost function, seed)`:

1. Draft seven days with protein variety and leftover chaining.
2. Rebalance downward while over budget by testing cheaper eligible substitutions.
3. Upgrade repeated filler meals back into more varied dishes when budget headroom remains.
4. Compare multiple deterministic seeds and keep the best variety score among budget-fit plans.

## Pricing model

The app layers price data in a deliberate order:

1. **Manual corrections** entered by the user.
2. **PSA OpenSTAT retail observations** for fresh food, including regional ranges where published.
3. **CPI-adjusted reference prices** for packaged/branded goods that no public retail API tracks.
4. **Bundled reference prices** as the offline baseline.

Where regional observations are unavailable, displayed ranges are explicitly labeled as estimated. Totals use the maximum end of the range so the grocery estimate is conservative rather than falsely precise.

## Run locally

```bash
npm install
npx expo start
```

Useful checks:

```bash
npm test            # unit and regression tests
npx tsc --noEmit    # typecheck
npx expo lint       # lint
npx expo start --web
```

## Android release

```bash
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform android --profile production
```

The Expo/EAS backend project still uses the original immutable slug `neateat-ph`; the public app, package, and repository identity are **Kusina Planner**.

Google Play assets and the listing draft are in [`docs/play-store`](docs/play-store/listing.md), with the privacy policy at [`docs/privacy-policy.md`](docs/privacy-policy.md).

## Honest limitations

- PSA prices are official monthly averages published with a lag. They are a strong baseline, not today’s exact shelf tag.
- CPI adjustment measures category inflation; it cannot track individual brands or promotions.
- Store multipliers are a practical comparison model, not a continuously audited price scrape.
- Vegetarian filtering means no meat/fish/seafood dishes. Patis as a background seasoning is deliberately not tagged because it seasons much of Filipino cooking; strict vegetarians and severe fish allergies should treat patis-seasoned vegetable dishes as unflagged.
- Editing ingredients updates quantities and costs, but recipe steps, allergen labels, and nutrition estimates still describe the original recipe.

## License

MIT — see [LICENSE](LICENSE).
