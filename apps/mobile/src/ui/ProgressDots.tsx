import React from "react";
import { StyleSheet, View } from "react-native";
import { colors, radius, spacing } from "./theme";

interface ProgressDotsProps {
  total: number;
  current: number;
}

/** Thin progress bar replacing "X / Y" step counters in onboarding. */
export function ProgressDots({ total, current }: ProgressDotsProps) {
  return (
    <View style={styles.row} accessibilityLabel={`step ${current} of ${total}`}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.bar,
            i < current ? styles.barDone : i === current ? styles.barActive : styles.barPending,
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 4,
    paddingVertical: spacing.sm,
  },
  bar: {
    flex: 1,
    height: 4,
    borderRadius: radius.full,
  },
  barDone: {
    backgroundColor: colors.accent,
  },
  barActive: {
    backgroundColor: colors.accent,
  },
  barPending: {
    backgroundColor: colors.border,
  },
});
