import { useTranslation } from "react-i18next";
import { EmptyState, Screen } from "../../src/ui";

export default function PantryScreen() {
  const { t } = useTranslation();
  return (
    <Screen>
      <EmptyState title={t("empty.pantry_title")} />
    </Screen>
  );
}
