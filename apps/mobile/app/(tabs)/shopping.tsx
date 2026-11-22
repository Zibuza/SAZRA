import { useTranslation } from "react-i18next";
import { EmptyState, Screen } from "../../src/ui";

export default function ShoppingScreen() {
  const { t } = useTranslation();
  return (
    <Screen>
      <EmptyState
        title={t("empty.shopping_title")}
        description={t("empty.shopping_description")}
      />
    </Screen>
  );
}
