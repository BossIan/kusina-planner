import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { SvgXml } from 'react-native-svg';
import type { IngredientDef } from '@/data/ingredients';
import { colors } from './theme';
import { PRODUCE_ART } from './produce-art';

export function ingredientArtSource(ing: IngredientDef): string | undefined {
  return PRODUCE_ART[ing.id];
}

// Key by catalog ID, not English name: Filipino produce names do not all
// contain the English word that a name-based emoji guess would look for.
const PRODUCE_GLYPHS: Record<string, string> = {
  garlic: '🧄',
  onion: '🧅',
  'red-onion': '🧅',
  ginger: '🫚',
  tomato: '🍅',
  scallion: '🌱',
  kangkong: '🥬',
  pechay: '🥬',
  malunggay: '🌿',
  talong: '🍆',
  kalabasa: '🎃',
  potato: '🥔',
  carrot: '🥕',
  cabbage: '🥬',
  'bell-pepper': '🫑',
  togue: '🌱',
  'banana-saba': '🍌',
  lemon: '🍋',
};

export function ingredientGlyph(ing: IngredientDef): string {
  if (PRODUCE_GLYPHS[ing.id]) return PRODUCE_GLYPHS[ing.id];
  const name = ing.name.toLowerCase();
  if (/rice|bihon|canton|misua|macaroni|noodle/.test(name)) return '🍚';
  if (/egg/.test(name)) return '🥚';
  if (/chicken/.test(name)) return '🍗';
  if (/pork|beef|tocino|tapa|longganisa|hotdog/.test(name)) return '🥩';
  if (/fish|tilapia|bangus|galunggong|sardine/.test(name)) return '🐟';
  if (/shrimp|squid|hipon|pusit/.test(name)) return '🦐';
  if (/pepper|sili/.test(name)) return '🌶️';
  if (/onion|garlic|ginger/.test(name)) return '🧄';
  if (/potato|gabi/.test(name)) return '🥔';
  if (/milk|cheese/.test(name)) return '🥛';
  if (/bread|pandesal/.test(name)) return '🍞';
  if (/oil|vinegar|sauce|patis/.test(name)) return '🫙';
  if (/sugar|salt|flour|oats/.test(name)) return '🥣';
  if (ing.category === 'produce') return '?';
  if (ing.category === 'can') return '🥫';
  return '🧺';
}

export default function IngredientIcon({ ing }: { ing: IngredientDef }) {
  const art = ingredientArtSource(ing);
  return (
    <View style={styles.box} accessibilityLabel={ing.name} accessible>
      {art ? <SvgXml xml={art} width={33} height={33} /> :
        <Text style={styles.glyph}>{ingredientGlyph(ing)}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  glyph: { fontSize: 19 },
});
