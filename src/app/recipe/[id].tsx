import { useLocalSearchParams } from 'expo-router';
import { Stack } from 'expo-router/stack';
import RecipeDetailScreen from '@/screens/RecipeDetailScreen';
import { RECIPE_LOOKUP } from '@/data/lookup';

export default function RecipeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const recipe = RECIPE_LOOKUP.get(String(id));
  return (
    <>
      <Stack.Screen options={{ title: recipe?.name ?? 'Recipe' }} />
      <RecipeDetailScreen id={String(id)} />
    </>
  );
}
