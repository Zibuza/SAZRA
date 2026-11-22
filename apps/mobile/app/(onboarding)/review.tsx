import React from "react";
import { StyleSheet, Text, View, Pressable, ScrollView } from "react-native";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen, Button } from "../../src/ui";
import { colors, spacing, typography, radius, shadow } from "../../src/ui/theme";
import { useOnboardingStore, usePlanStore } from "../../src/store";
import { buildPlanRequest } from "@sazra/core";
import type { RequestValidationCode } from "@sazra/core";

function SectionRow({
  label,
  value,
  onEdit,
}: {
  label: string;
  value: string;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={rowStyles.row}>
      <View style={rowStyles.texts}>
        <Text style={rowStyles.label}>{label}</Text>
        <Text style={rowStyles.value}>{value}</Text>
      </View>
      <Pressable
        style={rowStyles.editBtn}
        onPress={onEdit}
        accessibilityLabel={t("onboarding.review_edit")}
      >
        <Text style={rowStyles.editText}>{t("onboarding.review_edit")}</Text>
      </Pressable>
    </View>
  );
}

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  texts: { flex: 1, gap: 2 },
  label: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
    color: colors.muted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  value: { fontSize: typography.sizes.md, color: colors.text },
  editBtn: { padding: spacing.sm },
  editText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.accent,
  },
});

export default function ReviewScreen() {
  const { t } = useTranslation();
  const { draft } = useOnboardingStore();
  const { savePlan } = usePlanStore();

  const result = buildPlanRequest(draft);
  const validationCodes: RequestValidationCode[] = result.ok ? [] : result.codes;
  const canGenerate = result.ok;

  function generate() {
    if (!result.ok) return;
    savePlan(result.request);
    router.replace("/(tabs)");
  }

  const gelDisplay =
    draft.budgetTetri != null
      ? t("onboarding.review_budget_format", {
          amount: Math.round(draft.budgetTetri / 100),
          contingency: draft.contingencyPercent,
        })
      : "—";

  const dietsDisplay =
    draft.diets.length > 0
      ? draft.diets.map((d) => t(`onboarding.diet_${d}`)).join(", ")
      : t("onboarding.review_no_diets");

  const allergiesDisplay =
    draft.allergies.length > 0
      ? draft.allergies.map((a) => t(`onboarding.allergen_${a}`)).join(", ")
      : t("onboarding.review_no_allergies");

  const appliancesDisplay = (
    Object.entries(draft.kitchen) as Array<[keyof typeof draft.kitchen, boolean]>
  )
    .filter(([, on]) => on)
    .map(([key]) => t(`onboarding.appliance_${key}`))
    .join(", ") || "—";

  const mealsDisplay = draft.mealTypes
    .map((m) => t(`onboarding.meal_${m}`))
    .join(", ") || "—";

  const eatingDaysDisplay = draft.eatingDays
    .map((d) => t(`onboarding.day_${d}`))
    .join(", ") || "—";

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.step}>12 / 12</Text>
        <Text style={styles.title}>{t("onboarding.review_title")}</Text>
        <Text style={styles.subtitle}>{t("onboarding.review_subtitle")}</Text>
      </View>

      {validationCodes.length > 0 && (
        <View style={styles.errorBox}>
          <Text style={styles.errorTitle}>{t("onboarding.review_errors_title")}</Text>
          {validationCodes.map((code) => (
            <Text key={code} style={styles.errorItem}>
              • {t(`request.${code}`)}
            </Text>
          ))}
        </View>
      )}

      <SectionRow
        label={t("onboarding.review_store_section")}
        value={[draft.city, draft.branchId].filter(Boolean).join(" / ") || "—"}
        onEdit={() => router.push("/(onboarding)/city")}
      />
      <SectionRow
        label={t("onboarding.review_household_section")}
        value={t("onboarding.review_persons_format", {
          adults: draft.adults,
          children: draft.children,
        })}
        onEdit={() => router.push("/(onboarding)/household")}
      />
      <SectionRow
        label={t("onboarding.meals_title")}
        value={mealsDisplay}
        onEdit={() => router.push("/(onboarding)/meals")}
      />
      <SectionRow
        label={t("onboarding.review_schedule_section")}
        value={eatingDaysDisplay}
        onEdit={() => router.push("/(onboarding)/schedule")}
      />
      <SectionRow
        label={t("onboarding.review_kitchen_section")}
        value={appliancesDisplay}
        onEdit={() => router.push("/(onboarding)/kitchen")}
      />
      <SectionRow
        label={t("onboarding.review_diet_section")}
        value={dietsDisplay}
        onEdit={() => router.push("/(onboarding)/diet")}
      />
      <SectionRow
        label={t("onboarding.review_allergies_section")}
        value={allergiesDisplay}
        onEdit={() => router.push("/(onboarding)/allergies")}
      />
      <SectionRow
        label={t("onboarding.review_budget_section")}
        value={gelDisplay}
        onEdit={() => router.push("/(onboarding)/budget")}
      />

      <View style={styles.spacer} />

      <Button
        label={t("onboarding.review_generate")}
        fullWidth
        disabled={!canGenerate}
        onPress={generate}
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
  errorBox: {
    backgroundColor: "#FEF2F2",
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  errorTitle: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.error,
  },
  errorItem: { fontSize: typography.sizes.sm, color: colors.error },
  spacer: { flex: 1 },
});
