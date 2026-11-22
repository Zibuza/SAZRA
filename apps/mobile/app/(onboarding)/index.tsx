import React from "react";
import { Image, StyleSheet, Text, View, Pressable } from "react-native";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen, Button } from "../../src/ui";
import { colors, spacing, typography, radius } from "../../src/ui/theme";
import { useOnboardingStore } from "../../src/store";
import i18n from "../../src/i18n";
import type { Language } from "../../src/i18n";

const LANGUAGES: { code: Language; label: string }[] = [
  { code: "ka", label: "ქართული" },
  { code: "en", label: "English" },
];

export default function WelcomeScreen() {
  const { t } = useTranslation();
  const { draft, setField } = useOnboardingStore();

  function switchLanguage(lang: Language) {
    setField("language", lang);
    i18n.changeLanguage(lang);
  }

  return (
    <Screen scroll={false} edges={["top", "bottom", "left", "right"]}>
      <View style={styles.spacerTop} />

      <View style={styles.hero}>
        <Image
          source={require("../../assets/images/sazra-logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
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
  logo: {
    width: 200,
    height: 120,
    marginBottom: spacing.md,
  },
  subtitle: {
    fontSize: typography.sizes.lg,
    color: colors.muted,
    textAlign: "center",
    paddingHorizontal: spacing.xl,
  },
  langRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  langPill: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  langPillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  langText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.muted,
  },
  langTextActive: {
    color: colors.surface,
  },
  spacerBottom: {
    flex: 3,
  },
});
