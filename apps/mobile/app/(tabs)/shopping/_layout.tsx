import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";
import { colors, typography } from "../../../src/ui/theme";

export default function ShoppingLayout() {
  const { t } = useTranslation();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerTitleStyle: {
          fontWeight: typography.weights.semibold,
          fontSize: typography.sizes.lg,
        },
      }}
    >
      <Stack.Screen name="index" options={{ title: t("shopping.title") }} />
      <Stack.Screen
        name="mode"
        options={{ title: t("shopping.mode_title"), presentation: "modal" }}
      />
    </Stack>
  );
}
