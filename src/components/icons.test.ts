import { INGREDIENTS, ingredient } from '../data/ingredients';
import { RECIPES } from '../data/recipes';
import { ingredientArtSource, ingredientGlyph } from './ingredient-icon';
import { recipeGlyph } from './recipe-icon';

describe('food icons', () => {
  it('assigns every produce item a deliberate icon, not the generic fallback', () => {
    const produce = INGREDIENTS.filter((item) => item.category === 'produce');
    expect(produce.length).toBeGreaterThan(25);
    for (const item of produce) {
      expect(ingredientArtSource(item) ?? ingredientGlyph(item)).not.toBe('?');
    }
  });

  it('keeps recognizably different produce distinct', () => {
    expect(ingredientGlyph(ingredient('talong'))).toBe('🍆');
    expect(ingredientGlyph(ingredient('tomato'))).toBe('🍅');
    expect(ingredientGlyph(ingredient('ginger'))).toBe('🫚');
    expect(ingredientGlyph(ingredient('bell-pepper'))).toBe('🫑');
    for (const id of ['calamansi', 'ampalaya', 'sayote', 'upo', 'green-papaya', 'labanos', 'okra', 'tofu']) {
      expect(ingredientArtSource(ingredient(id))).toContain('<svg');
    }
  });

  it('covers every recipe with a dish icon', () => {
    for (const recipe of RECIPES) {
      expect(recipeGlyph(recipe)).not.toBe('🍽️');
    }
    expect(recipeGlyph(RECIPES.find((recipe) => recipe.id === 'chicken-bbq')!)).toBe('🍢');
  });
});
