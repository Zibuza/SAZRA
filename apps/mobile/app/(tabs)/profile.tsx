import React, { useMemo, useState } from "react";
import { Alert, StyleSheet, Switch, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { Screen, Button } from "../../src/ui";
import { colors, spacing, typography, cardStyle } from "../../src/ui/theme";
import {
  useOnboardingStore,
  usePlanStore,
  useShoppingStore,
  useRepriceStore,
  usePantryStore,
} from "../../src/store";
import i18n from "../../src/i18n";
import { loadLocalCatalog } from "../../src/data/catalog";
import { BranchPicker, FALLBACK_BRANCHES } from "../../src/features/settings/BranchPicker";

export default function ProfileScreen() {
  const { t, i18n: i18nInstance } = useTranslation();
  const { draft, setField } = useOnboardingStore();
  const currentRevision = usePlanStore((s) => s.currentRevision);
  const reprice = useRepriceStore((s) => s.reprice);
  const [branchPickerOpen, setBranchPickerOpen] = useState(false);

  const currentBranchLabel = useMemo(() => {
    const found = FALLBACK_BRANCHES.find((b) => b.id === draft.branchId);
    if (!found) return draft.branchId ?? t("profile.no_branch");
    return i18nInstance.language === "ka"
      ? (found.retailer?.brand_name_ka ?? found.label)
      : (found.retailer?.brand_name_en ?? found.label);
  }, [draft.branchId, i18nInstance.language, t]);

  function handleBranchSelect(branchId: string) {
    setBranchPickerOpen(false);
    if (branchId === draft.branchId) return;
    setField("branchId", branchId);
    if (!currentRevision?.basketDemands?.length) return;
    Alert.alert(
      t("profile.reprice_after_change_title"),
      t("profile.reprice_after_change_msg"),
      [
        { text: t("profile.reprice_later"), style: "cancel" },
        {
          text: t("profile.reprice_now"),
          onPress: () => {
            const { catalog } = loadLocalCatalog(branchId);
            reprice(currentRevision.basketDemands!, catalog, branchId);
          },
        },
      ],
    );
  }

  function handleDeleteAll() {
    Alert.alert(
      t("profile.delete_confirm_title"),
      t("profile.delete_confirm_msg"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("profile.delete_confirm_btn"),
          style: "destructive",
          onPress: async () => {
            await AsyncStorage.clear();
            useOnboardingStore.getState().reset();
            usePlanStore.getState().clearPlan();
            useShoppingStore.getState().clearEvents();
            useRepriceStore.getState().reset();
            usePantryStore.getState().clearAll();
            router.replace("/(onboarding)");
          },
        },
      ],
    );
  }

  return (
    <Screen>
      <Text style={styles.heading}>{t("profile.title")}</Text>

      <Text style={styles.sectionLabel}>{t("profile.language_section")}</Text>
      <View style={styles.langRow}>
        <Button
          label="ქართული"
          variant={i18nInstance.language === "ka" ? "primary" : "secondary"}
          onPress={() => { setField("language", "ka"); i18n.changeLanguage("ka"); }}
        />
        <Button
          label="English"
          variant={i18nInstance.language === "en" ? "primary" : "secondary"}
          onPress={() => { setField("language", "en"); i18n.changeLanguage("en"); }}
        />
      </View>

      <Text style={styles.sectionLabel}>{t("profile.store_section")}</Text>
      <View style={[cardStyle, styles.branchCard]}>
        <Text style={styles.branchName} numberOfLines={1}>{currentBranchLabel}</Text>
        <Button
          label={t("profile.change_store")}
          variant="secondary"
          onPress={() => setBranchPickerOpen(true)}
        />
      </View>

      <Text style={styles.sectionLabel}>{t("profile.strict_allergy_section")}</Text>
      <View style={[cardStyle, styles.switchCard]}>
        <Text style={styles.switchNote}>{t("profile.strict_allergy_note")}</Text>
        <Switch
          value={draft.allergyStrictMode}
          onValueChange={(v) => setField("allergyStrictMode", v)}
          trackColor={{ true: colors.accent }}
        />
      </View>

      <Text style={styles.sectionLabel}>{t("profile.about_section")}</Text>
      <View style={[cardStyle, styles.aboutCard]}>
        <Text style={styles.disclaimer}>{t("profile.disclaimer_independent")}</Text>
        <View style={styles.divider} />
        <Text style={styles.disclaimer}>{t("profile.disclaimer_prices")}</Text>
        <View style={styles.divider} />
        <Text style={[styles.disclaimer, styles.allergyNote]}>
          {t("profile.disclaimer_allergy")}
        </Text>
      </View>

      <View style={styles.dangerZone}>
        <Button
          label={t("profile.delete_all_data")}
          variant="danger"
          fullWidth
          onPress={handleDeleteAll}
        />
      </View>

      <BranchPicker
        visible={branchPickerOpen}
        cityId={draft.city ?? "city_tbilisi"}
        currentBranchId={draft.branchId}
        lang={i18nInstance.language}
        title={t("profile.change_store_title")}
        cancelLabel={t("common.cancel")}
        onClose={() => setBranchPickerOpen(false)}
        onSelect={handleBranchSelect}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontSize: typography.sizes.xxl,
    fontWeight: typography.weights.bold,
    color: colors.text,
    marginBottom: spacing.xl,
  },
  sectionLabel: {
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.muted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: spacing.sm,
    marginTop: spacing.lg,
  },
  langRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  branchCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.md,
  },
  branchName: {
    flex: 1,
    fontSize: typography.sizes.md,
    color: colors.text,
    fontWeight: typography.weights.medium,
  },
  switchCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.md,
  },
  switchNote: {
    flex: 1,
    fontSize: typography.sizes.sm,
    color: colors.muted,
  },
  aboutCard: {
    gap: spacing.sm,
  },
  disclaimer: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
    lineHeight: 20,
  },
  allergyNote: {
    color: colors.text,
    fontWeight: typography.weights.medium,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  dangerZone: {
    marginTop: spacing.xxxl,
    paddingTop: spacing.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
