import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { colors, spacing, typography, radius, cardStyle } from "../../ui/theme";
import { supabaseUrl, supabaseAnonKey } from "../../data/supabase";

interface BranchRow {
  id: string;
  label: string;
  retailer: { brand_name_ka: string; brand_name_en: string } | null;
}

export const FALLBACK_BRANCHES: BranchRow[] = [
  {
    id: "branch_nikora_vazha_pshavela",
    label: "Vazha-Pshavela Ave",
    retailer: { brand_name_ka: "ნიკორა", brand_name_en: "Nikora" },
  },
];

async function fetchBranches(cityId: string): Promise<BranchRow[]> {
  if (!supabaseUrl || !supabaseAnonKey) return FALLBACK_BRANCHES;
  try {
    const url =
      `${supabaseUrl}/rest/v1/store_branch` +
      `?select=id,label,retailer:retailer_id(brand_name_ka,brand_name_en)` +
      `&city_id=eq.${cityId}&active=eq.true`;
    const res = await fetch(url, {
      headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${supabaseAnonKey}` },
    });
    if (!res.ok) return FALLBACK_BRANCHES;
    const data = (await res.json()) as BranchRow[];
    return data.length > 0 ? data : FALLBACK_BRANCHES;
  } catch {
    return FALLBACK_BRANCHES;
  }
}

interface BranchPickerProps {
  visible: boolean;
  cityId: string;
  currentBranchId: string | null;
  lang: string;
  title: string;
  cancelLabel: string;
  onClose: () => void;
  onSelect: (branchId: string) => void;
}

export function BranchPicker({
  visible,
  cityId,
  currentBranchId,
  lang,
  title,
  cancelLabel,
  onClose,
  onSelect,
}: BranchPickerProps) {
  const [branches, setBranches] = useState<BranchRow[]>(FALLBACK_BRANCHES);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setLoading(true);
    fetchBranches(cityId).then((rows) => {
      setBranches(rows);
      setLoading(false);
    });
  }, [visible, cityId]);

  function branchName(b: BranchRow): string {
    if (lang === "ka") return b.retailer?.brand_name_ka ?? b.label;
    return b.retailer?.brand_name_en ?? b.label;
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{title}</Text>
          {loading ? (
            <ActivityIndicator color={colors.accent} style={styles.loader} />
          ) : (
            branches.map((b) => {
              const selected = b.id === currentBranchId;
              return (
                <Pressable
                  key={b.id}
                  style={[styles.row, selected && styles.rowSelected]}
                  onPress={() => onSelect(b.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                >
                  <View style={styles.rowText}>
                    <Text style={[styles.retailerName, selected && styles.accent]}>
                      {branchName(b)}
                    </Text>
                    <Text style={styles.branchLabel}>{b.label}</Text>
                  </View>
                  {selected && <Text style={styles.check}>✓</Text>}
                </Pressable>
              );
            })
          )}
          <TouchableOpacity style={styles.cancelBtn} onPress={onClose} activeOpacity={0.8}>
            <Text style={styles.cancelText}>{cancelLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: colors.overlay,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    paddingBottom: spacing.xxxl,
  },
  title: {
    fontSize: typography.sizes.xl,
    fontWeight: typography.weights.bold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  loader: {
    marginVertical: spacing.xl,
  },
  row: {
    ...cardStyle,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  rowSelected: {
    borderWidth: 2,
    borderColor: colors.accent,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  retailerName: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.semibold,
    color: colors.text,
  },
  accent: {
    color: colors.accent,
  },
  branchLabel: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
  },
  check: {
    fontSize: typography.sizes.lg,
    color: colors.accent,
    fontWeight: typography.weights.bold,
  },
  cancelBtn: {
    marginTop: spacing.sm,
    paddingVertical: spacing.md,
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  cancelText: {
    fontSize: typography.sizes.md,
    color: colors.muted,
  },
});
