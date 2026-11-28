import { useEffect } from 'react';
import { Tabs, router } from 'expo-router';
import { Text } from 'react-native';
import { colors } from '@/components/theme';
import { useAppState } from '@/state/store';

/** text-glyph tab icons — cross-platform, no font dependency */
function glyph(g: string) {
  return function TabGlyph({ focused }: { focused: boolean }) {
    return (
      <Text style={{ fontSize: 17, color: focused ? colors.brand : colors.inkSoft }}>{g}</Text>
    );
  };
}

export default function TabsLayout() {
  const state = useAppState();
  // "Start over" wipes onboarding state while the user sits inside the
  // tabs — without this redirect they would be stranded on dead screens
  // with a null plan. Mirror of the effect in onboarding.tsx.
  useEffect(() => {
    if (state.hydrated && !state.onboarded) router.replace('/onboarding');
  }, [state.hydrated, state.onboarded]);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.inkSoft,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { fontWeight: '800', color: colors.ink },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'My Week', tabBarLabel: 'Week', tabBarIcon: glyph('▦') }} />
      <Tabs.Screen name="grocery" options={{ title: 'Grocery List', tabBarLabel: 'Grocery', tabBarIcon: glyph('☰') }} />
      <Tabs.Screen name="cookbook" options={{ title: 'Cookbook', tabBarLabel: 'Cookbook', tabBarIcon: glyph('✦') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarLabel: 'Settings', tabBarIcon: glyph('⚙') }} />
    </Tabs>
  );
}
