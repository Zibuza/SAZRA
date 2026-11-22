import React from "react";
import { StyleSheet, Text, View, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen, Button } from "../../src/ui";
import { colors, spacing, typography, radius, shadow, minTouchTarget } from "../../src/ui/theme";
import { useOnboardingStore } from "../../src/store";
import type { OnboardingDraft } from "../../src/store";

type ApplianceKey = keyof OnboardingDraft["kitchen"];

interface ApplianceCard {
  key: ApplianceKey;
  icon: keyof typeof Ionicons.glyphMap;
  selectedBg: string;
}

const APPLIANCES: ApplianceCard[] = [
  { key: "stove",    icon: "flame-outline",           selectedBg: "#FFEDD5" },
  { key: "oven",     icon: "grid-outline",            selectedBg: "#FEE2E2" },
  { key: "microwave",icon: "tv-outline",              selectedBg: "#DBEAFE" },
  { key: "fridge",   icon: "file-tray-full-outline",  selectedBg: "#CFFAFE" },
  { key: "freezer",  icon: "snow-outline",            selectedBg: "#E0E7FF" },
  { key: "airFryer", icon: "thunderstorm-outline",    selectedBg: "#F3E8FF" },
];

export default function KitchenScreen() {
  const { t } = useTranslation();
  const { draft, setField } = useOnboardingStore();

  function toggle(key: ApplianceKey) {
    setField("kitchen", { ...draft.kitchen, [key]: !draft.kitchen[key] });
  }

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.step}>7 / 12</Text>
        <Text style={styles.title}>{t("onboarding.kitchen_title")}</Text>
        <Text style={styles.subtitle}>{t("onboarding.kitchen_subtitle")}</Text>
      </View>

      <View style={styles.grid}>
        {APPLIANCES.map(({ key, icon, selectedBg }) => {
          const active = draft.kitchen[key];
          const label = t(`onboarding.appliance_${key}`);
          return (
            <Pressable
              key={key}
              style={[styles.card, active && { backgroundColor: selectedBg, borderColor: colors.accent }]}
              onPress={() => toggle(key)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
              accessibilityLabel={label}
            >
              <Ionicons name={icon} size={28} color={active ? colors.accent : colors.muted} />
              <Text style={[styles.cardLabel, active && styles.cardLabelActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.spacer} />

      <Button
        label={t("common.continue")}
        fullWidth
        onPress={() => router.push("/(onboarding)/diet")}
      />
    </Screen>
  );
}

const CARD_SIZE = "47%";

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
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  card: {
    width: CARD_SIZE,
    minHeight: 96,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    ...shadow.card,
  },
  cardEmoji: {
    fontSize: 28,
  },
  cardLabel: {
    fontSize: typography.sizes.md,
    fontWeight: typography.weights.semibold,
    color: colors.muted,
  },
  cardLabelActive: {
    color: colors.accent,
  },
  spacer: { flex: 1 },
});
