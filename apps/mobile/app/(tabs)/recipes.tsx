import { useTranslation } from "react-i18next";
import { EmptyState, Screen } from "../../src/ui";

export default function RecipesScreen() {
  const { t } = useTranslation();
  return (
    <Screen>
      <EmptyState title={t("empty.recipes_title")} />
    </Screen>
  );
}
