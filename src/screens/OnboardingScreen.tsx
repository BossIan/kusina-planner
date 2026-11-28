/**
 * Onboarding — the neateat 3-step flow, PH edition:
 *   1. pick your store
 *   2. set your weekly budget
 *   3. household size + dietary filters
 * Ends in plan generation and a redirect into the tabs.
 */
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { colors, spacing, typeScale } from '@/components/theme';
import { Button, Card, Chip, Stepper, Toggle } from '@/components/ui';
import { STORE_ORDER, storesById } from '@/data/stores';
import { ALLERGEN_CHOICES, DEFAULT_PREFS, type Prefs } from '@/engine/plan';
import { completeOnboarding, useAppState } from '@/state/store';
import { peso } from '@/engine/grocery';

export default function OnboardingScreen() {
  const [step, setStep] = useState(0);
  const [storeId, setStoreId] = useState('puregold');
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  // impossible filter combos reject plan generation — the store keeps the
  // user in onboarding and reports why through planError
  const planError = useAppState().planError;

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <Text style={typeScale.h1}>neateat PH</Text>
      <Text style={[typeScale.body, { color: colors.inkSoft, marginTop: spacing(1), marginBottom: spacing(5) }]}>
        A week of Filipino meals, costed in pesos at your store — before you ever leave the house.
      </Text>

      <View style={styles.dots}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.dot, i === step && styles.dotActive]} />
        ))}
      </View>

      {step === 0 && (
        <View>
          <Text style={[typeScale.h2, { marginBottom: spacing(3) }]}>Where do you shop?</Text>
          {STORE_ORDER.map((id) => {
            const s = storesById[id];
            const active = storeId === id;
            return (
              <Pressable key={id} accessibilityRole="button" onPress={() => setStoreId(id)}>
                <Card style={[styles.storeCard, active && styles.storeCardActive]}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={typeScale.h3}>{s.name}</Text>
                    {active ? <Text style={styles.checkmark}>✓</Text> : null}
                  </View>
                  <Text style={[typeScale.small, { marginTop: spacing(1) }]}>{s.note}</Text>
                  <Text style={[typeScale.small, { color: colors.brand, marginTop: spacing(1) }]}>{s.strength}</Text>
                </Card>
              </Pressable>
            );
          })}
          <Button label="Continue" onPress={() => setStep(1)} testID="onboarding-next-1" />
        </View>
      )}

      {step === 1 && (
        <View>
          <Text style={[typeScale.h2, { marginBottom: spacing(2) }]}>Weekly food budget?</Text>
          <Text style={[typeScale.small, { marginBottom: spacing(4) }]}>
            This is the total grocery budget for your household&apos;s week — the plan stays inside it.
          </Text>
          <Stepper
            value={prefs.weeklyBudget}
            onChange={(n) => setPrefs({ ...prefs, weeklyBudget: n })}
            step={250}
            min={1000}
            max={8000}
            format={(n) => peso(n)}
          />
          <View style={styles.presetRow}>
            {[2000, 3000, 4000, 5500].map((n) => (
              <Chip
                key={n}
                label={peso(n)}
                active={prefs.weeklyBudget === n}
                onPress={() => setPrefs({ ...prefs, weeklyBudget: n })}
              />
            ))}
          </View>
          <Text style={[typeScale.small, { textAlign: 'center', marginTop: spacing(2) }]}>
            Typical honest range for {prefs.householdSize} {prefs.householdSize === 1 ? 'person' : 'people'}:{' '}
            {peso(700 * prefs.householdSize)}–{peso(1000 * prefs.householdSize)}/week at late-2026 prices. Lower
            works — expect repetition, exactly like real tight weeks.
          </Text>
          <View style={{ marginTop: spacing(4) }}>
            <Text style={typeScale.h3}>Household size</Text>
            <Stepper
              value={prefs.householdSize}
              onChange={(n) => setPrefs({ ...prefs, householdSize: n })}
              step={1}
              min={1}
              max={10}
              format={(n) => `${n} ${n === 1 ? 'person' : 'people'}`}
            />
          </View>
          <View style={{ flexDirection: 'row', marginTop: spacing(5), gap: spacing(3) }}>
            <View style={{ flex: 1 }}>
              <Button label="Back" kind="ghost" onPress={() => setStep(0)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Continue" onPress={() => setStep(2)} testID="onboarding-next-2" />
            </View>
          </View>
        </View>
      )}

      {step === 2 && (
        <View>
          <Text style={[typeScale.h2, { marginBottom: spacing(3) }]}>Any dietary needs?</Text>
          <Toggle
            label="No pork"
            value={prefs.diets.noPork}
            onChange={(b) => setPrefs({ ...prefs, diets: { ...prefs.diets, noPork: b } })}
          />
          <Toggle
            label="No beef"
            value={prefs.diets.noBeef}
            onChange={(b) => setPrefs({ ...prefs, diets: { ...prefs.diets, noBeef: b } })}
          />
          <Toggle
            label="Vegetarian household"
            hint="No meat, fish or seafood dishes. Eggs and tofu stay — patis-type condiments too, unless you exclude them below"
            value={prefs.diets.vegetarian}
            onChange={(b) => setPrefs({ ...prefs, diets: { ...prefs.diets, vegetarian: b } })}
          />
          <Toggle
            label="Cook big batches for next-day lunch"
            hint="The real Filipino pattern — adobo tonight, adobo again tomorrow"
            value={prefs.leftovers}
            onChange={(b) => setPrefs({ ...prefs, leftovers: b })}
          />

          <Text style={[typeScale.h3, { marginTop: spacing(4), marginBottom: spacing(2) }]}>Allergies to exclude</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {ALLERGEN_CHOICES.map(({ value, label }) => (
              <Chip
                key={value}
                label={label}
                active={prefs.allergens.includes(value)}
                onPress={() =>
                  setPrefs({
                    ...prefs,
                    allergens: prefs.allergens.includes(value)
                      ? prefs.allergens.filter((x) => x !== value)
                      : [...prefs.allergens, value],
                  })
                }
              />
            ))}
          </View>

          {planError ? (
            <Text style={[typeScale.small, { color: colors.danger, marginTop: spacing(3) }]} testID="plan-error">
              {planError} — loosen one filter above, then try again.
            </Text>
          ) : null}

          <View style={{ flexDirection: 'row', marginTop: spacing(5), gap: spacing(3) }}>
            <View style={{ flex: 1 }}>
              <Button label="Back" kind="ghost" onPress={() => setStep(1)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Plan my week"
                onPress={() => completeOnboarding(storeId, prefs)}
                testID="onboarding-finish"
              />
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing(5), paddingBottom: spacing(10) },
  dots: { flexDirection: 'row', marginBottom: spacing(4) },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.line, marginRight: spacing(2) },
  dotActive: { backgroundColor: colors.brand, width: 22 },
  storeCard: { marginBottom: spacing(3) },
  storeCardActive: { borderColor: colors.brand, borderWidth: 2 },
  checkmark: { color: colors.brand, fontSize: 18, fontWeight: '800' },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing(4), justifyContent: 'center' },
});
