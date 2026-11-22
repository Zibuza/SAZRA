import { Stack } from "expo-router";
import { colors } from "../../src/ui/theme";

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.accent,
        headerBackTitle: "",
        contentStyle: { backgroundColor: colors.background },
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="city" options={{ title: "" }} />
      <Stack.Screen name="branch" options={{ title: "" }} />
      <Stack.Screen name="household" options={{ title: "" }} />
      <Stack.Screen name="meals" options={{ title: "" }} />
      <Stack.Screen name="schedule" options={{ title: "" }} />
      <Stack.Screen name="kitchen" options={{ title: "" }} />
      <Stack.Screen name="diet" options={{ title: "" }} />
      <Stack.Screen name="allergies" options={{ title: "" }} />
      <Stack.Screen name="dislikes" options={{ title: "" }} />
      <Stack.Screen name="budget" options={{ title: "" }} />
      <Stack.Screen name="review" options={{ title: "" }} />
      <Stack.Screen name="generate" options={{ title: "", headerBackVisible: false, gestureEnabled: false }} />
    </Stack>
  );
}
