import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen, Button, Stepper, ProgressDots } from "../../src/ui";
import { colors, spacing, typography, cardStyle } from "../../src/ui/theme";
import { useOnboardingStore } from "../../src/store";

export default function HouseholdScreen() {
  const { t } = useTranslation();
  const { draft, setField } = useOnboardingStore();

  return (
    <Screen>
      <View style={styles.header}>
        <ProgressDots total={11} current={2} />
        <Text style={styles.title}>{t("onboarding.household_title")}</Text>
        <Text style={styles.subtitle}>{t("onboarding.household_subtitle")}</Text>
      </View>

      <View style={styles.cards}>
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardEmoji}>👤</Text>
            <Text style={styles.cardLabel}>{t("onboarding.adults")}</Text>
          </View>
          <Stepper
            value={draft.adults}
            min={1}
            max={10}
            onChange={(v) => setField("adults", v)}
            accessibilityLabel={t("onboarding.adults")}
          />
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardEmoji}>🧒</Text>
            <Text style={styles.cardLabel}>{t("onboarding.children")}</Text>
          </View>
          <Stepper
            value={draft.children}
            min={0}
            max={10}
            onChange={(v) => setField("children", v)}
            accessibilityLabel={t("onboarding.children")}
          />
        </View>
      </View>

      <View style={styles.note}>
        <Text style={styles.noteText}>ⓘ {t("onboarding.child_portion_note")}</Text>
      </View>

      <View style={styles.spacer} />

      <Button
        label={t("common.continue")}
        fullWidth
        onPress={() => router.push("/(onboarding)/meals")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  step: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
    fontWeight: typography.weights.medium,
  },
  title: {
    fontSize: typography.sizes.xxl,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  subtitle: {
    fontSize: typography.sizes.md,
    color: colors.muted,
  },
  cards: {
    gap: spacing.md,
  },
  card: {
    ...cardStyle,
    gap: spacing.md,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  cardEmoji: {
    fontSize: 22,
  },
  cardLabel: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.text,
  },
  note: {
    paddingTop: spacing.lg,
  },
  noteText: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
    lineHeight: 20,
  },
  spacer: {
    flex: 1,
  },
});
