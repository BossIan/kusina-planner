/** Recipe detail — ingredients scaled to the household, steps, cost, macros. */
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, spacing, typeScale } from '@/components/theme';
import { Button, Card, Chip } from '@/components/ui';
import IngredientIcon from '@/components/ingredient-icon';
import RecipeIcon from '@/components/recipe-icon';
import { INGREDIENTS, ingredient } from '@/data/ingredients';
import { RECIPE_LOOKUP } from '@/data/lookup';
import type { RecipeIngredient } from '@/data/recipes';
import { householdScale, peso, priceRangeAt, recipeCostAt } from '@/engine/grocery';
import { recipeWithEdits } from '@/engine/recipe-ingredients';
import { storesById } from '@/data/stores';
import { effectiveOverrides, effectiveRanges, resetRecipeIngredients, setRecipeIngredients, useAppState } from '@/state/store';

export default function RecipeDetailScreen({ id }: { id: string }) {
  const state = useAppState();
  const original = RECIPE_LOOKUP.get(id);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<RecipeIngredient[]>([]);
  const [qtyTexts, setQtyTexts] = useState<Record<string, string>>({});
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  if (!original) {
    return (
      <View style={styles.center}>
        <Text style={typeScale.body}>Recipe not found.</Text>
      </View>
    );
  }

  const recipe = recipeWithEdits(original, state.recipeEdits ?? {});
  const store = storesById[state.storeId];
  const hh = state.prefs.householdSize;
  const scale = householdScale(recipe, hh);
  const overrides = effectiveOverrides(state);
  const ranges = effectiveRanges(state);
  const cost = recipeCostAt(recipe, hh, store, overrides, ranges);
  const perServing = cost / Math.max(hh, 1);
  const n = recipe.nutrition;
  const shownIngredients = editing ? draft : recipe.ingredients;
  const matches = query.trim().length
    ? INGREDIENTS.filter((ing) => ing.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      !draft.some((item) => item.id === ing.id)).slice(0, 8)
    : [];

  return (
    <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing(4), paddingBottom: spacing(10) }}>
      <View style={styles.recipeHeader}>
        <RecipeIcon recipe={recipe} size="large" />
        <Text style={[typeScale.h1, { flex: 1 }]}>{recipe.name}</Text>
      </View>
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
            <Text style={typeScale.small}>batch upper estimate</Text>
          </View>
          <View style={{ alignItems: 'center' }}>
            <Text style={typeScale.price}>{peso(perServing)}</Text>
            <Text style={typeScale.small}>per serving (upper)</Text>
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

      <View style={styles.headingRow}>
        <Text style={typeScale.h2}>Ingredients <Text style={typeScale.small}>(for {hh})</Text></Text>
        {!editing ? <Button small kind="ghost" label="Edit" testID="edit-ingredients" onPress={() => {
          setDraft(recipe.ingredients.map((item) => ({ ...item })));
          setQtyTexts({});
          setError('');
          setEditing(true);
        }} /> : null}
      </View>
      <Text style={[typeScale.small, { marginBottom: spacing(2) }]}>
        Per-unit prices vary by location. Total uses the high end. Regional PSA ranges where available; other ranges are estimated +/-10% around the reference.
      </Text>
      {state.recipeEdits?.[id] ? (
        <Text style={[typeScale.small, { color: colors.warn, marginBottom: spacing(2) }]}>
          Custom ingredients: steps, allergens and nutrition still describe the original recipe.
        </Text>
      ) : null}
      <Card style={{ paddingVertical: spacing(1) }}>
        {shownIngredients.map((ri, index) => {
          const ing = ingredient(ri.id);
          const qty = ri.qty * scale;
          const range = priceRangeAt(ing, store, overrides, ranges);
          return (
            <View key={ri.id} style={styles.ingRow}>
              <IngredientIcon ing={ing} />
              <View style={{ flex: 1, paddingRight: spacing(1) }}>
                <Text style={typeScale.body}>{ing.name}</Text>
                {ri.note ? <Text style={typeScale.small}>{ri.note}</Text> : null}
                <Text style={typeScale.small}>{peso(range.min)}–{peso(range.max)} / {ing.unit}</Text>
              </View>
              {editing ? (
                <View style={styles.editControls}>
                  <TextInput
                    style={styles.qtyInput}
                    value={qtyTexts[ri.id] ?? String(ri.qty)}
                    onChangeText={(text) => setQtyTexts((prev) => ({ ...prev, [ri.id]: text }))}
                    keyboardType="decimal-pad"
                    selectTextOnFocus
                    accessibilityLabel={`${ing.name} quantity in ${ing.unit} for ${original.servings} servings`}
                    testID={`ingredient-qty-${ing.id}`}
                  />
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${ing.name}`}
                    onPress={() => setDraft((prev) => prev.filter((_, i) => i !== index))} style={styles.remove}>
                    <Text style={{ color: colors.danger }}>Remove</Text>
                  </Pressable>
                </View>
              ) : <Text style={[typeScale.small, { fontWeight: '700', color: colors.ink }]}>{formatIngQty(qty, ing.unit)}</Text>}
            </View>
          );
        })}
      </Card>
      {editing ? (
        <View style={{ marginTop: spacing(3) }}>
          <Text style={typeScale.small}>Quantities are for {original.servings} servings; your household is scaled automatically.</Text>
          <Text style={typeScale.small}>Steps, allergens and nutrition describe the original recipe and do not update when ingredients change.</Text>
          <TextInput style={styles.search} placeholder="Search an ingredient to add"
            placeholderTextColor={colors.inkSoft} value={query} onChangeText={setQuery}
            accessibilityLabel="Search ingredients to add" testID="add-ingredient-search" />
          {matches.map((ing) => (
            <Pressable key={ing.id} style={styles.match} accessibilityRole="button"
              accessibilityLabel={`Add ${ing.name}`} onPress={() => {
                setDraft((prev) => [...prev, { id: ing.id, qty: 1 }]);
                setQuery('');
              }}>
              <IngredientIcon ing={ing} /><Text style={typeScale.body}>{ing.name} · {ing.unit}</Text>
            </Pressable>
          ))}
          {error ? <Text style={{ color: colors.danger }} accessibilityRole="alert">{error}</Text> : null}
          <View style={styles.actions}>
            <Button small label="Save changes" testID="save-ingredients" onPress={() => {
              const updated = draft.map((item) => ({
                ...item, qty: qtyTexts[item.id] === undefined ? item.qty : Number(qtyTexts[item.id]),
              }));
              if (!setRecipeIngredients(id, updated)) {
                setError('Keep at least one ingredient; quantities must be greater than zero.');
              } else { setEditing(false); setError(''); }
            }} />
            <Button small kind="ghost" label="Cancel" onPress={() => setEditing(false)} />
            <Button small kind="danger" label="Reset to default" testID="reset-ingredients" onPress={() => {
              resetRecipeIngredients(id); setEditing(false); setError('');
            }} />
          </View>
        </View>
      ) : state.recipeEdits?.[id] ? (
        <View style={{ marginTop: spacing(2) }}>
          <Button small kind="ghost" label="Reset ingredients to default" testID="reset-ingredients" onPress={() => resetRecipeIngredients(id)} />
        </View>
      ) : null}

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
  recipeHeader: { flexDirection: 'row', alignItems: 'center' },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing(5), marginBottom: spacing(2) },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(2), marginTop: spacing(3) },
  editControls: { alignItems: 'flex-end' },
  qtyInput: { borderWidth: 1, borderColor: colors.brand, borderRadius: 8, minWidth: 60, padding: spacing(2), color: colors.ink, textAlign: 'center' },
  remove: { paddingVertical: spacing(2) },
  search: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, backgroundColor: colors.card, padding: spacing(3), marginTop: spacing(2), color: colors.ink },
  match: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing(2), borderBottomWidth: 1, borderBottomColor: colors.line },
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
