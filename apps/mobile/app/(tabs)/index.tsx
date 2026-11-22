import { Redirect } from "expo-router";
import { useTranslation } from "react-i18next";
import { EmptyState, Screen } from "../../src/ui";
import { usePlanStore } from "../../src/store";

export default function WeekScreen() {
  const { t } = useTranslation();
  const savedPlan = usePlanStore((s) => s.savedPlan);
  const hasHydrated = usePlanStore((s) => s._hasHydrated);

  if (!hasHydrated) return null;
  if (!savedPlan) return <Redirect href="/(onboarding)" />;

  return (
    <Screen>
      <EmptyState
        title={t("empty.week_title")}
        description={t("empty.week_description")}
      />
    </Screen>
  );
}
