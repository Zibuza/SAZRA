import { StyleSheet, Text, View } from "react-native";
import { useTranslation } from "react-i18next";
import { Screen, Button } from "../../src/ui";
import { colors, typography, spacing } from "../../src/ui/theme";
import i18n from "../../src/i18n";

export default function ProfileScreen() {
  const { t } = useTranslation();

  return (
    <Screen>
      <Text style={styles.heading}>{t("tabs.profile")}</Text>
      <View style={styles.langRow}>
        <Button
          label="ქართული"
          variant={i18n.language === "ka" ? "primary" : "secondary"}
          onPress={() => i18n.changeLanguage("ka")}
        />
        <Button
          label="English"
          variant={i18n.language === "en" ? "primary" : "secondary"}
          onPress={() => i18n.changeLanguage("en")}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontSize: typography.sizes.xl,
    fontWeight: "600",
    color: colors.text,
    marginBottom: spacing.xl,
  },
  langRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
});
