/** Settings — store, budget, household, dietary filters, regenerate/reset. */
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { colors, spacing, typeScale } from '@/components/theme';
import { Button, Card, Chip, Stepper, Toggle } from '@/components/ui';
import { STORE_ORDER, storesById } from '@/data/stores';
import { peso } from '@/engine/grocery';
import { ALLERGEN_CHOICES } from '@/engine/plan';
import { regeneratePlan, resetAll, setStore, updatePrefs, useAppState } from '@/state/store';

export default function SettingsScreen() {
  const state = useAppState();
  const prefs = state.prefs;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={{ padding: spacing(4), paddingBottom: spacing(12) }}>
      <Text style={[typeScale.h2, { marginBottom: spacing(3) }]}>Store</Text>
      {STORE_ORDER.map((id) => {
        const s = storesById[id];
        const active = state.storeId === id;
        return (
          <Pressable key={id} accessibilityRole="button" onPress={() => setStore(id)}>
            <Card style={[styles.storeCard, active && styles.storeCardActive]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={typeScale.body}>{s.name}</Text>
                {active ? <Text style={{ color: colors.brand, fontWeight: '800' }}>✓</Text> : null}
              </View>
            </Card>
          </Pressable>
        );
      })}

      <Text style={[typeScale.h2, { marginTop: spacing(5), marginBottom: spacing(2) }]}>Budget & household</Text>
      <Card>
        <Text style={typeScale.small}>Weekly budget</Text>
        <Stepper
          value={prefs.weeklyBudget}
          onChange={(n) => updatePrefs({ weeklyBudget: n })}
          step={250}
          min={1000}
          max={8000}
          format={(n) => peso(n)}
        />
        <Text style={[typeScale.small, { marginTop: spacing(3) }]}>Household size</Text>
        <Stepper
          value={prefs.householdSize}
          onChange={(n) => updatePrefs({ householdSize: n })}
          step={1}
          min={1}
          max={10}
          format={(n) => `${n}`}
        />
      </Card>

      <Text style={[typeScale.h2, { marginTop: spacing(5), marginBottom: spacing(2) }]}>Diet</Text>
      <Card>
        <Toggle
          label="No pork"
          value={prefs.diets.noPork}
          onChange={(b) => updatePrefs({ diets: { ...prefs.diets, noPork: b } })}
        />
        <Toggle
          label="No beef"
          value={prefs.diets.noBeef}
          onChange={(b) => updatePrefs({ diets: { ...prefs.diets, noBeef: b } })}
        />
        <Toggle
          label="Vegetarian household"
          hint="No meat, fish or seafood dishes — patis seasoning stays; use seafood filter to also drop bagoong"
          value={prefs.diets.vegetarian}
          onChange={(b) => updatePrefs({ diets: { ...prefs.diets, vegetarian: b } })}
        />
        <Toggle
          label="Big-batch leftovers"
          hint="Dinner ulam reappears as next day's lunch"
          value={prefs.leftovers}
          onChange={(b) => updatePrefs({ leftovers: b })}
        />
        <Text style={[typeScale.small, { marginTop: spacing(2), marginBottom: spacing(1) }]}>Allergies</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {ALLERGEN_CHOICES.map(({ value, label }) => (
            <Chip
              key={value}
              label={label}
              active={prefs.allergens.includes(value)}
              onPress={() =>
                updatePrefs({
                  allergens: prefs.allergens.includes(value)
                    ? prefs.allergens.filter((x) => x !== value)
                    : [...prefs.allergens, value],
                })
              }
            />
          ))}
        </View>
        {state.planError ? (
          <Text style={[typeScale.small, { color: colors.danger, marginTop: spacing(2) }]} testID="plan-error">
            {state.planError} — your last change was not applied. Loosen one filter and the plan rebuilds.
          </Text>
        ) : null}
      </Card>

      <Text style={[typeScale.h2, { marginTop: spacing(5), marginBottom: spacing(2) }]}>Prices</Text>
      <Link href="/prices" asChild>
        <Pressable accessibilityRole="button" testID="open-prices">
          <Card style={{ paddingVertical: spacing(3) }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={typeScale.body}>Update prices</Text>
                <Text style={typeScale.small}>
                  {state.priceFeed
                    ? `PSA data · ${state.priceFeed.period} · ${Object.keys(state.priceFeed.prices).length} prices live`
                    : 'Pull official PSA prices online, or correct by hand'}
                </Text>
              </View>
              <Text style={{ color: colors.inkSoft, fontSize: 16 }}>›</Text>
            </View>
          </Card>
        </Pressable>
      </Link>

      <View style={{ marginTop: spacing(5) }}>
        <Button label="Regenerate this week" onPress={regeneratePlan} testID="settings-regenerate" />
        <View style={{ marginTop: spacing(3) }}>
          <Button label="Start over (reset everything)" kind="danger" onPress={resetAll} testID="reset-all" />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  storeCard: { marginBottom: spacing(2), paddingVertical: spacing(3) },
  storeCardActive: { borderColor: colors.brand, borderWidth: 2 },
});
