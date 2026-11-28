import { RECIPES, type Recipe } from './recipes';

export const RECIPE_LOOKUP: Map<string, Recipe> = new Map(RECIPES.map((r) => [r.id, r]));
