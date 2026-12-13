import AsyncStorage from "@react-native-async-storage/async-storage";
import type { IngredientCategory, Offer, Sku } from "../../../../packages/core/src/types";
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
import { supabaseUrl, supabaseAnonKey } from "./supabase";

export interface CatalogData {
  recipes: Recipe[];
  context: SuitabilityContext;
  catalog: Catalog;
  /** when the data was fetched from Supabase; load time for bundled data */
  fetchedAt: string;
}

interface Snapshot {
  ingredients: { id: string; category: string; allergens: string[] }[];
  skus: Sku[];
  offers: Offer[];
  recipes: { data: Recipe }[];
  fetchedAt: string;
}

const CACHE_KEY = "sazra.catalog.v1";
const TIMEOUT_MS = 8000;

// The database stores data/ingredients.csv categories; same mapping as localIngredients.
const CATEGORY: Record<string, IngredientCategory> = {
  legume: "legume",
  protein_meat: "meat",
  protein_fish: "fish",
  dairy: "dairy",
  vegetable: "vegetable",
  fruit: "fruit",
  grain: "grain",
  fat: "oil",
  herb_spice: "spice",
  condiment: "condiment",
};

/** Cached or freshly fetched Supabase data; null means use the bundled data. */
let remote: Snapshot | null = null;

async function select<T>(path: string, signal: AbortSignal): Promise<T[]> {
  const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${supabaseAnonKey}` },
    signal,
  });
  if (!res.ok) throw new Error(`catalog fetch failed: ${res.status}`);
  const rows = (await res.json()) as T[];
  if (rows.length === 0) throw new Error("catalog fetch returned no rows");
  return rows;
}

async function fetchSnapshot(): Promise<Snapshot> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const [ingredients, skus, offers, recipes] = await Promise.all([
      select<Snapshot["ingredients"][number]>(
        "ingredient?select=id,category,allergens&order=id", abort.signal),
      select<Sku>("sku?select=*&order=id", abort.signal),
      select<Offer>(
        "offer?select=id,sku_id,branch_id,channel,price_tetri,source,observed_at,valid_until,state" +
          "&state=eq.ACTIVE&source=eq.manual_observation&order=sku_id", abort.signal),
      // slug order matches localRecipes, so the planner sees the same order
      select<{ data: Recipe }>("recipe?select=data&order=slug", abort.signal),
    ]);
    return { ingredients, skus, offers, recipes, fetchedAt: new Date().toISOString() };
  } finally {
    clearTimeout(timer);
  }
}

/** Fetch from Supabase and cache it. On error or offline the current data stays. */
export async function refreshCatalog(): Promise<void> {
  if (!supabaseUrl || !supabaseAnonKey) return;
  try {
    remote = await fetchSnapshot();
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(remote));
  } catch (e) {
    if (__DEV__) console.warn("[catalog]", e);
  }
}

async function start(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (raw) remote = JSON.parse(raw) as Snapshot;
  } catch (e) {
    if (__DEV__) console.warn("[catalog] unreadable cache", e);
  }
  await refreshCatalog();
}

void start();

function build(
  recipes: Recipe[],
  ingredientRows: { id: string; category: IngredientCategory; allergens: string[] }[],
  skus: Sku[],
  offers: Offer[],
  fetchedAt: string,
): CatalogData {
  const ingredients = new Map<string, IngredientInfo>();
  for (const ing of ingredientRows) {
    ingredients.set(ing.id, { allergens: ing.allergens, category: ing.category });
  }

  const skusByIngredient = new Map<string, Sku[]>();
  for (const sku of skus) {
    const list = skusByIngredient.get(sku.ingredient_id) ?? [];
    list.push(sku);
    skusByIngredient.set(sku.ingredient_id, list);
  }

  return {
    recipes,
    context: { ingredients, skusByIngredient },
    catalog: { skus, offers },
    fetchedAt,
  };
}

/** Synchronous: serves the latest Supabase copy if there is one, else the bundled data. */
export function loadLocalCatalog(branchId: string): CatalogData {
  if (!remote) {
    return build(localRecipes, LOCAL_INGREDIENTS, LOCAL_SKUS,
      buildLocalOffers(branchId), new Date().toISOString());
  }
  return build(
    remote.recipes.map((r) => r.data),
    remote.ingredients.map((i) => ({ ...i, category: CATEGORY[i.category] ?? "other" })),
    remote.skus,
    // one priced branch so far: its prices apply to the chosen branch, as with bundled data
    remote.offers.map((o) => ({ ...o, branch_id: branchId })),
    remote.fetchedAt,
  );
}
