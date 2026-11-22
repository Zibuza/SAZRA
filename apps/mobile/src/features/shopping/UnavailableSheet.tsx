import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { useRouter } from "expo-router";
import { usePlanStore } from "../../store";
import { INGREDIENT_NAMES } from "../../data/localIngredientNames";
import { colors, spacing, typography, radius, shadow } from "../../ui/theme";
import { getAffectedRecipes } from "../../../../../packages/core/src/planner/affected";
import type { AffectedSlot } from "../../../../../packages/core/src/planner/affected";
import { findSwapCandidates } from "../../../../../packages/core/src/planner/swap";
import { buildSwapRequest, resolveCookSlots } from "../plan/swapRequest";
import { weekdayIndex } from "../plan/MealBadge";
import { useUnavailableIngredients } from "./useUnavailable";

interface UnavailableSheetProps {
  /** the ingredient just marked NOT_AVAILABLE; null = closed */
  ingredientId: string | null;
  onClose: () => void;
}

function formatQty(a: AffectedSlot): string {
  return a.unit === "pcs" ? String(Math.round(a.qty * 10) / 10) : String(Math.round(a.qty));
}

/** After a NOT_AVAILABLE tap: list the planned dishes that need the ingredient, offer Replace or Skip per dish. */
export function UnavailableSheet({ ingredientId, onClose }: UnavailableSheetProps) {
  const { t, i18n } = useTranslation();
  const isKa = i18n.language === "ka";
  const router = useRouter();
  const revision = usePlanStore((s) => s.currentRevision);
  const unavailable = useUnavailableIngredients();
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  // slotKey → has at least one candidate free of every unavailable ingredient; absent = still checking
  const [hasAlternative, setHasAlternative] = useState<Map<string, boolean>>(new Map());

  const affected = useMemo(
    () => (revision && ingredientId ? getAffectedRecipes({ cookSlots: resolveCookSlots(revision) }, ingredientId) : []),
    [revision, ingredientId],
  );
  // the tapped ingredient may not have reached the store snapshot yet; always exclude it
  const exclude = useMemo(
    () => [...new Set([...unavailable, ...(ingredientId ? [ingredientId] : [])])].sort(),
    [unavailable, ingredientId],
  );

  useEffect(() => {
    setSkipped(new Set());
    setHasAlternative(new Map());
    if (!revision || affected.length === 0) return;
    const timer = setTimeout(() => {
      const found = new Map<string, boolean>();
      for (const a of affected) {
        found.set(a.slotKey, findSwapCandidates(buildSwapRequest(revision, a.slotKey, exclude)).length > 0);
      }
      setHasAlternative(found);
    }, 0);
    return () => clearTimeout(timer);
  }, [revision, affected, exclude]);

  // nothing in the plan needs it: no question to ask
  useEffect(() => {
    if (ingredientId && revision && affected.length === 0) onClose();
  }, [ingredientId, revision, affected, onClose]);

  if (!ingredientId || affected.length === 0) return null;

  const names = INGREDIENT_NAMES.get(ingredientId);
  const ingredientName = names ? (isKa ? names.ka : names.en) : ingredientId;
  const dayNames = t("week.day_names", { returnObjects: true }) as string[];

  const handleReplace = (a: AffectedSlot) => {
    onClose();
    router.navigate({ pathname: "/(tabs)/week", params: { highlightSlot: a.slotKey, excludeIngredient: ingredientId } });
  };

  const handleSkip = (a: AffectedSlot) => {
    const next = new Set(skipped).add(a.slotKey);
    setSkipped(next);
    if (affected.every((x) => next.has(x.slotKey))) onClose();
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <Text style={styles.title}>{t("unavailable.title", { name: ingredientName })}</Text>
        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {affected.map((a) => {
            const alt = hasAlternative.get(a.slotKey);
            const isSkipped = skipped.has(a.slotKey);
            return (
              <View key={a.slotKey} style={[styles.row, isSkipped && styles.rowSkipped]}>
                <Text style={styles.recipeName} numberOfLines={2}>{isKa ? a.recipeTitle_ka : a.recipeTitle_en}</Text>
                <Text style={styles.meta}>
                  {`${dayNames[weekdayIndex(a.date)] ?? a.date} · ${t(`week.meal_${a.mealType}`)} · ${t("unavailable.needs_qty", {
                    qty: formatQty(a),
                    unit: t(`unavailable.unit_${a.unit}`),
                  })}`}
                </Text>
                {isSkipped ? (
                  <Text style={styles.meta}>{t("unavailable.skipped")}</Text>
                ) : (
                  <View style={styles.actions}>
                    {alt === undefined && <ActivityIndicator size="small" color={colors.accent} />}
                    {alt === false && <Text style={styles.noAlt}>{t("unavailable.no_alternative")}</Text>}
                    {alt === true && (
                      <Pressable style={styles.replaceBtn} onPress={() => handleReplace(a)}>
                        <Text style={styles.replaceText}>{t("unavailable.replace")}</Text>
                      </Pressable>
                    )}
                    <Pressable style={styles.skipBtn} onPress={() => handleSkip(a)}>
                      <Text style={styles.skipText}>{t("unavailable.skip")}</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
        <Pressable style={styles.skipAllBtn} onPress={onClose}>
          <Text style={styles.skipText}>{t("unavailable.skip_all")}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: "75%",
    paddingBottom: spacing.lg,
    ...shadow.card,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: colors.border,
    borderRadius: radius.full,
    alignSelf: "center",
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  title: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.semibold,
    color: colors.text,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  list: { flexGrow: 0 },
  listContent: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  row: { paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.xs },
  rowSkipped: { opacity: 0.5 },
  recipeName: { fontSize: typography.sizes.md, fontWeight: typography.weights.medium, color: colors.text },
  meta: { fontSize: typography.sizes.sm, color: colors.muted },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginTop: spacing.xs },
  noAlt: { flex: 1, fontSize: typography.sizes.sm, color: colors.error },
  replaceBtn: { backgroundColor: colors.accent, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md },
  replaceText: { fontSize: typography.sizes.sm, color: colors.surface, fontWeight: typography.weights.semibold },
  skipBtn: { borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md },
  skipText: { fontSize: typography.sizes.sm, color: colors.text, fontWeight: typography.weights.medium, textAlign: "center" },
  skipAllBtn: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
