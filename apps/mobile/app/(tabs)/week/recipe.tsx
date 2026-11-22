import { useLocalSearchParams } from "expo-router";
import { Screen } from "../../../src/ui";
import { RecipeDetail } from "../../../src/features/plan/RecipeDetail";

export default function RecipeScreen() {
  const { recipeId, servings } = useLocalSearchParams<{
    recipeId: string;
    servings: string;
  }>();

  return (
    <Screen scroll={false} edges={["left", "right", "bottom"]}>
      <RecipeDetail
        recipeId={recipeId ?? ""}
        servings={Number(servings) || 1}
      />
    </Screen>
  );
}
