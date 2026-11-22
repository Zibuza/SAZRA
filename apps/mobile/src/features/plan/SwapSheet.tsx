import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
import { colors, spacing, typography, radius, shadow } from "../../ui/theme";
import { INGREDIENT_NAMES } from "../../data/localIngredientNames";
import { findSwapCandidates } from "../../../../../packages/core/src/planner/swap";
import type { SwapCandidate } from "../../../../../packages/core/src/planner/swap";
import { buildSwapRequest, unavailableUsedBy } from "./swapRequest";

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
  /** ingredients no candidate may contain (replace-unavailable flow); empty = normal swap */
  excludeIngredients?: string[];
  /** every ingredient currently marked NOT_AVAILABLE; a swap onto one of them warns at once */
  unavailableIngredients?: string[];
  /** called after a candidate was applied */
  onSwapped?: () => void;
}

export function SwapSheet({ slot, visible, onClose, excludeIngredients, unavailableIngredients, onSwapped }: SwapSheetProps) {
  const { t, i18n } = useTranslation();
  const isKa = i18n.language === "ka";
  const revision = usePlanStore((s) => s.currentRevision);
  const previousRevision = usePlanStore((s) => s.previousRevision);
  const applySwap = usePlanStore((s) => s.applySwap);
  const undoSwap = usePlanStore((s) => s.undoSwap);

  const [candidates, setCandidates] = useState<SwapCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const excludeKey = (excludeIngredients ?? []).join(",");

  useEffect(() => {
    if (!visible || !slot || !revision) return;

    setLoading(true);
    setCandidates([]);
    const req = buildSwapRequest(revision, cookSlotKey(slot), excludeKey ? excludeKey.split(",") : []);

    // Run off the main thread via setTimeout to avoid blocking
    setTimeout(() => {
      try {
        setCandidates(findSwapCandidates(req));
      } finally {
        setLoading(false);
      }
    }, 0);
  }, [visible, slot, revision, excludeKey]);

  const handleApply = (candidate: SwapCandidate) => {
    if (!slot) return;
    applySwap(cookSlotKey(slot), candidate, candidate.recipe);
    onClose();
    onSwapped?.();
    // the new dish needs something already marked missing: say so now, not at the shelf
    const clash = unavailableUsedBy(candidate.recipe.id, unavailableIngredients ?? []);
    if (clash.length > 0) {
      const names = clash.map((id) => {
        const n = INGREDIENT_NAMES.get(id);
        return n ? (isKa ? n.ka : n.en) : id;
      });
      Alert.alert(t("unavailable.new_recipe_warning_title"), t("unavailable.new_recipe_warning", { names: names.join(", ") }), [
        { text: t("unavailable.ok") },
      ]);
    }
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
            <Text style={styles.emptyText}>
              {excludeKey ? t("unavailable.no_alternative") : t("swap.no_alternatives")}
            </Text>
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
