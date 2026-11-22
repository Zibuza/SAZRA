import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing, typography } from "./theme";

type Status = "ok" | "warning" | "error" | "info";

interface StatusBadgeProps {
  status: Status;
  label: string;
}

/** Status is never shown by color alone — always includes a text label and an icon prefix. */
export function StatusBadge({ status, label }: StatusBadgeProps) {
  const icon = statusIcons[status];
  const textLabel = `${icon} ${label}`;

  return (
    <View
      style={[styles.badge, styles[status]]}
      accessibilityLabel={`${statusA11y[status]}: ${label}`}
    >
      <Text style={[styles.text, styles[`${status}Text` as keyof typeof styles]]}>{textLabel}</Text>
    </View>
  );
}

const statusIcons: Record<Status, string> = {
  ok: "✓",
  warning: "!",
  error: "✕",
  info: "i",
};

const statusA11y: Record<Status, string> = {
  ok: "Success",
  warning: "Warning",
  error: "Error",
  info: "Info",
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    alignSelf: "flex-start",
    borderWidth: 1,
  },
  text: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
  },
  ok: {
    backgroundColor: "#F0FDF4",
    borderColor: colors.success,
  },
  okText: {
    color: colors.success,
  },
  warning: {
    backgroundColor: "#FFFBEB",
    borderColor: "#D97706",
  },
  warningText: {
    color: "#92400E",
  },
  error: {
    backgroundColor: "#FEF2F2",
    borderColor: colors.error,
  },
  errorText: {
    color: colors.error,
  },
  info: {
    backgroundColor: "#EFF6FF",
    borderColor: "#3B82F6",
  },
  infoText: {
    color: "#1D4ED8",
  },
});
