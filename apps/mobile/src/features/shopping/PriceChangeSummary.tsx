// Screen 33 (simplified): lists lines where the current price differs from the planned price.

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import type { LineDelta } from "../../../../../packages/core/src/shopping/totals";
import type { BasketLine } from "../../../../../packages/core/src/pricing/basket";
import { INGREDIENT_NAMES } from "../../data/localIngredientNames";
import { colors, spacing, typography, cardStyle } from "../../ui/theme";

interface PriceChangeSummaryProps {
  lineDeltas: LineDelta[];
  /** The current basket lines (carry observedAt). */
  currentLines: BasketLine[];
}

export function PriceChangeSummary({ lineDeltas, currentLines }: PriceChangeSummaryProps) {
  const { t, i18n } = useTranslation();
  const isKa = i18n.language === "ka";

  const changed = lineDeltas.filter(
    (d) => d.plannedLineTetri !== null && d.currentLineTetri !== null && d.deltaTetri !== 0,
  );

  if (changed.length === 0) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t("spending.price_changes", { count: changed.length })}</Text>
      {changed.map((delta) => {
        const names = INGREDIENT_NAMES.get(delta.ingredientId);
        const name = names ? (isKa ? names.ka : names.en) : delta.ingredientId;
        const currentLine = currentLines.find((l) => l.ingredientId === delta.ingredientId);
        const observedAt = currentLine?.observedAt;
        const up = (delta.deltaTetri ?? 0) > 0;

        return (
          <View key={delta.ingredientId} style={styles.row}>
            <Text style={styles.name} numberOfLines={1}>{name}</Text>
            <View style={styles.prices}>
              <Text style={styles.oldPrice}>
                {formatTetri(delta.plannedLineTetri)}
              </Text>
              <Text style={[styles.arrow, up ? styles.up : styles.down]}>
                {up ? "↑" : "↓"}
              </Text>
              <Text style={[styles.newPrice, up ? styles.up : styles.down]}>
                {formatTetri(delta.currentLineTetri)}
              </Text>
            </View>
            {observedAt && (
              <Text style={styles.observedAt}>
                {new Date(observedAt).toLocaleDateString()}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

function formatTetri(tetri: number | null): string {
  if (tetri === null) return "—";
  return `${Math.trunc(tetri / 100)}.${String(Math.abs(tetri % 100)).padStart(2, "0")} ₾`;
}

const styles = StyleSheet.create({
  card: {
    ...cardStyle,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  title: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.muted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  name: {
    flex: 1,
    fontSize: typography.sizes.sm,
    color: colors.text,
  },
  prices: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  oldPrice: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
    textDecorationLine: "line-through",
  },
  newPrice: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
  },
  arrow: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
  },
  up: {
    color: colors.error,
  },
  down: {
    color: colors.success,
  },
  observedAt: {
    fontSize: typography.sizes.xs,
    color: colors.muted,
  },
});
