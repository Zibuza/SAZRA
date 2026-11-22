import { Stack } from "expo-router";
import { colors } from "../../../src/ui/theme";

export default function WeekLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.accent,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="recipe" options={{ title: "" }} />
    </Stack>
  );
}
