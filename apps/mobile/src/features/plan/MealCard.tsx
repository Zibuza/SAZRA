import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { SerializedCookSlot } from "../../store";
import type { BasketLine } from "../../../../../packages/core/src/pricing/basket";
import { MoneyText } from "../../ui";
import { colors, spacing, typography, cardStyle, radius } from "../../ui/theme";
import { localRecipes } from "../../data/localRecipes";
import type { MealSlotType } from "../../../../../packages/core/src/planner/search";
import { MealBadge } from "./MealBadge";

const MEAL_TYPE_KEYS: Record<string, string> = {
  breakfast: "week.meal_breakfast",
  lunch: "week.meal_lunch",
  dinner: "week.meal_dinner",
};

function recipePriceTetri(
  recipeId: string,
  basketLines: BasketLine[],
): number | null {
  const recipe = localRecipes.find((r) => r.id === recipeId);
  if (!recipe) return null;
  const ingredientIds = recipe.ingredients
    .filter((i) => !i.optional)
    .map((i) => i.ingredientId);
  let total = 0;
  for (const id of ingredientIds) {
    const line = basketLines.find((l) => l.ingredientId === id);
    if (!line || line.lineTetri === null) return null;
    total += line.lineTetri;
  }
  return total;
}

interface MealCardProps {
  slot: SerializedCookSlot;
  basketLines: BasketLine[];
  onPress: () => void;
  onSwap?: () => void;
  /** meal-prep badge; absent on revisions saved before S6.6 */
  type?: MealSlotType;
  /** leftovers: date the food was prepared */
  cookDate?: string;
  /** replace = the shopping list sent the user here to swap it; unavailable = needs a missing ingredient */
  flag?: "replace" | "unavailable";
}

export function MealCard({ slot, basketLines, onPress, onSwap, type, cookDate, flag }: MealCardProps) {
  const { t, i18n } = useTranslation();
  const isKa = i18n.language === "ka";
  const title = isKa ? slot.recipeTitle_ka : slot.recipeTitle_en;
  const recipe = localRecipes.find((r) => r.id === slot.recipeId);
  const isLeftover = type === "leftover";
  // a leftover was bought with its cooking day; pricing it again would double count
  const priceTetri = isLeftover ? null : recipePriceTetri(slot.recipeId, basketLines);
  const mealLabel = t(MEAL_TYPE_KEYS[slot.mealType] ?? slot.mealType);

  return (
    <Pressable style={[styles.card, flag === "replace" && styles.cardReplace]} onPress={onPress} accessibilityRole="button">
      {type && <MealBadge type={type} cookDate={cookDate} />}
      {flag === "replace" && (
        <Text style={[styles.flag, styles.flagReplace]}>{t("unavailable.needs_replacement")}</Text>
      )}
      {flag === "unavailable" && (
        <Text style={[styles.flag, styles.flagWarning]}>{t("unavailable.ingredient_unavailable")}</Text>
      )}
      <View style={styles.topRow}>
        <Text style={styles.mealType}>{mealLabel}</Text>
        {recipe && !isLeftover && (
          <Text style={styles.time}>
            {t("week.prep_min", { min: recipe.activeMin })}
          </Text>
        )}
      </View>
      <Text style={styles.title} numberOfLines={2}>{title}</Text>
      <View style={styles.bottomRow}>
        {isLeftover ? (
          <Text style={styles.priceMissing}>{t("week.price_in_cook_day")}</Text>
        ) : priceTetri !== null ? (
          <MoneyText tetri={priceTetri} size="sm" />
        ) : (
          <Text style={styles.priceMissing}>{t("week.price_missing")}</Text>
        )}
        {onSwap && (
          <Pressable onPress={onSwap} style={styles.swapBtn} accessibilityLabel="swap meal">
            <Text style={styles.swapIcon}>⇄</Text>
          </Pressable>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    ...cardStyle,
    marginBottom: spacing.sm,
  },
  cardReplace: {
    borderColor: colors.error,
    borderWidth: 2,
  },
  flag: {
    alignSelf: "flex-start",
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    overflow: "hidden",
    marginBottom: spacing.xs,
  },
  flagReplace: {
    color: colors.surface,
    backgroundColor: colors.error,
  },
  flagWarning: {
    color: "#92400E",
    backgroundColor: "#FEF3C7",
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  mealType: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.accent,
    textTransform: "uppercase",
  },
  time: {
    fontSize: typography.sizes.xs,
    color: colors.muted,
  },
  title: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.medium,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  priceMissing: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
    fontStyle: "italic",
  },
  swapBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  swapIcon: {
    fontSize: typography.sizes.md,
    color: colors.accent,
  },
});
