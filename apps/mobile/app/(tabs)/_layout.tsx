import { Tabs } from "expo-router";
import { useTranslation } from "react-i18next";
import { colors } from "../../src/ui/theme";

export default function TabLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface },
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
      }}
    >
      <Tabs.Screen name="week" options={{ title: t("tabs.week"), headerShown: false }} />
      <Tabs.Screen name="shopping" options={{ title: t("tabs.shopping") }} />
      <Tabs.Screen name="recipes" options={{ title: t("tabs.recipes") }} />
      <Tabs.Screen name="pantry" options={{ title: t("tabs.pantry") }} />
      <Tabs.Screen name="profile" options={{ title: t("tabs.profile") }} />
    </Tabs>
  );
}
