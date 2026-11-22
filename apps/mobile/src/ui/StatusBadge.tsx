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
    fontWeight: typography.weights.semibold,
  },
  ok: {
    backgroundColor: colors.softBg,
    borderColor: colors.success,
  },
  okText: {
    color: colors.accent,
  },
  warning: {
    backgroundColor: "#FEF3C7",
    borderColor: colors.warn,
  },
  warningText: {
    color: "#92400E",
  },
  error: {
    backgroundColor: "#FEE2E2",
    borderColor: colors.error,
  },
  errorText: {
    color: colors.error,
  },
  info: {
    backgroundColor: "#DBEAFE",
    borderColor: colors.info,
  },
  infoText: {
    color: colors.info,
  },
});
