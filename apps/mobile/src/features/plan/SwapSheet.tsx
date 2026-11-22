import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import type { SerializedCookSlot } from "../../store";
import { usePlanStore, cookSlotKey } from "../../store";
import { useOnboardingStore } from "../../store";
import { MoneyText } from "../../ui";
import { colors, spacing, typography, radius, shadow } from "../../ui/theme";
import { loadLocalCatalog } from "../../data/catalog";
import { localRecipes } from "../../data/localRecipes";
import { findSwapCandidates } from "../../../../../packages/core/src/planner/swap";
import type { SwapCandidate, SwapRequest } from "../../../../../packages/core/src/planner/swap";
import type { SwapCookSlot } from "../../../../../packages/core/src/planner/swap";
import type { Household, Diet } from "../../../../../packages/core/src/suitability/evaluate";
import type { MealType } from "../../../../../packages/core/src/planner/slots";
import type { Recipe } from "../../../../../packages/core/src/recipes/schema";
import type { PlanRequest } from "@sazra/core";

const DIET_MAP: Record<string, Diet> = {
  vegetarian: "vegetarian",
  vegan: "vegan",
  none: "none",
};

function buildHousehold(req: PlanRequest): Household & { adults: number; children: number; childFactor?: number; hasFridge: boolean } {
  const equipment = (Object.entries(req.kitchen) as [string, boolean][])
    .filter(([, v]) => v)
    .map(([k]) => k);
  const diet: Diet = req.diets.reduce<Diet>((d, s) => DIET_MAP[s] ?? d, "none");
  const servings = req.adults + req.children * 0.6;
  return {
    allergens: req.allergies,
    excludedIngredientIds: req.dislikes.filter((d) => d.level === "never").map((d) => d.ingredientId),
    diet,
    servings,
    adults: req.adults,
    children: req.children,
    equipment,
    maxTotalMin: req.maxCookingMinutes,
    cuisinePreferences: req.cuisinePreferences,
    softDislikeIngredientIds: req.dislikes.filter((d) => d.level === "avoid").map((d) => d.ingredientId),
    strictAllergen: req.allergyStrictMode,
    hasFridge: req.kitchen.fridge,
  };
}

function formatDelta(deltaTetri: number, t: ReturnType<typeof useTranslation>["t"]): string {
  const gel = Math.abs(deltaTetri) / 100;
  const formatted = gel.toFixed(2);
  if (deltaTetri < 0) return t("swap.cheaper", { amount: formatted });
  if (deltaTetri > 0) return t("swap.pricier", { amount: formatted });
  return "±₾0.00";
}

interface SwapSheetProps {
  slot: SerializedCookSlot | null;
  visible: boolean;
  onClose: () => void;
}

export function SwapSheet({ slot, visible, onClose }: SwapSheetProps) {
  const { t, i18n } = useTranslation();
  const isKa = i18n.language === "ka";
  const revision = usePlanStore((s) => s.currentRevision);
  const previousRevision = usePlanStore((s) => s.previousRevision);
  const applySwap = usePlanStore((s) => s.applySwap);
  const undoSwap = usePlanStore((s) => s.undoSwap);
  const draft = useOnboardingStore((s) => s.draft);

  const [candidates, setCandidates] = useState<SwapCandidate[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible || !slot || !revision) return;

    setLoading(true);
    setCandidates([]);

    // Build full cook slots (batches) from serialized slots + recipe lookup
    const cookSlots: SwapCookSlot[] = [];
    for (const s of revision.cookSlots) {
      const recipe = localRecipes.find((r: Recipe) => r.id === s.recipeId);
      if (recipe) {
        cookSlots.push({
          id: s.id,
          date: s.date,
          mealType: s.mealType as MealType,
          recipe,
          servings: s.servings,
          feeds: s.feeds,
          eatenAs: s.eatenAs as MealType[] | undefined,
          type: s.type,
        });
      }
    }

    const catalogData = loadLocalCatalog(revision.request.branchId);
    const household = buildHousehold(revision.request);

    const dates = [...new Set(revision.cookSlots.map((s) => s.date))].sort();
    const mealTypes = [...new Set(revision.cookSlots.map((s) => s.mealType))] as MealType[];

    const req: SwapRequest = {
      slotKey: cookSlotKey(slot),
      cookSlots,
      dates,
      mealTypes,
      household,
      recipes: catalogData.recipes,
      context: catalogData.context,
      pantryBatches: [],
      catalog: catalogData.catalog,
      branchId: revision.request.branchId,
      now: new Date(),
    };

    // Run off the main thread via setTimeout to avoid blocking
    setTimeout(() => {
      try {
        const result = findSwapCandidates(req);
        setCandidates(result);
      } finally {
        setLoading(false);
      }
    }, 0);
  }, [visible, slot, revision]);

  const handleApply = (candidate: SwapCandidate) => {
    if (!slot) return;
    applySwap(cookSlotKey(slot), candidate, candidate.recipe);
    onClose();
  };

  const handleUndo = () => {
    undoSwap();
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={styles.title}>{t("swap.title")}</Text>
          <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel={t("swap.close")}>
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>

        {previousRevision && (
          <Pressable style={styles.undoBtn} onPress={handleUndo}>
            <Text style={styles.undoText}>{t("swap.undo")}</Text>
          </Pressable>
        )}

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.accent} />
            <Text style={styles.loadingText}>{t("swap.loading")}</Text>
          </View>
        ) : candidates.length === 0 ? (
          <View style={styles.center}>
            <Text style={styles.emptyText}>{t("swap.no_alternatives")}</Text>
          </View>
        ) : (
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {candidates.map((c) => {
              const title = isKa ? c.recipe.title_ka : c.recipe.title_en;
              const deltaLabel = formatDelta(c.deltaTetri, t);
              const isCheaper = c.deltaTetri < 0;
              return (
                <View key={c.recipe.id} style={styles.row}>
                  <View style={styles.rowText}>
                    <Text style={styles.recipeName} numberOfLines={2}>{title}</Text>
                    <Text style={[styles.delta, isCheaper ? styles.deltaCheaper : styles.deltaPricier]}>
                      {deltaLabel}
                    </Text>
                  </View>
                  <Pressable
                    style={styles.applyBtn}
                    onPress={() => handleApply(c)}
                    accessibilityLabel={t("swap.apply")}
                  >
                    <Text style={styles.applyText}>{t("swap.apply")}</Text>
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    maxHeight: "70%",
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
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.text,
  },
  closeBtn: {
    padding: spacing.sm,
  },
  closeText: {
    fontSize: typography.sizes.md,
    color: colors.muted,
  },
  undoBtn: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent,
    alignItems: "center",
  },
  undoText: {
    fontSize: typography.sizes.sm,
    color: colors.accent,
    fontWeight: typography.weights.medium,
  },
  center: {
    padding: spacing.xxxl,
    alignItems: "center",
    gap: spacing.sm,
  },
  loadingText: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
  },
  emptyText: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowText: {
    flex: 1,
    gap: spacing.xs,
  },
  recipeName: {
    fontSize: typography.sizes.md,
    color: colors.text,
    fontWeight: typography.weights.medium,
  },
  delta: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
  },
  deltaCheaper: {
    color: colors.success,
  },
  deltaPricier: {
    color: colors.error,
  },
  applyBtn: {
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  applyText: {
    fontSize: typography.sizes.sm,
    color: colors.surface,
    fontWeight: typography.weights.semibold,
  },
});
