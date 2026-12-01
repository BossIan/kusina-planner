import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Recipe } from '@/data/recipes';
import { colors } from './theme';

// Choose the recognizable dish/hero rather than a generic protein for every
// recipe. Keep this keyed to recipe IDs so translated names can change safely.
const RECIPE_GLYPHS: Record<string, string> = {
  tapsilog: '🍳',
  longsilog: '🌭',
  bangsilog: '🐟',
  cornsilog: '🥫',
  champorado: '🍫',
  'pandesal-eggs': '🥖',
  'arroz-caldo': '🥣',
  'tortang-talong-bfast': '🍆',
  'chicken-adobo': '🍗',
  'pork-adobo': '🥘',
  'sinigang-baboy': '🍲',
  'sinigang-hipon': '🦐',
  'tinolang-manok': '🍲',
  menudo: '🥘',
  giniling: '🥔',
  'nilagang-baka': '🍲',
  pinakbet: '🎃',
  'ginisang-munggo': '🫘',
  'adobong-kangkong': '🥬',
  'ginisang-sayote': '🥑',
  'chicken-afritada': '🍗',
  'fried-tilapia': '🐟',
  'fried-bangus-ensalada': '🐟',
  'ginataang-kalabasa': '🎃',
  'pancit-bihon': '🍜',
  'pancit-canton': '🍜',
  'lumpiang-shanghai': '🥟',
  'bistek-tagalog': '🥩',
  'fried-porkchop': '🍖',
  'chicken-curry': '🍛',
  'sardinas-misua': '🍜',
  'ginisang-ampalaya': '🥒',
  'tortang-giniling': '🍳',
  'adobong-sitaw': '🫛',
  'kare-kare': '🥜',
  'lechon-kawali': '🍖',
  'ginisang-pechay-tofu': '🥬',
  sopas: '🍜',
  'escabeche-tilapia': '🐟',
  'pork-binagoongan': '🥘',
  'ginisang-togue-tokwa': '🌱',
  chopsuey: '🥦',
  'adobong-talong': '🍆',
  'ginisang-munggo-veg': '🫘',
  hotsilog: '🌭',
  spamsilog: '🥫',
  lugaw: '🥣',
  'bicol-express': '🌶️',
  mechado: '🥩',
  'adobong-pusit': '🦑',
  'paksiw-na-bangus': '🐟',
  'pininyahang-manok': '🍍',
  caldereta: '🥘',
  'ginisang-upo': '🥒',
  'ginisang-repolyo': '🥬',
  'sarciadong-isda': '🐟',
  'chicken-sisig': '🍗',
  'lumpiang-togue': '🥟',
  'chicken-bbq': '🍢',
};

export function recipeGlyph(recipe: Recipe): string {
  return RECIPE_GLYPHS[recipe.id] ?? '🍽️';
}

type RecipeIconSize = 'small' | 'medium' | 'large';

export default function RecipeIcon({ recipe, size = 'medium' }: { recipe: Recipe; size?: RecipeIconSize }) {
  return (
    <View
      accessible={false}
      style={[styles.box, size === 'small' && styles.small, size === 'large' && styles.large]}
      testID={`recipe-icon-${recipe.id}`}
    >
      <Text style={[styles.glyph, size === 'small' && styles.smallGlyph, size === 'large' && styles.largeGlyph]}>
        {recipeGlyph(recipe)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.rice,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  small: { width: 32, height: 32, borderRadius: 9, marginRight: 8 },
  large: { width: 60, height: 60, borderRadius: 17, marginRight: 12 },
  glyph: { fontSize: 26, lineHeight: 34 },
  smallGlyph: { fontSize: 18, lineHeight: 24 },
  largeGlyph: { fontSize: 34, lineHeight: 44 },
});
