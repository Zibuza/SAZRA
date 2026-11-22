import { useLocalSearchParams } from "expo-router";
import { Screen } from "../../../src/ui";
import { RecipeDetail } from "../../../src/features/plan/RecipeDetail";

export default function RecipeScreen() {
  const { recipeId, servings, cookSlotId } = useLocalSearchParams<{
    recipeId: string;
    servings: string;
    cookSlotId: string;
  }>();

  return (
    <Screen scroll={false} edges={["left", "right", "bottom"]}>
      <RecipeDetail
        recipeId={recipeId ?? ""}
        servings={Number(servings) || 1}
        cookSlotId={cookSlotId}
      />
    </Screen>
  );
}
