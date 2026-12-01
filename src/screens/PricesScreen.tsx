/**
 * Prices — three layers of truth.
 *
 * ONLINE: the app pulls monthly data straight from the Philippine
 * Statistics Authority's OpenSTAT API — official government data, no key,
 * no middleman. Fresh goods (rice, gulay, meat, chicken, eggs, fish) get
 * real market-average peso prices; packaged goods get their reference
 * price aged forward by the official CPI subgroup index, because no
 * machine-readable branded-price feed exists anywhere in PH government
 * data. Honest limit: national monthly averages and index adjustments —
 * a real baseline, not today&rsquo;s shelf tag.
 *
 * MANUAL: the user knows their store better than any dataset. Any price
 * can be corrected by hand; manual corrections sit on top of feed prices,
 * persist, and flow through every meal cost and grocery total.
 */
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import { colors, spacing, typeScale } from '@/components/theme';
import { Button, Card } from '@/components/ui';
import IngredientIcon from '@/components/ingredient-icon';
import { INGREDIENTS, type IngredientDef } from '@/data/ingredients';
import { peso, priceRangeAt } from '@/engine/grocery';
import {
  clearPriceFeed,
  clearPriceOverrides,
  effectiveOverrides,
  effectiveRanges,
  setPriceOverride,
  updatePricesOnline,
  useAppState,
} from '@/state/store';
import { storesById } from '@/data/stores';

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

export default function PricesScreen() {
  const state = useAppState();
  const [query, setQuery] = useState('');
  const store = storesById[state.storeId];
  const overrideCount = Object.keys(state.priceOverrides).length;
  const feed = state.priceFeed;
  const feedCount = Object.keys(feed?.prices ?? {}).length;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return INGREDIENTS;
    return INGREDIENTS.filter((i) => i.name.toLowerCase().includes(q) || i.id.includes(q));
  }, [query]);

  const grouped = useMemo(() => {
    const map: Record<string, IngredientDef[]> = {};
    for (const ing of shown) {
      (map[ing.category] ??= []).push(ing);
    }
    return map;
  }, [shown]);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={{ padding: spacing(4), paddingBottom: spacing(12) }} keyboardShouldPersistTaps="handled">
      {/* ── online update ── */}
      <Card>
        <Text style={typeScale.h3}>Online price update</Text>
        <Text style={[typeScale.small, { marginTop: spacing(1) }]}>
          Pulls the latest monthly data from the Philippine Statistics Authority (OpenSTAT) — official
          government data. Fresh goods get real market prices; canned and branded goods get their reference
          price aged by the official inflation index, since no public feed tracks brands.
        </Text>
        {feed ? (
          <Text style={[typeScale.small, { marginTop: spacing(2), color: colors.peso, fontWeight: '700' }]}>
            {feedCount} prices live · {feed.period} · fetched{' '}
            {new Date(feed.updatedAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}
            {`\n${Object.values(feed.sources ?? {}).filter((s) => s === 'psa' || s === 'psa-proxy').length} market prices`}
            {Object.values(feed.sources ?? {}).filter((s) => s === 'cpi').length > 0
              ? ` · ${Object.values(feed.sources ?? {}).filter((s) => s === 'cpi').length} CPI-adjusted`
              : ''}
          </Text>
        ) : (
          <Text style={[typeScale.small, { marginTop: spacing(2), color: colors.inkSoft }]}>
            Not updated yet — using bundled reference prices.
          </Text>
        )}
        {state.priceUpdateError ? (
          <Text style={[typeScale.small, { color: colors.danger, marginTop: spacing(1) }]}>
            Update failed: {state.priceUpdateError}. Check your internet — bundled prices still apply.
          </Text>
        ) : null}
        <View style={{ flexDirection: 'row', marginTop: spacing(3), alignItems: 'center' }}>
          <UpdateButton />
          {feed ? (
            <View style={{ marginLeft: spacing(3) }}>
              <Button small kind="ghost" label="Use reference prices" onPress={clearPriceFeed} testID="clear-feed" />
            </View>
          ) : null}
        </View>
        <Text style={[typeScale.small, { marginTop: spacing(2), color: colors.inkSoft }]}>
          PSA prices are national monthly averages — a real baseline, not today&rsquo;s shelf tag at {store.shortName}.
          Correct anything by hand below; manual corrections always win.
        </Text>
        <Text style={typeScale.small}>Regional PSA ranges appear when available. Otherwise the range is an estimated +/-10% around the reference. All totals use the maximum.</Text>
      </Card>

      {/* ── manual corrections ── */}
      <Card style={{ marginTop: spacing(3) }}>
        <Text style={typeScale.body}>Correct any price by hand — every meal cost and grocery total updates instantly.</Text>
        {overrideCount > 0 ? (
          <View style={{ marginTop: spacing(3), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={[typeScale.small, { color: colors.brand, fontWeight: '700' }]}>
              {overrideCount} manual correction{overrideCount === 1 ? '' : 's'}
            </Text>
            <Button small kind="danger" label="Reset all" onPress={clearPriceOverrides} testID="reset-prices" />
          </View>
        ) : null}
      </Card>

      <TextInput
        style={styles.search}
        placeholder="Search ingredients — e.g. kangkong, chicken, rice"
        placeholderTextColor={colors.inkSoft}
        value={query}
        onChangeText={setQuery}
        testID="price-search"
      />

      {CATEGORY_ORDER.filter((c) => grouped[c]?.length).map((cat) => (
        <View key={cat} style={{ marginTop: spacing(4) }}>
          <Text style={[typeScale.h3, { marginBottom: spacing(1) }]}>{CATEGORY_LABELS[cat] ?? cat}</Text>
          <Card style={{ paddingVertical: spacing(1) }}>
            {grouped[cat].map((ing) => (
              <PriceRow
                key={ing.id}
                ing={ing}
                manual={state.priceOverrides[ing.id]}
                feedPrice={feed?.prices[ing.id]}
                feedPeriod={feed?.period}
                feedSource={feed?.sources?.[ing.id]}
                range={priceRangeAt(ing, store, effectiveOverrides(state), effectiveRanges(state))}
                measured={!!feed?.ranges?.[ing.id] && state.priceOverrides[ing.id] === undefined}
              />
            ))}
          </Card>
        </View>
      ))}
    </ScrollView>
  );
}

/**
 * The manual update button carries its OWN busy state — never the global
 * priceUpdating flag. The background auto-update fires on every launch
 * until a feed lands; if it hangs on a bad network, a shared flag would
 * wedge the button in "Updating…" for the whole session — the button
 * looks gone because it can never be pressed again.
 */
function UpdateButton() {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (busy) return;
    setBusy(true);
    await updatePricesOnline();
    setBusy(false);
  };
  return <Button label={busy ? 'Updating…' : 'Update prices online'} onPress={run} testID="update-prices-online" />;
}

function PriceRow({
  ing,
  manual,
  feedPrice,
  feedPeriod,
  feedSource,
  range,
  measured,
}: {
  ing: IngredientDef;
  manual?: number;
  feedPrice?: number;
  feedPeriod?: string;
  feedSource?: 'psa' | 'psa-proxy' | 'cpi';
  range: { min: number; max: number };
  measured: boolean;
}) {
  const [text, setText] = useState<string | null>(null);
  // layering: manual correction > PSA/CPI feed > bundled reference
  const baseline = manual ?? feedPrice ?? ing.price;
  const shown = text ?? String(baseline);
  const isManual = manual !== undefined;
  // feeds persisted before the sources field lack it — they were all psa
  const source = feedSource ?? (feedPrice !== undefined ? 'psa' : undefined);
  const provenance = isManual
    ? 'manual'
    : feedPrice !== undefined
      ? source === 'cpi'
        ? `reference × CPI thru ${feedPeriod ?? ''}`.trim()
        : source === 'psa-proxy'
          ? `PSA ${feedPeriod ?? ''} · nearest cut`.trim()
          : `PSA ${feedPeriod ?? ''}`.trim()
      : 'reference';

  const commit = () => {
    if (text === null) return;
    const parsed = parseFloat(text.replace(/[^0-9.]/g, ''));
    const natural = feedPrice ?? ing.price;
    if (parsed > 0 && parsed !== natural) {
      setPriceOverride(ing.id, parsed);
    } else {
      setPriceOverride(ing.id, null);
    }
    setText(null);
  };

  return (
    <View style={styles.row}>
      <IngredientIcon ing={ing} />
      <View style={{ flex: 1 }}>
        <Text style={typeScale.body}>{ing.name}</Text>
        <Text style={typeScale.small}>{peso(range.min)}–{peso(range.max)} / {ing.unit} · {isManual ? 'manual' : measured ? 'regional PSA' : 'estimated range'}</Text>
        <Text style={typeScale.small}>
          per {ing.unit === 'piece' ? 'piece' : ing.unit} · {provenance}
          {provenance !== 'reference' ? ` · reference ${peso(ing.price)}` : ''}
        </Text>
      </View>
      <View style={styles.inputWrap}>
        <Text style={[typeScale.small, { marginRight: 2 }]}>₱</Text>
        <TextInput
          style={[styles.input, isManual && styles.inputManual]}
          value={shown}
          onChangeText={setText}
          onBlur={commit}
          onSubmitEditing={commit}
          keyboardType="decimal-pad"
          selectTextOnFocus
          testID={`price-input-${ing.id}`}
        />
      </View>
      {isManual ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`reset ${ing.name}`} onPress={() => setPriceOverride(ing.id, null)} style={styles.resetBtn}>
          <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>reset</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.bg },
  search: {
    marginTop: spacing(3),
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: spacing(4),
    paddingVertical: spacing(3),
    fontSize: 14,
    color: colors.ink,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing(2.5),
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  inputWrap: { flexDirection: 'row', alignItems: 'center', marginLeft: spacing(2) },
  input: {
    minWidth: 64,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    paddingHorizontal: spacing(2),
    paddingVertical: spacing(1),
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
    textAlign: 'right',
    backgroundColor: colors.card,
  },
  inputManual: { borderColor: colors.brand, color: colors.brand, backgroundColor: colors.brandSoft },
  resetBtn: { marginLeft: spacing(2), padding: spacing(1) },
});
