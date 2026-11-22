import { useTranslation } from "react-i18next";
import { EmptyState, Screen } from "../../src/ui";

export default function WeekScreen() {
  const { t } = useTranslation();
  return (
    <Screen>
      <EmptyState
        title={t("empty.week_title")}
        description={t("empty.week_description")}
      />
    </Screen>
  );
}
