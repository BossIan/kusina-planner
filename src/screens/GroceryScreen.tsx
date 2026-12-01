/**
 * Grocery list — the Kusina Planner signature feature.
 * Combined quantities across the whole week, costed per line at the
 * user's store, grouped by category, with a running total against the
 * budget and a live price comparison across all six stores.
 */
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typeScale } from '@/components/theme';
import { Card } from '@/components/ui';
import IngredientIcon from '@/components/ingredient-icon';
import { ingredient } from '@/data/ingredients';
import { buildGroceryList, peso } from '@/engine/grocery';
import { effectiveOverrides, effectiveRanges, toggleChecked, useAppState } from '@/state/store';

const CATEGORY_ORDER = ['produce', 'meat', 'seafood', 'dairy-eggs', 'bread', 'can', 'pantry', 'condiments'];
const CATEGORY_LABELS: Record<string, string> = {
  produce: 'Gulay & produce',
  meat: 'Meat',
  seafood: 'Seafood',
  'dairy-eggs': 'Dairy & eggs',
  bread: 'Bread',
  can: 'Canned goods',
  pantry: 'Pantry staples',
  condiments: 'Condiments & sauces',
};

export default function GroceryScreen() {
  const state = useAppState();
  const list = state.plan ? buildGroceryList(state.plan, state.prefs, state.storeId, effectiveOverrides(state), effectiveRanges(state), state.recipeEdits ?? {}) : null;
  if (!list) return null;

  const budget = state.prefs.weeklyBudget;
  const remaining = budget - list.total;
  const pct = Math.min(100, Math.round((list.total / budget) * 100));

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={{ padding: spacing(4), paddingBottom: spacing(12) }}>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={typeScale.h2}>{peso(list.total)}</Text>
          <Text style={typeScale.small}>
            {pct}% of {peso(budget)}
          </Text>
        </View>
        <Text style={typeScale.small}>Upper-end shopping estimate · each line uses its maximum price</Text>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, { width: `${pct}%` }, remaining < 0 && { backgroundColor: colors.danger }]} />
        </View>
        <Text style={[typeScale.small, { marginTop: spacing(1), color: remaining < 0 ? colors.danger : colors.brand }]}>
          {remaining >= 0 ? `${peso(remaining)} left in budget` : `${peso(-remaining)} over budget`}
        </Text>
      </Card>

      <Card style={{ marginTop: spacing(3) }}>
        <Text style={[typeScale.h3, { marginBottom: spacing(2) }]}>Same basket, every store</Text>
        {list.storeTotals.map((st, i) => (
          <View key={st.storeId} style={styles.storeRow}>
            <Text style={[typeScale.body, { flex: 1 }, st.storeId === list.storeId && { fontWeight: '800' }]}>
              {st.name}
              {st.storeId === list.storeId ? '  ← yours' : ''}
            </Text>
            {i === 0 ? <Text style={styles.cheapestTag}>cheapest</Text> : null}
            <Text style={typeScale.price}>{peso(st.total)}</Text>
          </View>
        ))}
        <Text style={[typeScale.small, { marginTop: spacing(2) }]}>
          Category-level comparison — palengke wins on produce, supermarkets win on packaged goods.
        </Text>
      </Card>

      {CATEGORY_ORDER.filter((c) => list.byCategory[c]?.length).map((cat) => (
        <View key={cat} style={{ marginTop: spacing(4) }}>
          <Text style={[typeScale.h3, { marginBottom: spacing(1) }]}>{CATEGORY_LABELS[cat] ?? cat}</Text>
          <Card style={{ paddingVertical: spacing(1) }}>
            {list.byCategory[cat].map((line) => {
              const checked = !!state.checked[line.ingredientId];
              return (
                <Pressable
                  key={line.ingredientId}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  testID={`grocery-${line.ingredientId}`}
                  onPress={() => toggleChecked(line.ingredientId)}
                  style={styles.lineRow}
                >
                  <View style={[styles.checkbox, checked && styles.checkboxOn]}>
                    {checked ? <Text style={styles.checkTick}>✓</Text> : null}
                  </View>
                  <IngredientIcon ing={ingredient(line.ingredientId)} />
                  <View style={{ flex: 1 }}>
                    <Text style={[typeScale.body, checked && styles.checkedText]}>{line.name}</Text>
                    {line.packNote ? <Text style={typeScale.small}>{line.packNote}</Text> : null}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[typeScale.small, { fontWeight: '700', color: colors.ink }]}>{line.qtyLabel}</Text>
                    <Text style={typeScale.price}>{peso(line.cost)}</Text>
                    <Text style={typeScale.small}>{peso(line.costMin)}–{peso(line.cost)}</Text>
                  </View>
                </Pressable>
              );
            })}
          </Card>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  barTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.line,
    marginTop: spacing(2),
    overflow: 'hidden',
  },
  barFill: { height: 8, borderRadius: 4, backgroundColor: colors.brand },
  storeRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing(1.5) },
  cheapestTag: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.brand,
    backgroundColor: colors.brandSoft,
    paddingHorizontal: spacing(2),
    paddingVertical: 2,
    borderRadius: 8,
    marginRight: spacing(2),
    overflow: 'hidden',
  },
  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing(2.5),
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.line,
    marginRight: spacing(3),
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: colors.brand, borderColor: colors.brand },
  checkTick: { color: '#fff', fontSize: 13, fontWeight: '800' },
  checkedText: { textDecorationLine: 'line-through', color: colors.inkSoft },
});
