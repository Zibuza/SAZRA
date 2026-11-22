import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, minTouchTarget, radius, spacing, typography } from "./theme";

interface StepperProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  label?: string;
  accessibilityLabel?: string;
}

export function Stepper({
  value,
  min = 0,
  max = 99,
  onChange,
  label,
  accessibilityLabel,
}: StepperProps) {
  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.row}>
        <Pressable
          style={[styles.btn, value <= min && styles.btnDisabled]}
          onPress={() => value > min && onChange(value - 1)}
          accessibilityLabel={`${accessibilityLabel ?? label} decrease`}
          accessibilityRole="button"
          disabled={value <= min}
        >
          <Text style={styles.btnText}>−</Text>
        </Pressable>
        <Text style={styles.value} accessibilityLiveRegion="polite">
          {value}
        </Text>
        <Pressable
          style={[styles.btn, value >= max && styles.btnDisabled]}
          onPress={() => value < max && onChange(value + 1)}
          accessibilityLabel={`${accessibilityLabel ?? label} increase`}
          accessibilityRole="button"
          disabled={value >= max}
        >
          <Text style={styles.btnText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  btn: {
    width: minTouchTarget,
    height: minTouchTarget,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  btnDisabled: {
    backgroundColor: colors.border,
  },
  btnText: {
    fontSize: typography.sizes.xl,
    color: colors.surface,
    fontWeight: typography.weights.bold,
    lineHeight: typography.sizes.xl + 4,
  },
  value: {
    minWidth: 40,
    textAlign: "center",
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.text,
  },
});
