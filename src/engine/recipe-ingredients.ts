import { hasIngredient } from '../data/ingredients';
import { RECIPE_LOOKUP } from '../data/lookup';
import type { Recipe, RecipeIngredient } from '../data/recipes';

export type RecipeEdits = Record<string, RecipeIngredient[]>;

export function recipeWithEdits(recipe: Recipe, edits: RecipeEdits): Recipe {
  return edits[recipe.id] ? { ...recipe, ingredients: edits[recipe.id] } : recipe;
}

export function validRecipeIngredients(recipeId: string, items: RecipeIngredient[]): boolean {
  if (!RECIPE_LOOKUP.has(recipeId) || !Array.isArray(items) || items.length === 0 || items.length > 40) return false;
  const ids = new Set<string>();
  return items.every((item) => {
    if (!item || typeof item.id !== 'string' || !hasIngredient(item.id) ||
      typeof item.qty !== 'number' || !Number.isFinite(item.qty) || item.qty <= 0 ||
      item.qty > 100 || ids.has(item.id) ||
      (item.note !== undefined && (typeof item.note !== 'string' || item.note.length > 200))) return false;
    ids.add(item.id);
    return true;
  });
}
