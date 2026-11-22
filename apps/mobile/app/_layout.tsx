import "../src/i18n";
import { Stack, router } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { usePlanStore } from "../src/store";

SplashScreen.preventAutoHideAsync();

export { ErrorBoundary } from "expo-router";

export const unstable_settings = {
  anchor: "(tabs)",
};

// zustand-persist's .persist API (not in TS types by default, cast to access)
type PersistAPI = {
  persist: {
    hasHydrated: () => boolean;
    onFinishHydration: (cb: () => void) => () => void;
  };
};

export default function RootLayout() {
  useEffect(() => {
    const store = usePlanStore as unknown as PersistAPI;

    function redirect() {
      SplashScreen.hideAsync();
      if (!usePlanStore.getState().savedPlan) {
        console.log(
          "[RootLayout] redirecting to onboarding, savedPlan:",
          usePlanStore.getState().savedPlan,
        );

        router.replace("/(onboarding)");
      }
    }

    if (store.persist.hasHydrated()) {
      redirect();
    } else {
      const unsub = store.persist.onFinishHydration(redirect);
      return unsub;
    }
  }, []);

  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="(onboarding)" options={{ headerShown: false }} />
    </Stack>
  );
}
