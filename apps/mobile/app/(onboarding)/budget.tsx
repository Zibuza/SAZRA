import React, { useState } from "react";
import { StyleSheet, Text, View, TextInput, Pressable } from "react-native";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen, Button, ProgressDots } from "../../src/ui";
import { colors, spacing, typography, radius, shadow, minTouchTarget } from "../../src/ui/theme";
import { useOnboardingStore } from "../../src/store";

const CONTINGENCY_STEPS = [0, 5, 10, 15, 20, 25, 30];

export default function BudgetScreen() {
  const { t } = useTranslation();
  const { draft, setField } = useOnboardingStore();

  // Display as GEL (whole lari), store as tetri (×100). AT-05: typing 240 → 24000.
  const [gelText, setGelText] = useState(
    draft.budgetTetri != null ? String(Math.round(draft.budgetTetri / 100)) : ""
  );

  function onGelChange(text: string) {
    const digits = text.replace(/[^0-9]/g, "");
    setGelText(digits);
    const lari = parseInt(digits, 10);
    setField("budgetTetri", isNaN(lari) ? null : lari * 100);
  }

  const canContinue = draft.budgetTetri != null && draft.budgetTetri > 0;

  return (
    <Screen>
      <View style={styles.header}>
        <ProgressDots total={11} current={9} />
        <Text style={styles.title}>{t("onboarding.budget_title")}</Text>
        <Text style={styles.subtitle}>{t("onboarding.budget_subtitle")}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.fieldLabel}>{t("onboarding.budget_gel_label")}</Text>
        <View style={styles.inputRow}>
          <Text style={styles.currencyPrefix}>₾</Text>
          <TextInput
            style={styles.input}
            value={gelText}
            onChangeText={onGelChange}
            keyboardType="number-pad"
            placeholder={t("onboarding.budget_gel_hint")}
            placeholderTextColor={colors.muted}
            maxLength={6}
            accessibilityLabel={t("onboarding.budget_gel_label")}
          />
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.contingencyHeader}>
          <Text style={styles.fieldLabel}>{t("onboarding.budget_contingency_label")}</Text>
          <Text style={styles.contingencyValue}>{draft.contingencyPercent}%</Text>
        </View>
        <View style={styles.stepsRow}>
          {CONTINGENCY_STEPS.map((pct) => (
            <Pressable
              key={pct}
              style={[styles.stepBtn, draft.contingencyPercent === pct && styles.stepBtnActive]}
              onPress={() => setField("contingencyPercent", pct)}
              accessibilityRole="radio"
              accessibilityState={{ checked: draft.contingencyPercent === pct }}
              accessibilityLabel={`${pct}%`}
            >
              <Text
                style={[
                  styles.stepBtnText,
                  draft.contingencyPercent === pct && styles.stepBtnTextActive,
                ]}
              >
                {pct}%
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.note}>
        <Text style={styles.noteText}>ⓘ {t("onboarding.budget_prices_note")}</Text>
      </View>

      <View style={styles.spacer} />

      <Button
        label={t("common.continue")}
        fullWidth
        disabled={!canContinue}
        onPress={() => router.push("/(onboarding)/review")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingBottom: spacing.xl, gap: spacing.sm },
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
  subtitle: { fontSize: typography.sizes.md, color: colors.muted },
  section: { paddingBottom: spacing.xxl, gap: spacing.md },
  fieldLabel: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.muted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    ...shadow.card,
  },
  currencyPrefix: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.semibold,
    color: colors.muted,
    marginRight: spacing.sm,
  },
  input: {
    flex: 1,
    minHeight: minTouchTarget,
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.semibold,
    color: colors.text,
  },
  contingencyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  contingencyValue: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.bold,
    color: colors.accent,
  },
  stepsRow: { flexDirection: "row", gap: spacing.xs },
  stepBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  stepBtnActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  stepBtnText: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.muted,
  },
  stepBtnTextActive: { color: colors.surface },
  note: {
    backgroundColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  noteText: { fontSize: typography.sizes.sm, color: colors.muted },
  spacer: { flex: 1 },
});
