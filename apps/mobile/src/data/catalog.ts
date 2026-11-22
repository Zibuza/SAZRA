import type { Sku } from "../../../../packages/core/src/types";
import type { Recipe } from "../../../../packages/core/src/recipes/schema";
import type {
  SuitabilityContext,
  IngredientInfo,
} from "../../../../packages/core/src/suitability/evaluate";
import type { Catalog } from "../../../../packages/core/src/pricing/basket";
import { LOCAL_INGREDIENTS } from "./localIngredients";
import { LOCAL_SKUS } from "./localSkus";
import { buildLocalOffers } from "./localOffers";
import { localRecipes } from "./localRecipes";

export interface CatalogData {
  recipes: Recipe[];
  context: SuitabilityContext;
  catalog: Catalog;
  fetchedAt: string;
}

export function loadLocalCatalog(branchId: string): CatalogData {
  const offers = buildLocalOffers(branchId);

  const ingredients = new Map<string, IngredientInfo>();
  for (const ing of LOCAL_INGREDIENTS) {
    ingredients.set(ing.id, {
      allergens: ing.allergens,
      category: ing.category,
    });
  }

  const skusByIngredient = new Map<string, Sku[]>();
  for (const sku of LOCAL_SKUS) {
    const list = skusByIngredient.get(sku.ingredient_id) ?? [];
    list.push(sku);
    skusByIngredient.set(sku.ingredient_id, list);
  }

  return {
    recipes: localRecipes,
    context: { ingredients, skusByIngredient },
    catalog: { skus: LOCAL_SKUS, offers },
    fetchedAt: new Date().toISOString(),
  };
}
