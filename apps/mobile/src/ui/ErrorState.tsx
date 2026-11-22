import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Button } from "./Button";
import { colors, radius, spacing, typography } from "./theme";

interface ErrorStateProps {
  title: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
}

export function ErrorState({ title, description, retryLabel, onRetry }: ErrorStateProps) {
  return (
    <View style={styles.container} accessibilityLiveRegion="assertive">
      <View style={styles.iconWrap}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {retryLabel && onRetry ? (
        <View style={styles.action}>
          <Button label={retryLabel} onPress={onRetry} variant="danger" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xxxl,
    gap: spacing.md,
  },
  iconWrap: {
    width: 88,
    height: 88,
    borderRadius: radius.full,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.semibold,
    color: colors.error,
    textAlign: "center",
  },
  description: {
    fontSize: typography.sizes.md,
    color: colors.muted,
    textAlign: "center",
    lineHeight: 22,
  },
  action: {
    marginTop: spacing.md,
    alignSelf: "stretch",
  },
});
