import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View, Pressable, ActivityIndicator } from "react-native";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen, Button, ProgressDots } from "../../src/ui";
import { colors, spacing, typography, radius, cardStyle } from "../../src/ui/theme";
import { useOnboardingStore } from "../../src/store";
import { supabaseUrl, supabaseAnonKey } from "../../src/data/supabase";

interface BranchRow {
  id: string;
  label: string;
  retailer: { brand_name_ka: string; brand_name_en: string } | null;
}

const FALLBACK_BRANCHES: BranchRow[] = [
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

export default function BranchScreen() {
  const { t, i18n } = useTranslation();
  const { draft, setField } = useOnboardingStore();
  const [branches, setBranches] = useState<BranchRow[]>([]);
  const [loading, setLoading] = useState(true);

  const cityId = draft.city ?? "city_tbilisi";

  useEffect(() => {
    fetchBranches(cityId).then((rows) => {
      setBranches(rows);
      setLoading(false);
    });
  }, [cityId]);

  return (
    <Screen>
      <View style={styles.header}>
        <ProgressDots total={11} current={1} />
        <Text style={styles.title}>{t("onboarding.branch_title")}</Text>
        <Text style={styles.subtitle}>{t("onboarding.branch_subtitle")}</Text>
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      ) : (
        <View style={styles.list}>
          {branches.map((b) => {
            const isSelected = draft.branchId === b.id;
            const retailerName =
              i18n.language === "ka"
                ? (b.retailer?.brand_name_ka ?? b.label)
                : (b.retailer?.brand_name_en ?? b.label);
            return (
              <Pressable
                key={b.id}
                style={[styles.card, isSelected && styles.cardSelected]}
                onPress={() => setField("branchId", b.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
              >
                <View style={styles.storeIcon}>
                  <Text style={styles.storeEmoji}>🏪</Text>
                </View>
                <View style={styles.cardText}>
                  <Text style={[styles.retailerName, isSelected && styles.textAccent]}>
                    {retailerName}
                  </Text>
                  <Text style={styles.branchLabel}>{b.label}</Text>
                </View>
                {isSelected && <Text style={styles.checkmark}>✓</Text>}
              </Pressable>
            );
          })}
        </View>
      )}

      <View style={styles.pricesNote}>
        <Text style={styles.noteText}>👁 {t("onboarding.prices_note")}</Text>
      </View>

      <Button
        label={t("common.continue")}
        fullWidth
        disabled={!draft.branchId}
        onPress={() => router.push("/(onboarding)/household")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  step: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
    fontWeight: typography.weights.medium,
  },
  title: {
    fontSize: typography.sizes.xxl,
    fontWeight: typography.weights.bold,
    color: colors.text,
  },
  subtitle: {
    fontSize: typography.sizes.md,
    color: colors.muted,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    flex: 1,
    gap: spacing.md,
  },
  card: {
    ...cardStyle,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  cardSelected: {
    borderWidth: 2,
    borderColor: colors.accent,
  },
  storeIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  storeEmoji: {
    fontSize: 22,
  },
  cardText: {
    flex: 1,
    gap: 2,
  },
  retailerName: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.semibold,
    color: colors.text,
  },
  textAccent: {
    color: colors.accent,
  },
  branchLabel: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
  },
  checkmark: {
    fontSize: typography.sizes.lg,
    color: colors.accent,
    fontWeight: typography.weights.bold,
  },
  pricesNote: {
    paddingVertical: spacing.md,
  },
  noteText: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
  },
});
