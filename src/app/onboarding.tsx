import { useEffect } from 'react';
import { router } from 'expo-router';
import OnboardingScreen from '@/screens/OnboardingScreen';
import { useAppState } from '@/state/store';

export default function OnboardingRoute() {
  const state = useAppState();
  useEffect(() => {
    if (state.onboarded) router.replace('/(tabs)');
  }, [state.onboarded]);
  return <OnboardingScreen />;
}
