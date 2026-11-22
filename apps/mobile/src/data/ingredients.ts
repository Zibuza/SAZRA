import type { IngredientAlias } from "@sazra/core";

export interface IngredientDisplay {
  id: string;
  name_ka: string;
  name_en: string;
}

// Static fixture for MVP-0 ingredient search. Replace with Supabase fetch in Day 7.
const RAW: Array<[string, string, string]> = [
  ["ing_001", "ხახვი",        "onion"],
  ["ing_002", "პომიდორი",     "tomato"],
  ["ing_003", "კარტოფილი",    "potato"],
  ["ing_004", "სტაფილო",     "carrot"],
  ["ing_005", "კიტრი",       "cucumber"],
  ["ing_006", "ბადრიჯანი",   "eggplant"],
  ["ing_007", "ნიორი",       "garlic"],
  ["ing_008", "წიწაკა",      "bell pepper"],
  ["ing_009", "კომბოსტო",    "cabbage"],
  ["ing_010", "ისპანახი",    "spinach"],
  ["ing_011", "სოკო",        "mushroom"],
  ["ing_012", "კვერცხი",     "egg"],
  ["ing_013", "ქათამი",      "chicken"],
  ["ing_014", "საქონლის ხორცი", "beef"],
  ["ing_015", "ღორის ხორცი", "pork"],
  ["ing_016", "თევზი",       "fish"],
  ["ing_017", "ყველი",       "cheese"],
  ["ing_018", "რძე",         "milk"],
  ["ing_019", "კარაქი",      "butter"],
  ["ing_020", "ფქვილი",      "flour"],
  ["ing_021", "ბრინჯი",      "rice"],
  ["ing_022", "მაკარონი",    "pasta"],
  ["ing_023", "მარილი",      "salt"],
  ["ing_024", "შაქარი",      "sugar"],
  ["ing_025", "მზესუმზირის ზეთი", "sunflower oil"],
  ["ing_026", "ზეიტუნის ზეთი", "olive oil"],
  ["ing_027", "კაკალი",      "walnut"],
  ["ing_028", "ლობიო",       "kidney bean"],
  ["ing_029", "ოსპი",        "lentil"],
  ["ing_030", "სიმინდი",     "corn"],
];

export const INGREDIENT_ALIASES: IngredientAlias[] = RAW.flatMap(([id, ka, en]) => [
  { ingredient_id: id, locale: "ka", alias: ka, normalized: ka.toLowerCase().trim() },
  { ingredient_id: id, locale: "en", alias: en, normalized: en.toLowerCase().trim() },
]);

export const INGREDIENT_DISPLAY: Record<string, IngredientDisplay> = Object.fromEntries(
  RAW.map(([id, name_ka, name_en]) => [
    id,
    { id, name_ka, name_en: name_en.charAt(0).toUpperCase() + name_en.slice(1) },
  ])
);
