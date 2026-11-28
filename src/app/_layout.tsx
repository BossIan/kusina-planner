import { useEffect } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { hydrate, maybeAutoUpdatePrices, useAppState } from '@/state/store';
import { colors } from '@/components/theme';

export default function RootLayout() {
  const state = useAppState();

  useEffect(() => {
    void hydrate().then(() => {
      // silent weekly price refresh — failures degrade to bundled prices
      maybeAutoUpdatePrices();
    });
  }, []);

  if (!state.hydrated) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.brand} size="large" />
        <Text style={{ marginTop: 12, color: colors.inkSoft }}>Loading your week…</Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.ink,
          headerTitleStyle: { fontWeight: '800' },
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="recipe/[id]" options={{ title: 'Recipe' }} />
        <Stack.Screen name="prices" options={{ title: 'Prices' }} />
      </Stack>
    </>
  );
}
