// Catalog domain types — mirrors supabase/migrations/0001_catalog.sql
// All money values are integer tetri (never floats).

export type City = {
  id: string;
  country_code: "GE";
  name_ka: string;
  name_en: string;
  active: boolean;
};

export type Retailer = {
  id: string;
  brand_name_ka: string;
  brand_name_en: string;
  aliases: string[];
  disclaimer: string | null;
};

export type StoreBranch = {
  id: string;
  retailer_id: string;
  city_id: string;
  label: string;
  active: boolean;
  modes: string[];
};

export type BaseUnit = "g" | "ml" | "pcs";

export type IngredientCategory =
  | "vegetable"
  | "fruit"
  | "grain"
  | "dairy"
  | "meat"
  | "fish"
  | "legume"
  | "oil"
  | "spice"
  | "condiment"
  | "beverage"
  | "other";

export type Ingredient = {
  id: string;
  title_ka: string;
  title_en: string;
  category: IngredientCategory;
  base_unit: BaseUnit;
  form: string | null;
  edible_yield: number | null; // fraction 0–1
  allergens: string[];
};

export type IngredientAlias = {
  ingredient_id: string;
  locale: string;
  alias: string;
  normalized: string;
};

export type SoldBy = "pack" | "weight";
export type AllergenStatus = "known" | "unknown";

export type Sku = {
  id: string;
  ingredient_id: string;
  brand: string | null;
  name: string;
  net_amount: number;
  unit: BaseUnit;
  sold_by: SoldBy;
  sale_increment: number;
  allergens: string[];
  allergen_status: AllergenStatus;
  active: boolean;
};

export type OfferChannel = "IN_STORE" | "DELIVERY";
export type OfferSource = "manual_observation";
export type OfferState = "ACTIVE" | "QUARANTINED" | "SUPERSEDED";

export type Offer = {
  id: string;
  sku_id: string;
  branch_id: string;
  channel: OfferChannel;
  price_tetri: number; // positive integer tetri
  source: OfferSource;
  observed_at: string; // ISO 8601
  valid_until: string | null; // ISO 8601
  state: OfferState;
};

export type PriceStatus =
  | "RECENT_OBSERVATION" // < 24 h
  | "ESTIMATED" // 24–72 h
  | "STALE" // > 72 h, excluded from verified totals
  | "UNKNOWN"; // no price at all
