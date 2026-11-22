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
  const { t } = useTranslation();
  const { draft, setField } = useOnboardingStore();

  function switchLanguage(lang: Language) {
    setField("language", lang);
    i18n.changeLanguage(lang);
  }

  return (
    <Screen scroll={false}>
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

      <View style={styles.hero}>
        <View style={styles.iconWrap}>
          <Text style={styles.iconEmoji}>🍽️</Text>
        </View>
        <Text style={styles.appName}>Sazra</Text>
        <Text style={styles.subtitle}>{t("onboarding.welcome_subtitle")}</Text>
        <View style={styles.demoBadge}>
          <Text style={styles.demoText}>ⓘ {t("onboarding.demo_note")}</Text>
        </View>
      </View>

      <Button
        label={t("onboarding.start")}
        fullWidth
        onPress={() => router.push("/(onboarding)/city")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  langRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  langPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  langPillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  langText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.medium,
    color: colors.muted,
  },
  langTextActive: {
    color: colors.surface,
  },
  hero: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  iconWrap: {
    width: 96,
    height: 96,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  iconEmoji: {
    fontSize: 44,
  },
  appName: {
    fontSize: 48,
    fontWeight: typography.weights.bold,
    color: colors.accent,
    letterSpacing: -1,
  },
  subtitle: {
    fontSize: typography.sizes.lg,
    color: colors.muted,
    textAlign: "center",
  },
  demoBadge: {
    backgroundColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  demoText: {
    fontSize: typography.sizes.xs,
    color: colors.muted,
  },
});
