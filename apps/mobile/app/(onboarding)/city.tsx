import React from "react";
import { StyleSheet, Text, View, Pressable } from "react-native";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen, Button, ProgressDots } from "../../src/ui";
import { colors, spacing, typography, radius, cardStyle } from "../../src/ui/theme";
import { useOnboardingStore } from "../../src/store";

interface CityOption {
  id: string;
  name_ka: string;
  name_en: string;
}

const CITIES: CityOption[] = [
  { id: "city_tbilisi", name_ka: "თბილისი", name_en: "Tbilisi" },
];

export default function CityScreen() {
  const { t, i18n } = useTranslation();
  const { draft, setField } = useOnboardingStore();

  function select(id: string) {
    setField("city", id);
    setField("branchId", null);
  }

  function handleContinue() {
    if (!draft.city) setField("city", "city_tbilisi");
    router.push("/(onboarding)/branch");
  }

  return (
    <Screen>
      <View style={styles.header}>
        <ProgressDots total={11} current={0} />
        <Text style={styles.title}>{t("onboarding.city_title")}</Text>
        <Text style={styles.subtitle}>{t("onboarding.city_subtitle")}</Text>
      </View>

      <View style={styles.list}>
        {CITIES.map((city) => {
          const isSelected = (draft.city ?? "city_tbilisi") === city.id;
          const name = i18n.language === "ka" ? city.name_ka : city.name_en;
          return (
            <Pressable
              key={city.id}
              style={[styles.card, isSelected && styles.cardSelected]}
              onPress={() => select(city.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected }}
            >
              <View style={styles.dotWrap}>
                <Text style={[styles.dot, isSelected && styles.dotActive]}>📍</Text>
              </View>
              <Text style={[styles.cityName, isSelected && styles.cityNameSelected]}>
                {name}
              </Text>
              {isSelected && <Text style={styles.checkmark}>✓</Text>}
            </Pressable>
          );
        })}
      </View>

      <View style={styles.note}>
        <Text style={styles.noteText}>ⓘ {t("onboarding.city_only_note")}</Text>
      </View>

      <Button
        label={t("common.continue")}
        fullWidth
        onPress={handleContinue}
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
  dotWrap: {
    width: 36,
    alignItems: "center",
  },
  dot: {
    fontSize: 20,
    opacity: 0.5,
  },
  dotActive: {
    opacity: 1,
  },
  cityName: {
    flex: 1,
    fontSize: typography.sizes.lg,
    fontWeight: typography.weights.semibold,
    color: colors.text,
  },
  cityNameSelected: {
    color: colors.accent,
  },
  checkmark: {
    fontSize: typography.sizes.lg,
    color: colors.accent,
    fontWeight: typography.weights.bold,
  },
  note: {
    paddingVertical: spacing.md,
  },
  noteText: {
    fontSize: typography.sizes.sm,
    color: colors.muted,
  },
});
