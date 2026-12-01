/** Cookbook — browse the whole recipe set, filter by meal, costed at your store. */
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { colors, spacing, typeScale } from '@/components/theme';
import { Card, Chip } from '@/components/ui';
import RecipeIcon from '@/components/recipe-icon';
import { RECIPES, type MealType } from '@/data/recipes';
import { recipeWithEdits } from '@/engine/recipe-ingredients';
import { peso, recipeCostAt } from '@/engine/grocery';
import { storesById } from '@/data/stores';
import { effectiveOverrides, effectiveRanges, useAppState } from '@/state/store';

const FILTERS: { key: MealType | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
];

export default function CookbookScreen() {
  const state = useAppState();
  const [filter, setFilter] = useState<MealType | 'all'>('all');
  const store = storesById[state.storeId];
  const overrides = effectiveOverrides(state);

  const shown = RECIPES.filter((r) => filter === 'all' || r.mealTypes.includes(filter));

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={{ padding: spacing(4), paddingBottom: spacing(12) }}>
      <Text style={[typeScale.small, { marginBottom: spacing(3) }]}>
        {RECIPES.length} Filipino recipes, costed at {store.shortName} prices
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing(2) }}>
        {FILTERS.map((f) => (
          <Chip key={f.key} label={f.label} active={filter === f.key} onPress={() => setFilter(f.key)} />
        ))}
      </View>
      {shown.map((r) => {
        const cost = recipeCostAt(recipeWithEdits(r, state.recipeEdits ?? {}), state.prefs.householdSize, store, overrides, effectiveRanges(state));
        return (
          <Link key={r.id} href={`/recipe/${r.id}`} asChild>
            <Pressable>
              <Card style={{ marginBottom: spacing(3) }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <RecipeIcon recipe={r} />
                  <View style={{ flex: 1 }}>
                    <Text style={typeScale.h3}>{r.name}</Text>
                    <Text style={[typeScale.small, { marginTop: 2 }]} numberOfLines={2}>
                      {r.blurb}
                    </Text>
                    <Text style={[typeScale.small, { marginTop: spacing(1) }]}>
                      {r.mealTypes.join(' · ')} · {r.prepMin + r.cookMin} min
                    </Text>
                  </View>
                  <Text style={[typeScale.price, { marginLeft: spacing(3) }]}>{peso(cost)}</Text>
                </View>
              </Card>
            </Pressable>
          </Link>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
});
