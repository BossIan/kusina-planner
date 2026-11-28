import { Redirect } from 'expo-router';
import { useAppState } from '@/state/store';

export default function Index() {
  const state = useAppState();
  if (!state.hydrated) return null;
  return <Redirect href={state.onboarded ? '/(tabs)' : '/onboarding'} />;
}
