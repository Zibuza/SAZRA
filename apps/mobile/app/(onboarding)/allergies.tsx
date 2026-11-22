import React from "react";
import { StyleSheet, Text, View, Pressable, Switch } from "react-native";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen, Button, ProgressDots } from "../../src/ui";
import { colors, spacing, typography, radius, shadow } from "../../src/ui/theme";
import { useOnboardingStore } from "../../src/store";

interface AllergenCard {
  id: string;
  emoji: string;
}

const ALLERGENS: AllergenCard[] = [
  { id: "gluten",    emoji: "🌾" },
  { id: "dairy",     emoji: "🥛" },
  { id: "eggs",      emoji: "🥚" },
  { id: "nuts",      emoji: "🌰" },
  { id: "peanuts",   emoji: "🥜" },
  { id: "sesame",    emoji: "🌿" },
  { id: "fish",      emoji: "🐟" },
  { id: "shellfish", emoji: "🦐" },
  { id: "soy",       emoji: "🫘" },
  { id: "celery",    emoji: "🌱" },
  { id: "mustard",   emoji: "🌼" },
  { id: "sulphites", emoji: "🍷" },
];

export default function AllergiesScreen() {
  const { t } = useTranslation();
  const { draft, setField } = useOnboardingStore();

  function toggleAllergen(id: string) {
    const cur = draft.allergies;
    const next = cur.includes(id) ? cur.filter((a) => a !== id) : [...cur, id];
    setField("allergies", next);
    // Enforce strict mode when any allergy is selected
    if (next.length > 0 && !draft.allergyStrictMode) {
      setField("allergyStrictMode", true);
    }
  }

  const hasAllergies = draft.allergies.length > 0;
  // Cannot turn off strict mode when allergies are selected
  const canToggleStrict = !hasAllergies;

  return (
    <Screen>
      <View style={styles.header}>
        <ProgressDots total={11} current={7} />
        <Text style={styles.title}>{t("onboarding.allergies_title")}</Text>
        <Text style={styles.subtitle}>{t("onboarding.allergies_subtitle")}</Text>
      </View>

      <View style={styles.grid}>
        {ALLERGENS.map(({ id, emoji }) => {
          const active = draft.allergies.includes(id);
          const label = t(`onboarding.allergen_${id}`);
          return (
            <Pressable
              key={id}
              style={[styles.card, active && styles.cardActive]}
              onPress={() => toggleAllergen(id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
              accessibilityLabel={label}
            >
              <Text style={styles.cardEmoji}>{emoji}</Text>
              <Text style={[styles.cardLabel, active && styles.cardLabelActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.strictRow}>
        <View style={styles.strictText}>
          <Text style={styles.strictTitle}>{t("onboarding.strict_mode")}</Text>
          <Text style={styles.strictNote}>
            {hasAllergies
              ? t("onboarding.strict_required_note")
              : t("onboarding.strict_mode_note")}
          </Text>
        </View>
        <Switch
          value={draft.allergyStrictMode}
          onValueChange={(v) => { if (canToggleStrict) setField("allergyStrictMode", v); }}
          trackColor={{ false: colors.border, true: colors.accent }}
          thumbColor={colors.surface}
          disabled={!canToggleStrict}
          accessibilityLabel={t("onboarding.strict_mode")}
        />
      </View>

      <View style={styles.spacer} />

      <Button
        label={t("common.continue")}
        fullWidth
        onPress={() => router.push("/(onboarding)/dislikes")}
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
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingBottom: spacing.xl },
  card: {
    width: "30%",
    minHeight: 72,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingVertical: spacing.md,
    ...shadow.card,
  },
  cardActive: { backgroundColor: "#FEF3C7", borderColor: "#D97706" },
  cardEmoji: { fontSize: 22 },
  cardLabel: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.medium,
    color: colors.muted,
    textAlign: "center",
  },
  cardLabelActive: { color: "#D97706" },
  strictRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.md,
  },
  strictText: { flex: 1, gap: spacing.xs },
  strictTitle: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.medium,
    color: colors.text,
  },
  strictNote: { fontSize: typography.sizes.xs, color: colors.muted },
  spacer: { flex: 1 },
});
