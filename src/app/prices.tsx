import { Stack } from 'expo-router/stack';
import PricesScreen from '@/screens/PricesScreen';

export default function PricesRoute() {
  return (
    <>
      <Stack.Screen options={{ title: 'Prices' }} />
      <PricesScreen />
    </>
  );
}
