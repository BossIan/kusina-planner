/** Small shared UI primitives — cards, chips, buttons, steppers. */
import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, spacing, typeScale } from './theme';

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  small,
  testID,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'ghost' | 'danger';
  small?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        small && styles.btnSmall,
        kind === 'ghost' && styles.btnGhost,
        kind === 'danger' && styles.btnDanger,
        pressed && { opacity: 0.75 },
      ]}
    >
      <Text
        style={[
          styles.btnLabel,
          small && { fontSize: 12 },
          kind === 'ghost' && { color: colors.brand },
          kind === 'danger' && { color: colors.danger },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{label}</Text>
    </Pressable>
  );
}

export function Stepper({
  value,
  onChange,
  step,
  min,
  max,
  format,
}: {
  value: number;
  onChange: (n: number) => void;
  step: number;
  min: number;
  max: number;
  format: (n: number) => string;
}) {
  return (
    <View style={styles.stepper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="decrease"
        style={styles.stepBtn}
        onPress={() => onChange(Math.max(min, value - step))}
      >
        <Text style={styles.stepBtnText}>−</Text>
      </Pressable>
      <Text style={styles.stepValue}>{format(value)}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="increase"
        style={styles.stepBtn}
        onPress={() => onChange(Math.min(max, value + step))}
      >
        <Text style={styles.stepBtnText}>+</Text>
      </Pressable>
    </View>
  );
}

export function Toggle({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: boolean;
  onChange: (b: boolean) => void;
  hint?: string;
}) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={styles.toggleRow}>
      <View style={{ flex: 1 }}>
        <Text style={typeScale.body}>{label}</Text>
        {hint ? <Text style={typeScale.small}>{hint}</Text> : null}
      </View>
      <View style={[styles.track, value && styles.trackOn]}>
        <View style={[styles.knob, value && styles.knobOn]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: spacing(4),
    borderWidth: 1,
    borderColor: colors.line,
  },
  btn: {
    backgroundColor: colors.brand,
    borderRadius: 12,
    paddingVertical: spacing(3),
    paddingHorizontal: spacing(5),
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSmall: {
    paddingVertical: spacing(1.5),
    paddingHorizontal: spacing(3),
  },
  btnGhost: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.brand,
  },
  btnDanger: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.danger,
  },
  btnLabel: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  chip: {
    borderRadius: 999,
    paddingVertical: spacing(1.5),
    paddingHorizontal: spacing(3.5),
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    marginRight: spacing(2),
    marginBottom: spacing(2),
  },
  chipActive: {
    backgroundColor: colors.brandSoft,
    borderColor: colors.brand,
  },
  chipLabel: { fontSize: 13, color: colors.inkSoft, fontWeight: '600' },
  chipLabelActive: { color: colors.brand },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.brand,
  },
  stepBtnText: { fontSize: 22, color: colors.brand, fontWeight: '700' },
  stepValue: { fontSize: 20, fontWeight: '800', color: colors.ink, marginHorizontal: spacing(5), minWidth: 110, textAlign: 'center' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing(2) },
  track: {
    width: 44,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.line,
    justifyContent: 'center',
    padding: 3,
    marginLeft: spacing(3),
  },
  trackOn: { backgroundColor: colors.brand },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff' },
  knobOn: { alignSelf: 'flex-end' },
});
