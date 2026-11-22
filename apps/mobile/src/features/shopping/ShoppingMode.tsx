import React, { useState, useMemo } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import type { BasketLine } from "../../../../../packages/core/src/pricing/basket";
import type { LineStatus, ShoppingLineState } from "../../../../../packages/core/src/shopping/session";
import { INGREDIENT_NAMES } from "../../data/localIngredientNames";
import { LOCAL_SKUS } from "../../data/localSkus";
import { MoneyText } from "../../ui/MoneyText";
import { colors, spacing, typography, radius, cardStyle } from "../../ui/theme";

interface ShoppingModeProps {
  lines: BasketLine[];
  lineStates: Map<string, ShoppingLineState>;
  onCheck: (lineId: string) => void;
  onUncheck: (lineId: string) => void;
  onPaid: (lineId: string, paidTetri: number) => void;
  onWeighed: (lineId: string, quantity: number, paidTetri: number) => void;
  onNotAvailable: (lineId: string) => void;
}

interface ModeItem {
  line: BasketLine;
  nameKa: string;
  nameEn: string;
  isWeighed: boolean;
  lineStatus: LineStatus;
  paidTetri: number | null;
  actualQuantity: number | null;
}

type ModalKind = "paid" | "weighed" | null;

const skuMap = new Map(LOCAL_SKUS.map((s) => [s.id, s]));

export function ShoppingMode({
  lines,
  lineStates,
  onCheck,
  onUncheck,
  onPaid,
  onWeighed,
  onNotAvailable,
}: ShoppingModeProps) {
  const { t, i18n } = useTranslation();
  const isKa = i18n.language === "ka";

  const [modalLine, setModalLine] = useState<string | null>(null);
  const [modalKind, setModalKind] = useState<ModalKind>(null);
  const [paidInput, setPaidInput] = useState("");
  const [weightInput, setWeightInput] = useState("");

  const items = useMemo<ModeItem[]>(() => {
    return lines
      .filter((l) => l.packCount > 0)
      .map((line) => {
        const names = INGREDIENT_NAMES.get(line.ingredientId);
        const sku = line.skuId ? skuMap.get(line.skuId) : undefined;
        const isWeighed = sku?.sold_by === "weight";
        const state = lineStates.get(line.ingredientId);
        return {
          line,
          nameKa: names?.ka ?? line.ingredientId,
          nameEn: names?.en ?? line.ingredientId,
          isWeighed,
          lineStatus: state?.status ?? "pending",
          paidTetri: state?.paidTetri ?? null,
          actualQuantity: state?.actualQuantity ?? null,
        };
      });
  }, [lines, lineStates]);

  function openModal(lineId: string, kind: ModalKind) {
    setModalLine(lineId);
    setModalKind(kind);
    setPaidInput("");
    setWeightInput("");
  }

  function closeModal() {
    setModalLine(null);
    setModalKind(null);
  }

  function submitPaid() {
    if (!modalLine) return;
    const gel = parseFloat(paidInput.replace(",", "."));
    if (isNaN(gel) || gel < 0) return;
    onPaid(modalLine, Math.round(gel * 100));
    onCheck(modalLine);
    closeModal();
  }

  function submitWeighed() {
    if (!modalLine) return;
    const gel = parseFloat(paidInput.replace(",", "."));
    const grams = parseFloat(weightInput.replace(",", "."));
    if (isNaN(gel) || gel < 0 || isNaN(grams) || grams <= 0) return;
    onWeighed(modalLine, Math.round(grams), Math.round(gel * 100));
    closeModal();
  }

  function handleToggle(item: ModeItem) {
    if (item.lineStatus === "checked") {
      onUncheck(item.line.ingredientId);
    } else if (item.lineStatus === "not_available") {
      onUncheck(item.line.ingredientId);
    } else {
      if (item.isWeighed) {
        openModal(item.line.ingredientId, "weighed");
      } else {
        openModal(item.line.ingredientId, "paid");
      }
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <FlatList
        data={items}
        keyExtractor={(item) => item.line.ingredientId}
        renderItem={({ item }) => (
          <ShoppingRow
            item={item}
            isKa={isKa}
            t={t}
            onToggle={() => handleToggle(item)}
            onMarkUnavailable={() => onNotAvailable(item.line.ingredientId)}
          />
        )}
        contentContainerStyle={styles.list}
      />

      <Modal visible={modalKind !== null} transparent animationType="slide" onRequestClose={closeModal}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            {modalKind === "paid" && (
              <>
                <Text style={styles.modalTitle}>{t("shopping.enter_paid")}</Text>
                <TextInput
                  style={styles.input}
                  placeholder={t("shopping.paid_label")}
                  placeholderTextColor={colors.muted}
                  keyboardType="decimal-pad"
                  value={paidInput}
                  onChangeText={setPaidInput}
                  autoFocus
                />
                <View style={styles.modalActions}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={closeModal}>
                    <Text style={styles.cancelText}>{t("common.cancel")}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.confirmBtn} onPress={submitPaid}>
                    <Text style={styles.confirmText}>{t("common.done")}</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
            {modalKind === "weighed" && (
              <>
                <Text style={styles.modalTitle}>{t("shopping.enter_weight")}</Text>
                <TextInput
                  style={styles.input}
                  placeholder={t("shopping.weight_label")}
                  placeholderTextColor={colors.muted}
                  keyboardType="decimal-pad"
                  value={weightInput}
                  onChangeText={setWeightInput}
                  autoFocus
                />
                <TextInput
                  style={[styles.input, { marginTop: spacing.sm }]}
                  placeholder={t("shopping.paid_label")}
                  placeholderTextColor={colors.muted}
                  keyboardType="decimal-pad"
                  value={paidInput}
                  onChangeText={setPaidInput}
                />
                <View style={styles.modalActions}>
                  <TouchableOpacity style={styles.cancelBtn} onPress={closeModal}>
                    <Text style={styles.cancelText}>{t("common.cancel")}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.confirmBtn} onPress={submitWeighed}>
                    <Text style={styles.confirmText}>{t("common.done")}</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function ShoppingRow({
  item,
  isKa,
  t,
  onToggle,
  onMarkUnavailable,
}: {
  item: ModeItem;
  isKa: boolean;
  t: (key: string) => string;
  onToggle: () => void;
  onMarkUnavailable: () => void;
}) {
  const name = isKa ? item.nameKa : item.nameEn;
  const checked = item.lineStatus === "checked";
  const unavailable = item.lineStatus === "not_available";

  return (
    <View style={[styles.row, (checked || unavailable) && styles.rowDone]}>
      <TouchableOpacity
        onPress={onToggle}
        style={styles.checkArea}
        activeOpacity={0.7}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={name}
      >
        <View style={[styles.checkbox, checked && styles.checkboxChecked, unavailable && styles.checkboxUnavailable]}>
          {checked && <Text style={styles.checkmark}>✓</Text>}
          {unavailable && <Text style={styles.checkmark}>✕</Text>}
        </View>
        <View style={styles.nameBlock}>
          <Text
            style={[styles.productName, (checked || unavailable) && styles.productNameDone]}
            numberOfLines={2}
          >
            {name}
          </Text>
          {item.lineStatus === "checked" && item.paidTetri !== null && (
            <MoneyText tetri={item.paidTetri} size="sm" />
          )}
          {item.lineStatus === "checked" && item.paidTetri === null && (
            <MoneyText tetri={item.line.lineTetri} size="sm" />
          )}
          {item.lineStatus === "pending" && (
            <MoneyText tetri={item.line.lineTetri} size="sm" />
          )}
          {item.lineStatus === "not_available" && (
            <Text style={styles.unavailableText}>{t("shopping.not_available_badge")}</Text>
          )}
        </View>
      </TouchableOpacity>

      {item.lineStatus === "pending" && (
        <TouchableOpacity
          onPress={onMarkUnavailable}
          style={styles.unavailableBtn}
          activeOpacity={0.7}
        >
          <Text style={styles.unavailableBtnText}>✕</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
    paddingTop: spacing.sm,
  },
  row: {
    ...cardStyle,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: spacing.xs,
    padding: spacing.md,
  },
  rowDone: { opacity: 0.65 },
  checkArea: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxChecked: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  checkboxUnavailable: {
    backgroundColor: colors.error,
    borderColor: colors.error,
  },
  checkmark: {
    color: "#fff",
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
  },
  nameBlock: { flex: 1 },
  productName: {
    fontSize: typography.sizes.md,
    color: colors.text,
    fontWeight: typography.weights.medium,
  },
  productNameDone: {
    color: colors.muted,
  },
  unavailableText: {
    fontSize: typography.sizes.xs,
    color: colors.error,
  },
  unavailableBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: spacing.sm,
  },
  unavailableBtnText: {
    fontSize: typography.sizes.xs,
    color: colors.muted,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  modalTitle: {
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.text,
    marginBottom: spacing.lg,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: typography.sizes.md,
    color: colors.text,
  },
  modalActions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  cancelText: {
    color: colors.muted,
    fontSize: typography.sizes.md,
  },
  confirmBtn: {
    flex: 2,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: "center",
  },
  confirmText: {
    color: "#fff",
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.semibold,
  },
});
