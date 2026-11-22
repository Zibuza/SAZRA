import { Redirect } from "expo-router";
import { usePlanStore } from "../../../src/store";
import { Screen } from "../../../src/ui";
import { WeekView } from "../../../src/features/plan/WeekView";

export default function WeekScreen() {
  const savedPlan = usePlanStore((s) => s.savedPlan);
  const hasHydrated = usePlanStore((s) => s._hasHydrated);

  if (!hasHydrated) return null;
  if (!savedPlan) return <Redirect href="/(onboarding)" />;

  return (
    <Screen scroll={false} edges={["top", "left", "right", "bottom"]} style={{ padding: 0 }}>
      <WeekView />
    </Screen>
  );
}
