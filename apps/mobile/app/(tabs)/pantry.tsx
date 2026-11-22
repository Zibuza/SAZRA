import React, { useState, useMemo } from "react";
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { usePantryStore } from "../../src/store";
import type { StoredPantryBatch } from "../../src/store";
import { EmptyState, Screen } from "../../src/ui";
import { colors, spacing, typography, radius, cardStyle } from "../../src/ui/theme";
import { INGREDIENT_NAMES } from "../../src/data/localIngredientNames";
import { LOCAL_INGREDIENTS } from "../../src/data/localIngredients";

const MS_14_DAYS = 14 * 24 * 60 * 60 * 1000;

type Unit = "g" | "ml" | "pcs";

interface BatchForm {
  ingredientId: string;
  qty: string;
  unit: Unit;
  confirmed: boolean;
  expiresAt: string;
}

const EMPTY_FORM: BatchForm = {
  ingredientId: "",
  qty: "",
  unit: "g",
  confirmed: true,
  expiresAt: "",
};

function ingredientName(id: string, isKa: boolean): string {
  const names = INGREDIENT_NAMES.get(id);
  if (!names) return id;
  return isKa ? names.ka : names.en;
}

function isStale(batch: StoredPantryBatch): boolean {
  if (batch.confirmed) return false;
  return Date.now() - new Date(batch.addedAt).getTime() > MS_14_DAYS;
}

function formatExpiry(isoDate: string, t: ReturnType<typeof useTranslation>["t"]): string {
  return t("pantry.expires", { date: isoDate.slice(0, 10) });
}

export default function PantryScreen() {
  const { t, i18n } = useTranslation();
  const isKa = i18n.language === "ka";
  const batches = usePantryStore((s) => s.batches);
  const addBatch = usePantryStore((s) => s.addBatch);
  const updateBatch = usePantryStore((s) => s.updateBatch);
  const deleteBatch = usePantryStore((s) => s.deleteBatch);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<BatchForm>(EMPTY_FORM);
  const [ingSearch, setIngSearch] = useState("");

  const sortedBatches = useMemo(
    () => [...batches].sort((a, b) => a.expiresAt.localeCompare(b.expiresAt)),
    [batches],
  );

  const filteredIngredients = useMemo(() => {
    if (!ingSearch.trim()) return LOCAL_INGREDIENTS.slice(0, 20);
    const q = ingSearch.toLowerCase();
    return LOCAL_INGREDIENTS.filter((i) => {
      const names = INGREDIENT_NAMES.get(i.id);
      return (
        names?.ka.toLowerCase().includes(q) ||
        names?.en.toLowerCase().includes(q) ||
        i.id.includes(q)
      );
    }).slice(0, 20);
  }, [ingSearch]);

  function openAdd() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setIngSearch("");
    setModalVisible(true);
  }

  function openEdit(batch: StoredPantryBatch) {
    setEditingId(batch.id);
    setForm({
      ingredientId: batch.ingredientId,
      qty: batch.qty !== null ? String(batch.qty) : "",
      unit: batch.unit,
      confirmed: batch.confirmed,
      expiresAt: batch.expiresAt,
    });
    setIngSearch(ingredientName(batch.ingredientId, isKa));
    setModalVisible(true);
  }

  function handleSave() {
    const qty = form.qty.trim() === "" ? null : Number(form.qty);
    if (form.ingredientId === "") return;
    if (form.expiresAt === "") return;
    if (editingId) {
      updateBatch(editingId, {
        ingredientId: form.ingredientId,
        qty: qty !== null && !isNaN(qty) ? qty : null,
        unit: form.unit,
        confirmed: form.confirmed,
        expiresAt: form.expiresAt,
      });
    } else {
      addBatch({
        ingredientId: form.ingredientId,
        qty: qty !== null && !isNaN(qty) ? qty : null,
        unit: form.unit,
        confirmed: form.confirmed,
        expiresAt: form.expiresAt,
      });
    }
    setModalVisible(false);
  }

  function handleDelete(id: string) {
    Alert.alert(t("pantry.confirm_delete"), "", [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("pantry.delete"), style: "destructive", onPress: () => deleteBatch(id) },
    ]);
  }

  return (
    <Screen scroll={false} style={{ padding: 0 }}>
      <View style={styles.headerRow}>
        <Text style={styles.headerTitle}>{t("tabs.pantry")}</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openAdd} activeOpacity={0.8}>
          <Text style={styles.addBtnText}>+ {t("pantry.add")}</Text>
        </TouchableOpacity>
      </View>

      {sortedBatches.length === 0 ? (
        <EmptyState title={t("empty.pantry_title")} />
      ) : (
        <FlatList
          data={sortedBatches}
          keyExtractor={(b) => b.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <BatchRow
              batch={item}
              isKa={isKa}
              t={t}
              onEdit={() => openEdit(item)}
              onDelete={() => handleDelete(item.id)}
            />
          )}
        />
      )}

      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>
              {editingId ? t("pantry.edit") : t("pantry.add")}
            </Text>

            <Text style={styles.fieldLabel}>{t("pantry.ingredient_label")}</Text>
            <TextInput
              style={styles.input}
              value={ingSearch}
              onChangeText={(v) => {
                setIngSearch(v);
                setForm((f) => ({ ...f, ingredientId: "" }));
              }}
              placeholder={t("pantry.ingredient_label")}
              placeholderTextColor={colors.muted}
            />
            {form.ingredientId === "" && ingSearch.length > 0 && (
              <View style={styles.suggestions}>
                {filteredIngredients.map((ing) => (
                  <TouchableOpacity
                    key={ing.id}
                    style={styles.suggestionRow}
                    onPress={() => {
                      setForm((f) => ({ ...f, ingredientId: ing.id }));
                      setIngSearch(ingredientName(ing.id, isKa));
                    }}
                  >
                    <Text style={styles.suggestionText}>
                      {ingredientName(ing.id, isKa)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={styles.row}>
              <View style={styles.flex1}>
                <Text style={styles.fieldLabel}>{t("pantry.qty_label")}</Text>
                <TextInput
                  style={styles.input}
                  value={form.qty}
                  onChangeText={(v) => setForm((f) => ({ ...f, qty: v }))}
                  keyboardType="numeric"
                  placeholder="e.g. 300"
                  placeholderTextColor={colors.muted}
                />
              </View>
              <View style={styles.unitPicker}>
                <Text style={styles.fieldLabel}>{t("pantry.unit_label")}</Text>
                <View style={styles.unitRow}>
                  {(["g", "ml", "pcs"] as Unit[]).map((u) => (
                    <TouchableOpacity
                      key={u}
                      style={[styles.unitBtn, form.unit === u && styles.unitBtnActive]}
                      onPress={() => setForm((f) => ({ ...f, unit: u }))}
                    >
                      <Text style={[styles.unitBtnText, form.unit === u && styles.unitBtnTextActive]}>
                        {t(`pantry.unit_${u}`)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            <Text style={styles.fieldLabel}>{t("pantry.expiry_label")}</Text>
            <TextInput
              style={styles.input}
              value={form.expiresAt}
              onChangeText={(v) => setForm((f) => ({ ...f, expiresAt: v }))}
              placeholder="2027-01-15"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
            />

            <View style={styles.confirmRow}>
              <Text style={styles.fieldLabel}>{t("pantry.confirmed")}</Text>
              <Switch
                value={form.confirmed}
                onValueChange={(v) => setForm((f) => ({ ...f, confirmed: v }))}
                trackColor={{ true: colors.accent }}
              />
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>{t("common.cancel")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.saveBtn]}
                onPress={handleSave}
                disabled={!form.ingredientId || !form.expiresAt}
              >
                <Text style={styles.saveBtnText}>{t("common.save")}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  );
}

function BatchRow({
  batch,
  isKa,
  t,
  onEdit,
  onDelete,
}: {
  batch: StoredPantryBatch;
  isKa: boolean;
  t: ReturnType<typeof useTranslation>["t"];
  onEdit: () => void;
  onDelete: () => void;
}) {
  const name = ingredientName(batch.ingredientId, isKa);
  const stale = isStale(batch);

  return (
    <TouchableOpacity style={styles.batchRow} onPress={onEdit} activeOpacity={0.8}>
      <View style={styles.batchLeft}>
        <Text style={styles.batchName} numberOfLines={1}>{name}</Text>
        <Text style={styles.batchMeta}>
          {batch.qty !== null ? `${batch.qty} ${t(`pantry.unit_${batch.unit}`)}` : "?"}
          {"  ·  "}
          {t("pantry.expires", { date: batch.expiresAt.slice(0, 10) })}
        </Text>
        {stale && (
          <Text style={styles.staleWarning}>⚠ {t("pantry.stale_warning")}</Text>
        )}
      </View>
      <View style={styles.batchRight}>
        <Text style={[styles.confirmedBadge, batch.confirmed && styles.confirmedBadgeActive]}>
          {batch.confirmed ? t("pantry.confirmed") : t("pantry.unconfirmed")}
        </Text>
        <TouchableOpacity onPress={onDelete} style={styles.deleteBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.deleteBtnText}>✕</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  headerTitle: {
    fontSize: typography.sizes.xxl,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  addBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  addBtnText: {
    color: "#fff",
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
  },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  batchRow: {
    ...cardStyle,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: spacing.xs,
    padding: spacing.md,
  },
  batchLeft: { flex: 1, gap: 2 },
  batchRight: { alignItems: "flex-end", gap: spacing.xs, marginLeft: spacing.sm },
  batchName: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.medium,
    color: colors.text,
  },
  batchMeta: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
  },
  staleWarning: {
    fontSize: typography.sizes.xs,
    color: colors.cook,
    fontWeight: typography.weights.medium,
  },
  confirmedBadge: {
    fontSize: typography.sizes.xs,
    color: colors.muted,
    fontWeight: typography.weights.medium,
  },
  confirmedBadgeActive: {
    color: colors.success,
  },
  deleteBtn: { padding: 2 },
  deleteBtnText: { fontSize: typography.sizes.md, color: colors.error },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: colors.overlay,
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  modalTitle: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  fieldLabel: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
    fontWeight: typography.weights.medium,
    marginBottom: 2,
  },
  input: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: typography.sizes.md,
    color: colors.text,
    backgroundColor: colors.background,
  },
  suggestions: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    maxHeight: 150,
    overflow: "hidden",
  },
  suggestionRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  suggestionText: {
    fontSize: typography.sizes.md,
    color: colors.text,
  },
  row: {
    flexDirection: "row",
    gap: spacing.md,
    alignItems: "flex-start",
  },
  flex1: { flex: 1 },
  unitPicker: { flex: 1 },
  unitRow: { flexDirection: "row", gap: spacing.xs, marginTop: 4 },
  unitBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    alignItems: "center",
  },
  unitBtnActive: { borderColor: colors.accent, backgroundColor: colors.accent + "15" },
  unitBtnText: { fontSize: typography.sizes.sm, color: colors.muted },
  unitBtnTextActive: { color: colors.accent, fontWeight: typography.weights.semibold },
  confirmRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.xs,
  },
  modalActions: {
    flexDirection: "row",
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  modalBtn: {
    flex: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  cancelBtn: { backgroundColor: colors.border },
  cancelBtnText: { color: colors.text, fontWeight: typography.weights.medium },
  saveBtn: { backgroundColor: colors.accent },
  saveBtnText: { color: "#fff", fontWeight: typography.weights.semibold },
});
