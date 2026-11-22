import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { router } from "expo-router";
import { Screen, Button } from "../../src/ui";
import { colors, spacing, typography } from "../../src/ui/theme";

export default function WelcomeScreen() {
  const { t } = useTranslation();

  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.title}>{t("onboarding.welcome_title")}</Text>
        <Text style={styles.subtitle}>{t("onboarding.welcome_subtitle")}</Text>
      </View>
      <Button
        label={t("onboarding.start")}
        fullWidth
        onPress={() => router.replace("/(tabs)")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  title: {
    fontSize: typography.sizes.xxxl,
    fontWeight: "700",
    color: colors.accent,
    textAlign: "center",
  },
  subtitle: {
    fontSize: typography.sizes.lg,
    color: colors.muted,
    textAlign: "center",
  },
});
