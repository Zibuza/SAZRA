import React from "react";
import { StyleSheet, Text, View, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen, Button } from "../../src/ui";
import { colors, spacing, typography, radius, shadow } from "../../src/ui/theme";
import { useOnboardingStore } from "../../src/store";

interface MealOption {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bgColor: string;
}

const MEAL_OPTIONS: MealOption[] = [
  { id: "breakfast", icon: "sunny-outline",      color: "#D97706", bgColor: "#FEF3C7" },
  { id: "lunch",     icon: "restaurant-outline", color: "#16A34A", bgColor: "#DCFCE7" },
  { id: "dinner",    icon: "moon-outline",       color: "#EA580C", bgColor: "#FFEDD5" },
  { id: "snack",     icon: "nutrition-outline",  color: "#DB2777", bgColor: "#FCE7F3" },
];

export default function MealsScreen() {
  const { t } = useTranslation();
  const { draft, setField } = useOnboardingStore();

  function toggle(id: string) {
    const current = draft.mealTypes;
    if (current.includes(id)) {
      setField("mealTypes", current.filter((m) => m !== id));
    } else {
      setField("mealTypes", [...current, id]);
    }
  }

  const canContinue = draft.mealTypes.length > 0;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.step}>5 / 6</Text>
        <Text style={styles.title}>{t("onboarding.meals_title")}</Text>
        <Text style={styles.subtitle}>{t("onboarding.meals_subtitle")}</Text>
      </View>

      <View style={styles.grid}>
        {MEAL_OPTIONS.map((meal) => {
          const isSelected = draft.mealTypes.includes(meal.id);
          const label = t(`onboarding.meal_${meal.id}`);
          return (
            <Pressable
              key={meal.id}
              style={[
                styles.chip,
                { backgroundColor: isSelected ? meal.bgColor : colors.surface },
                { borderColor: isSelected ? meal.color : colors.border },
              ]}
              onPress={() => toggle(meal.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isSelected }}
              accessibilityLabel={label}
            >
              <Ionicons name={meal.icon} size={28} color={isSelected ? meal.color : colors.muted} />
              <Text style={[styles.chipLabel, isSelected && { color: meal.color }]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.spacer} />

      <Button
        label={t("common.continue")}
        fullWidth
        disabled={!canContinue}
        onPress={() => router.push("/(onboarding)/schedule")}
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
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  chip: {
    width: "47%",
    minHeight: 96,
    borderRadius: radius.lg,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    ...shadow.card,
  },
  chipEmoji: {
    fontSize: 28,
  },
  chipLabel: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.semibold,
    color: colors.muted,
  },
  spacer: {
    flex: 1,
  },
});
