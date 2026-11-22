import React from "react";
import { ScrollView, StyleSheet, Text, View, Pressable } from "react-native";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen, Button, Chip } from "../../src/ui";
import { colors, spacing, typography, radius, shadow } from "../../src/ui/theme";
import { useOnboardingStore } from "../../src/store";

const HARD_DIETS = ["vegetarian", "vegan", "halal", "kosher", "gluten_free"];
const CUISINES = ["georgian", "mediterranean", "asian", "european", "american"];
const TIME_CAPS: Array<{ label: string; value: number | null }> = [
  { label: "time_cap_none", value: null },
  { label: "time_cap_30", value: 30 },
  { label: "time_cap_45", value: 45 },
  { label: "time_cap_60", value: 60 },
  { label: "time_cap_90", value: 90 },
  { label: "time_cap_120", value: 120 },
];

export default function DietScreen() {
  const { t } = useTranslation();
  const { draft, setField } = useOnboardingStore();

  function toggleDiet(id: string) {
    const cur = draft.diets;
    setField("diets", cur.includes(id) ? cur.filter((d) => d !== id) : [...cur, id]);
  }

  function toggleCuisine(id: string) {
    const cur = draft.cuisinePreferences;
    setField(
      "cuisinePreferences",
      cur.includes(id) ? cur.filter((c) => c !== id) : [...cur, id]
    );
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.step}>8 / 12</Text>
        <Text style={styles.title}>{t("onboarding.diet_title")}</Text>
        <Text style={styles.subtitle}>{t("onboarding.diet_subtitle")}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>{t("onboarding.diet_none")}</Text>
        <View style={styles.grid}>
          {HARD_DIETS.map((id) => {
            const active = draft.diets.includes(id);
            const label = t(`onboarding.diet_${id}`);
            return (
              <Pressable
                key={id}
                style={[styles.dietCard, active && styles.dietCardActive]}
                onPress={() => toggleDiet(id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: active }}
                accessibilityLabel={label}
              >
                <Text style={[styles.dietLabel, active && styles.dietLabelActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>{t("onboarding.cuisine_prefs_title")}</Text>
        <View style={styles.chips}>
          {CUISINES.map((id) => (
            <Chip
              key={id}
              label={t(`onboarding.cuisine_${id}`)}
              selected={draft.cuisinePreferences.includes(id)}
              onPress={() => toggleCuisine(id)}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>{t("onboarding.time_cap_title")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.timeCapsRow}>
          {TIME_CAPS.map(({ label, value }) => {
            const active = draft.maxCookingMinutes === value;
            return (
              <Pressable
                key={label}
                style={[styles.timeChip, active && styles.timeChipActive]}
                onPress={() => setField("maxCookingMinutes", value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
              >
                <Text style={[styles.timeChipText, active && styles.timeChipTextActive]}>
                  {t(`onboarding.${label}`)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.spacer} />

      <Button
        label={t("common.continue")}
        fullWidth
        onPress={() => router.push("/(onboarding)/allergies")}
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
  sectionLabel: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.muted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  dietCard: {
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  dietCardActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  dietLabel: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.text,
  },
  dietLabelActive: { color: colors.surface },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  timeCapsRow: { flexGrow: 0 },
  timeChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginRight: spacing.sm,
    ...shadow.card,
  },
  timeChipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  timeChipText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.text,
  },
  timeChipTextActive: { color: colors.surface },
  spacer: { flex: 1 },
});
