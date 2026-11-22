# Sazra Data Contributing Guide
# საზრა — მონაცემების შეტანის სახელმძღვანელო

> **Language / ენა:** English and Georgian (ქართული).  
> All examples are in English. Georgian field values are marked where required.

---

## Overview / მიმოხილვა

Sazra needs four kinds of data: **recipes**, **ingredients**, **SKUs** (supermarket packs), and **prices**.  
Aliases (alternative names for search) are optional extras.

Each file lives in a fixed location. Do not rename or move them.

```
data/
  ingredients.csv        ← ingredient catalog
  skus.csv               ← supermarket pack catalog
  aliases.csv            ← search aliases (optional extras)
  prices/
    template.csv         ← one price per SKU (fill in price_gel and observed_at)
  recipes/
    <slug>.json          ← one JSON file per recipe
  templates/             ← blank templates to copy from
```

---

## Rules that never change / უცვლელი წესები

| Rule | Detail |
|------|--------|
| **Money is integer tetri** | 1 GEL = 100 tetri. Write `450` not `4.50`. Never floats. |
| **Missing price = null** | Leave `price_gel` blank in the CSV when unknown. Never write `0`. |
| **Whole packs only** | The app rounds up to the nearest whole pack automatically. Do not adjust quantities. |
| **Allergens are exact** | Copy from the allowed list exactly. `gluten`, not `wheat` or `Gluten`. |
| **IDs are sequential** | Next ingredient: `ing_074`. Next SKU: `sku_097`. Check the last row first. |
| **No food-safety guesses** | Do not write allergen claims you are not certain of. Use `allergen_status: unknown` when unsure. |

---

## 1. Ingredients (`data/ingredients.csv`)

### Columns

| Column | Required | Type | Notes |
|--------|----------|------|-------|
| `id` | ✓ | string | `ing_NNN` — sequential, three digits, e.g. `ing_074` |
| `title_ka` | ✓ | string | Georgian name in Georgian script |
| `title_en` | ✓ | string | English name, lowercase |
| `category` | ✓ | enum | See allowed values below |
| `base_unit` | ✓ | enum | `g`, `ml`, or `pcs` |
| `form` | ✓ | enum | See allowed values below |
| `edible_yield` | ✓ | number | 0–1. Fraction of gross weight that is edible. `1` means no waste. |
| `allergens` | — | string | Semicolon-separated list from the allergen enum. Leave blank if none. |

### Allowed `category` values

`legume` · `protein_meat` · `protein_fish` · `protein_egg` · `dairy` · `vegetable` · `fruit` · `grain` · `fat` · `herb_spice` · `condiment` · `nut` · `other`

### Allowed `base_unit` values

`g` · `ml` · `pcs`

### Allowed `form` values

`dry` · `canned` · `raw` · `whole` · `fresh` · `liquid` · `solid` · `paste` · `powder` · `ground` · `cooked` · `seeds` · `sauce` · `rolled` · `granulated` · `shelled`

### Allowed `allergens` values (semicolon-separated if multiple)

`gluten` · `dairy` · `egg` · `walnut` · `hazelnut` · `peanut` · `sesame` · `soy` · `fish` · `shellfish` · `celery` · `mustard`

### Complete example row

```
id,title_ka,title_en,category,base_unit,form,edible_yield,allergens
ing_074,ჩვეულებრივი ოსპი,green lentil,legume,g,dry,1,
```

### Common mistakes

- Writing a float for `edible_yield` greater than 1 (e.g. `1.0` is fine; `1.05` is wrong).
- Using an allergen name not in the allowed list (e.g. `nuts` instead of `walnut`).
- Forgetting to add the new `ing_NNN` to `data/aliases.csv` (at least one alias helps search).

---

## 2. SKUs (`data/skus.csv`)

A SKU is one specific pack sold in a supermarket. One ingredient can have many SKUs (different sizes, brands).

### Columns

| Column | Required | Type | Notes |
|--------|----------|------|-------|
| `id` | ✓ | string | `sku_NNN` — sequential |
| `ingredient_id` | ✓ | string | Must match an existing `ing_NNN` in `ingredients.csv` |
| `name_en` | ✓ | string | Product name as printed on the pack, in English |
| `net_amount` | ✓ | number | Net weight/volume of the pack in `unit` |
| `unit` | ✓ | enum | `g`, `ml`, `kg`, `L`, or `pcs` |
| `sold_by` | ✓ | enum | `pack` (fixed size) or `weight` (sold loose by weight) |
| `sale_increment` | ✓ | number | Smallest quantity you can buy. For `pack`: equals `net_amount`. For `weight` (loose): the minimum scoop in grams/ml (e.g. `50`). |
| `allergens` | — | string | Semicolon-separated. Must match the same allergens as the parent ingredient (or a subset). Leave blank if none. |
| `allergen_status` | ✓ | enum | `known` or `unknown`. Use `unknown` when may-contain traces are not fully declared on the label. |

### Allowed `sold_by` values

`pack` · `weight`

### Allowed `allergen_status` values

`known` · `unknown`

### Allowed `unit` values (SKU)

`g` · `ml` · `kg` · `L` · `pcs`

### Complete example rows

Fixed pack:
```
id,ingredient_id,name_en,net_amount,unit,sold_by,sale_increment,allergens,allergen_status
sku_097,ing_074,Green lentil 500g,500,g,pack,500,,known
```

Loose by weight:
```
id,ingredient_id,name_en,net_amount,unit,sold_by,sale_increment,allergens,allergen_status
sku_098,ing_074,Green lentil loose,1,g,weight,50,,known
```

### Common mistakes

- Setting `sale_increment` different from `net_amount` for a `pack` SKU.
- Forgetting to add the new `sku_NNN` to `data/prices/template.csv`.
- Using an allergen in `allergens` that is not in the allowed list.

---

## 3. Prices (`data/prices/template.csv`)

There is exactly one template file. Add a row for every new SKU you create. Fill in real prices from the shelf.

### Columns

| Column | Required | Type | Notes |
|--------|----------|------|-------|
| `sku_id` | ✓ | string | Must match an existing `sku_NNN` |
| `price_gel` | — | integer | Price in **tetri** (integer). 4.50 GEL → `450`. Leave blank if unknown. |
| `observed_at` | — | date | ISO date `YYYY-MM-DD` when you saw this price. Required if `price_gel` is filled. |

### Complete example row

```
sku_id,price_gel,observed_at
sku_097,320,2026-11-20
```

### Common mistakes

- Writing a decimal price like `3.20` — write `320` (tetri).
- Filling `price_gel` without `observed_at`.
- Adding a SKU to `skus.csv` but forgetting the matching row here (the validator will catch it).

---

## 4. Recipes (`data/recipes/<slug>.json`)

One JSON file per recipe. The filename must match the `slug` field exactly, e.g. `lobio.json` for `slug: "lobio"`.

### Top-level fields

| Field | Required | Type | Notes |
|-------|----------|------|-------|
| `id` | ✓ | string | `rec_NNN` — sequential. Check the highest existing id. |
| `slug` | ✓ | string | URL-safe, lowercase, hyphens. Must match filename. |
| `revision` | ✓ | integer ≥ 0 | Start at `1`. Increment when you edit a published recipe. |
| `status` | ✓ | enum | `DRAFT` or `PUBLISHED` |
| `title_ka` | ✓ | string | Georgian title in Georgian script |
| `title_en` | ✓ | string | English title |
| `cuisine` | ✓ | enum | See allowed values below |
| `dishType` | ✓ | enum | See allowed values below |
| `mealSlots` | ✓ | array | One or more from the allowed list |
| `baseServings` | ✓ | integer > 0 | Number of portions the quantities produce |
| `activeMin` | ✓ | integer > 0 | Hands-on cooking time in minutes |
| `totalMin` | ✓ | integer > 0 | Total time including waiting (≥ `activeMin`) |
| `equipment` | ✓ | object | `{ "required": ["stove"] }` |
| `ingredients` | ✓ | array | At least one item. See ingredient object below. |
| `steps` | ✓ (PUBLISHED) | array | Numbered steps. Required if `status` is `PUBLISHED`. |
| `declaredAllergens` | ✓ | array | **Must exactly equal** the union of all allergens from ingredient catalog. The validator will reject mismatches. |
| `dietTags` | ✓ | array | Zero or more from the allowed list |
| `fridgeDays` | ✓ | integer ≥ 0 | How many days leftovers keep in the fridge |
| `reheat` | ✓ | boolean | `true` if leftovers can be reheated |
| `source` | ✓ | string | Where the recipe comes from (e.g. `"family recipe"`, `"original"`) |
| `license` | ✓ | string | `"original"` for your own recipes; cite the source for others |
| `reviewedBy` | ✓ (PUBLISHED) | string or null | Name of person who reviewed the recipe |
| `reviewedAt` | ✓ (PUBLISHED) | ISO date or null | Date of review, `YYYY-MM-DD` |
| `protein` | — | enum | Optional. Main protein for diversity scoring. |
| `seasons` | — | array | Optional. Seasons this dish suits. |
| `portable` | — | boolean | Optional. `true` if it travels well in a lunch box. |
| `noCook` | — | boolean | Optional. `true` if assembled without cooking (counts on non-cooking days). |

### Allowed `cuisine` values

`georgian` · `asian` · `european` · `italian` · `indian` · `middle_eastern` · `mexican` · `international`

### Allowed `dishType` values

`main` · `soup` · `salad` · `starter` · `breakfast` · `bread`

### Allowed `mealSlots` values

`breakfast` · `lunch` · `dinner`

### Allowed `equipment.required` values

`stove` · `oven`

### Allowed `dietTags` values

`vegan` · `vegetarian` · `pescatarian`

### Allowed `protein` values

`chicken` · `beef` · `pork` · `fish` · `legumes` · `eggs` · `dairy` · `none`

### Allowed `seasons` values

`winter` · `spring` · `summer` · `autumn`

### Ingredient object fields

| Field | Required | Type | Notes |
|-------|----------|------|-------|
| `ingredientId` | ✓ | string | Must match an existing `ing_NNN` |
| `qty` | ✓ | number > 0 | Quantity for `baseServings` portions |
| `unit` | ✓ | enum | `g`, `kg`, `ml`, `L`, or `pcs` |
| `state` | — | string | Preparation state: `chopped`, `minced`, `drained`, `cooked`, etc. |
| `optional` | ✓ | boolean | `false` for required ingredients |
| `component` | ✓ | enum | `main`, `sauce`, or `garnish` |
| `substituteGroup` | — | string | Tag linking interchangeable ingredients (optional) |

### Allowed `component` values

`main` · `sauce` · `garnish`

### Allergen rule (important!)

`declaredAllergens` must be **exactly** the union of all allergens in the ingredient catalog for every ingredient in the recipe. The validator computes this automatically and will reject your recipe if the array is wrong. When in doubt: run the validator and read the error message, it will tell you exactly which allergen to add or remove.

### Step object fields

| Field | Required | Type | Notes |
|-------|----------|------|-------|
| `n` | ✓ | integer > 0 | Step number, sequential starting at 1 |
| `text_ka` | ✓ | string | Instruction in Georgian |
| `text_en` | ✓ | string | Instruction in English |
| `ingredientRefs` | ✓ | array | List of `ing_NNN` ids used in this step (can be empty `[]`) |

### DRAFT vs PUBLISHED

- **DRAFT**: `reviewedBy` and `reviewedAt` can be `null`. Steps can be empty. Use while writing.
- **PUBLISHED**: `reviewedBy`, `reviewedAt`, and `license` must be filled. At least one step required. Only a human reviewer can flip `status` to `PUBLISHED`.

---

## 5. Aliases (`data/aliases.csv`)

Aliases let users find ingredients by common names, transliterations, or Russian names.

### Columns

| Column | Required | Type | Notes |
|--------|----------|------|-------|
| `ingredient_id` | ✓ | string | Must match an existing `ing_NNN` |
| `locale` | ✓ | string | `ka`, `en`, `ru`, or `lat` |
| `alias` | ✓ | string | The alternative name, lowercase |

### Complete example rows

```
ingredient_id,locale,alias
ing_074,ka,მწვანე ოსპი
ing_074,en,green lentil
ing_074,en,du puy lentil
ing_074,ru,зелёная чечевица
ing_074,lat,mwvane ospi
```

### Common mistakes

- Using an `ingredient_id` that doesn't exist in `ingredients.csv`.
- Duplicating the main `title_ka` / `title_en` values (unnecessary, search already includes them).

---

## Workflow / სამუშაო პროცესი

1. **Copy** the matching template from `data/templates/`.
2. **Fill** every required field.
3. **Run the validator**:  
   ```
   npm run validate:data
   ```
4. Fix every `ERROR:` line the validator reports.
5. **Commit** with message: `data: add <what you added>` (e.g. `data: add ing_074 green lentil and sku_097`).

---

## Validator error messages / ვალიდატორის შეცდომები

| Message | What to fix |
|---------|-------------|
| `duplicate ingredient id: ing_XXX` | You reused an ID. Assign the next unused number. |
| `sku_XXX: unknown ingredient_id "ing_YYY"` | The `ingredient_id` in the SKU row doesn't exist. Add the ingredient first. |
| `sku_XXX: invalid sold_by "pack"` | Only `pack` or `weight` are allowed. Check spelling. |
| `sku_XXX: invalid allergen_status "yes"` | Only `known` or `unknown` are allowed. |
| `sku XXX missing from prices/template.csv` | Add a row for this SKU to `data/prices/template.csv`. |
| `template: unknown sku_id "sku_YYY"` | The SKU id in the template doesn't exist in `skus.csv`. |
| `recipes/file.json: unknown ingredientId: ing_YYY` | Ingredient doesn't exist. Add it first or use the correct id. |
| `recipes/file.json: declaredAllergens missing "gluten"` | Add `"gluten"` to `declaredAllergens`. |
| `recipes/file.json: declaredAllergens lists "fish" but no ingredient contains it` | Remove `"fish"` from `declaredAllergens`. |
| `recipes/file.json: PUBLISHED recipe requires reviewedBy` | Either set `status` to `DRAFT` or fill in `reviewedBy`. |

---

## Quick reference card / სწრაფი ცნობარი

```
UNITS (recipe qty):    g  kg  ml  L  pcs
UNITS (ingredient):    g  ml  pcs   (base_unit only)
UNITS (SKU):           g  ml  kg  L  pcs

SOLD_BY:               pack  weight
ALLERGEN_STATUS:       known  unknown

ALLERGENS:             gluten  dairy  egg  walnut  hazelnut  peanut
                       sesame  soy  fish  shellfish  celery  mustard

CUISINE:               georgian  asian  european  italian  indian
                       middle_eastern  mexican  international

DISH_TYPE:             main  soup  salad  starter  breakfast  bread

MEAL_SLOTS:            breakfast  lunch  dinner

EQUIPMENT:             stove  oven

DIET_TAGS:             vegan  vegetarian  pescatarian

PROTEIN:               chicken  beef  pork  fish  legumes  eggs  dairy  none

SEASONS:               winter  spring  summer  autumn

COMPONENT:             main  sauce  garnish

RECIPE_STATUS:         DRAFT  PUBLISHED
```
