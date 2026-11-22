-- Catalog schema for Sazra MVP-0.
-- Plain Postgres. Tables match packages/core/src/types.ts.
-- RLS: enabled on all tables, public SELECT only.

-- city
CREATE TABLE city (
  id          text PRIMARY KEY,
  country_code text NOT NULL,
  name_ka     text NOT NULL,
  name_en     text NOT NULL,
  active      boolean NOT NULL DEFAULT true,
  CONSTRAINT city_country CHECK (country_code = 'GE')
);

ALTER TABLE city ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public select city" ON city FOR SELECT USING (true);

-- retailer
CREATE TABLE retailer (
  id               text PRIMARY KEY,
  brand_name_ka    text NOT NULL,
  brand_name_en    text NOT NULL,
  aliases          text[] NOT NULL DEFAULT '{}',
  disclaimer       text
);

ALTER TABLE retailer ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public select retailer" ON retailer FOR SELECT USING (true);

-- store_branch
CREATE TABLE store_branch (
  id          text PRIMARY KEY,
  retailer_id text NOT NULL REFERENCES retailer(id),
  city_id     text NOT NULL REFERENCES city(id),
  label       text NOT NULL,
  active      boolean NOT NULL DEFAULT true,
  modes       text[] NOT NULL DEFAULT '{}'
);

ALTER TABLE store_branch ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public select store_branch" ON store_branch FOR SELECT USING (true);

-- ingredient
CREATE TABLE ingredient (
  id           text PRIMARY KEY,
  title_ka     text NOT NULL,
  title_en     text NOT NULL,
  category     text NOT NULL,
  base_unit    text NOT NULL CHECK (base_unit IN ('g', 'ml', 'pcs')),
  form         text,
  edible_yield numeric CHECK (edible_yield > 0 AND edible_yield <= 1),
  allergens    text[] NOT NULL DEFAULT '{}'
);

ALTER TABLE ingredient ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public select ingredient" ON ingredient FOR SELECT USING (true);

-- ingredient_alias
CREATE TABLE ingredient_alias (
  ingredient_id text NOT NULL REFERENCES ingredient(id),
  locale        text NOT NULL,
  alias         text NOT NULL,
  normalized    text NOT NULL,
  UNIQUE (ingredient_id, locale, normalized)
);

ALTER TABLE ingredient_alias ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public select ingredient_alias" ON ingredient_alias FOR SELECT USING (true);

-- sku
CREATE TABLE sku (
  id               text PRIMARY KEY,
  ingredient_id    text NOT NULL REFERENCES ingredient(id),
  brand            text,
  name             text NOT NULL,
  net_amount       numeric NOT NULL CHECK (net_amount > 0),
  unit             text NOT NULL CHECK (unit IN ('g', 'ml', 'pcs')),
  sold_by          text NOT NULL CHECK (sold_by IN ('pack', 'weight')),
  sale_increment   numeric NOT NULL CHECK (sale_increment > 0),
  allergens        text[] NOT NULL DEFAULT '{}',
  allergen_status  text NOT NULL CHECK (allergen_status IN ('known', 'unknown')),
  active           boolean NOT NULL DEFAULT true
);

ALTER TABLE sku ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public select sku" ON sku FOR SELECT USING (true);

-- offer (price history, never overwrite price values)
CREATE TABLE offer (
  id           text PRIMARY KEY,
  sku_id       text NOT NULL REFERENCES sku(id),
  branch_id    text NOT NULL REFERENCES store_branch(id),
  channel      text NOT NULL CHECK (channel IN ('IN_STORE', 'DELIVERY')),
  price_tetri  integer NOT NULL CHECK (price_tetri > 0),
  source       text NOT NULL CHECK (source = 'manual_observation'),
  observed_at  timestamptz NOT NULL,
  valid_until  timestamptz,
  state        text NOT NULL CHECK (state IN ('ACTIVE', 'QUARANTINED', 'SUPERSEDED'))
);

ALTER TABLE offer ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public select offer" ON offer FOR SELECT USING (true);
