import React from "react";
import { StyleSheet, Text, View, Pressable } from "react-native";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen, Button } from "../../src/ui";
import { colors, spacing, typography, radius, shadow } from "../../src/ui/theme";
import { useOnboardingStore } from "../../src/store";
import i18n from "../../src/i18n";
import type { Language } from "../../src/i18n";

const LANGUAGES: { code: Language; label: string }[] = [
  { code: "ka", label: "ქართ" },
  { code: "en", label: "Eng" },
];

export default function WelcomeScreen() {
  console.log("[WelcomeScreen] rendered");
  const { t } = useTranslation();
  const { draft, setField } = useOnboardingStore();

  function switchLanguage(lang: Language) {
    setField("language", lang);
    i18n.changeLanguage(lang);
  }

  return (
    <Screen scroll={false}>
      <View style={styles.spacerTop} />

      <View style={styles.hero}>
        <Text style={styles.appName}>Sazra</Text>
        <Text style={styles.subtitle}>{t("onboarding.welcome_subtitle")}</Text>
        <View style={styles.langRow}>
          {LANGUAGES.map((l) => (
            <Pressable
              key={l.code}
              style={[styles.langPill, draft.language === l.code && styles.langPillActive]}
              onPress={() => switchLanguage(l.code)}
              accessibilityRole="radio"
              accessibilityState={{ checked: draft.language === l.code }}
            >
              <Text style={[styles.langText, draft.language === l.code && styles.langTextActive]}>
                {l.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.spacerBottom} />

      <Button
        label={t("onboarding.start")}
        fullWidth
        onPress={() => router.push("/(onboarding)/city")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  spacerTop: {
    flex: 2,
  },
  hero: {
    alignItems: "center",
    gap: spacing.lg,
  },
  appName: {
    fontSize: 48,
    fontWeight: typography.weights.bold,
    color: "#0D7C66",
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: typography.sizes.lg,
    color: "#6B7280",
    textAlign: "center",
  },
  langRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  langPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: "#9CA3AF",
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  langPillActive: {
    backgroundColor: "#0D7C66",
    borderColor: "#0D7C66",
  },
  langText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: "#6B7280",
  },
  langTextActive: {
    color: "#FFFFFF",
  },
  spacerBottom: {
    flex: 3,
  },
});
