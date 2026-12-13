-- Phase 2: AI backend tables (docs/phase2/architecture-ai.md, "Data model additions").
-- RLS on every table. anon/authenticated may only read catalog tables;
-- all writes go through Edge Functions or scripts with the service role.

-- offer: more price sources, plus provenance and range for estimates
ALTER TABLE offer DROP CONSTRAINT offer_source_check;
ALTER TABLE offer ADD CONSTRAINT offer_source_check CHECK (source IN
  ('retailer_file', 'user_report', 'ai_anchor', 'ai_estimate', 'manual_observation'));
ALTER TABLE offer ADD COLUMN source_url text;
ALTER TABLE offer ADD COLUMN confidence numeric CHECK (confidence >= 0 AND confidence <= 1);
ALTER TABLE offer ADD COLUMN price_low_tetri integer CHECK (price_low_tetri > 0);
ALTER TABLE offer ADD COLUMN price_high_tetri integer CHECK (price_high_tetri >= price_low_tetri);

-- retailer rows for chain-level estimates.
-- Nikora (with city and branch) is written by seed.sql / sync:catalog.
INSERT INTO retailer (id, brand_name_ka, brand_name_en, aliases) VALUES
  ('retailer_carrefour',  'კარფური',  'Carrefour',  ARRAY['carrefour', 'კარფური']),
  ('retailer_ori_nabiji', 'ორი ნაბიჯი', 'Ori Nabiji', ARRAY['ori nabiji', 'ორი ნაბიჯი']),
  ('retailer_spar',       'სპარი',    'SPAR',       ARRAY['spar', 'სპარი'])
ON CONFLICT (id) DO NOTHING;

-- published recipes (the full recipe document lives in data)
CREATE TABLE recipe (
  id       text PRIMARY KEY,
  slug     text NOT NULL UNIQUE,
  revision integer NOT NULL CHECK (revision > 0),
  status   text NOT NULL,
  title_ka text NOT NULL,
  title_en text NOT NULL,
  data     jsonb NOT NULL
);

-- per 100 g edible portion; a missing value is NULL, never 0
CREATE TABLE nutrition (
  ingredient_id text PRIMARY KEY REFERENCES ingredient(id),
  fdc_id        integer,
  kcal          numeric CHECK (kcal >= 0),
  protein_g     numeric CHECK (protein_g >= 0),
  fat_g         numeric CHECK (fat_g >= 0),
  carbs_g       numeric CHECK (carbs_g >= 0),
  fiber_g       numeric CHECK (fiber_g >= 0),
  sodium_mg     numeric CHECK (sodium_mg >= 0),
  source        text NOT NULL CHECK (source IN ('usda', 'label', 'negligible')),
  approximate   boolean NOT NULL DEFAULT false
);

CREATE TABLE ai_call_log (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fn             text NOT NULL,
  model          text NOT NULL,
  input_tokens   integer NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens  integer NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  cost_micro_usd bigint NOT NULL DEFAULT 0 CHECK (cost_micro_usd >= 0),
  status         text NOT NULL,
  device_hash    text,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_call_log_created_at_idx ON ai_call_log (created_at);
CREATE INDEX ai_call_log_device_idx ON ai_call_log (device_hash, created_at);

CREATE TABLE ai_config (
  key   text PRIMARY KEY,
  value jsonb NOT NULL
);
INSERT INTO ai_config (key, value) VALUES
  ('ai_enabled', 'true'),
  ('monthly_budget_micro_usd', '10000000'),
  ('per_device_hourly_limit', '30');

CREATE TABLE price_report (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sku_id      text NOT NULL REFERENCES sku(id),
  retailer_id text NOT NULL REFERENCES retailer(id),
  paid_tetri  integer NOT NULL CHECK (paid_tetri > 0),
  pack_count  integer NOT NULL CHECK (pack_count > 0),
  reported_at timestamptz NOT NULL DEFAULT now(),
  device_hash text NOT NULL
);

CREATE TABLE product_map_review (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  raw_product_id  text NOT NULL,
  suggestion_json jsonb NOT NULL,
  confidence      numeric CHECK (confidence >= 0 AND confidence <= 1),
  status          text NOT NULL DEFAULT 'PENDING'
);

ALTER TABLE recipe             ENABLE ROW LEVEL SECURITY;
ALTER TABLE nutrition          ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_call_log        ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_config          ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_report       ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_map_review ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public select published recipe" ON recipe FOR SELECT USING (status = 'PUBLISHED');
CREATE POLICY "public select nutrition" ON nutrition FOR SELECT USING (true);
-- no policies on the other four: service role only

-- explicit grants: catalog read-only for app keys, everything for the service role
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
GRANT SELECT ON
  city, retailer, store_branch, ingredient, ingredient_alias, sku, offer, recipe, nutrition
  TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
