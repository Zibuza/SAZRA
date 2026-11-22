import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { Recipe, RecipeIngredient } from "../../../../../packages/core/src/recipes/schema";
import type { BasketLine } from "../../../../../packages/core/src/pricing/basket";
import { MoneyText, StatusBadge } from "../../ui";
import { colors, spacing, typography, cardStyle, radius } from "../../ui/theme";
import { INGREDIENT_NAMES } from "../../data/localIngredientNames";
import { localRecipes } from "../../data/localRecipes";
import { usePantryStore, usePlanStore } from "../../store";

function ingredientName(id: string, isKa: boolean): string {
  const names = INGREDIENT_NAMES.get(id);
  if (!names) return id;
  return isKa ? names.ka : names.en;
}

function formatQty(qty: number, unit: string, scale: number): string {
  const scaled = qty * scale;
  if (unit === "g" && scaled >= 1000) return `${(scaled / 1000).toFixed(1)} კგ`;
  if (unit === "ml" && scaled >= 1000) return `${(scaled / 1000).toFixed(1)} ლ`;
  if (unit === "pcs") return `${Math.round(scaled)} ც`;
  return `${Math.round(scaled)} ${unit}`;
}

function equipmentName(key: string, isKa: boolean): string {
  const names: Record<string, [string, string]> = {
    stove: ["გაზქურა", "Stove"],
    oven: ["ღუმელი", "Oven"],
    microwave: ["მიკროტალღური", "Microwave"],
    fridge: ["მაცივარი", "Fridge"],
    freezer: ["საყინულე", "Freezer"],
    airFryer: ["აერო გრილი", "Air Fryer"],
  };
  const pair = names[key];
  if (!pair) return key;
  return isKa ? pair[0] : pair[1];
}

interface RecipeDetailProps {
  recipeId: string;
  servings: number;
  cookSlotId?: string;
}

export function RecipeDetail({ recipeId, servings, cookSlotId }: RecipeDetailProps) {
  const { t, i18n } = useTranslation();
  const isKa = i18n.language === "ka";
  const revision = usePlanStore((s) => s.currentRevision);
  const cookedSlotIds = usePantryStore((s) => s.cookedSlotIds);
  const markCooked = usePantryStore((s) => s.markCooked);
  const [cookError, setCookError] = useState<string | null>(null);

  const recipe = localRecipes.find((r) => r.id === recipeId);
  if (!recipe) return <Text style={styles.missing}>Recipe not found</Text>;

  const scale = servings / recipe.baseServings;
  const basketLines = revision?.basket.lines ?? [];

  const title = isKa ? recipe.title_ka : recipe.title_en;

  let recipeTotalTetri: number | null = 0;
  for (const ing of recipe.ingredients.filter((i) => !i.optional)) {
    const line = basketLines.find((l) => l.ingredientId === ing.ingredientId);
    if (!line || line.lineTetri === null) {
      recipeTotalTetri = null;
      break;
    }
    recipeTotalTetri += line.lineTetri;
  }

  const alreadyCooked = cookSlotId ? cookedSlotIds.includes(cookSlotId) : false;

  function handleMarkCooked() {
    if (!cookSlotId || alreadyCooked) return;
    // Consume only fully pantry-covered ingredients (packCount === 0 in basket)
    const basketByIng = new Map(basketLines.map((l) => [l.ingredientId, l]));
    const consumptions = recipe!.ingredients
      .filter((ing) => !ing.optional)
      .flatMap((ing) => {
        const line = basketByIng.get(ing.ingredientId);
        if (line && line.packCount === 0) {
          return [{ ingredientId: ing.ingredientId, qty: ing.qty * scale }];
        }
        return [];
      });
    const result = markCooked(cookSlotId, consumptions);
    if (!result.ok) setCookError(t("pantry.consume_failed"));
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Text style={styles.title}>{title}</Text>

      <View style={styles.timesRow}>
        <View style={styles.timeBadge}>
          <Text style={styles.timeLabel}>{t("recipe.active_time", { min: recipe.activeMin })}</Text>
        </View>
        <View style={styles.timeBadge}>
          <Text style={styles.timeLabel}>{t("recipe.total_time", { min: recipe.totalMin })}</Text>
        </View>
        <Text style={styles.servingsLabel}>{t("recipe.servings", { count: servings })}</Text>
      </View>

      {recipe.equipment.required.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("recipe.equipment")}</Text>
          <View style={styles.equipmentRow}>
            {recipe.equipment.required.map((eq) => (
              <View key={eq} style={styles.equipBadge}>
                <Text style={styles.equipText}>{equipmentName(eq, isKa)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t("recipe.price_contribution")}</Text>
        <View style={styles.priceCard}>
          {recipeTotalTetri !== null ? (
            <MoneyText tetri={recipeTotalTetri} size="lg" />
          ) : (
            <Text style={styles.priceMissing}>{t("week.price_missing")}</Text>
          )}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t("recipe.ingredients")}</Text>
        {recipe.ingredients.map((ing, i) => (
          <IngredientRow
            key={`${ing.ingredientId}-${i}`}
            ingredient={ing}
            scale={scale}
            isKa={isKa}
            basketLine={basketLines.find((l) => l.ingredientId === ing.ingredientId)}
            t={t}
          />
        ))}
      </View>

      {recipe.declaredAllergens.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t("recipe.allergens")}</Text>
          <View style={styles.allergenRow}>
            {recipe.declaredAllergens.map((a) => (
              <StatusBadge key={a} status="warning" label={a} />
            ))}
          </View>
        </View>
      )}

      {cookSlotId && (
        <View style={styles.section}>
          {alreadyCooked ? (
            <View style={styles.cookedBadge}>
              <Text style={styles.cookedText}>✓ {t("pantry.already_cooked")}</Text>
            </View>
          ) : (
            <TouchableOpacity style={styles.cookBtn} onPress={handleMarkCooked} activeOpacity={0.8}>
              <Text style={styles.cookBtnText}>{t("pantry.mark_cooked")}</Text>
            </TouchableOpacity>
          )}
          {cookError && <Text style={styles.cookError}>{cookError}</Text>}
        </View>
      )}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t("recipe.steps")}</Text>
        {recipe.steps.map((step) => (
          <View key={step.n} style={styles.stepRow}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepN}>{step.n}</Text>
            </View>
            <Text style={styles.stepText}>
              {isKa ? step.text_ka : step.text_en}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function IngredientRow({
  ingredient,
  scale,
  isKa,
  basketLine,
  t,
}: {
  ingredient: RecipeIngredient;
  scale: number;
  isKa: boolean;
  basketLine: BasketLine | undefined;
  t: ReturnType<typeof useTranslation>["t"];
}) {
  const name = ingredientName(ingredient.ingredientId, isKa);
  const qty = formatQty(ingredient.qty, ingredient.unit, scale);
  const hasPrice = basketLine?.lineTetri !== null && basketLine?.lineTetri !== undefined;

  return (
    <View style={styles.ingRow}>
      <View style={styles.ingInfo}>
        <Text style={styles.ingName}>
          {name}
          {ingredient.optional ? (
            <Text style={styles.ingOptional}> ({t("recipe.optional")})</Text>
          ) : null}
        </Text>
        {ingredient.state ? (
          <Text style={styles.ingState}>{ingredient.state}</Text>
        ) : null}
      </View>
      <Text style={styles.ingQty}>{qty}</Text>
      <View style={styles.ingPrice}>
        {hasPrice ? (
          <MoneyText tetri={basketLine!.lineTetri} size="sm" />
        ) : (
          <Text style={styles.priceMissing}>{t("week.price_missing")}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  title: {
    fontSize: typography.sizes.xxl,
    fontWeight: typography.weights.bold,
    color: colors.text,
    marginBottom: spacing.md,
  },
  missing: {
    fontSize: typography.sizes.md,
    color: colors.error,
    padding: spacing.lg,
  },
  timesRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: spacing.lg,
    flexWrap: "wrap",
  },
  timeBadge: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  timeLabel: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
  },
  servingsLabel: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
    fontWeight: typography.weights.medium,
  },
  section: { marginBottom: spacing.xl },
  sectionTitle: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  equipmentRow: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  equipBadge: {
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  equipText: {
    fontSize: typography.sizes.sm,
    color: colors.text,
  },
  priceCard: {
    ...cardStyle,
    alignItems: "center",
    paddingVertical: spacing.md,
  },
  priceMissing: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
    fontStyle: "italic",
  },
  ingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  ingInfo: { flex: 1 },
  ingName: {
    fontSize: typography.sizes.md,
    color: colors.text,
  },
  ingOptional: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
    fontStyle: "italic",
  },
  ingState: {
    fontSize: typography.sizes.xs,
    color: colors.muted,
  },
  ingQty: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
    fontWeight: typography.weights.medium,
    minWidth: 60,
    textAlign: "right",
    marginRight: spacing.sm,
  },
  ingPrice: {
    minWidth: 70,
    alignItems: "flex-end",
  },
  allergenRow: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  stepRow: {
    flexDirection: "row",
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  stepN: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: "#fff",
  },
  stepText: {
    flex: 1,
    fontSize: typography.sizes.md,
    color: colors.text,
    lineHeight: 22,
  },
  cookBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  cookBtnText: {
    color: "#fff",
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.semibold,
  },
  cookedBadge: {
    backgroundColor: colors.success + "20",
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  cookedText: {
    color: colors.success,
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.semibold,
  },
  cookError: {
    fontSize: typography.sizes.sm,
    color: colors.error,
    marginTop: spacing.xs,
    textAlign: "center",
  },
});
