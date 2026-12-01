/**
 * Week grid — 7 days × 3 meals. Each meal shows the recipe, its
 * household cost at the chosen store, and a swap button. Leftover
 * lunches are labeled as such (they cost zero extra).
 */
import React from 'react';
import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { Link } from 'expo-router';
import { colors, spacing, typeScale } from '@/components/theme';
import { Button, Card } from '@/components/ui';
import RecipeIcon from '@/components/recipe-icon';
import { RECIPE_LOOKUP } from '@/data/lookup';
import { recipeWithEdits } from '@/engine/recipe-ingredients';
import { buildGroceryList, peso, recipeCostAt } from '@/engine/grocery';
import { hasLeftoverDependent, type MealType } from '@/engine/plan';
import { effectiveOverrides, effectiveRanges, regeneratePlan, swapSlot, useAppState } from '@/state/store';
import { storesById } from '@/data/stores';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function WeekScreen() {
  const state = useAppState();
  const overrides = effectiveOverrides(state);
  const ranges = effectiveRanges(state);
  // the displayed week total is the actual grocery bill — one number,
  // one source of truth, no centavo drift between screens
  const weekCost = state.plan ? buildGroceryList(state.plan, state.prefs, state.storeId, overrides, ranges, state.recipeEdits ?? {}).total : 0;
  const overBudget = weekCost > state.prefs.weeklyBudget;
  const store = storesById[state.storeId];
  if (!state.plan) return null;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={{ padding: spacing(4), paddingBottom: spacing(12) }}>
      <Card style={styles.summary}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={typeScale.small}>Upper-end week estimate at {store.shortName}</Text>
            <Text style={[typeScale.h1, { color: overBudget ? colors.danger : colors.peso }]}>{peso(weekCost)}</Text>
            <Text style={typeScale.small}>
              budget {peso(state.prefs.weeklyBudget)} · {state.prefs.householdSize}{' '}
              {state.prefs.householdSize === 1 ? 'person' : 'people'}
            </Text>
          </View>
          <Button small label="New week" kind="ghost" onPress={regeneratePlan} testID="regenerate" />
        </View>
        {overBudget ? (
          <Text style={[typeScale.small, { color: colors.danger, marginTop: spacing(2) }]}>
            Over budget — swap expensive meals or raise the budget in Settings.
          </Text>
        ) : null}
      </Card>

      {state.plan.days.map((d) => (
        <Card key={d.day} style={{ marginTop: spacing(3) }}>
          <Text style={[typeScale.h3, { marginBottom: spacing(2) }]}>{DAY_NAMES[d.day]}</Text>
          {(['breakfast', 'lunch', 'dinner'] as MealType[]).map((slot) => {
            const meal = d[slot];
            const original = RECIPE_LOOKUP.get(meal.recipeId);
            if (!original) return null;
            const recipe = recipeWithEdits(original, state.recipeEdits ?? {});
            // a dinner whose leftovers ARE tomorrow's lunch is cooked as a
            // double batch — the grocery bill charges it that way, so the row
            // must show the doubled cost or the rows can't reconcile with the
            // week total (found in the full-system review: invisible ~₱80-150
            // per leftover pair made the total look inflated)
            const doubleBatch = slot === 'dinner' && !meal.isLeftover && hasLeftoverDependent(state.plan!, d.day);
            const batchMult = doubleBatch ? 2 : 1;
            const cost = meal.isLeftover ? 0 : recipeCostAt(recipe, state.prefs.householdSize, store, overrides, ranges) * batchMult;
            return (
              <View key={slot} style={styles.mealRow}>
                <Link href={`/recipe/${recipe.id}`} asChild>
                  <Pressable style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Text style={styles.slotLabel}>{slot}</Text>
                      <RecipeIcon recipe={recipe} size="small" />
                      <View style={{ flex: 1 }}>
                        <Text style={typeScale.body}>
                          {recipe.name}
                          {meal.isLeftover ? ' ' : ''}
                          {meal.isLeftover ? <Text style={styles.leftoverTag}>(leftovers)</Text> : null}
                        </Text>
                        <Text style={typeScale.small}>
                          {meal.isLeftover ? 'already cooked' : peso(cost)}
                          {doubleBatch ? ' · double batch, covers 2 meals' : ''}
                          {' · '}
                          {recipe.prepMin + recipe.cookMin} min
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                </Link>
                {!meal.isLeftover ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`swap ${slot}`}
                    testID={`swap-${d.day}-${slot}`}
                    onPress={() => swapSlot(d.day, slot)}
                    style={styles.swapBtn}
                  >
                    <Text style={styles.swapText}>⇄</Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  summary: { padding: spacing(4) },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing(2),
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  slotLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.inkSoft,
    textTransform: 'uppercase',
    width: 62,
  },
  leftoverTag: { color: colors.brand, fontSize: 12, fontWeight: '600' },
  swapBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing(2),
  },
  swapText: { color: colors.brand, fontSize: 16, fontWeight: '700' },
});
