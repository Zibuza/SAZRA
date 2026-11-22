import { Stack } from "expo-router";
import { colors, typography } from "../../src/ui/theme";

const hidden = { headerShown: false };

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitle: "",
        headerBackTitle: "",
        headerTitleStyle: {
          fontSize: typography.sizes.md,
          fontWeight: typography.weights.semibold,
          color: colors.text,
        },
        contentStyle: { backgroundColor: colors.background },
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="index" options={hidden} />
      <Stack.Screen name="city" />
      <Stack.Screen name="branch" />
      <Stack.Screen name="household" />
      <Stack.Screen name="meals" />
      <Stack.Screen name="schedule" />
      <Stack.Screen name="kitchen" />
      <Stack.Screen name="diet" />
      <Stack.Screen name="allergies" />
      <Stack.Screen name="dislikes" />
      <Stack.Screen name="budget" />
      <Stack.Screen name="review" />
      <Stack.Screen name="generate" options={{ headerBackVisible: false, gestureEnabled: false }} />
    </Stack>
  );
}
