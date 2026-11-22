// Screen 29 (simplified): planned total, current estimate and paid so far side by side.

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { colors, spacing, typography, cardStyle } from "../../ui/theme";

interface SpendingColumn {
  label: string;
  tetri: number | null;
}

function AmountCell({ label, tetri }: SpendingColumn) {
  const { t } = useTranslation();
  const displayText = tetri !== null
    ? `${Math.trunc(tetri / 100)}.${String(Math.abs(tetri % 100)).padStart(2, "0")} ₾`
    : t("spending.price_unknown");

  return (
    <View style={styles.cell}>
      <Text style={styles.cellLabel}>{label}</Text>
      <Text style={[styles.cellAmount, tetri === null && styles.cellAmountNull]}>
        {displayText}
      </Text>
    </View>
  );
}

interface SpendingReviewProps {
  plannedTotalTetri: number | null;
  currentTotalTetri: number | null;
  paidSoFarTetri: number;
  lastRepricedAt: string | null;
}

export function SpendingReview({
  plannedTotalTetri,
  currentTotalTetri,
  paidSoFarTetri,
  lastRepricedAt,
}: SpendingReviewProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t("spending.title")}</Text>
      <View style={styles.row}>
        <AmountCell label={t("spending.planned")} tetri={plannedTotalTetri} />
        <View style={styles.divider} />
        <AmountCell label={t("spending.current")} tetri={currentTotalTetri} />
        <View style={styles.divider} />
        <AmountCell label={t("spending.paid")} tetri={paidSoFarTetri} />
      </View>
      {lastRepricedAt && (
        <Text style={styles.repricedAt}>
          {t("common.observed_at", { date: new Date(lastRepricedAt).toLocaleDateString() })}
        </Text>
      )}
    </View>
  );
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
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  cell: {
    flex: 1,
    alignItems: "center",
    gap: spacing.xs,
  },
  cellLabel: {
    fontSize: typography.sizes.xs,
    color: colors.muted,
    textAlign: "center",
  },
  cellAmount: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.semibold,
    color: colors.text,
    textAlign: "center",
  },
  cellAmountNull: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
    fontWeight: typography.weights.regular,
  },
  divider: {
    width: 1,
    backgroundColor: colors.border,
    alignSelf: "stretch",
    marginHorizontal: spacing.xs,
  },
  repricedAt: {
    fontSize: typography.sizes.xs,
    color: colors.muted,
    textAlign: "right",
  },
});
