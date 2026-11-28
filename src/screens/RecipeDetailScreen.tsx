/** Recipe detail — ingredients scaled to the household, steps, cost, macros. */
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typeScale } from '@/components/theme';
import { Card, Chip } from '@/components/ui';
import { ingredient } from '@/data/ingredients';
import { RECIPE_LOOKUP } from '@/data/lookup';
import { householdScale, peso, recipeCostAt } from '@/engine/grocery';
import { storesById } from '@/data/stores';
import { effectiveOverrides, useAppState } from '@/state/store';

export default function RecipeDetailScreen({ id }: { id: string }) {
  const state = useAppState();
  const recipe = RECIPE_LOOKUP.get(id);
  if (!recipe) {
    return (
      <View style={styles.center}>
        <Text style={typeScale.body}>Recipe not found.</Text>
      </View>
    );
  }

  const store = storesById[state.storeId];
  const hh = state.prefs.householdSize;
  const scale = householdScale(recipe, hh);
  const cost = recipeCostAt(recipe, hh, store, effectiveOverrides(state));
  const perServing = cost / Math.max(hh, 1);
  const n = recipe.nutrition;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={{ padding: spacing(4), paddingBottom: spacing(10) }}>
      <Text style={typeScale.h1}>{recipe.name}</Text>
      <Text style={[typeScale.body, { color: colors.inkSoft, marginTop: spacing(1) }]}>{recipe.blurb}</Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing(3) }}>
        <Chip label={`${recipe.prepMin + recipe.cookMin} min total`} />
        <Chip label={recipe.protein} />
        {recipe.bigBatch ? <Chip label="better next day" active /> : null}
        {recipe.allergens.length ? <Chip label={`contains: ${recipe.allergens.join(', ')}`} /> : null}
      </View>

      <Card style={{ marginTop: spacing(4) }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          <View style={{ alignItems: 'center' }}>
            <Text style={typeScale.price}>{peso(cost)}</Text>
            <Text style={typeScale.small}>batch cost</Text>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Text style={typeScale.price}>{peso(perServing)}</Text>
            <Text style={typeScale.small}>per serving</Text>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Text style={typeScale.price}>{n.kcal}</Text>
            <Text style={typeScale.small}>kcal/serving</Text>
          </View>
        </View>
        <View style={styles.macroRow}>
          <Text style={typeScale.small}>
            protein {n.protein}g · carbs {n.carbs}g · fat {n.fat}g per serving
          </Text>
        </View>
      </Card>

      <Text style={[typeScale.h2, { marginTop: spacing(5), marginBottom: spacing(2) }]}>
        Ingredients <Text style={[typeScale.small, { fontWeight: '400' }]}>(for {hh})</Text>
      </Text>
      <Card style={{ paddingVertical: spacing(1) }}>
        {recipe.ingredients.map((ri) => {
          const ing = ingredient(ri.id);
          const qty = ri.qty * scale;
          return (
            <View key={ri.id} style={styles.ingRow}>
              <View style={{ flex: 1 }}>
                <Text style={typeScale.body}>{ing.name}</Text>
                {ri.note ? <Text style={typeScale.small}>{ri.note}</Text> : null}
              </View>
              <Text style={[typeScale.small, { fontWeight: '700', color: colors.ink }]}>
                {formatIngQty(qty, ing.unit)}
              </Text>
            </View>
          );
        })}
      </Card>

      <Text style={[typeScale.h2, { marginTop: spacing(5), marginBottom: spacing(2) }]}>Steps</Text>
      <Card>
        {recipe.steps.map((s, i) => (
          <View key={i} style={{ flexDirection: 'row', marginBottom: spacing(3) }}>
            <View style={styles.stepNum}>
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>{i + 1}</Text>
            </View>
            <Text style={[typeScale.body, { flex: 1 }]}>{s}</Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

function formatIngQty(qty: number, unit: string): string {
  const round = (x: number) => (Math.abs(x - Math.round(x)) < 0.05 ? String(Math.round(x)) : x.toFixed(1));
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

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  macroRow: { marginTop: spacing(3), alignItems: 'center' },
  ingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing(2),
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  stepNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing(3),
    marginTop: 1,
  },
});
