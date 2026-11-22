-- Seed data for Sazra MVP-0.
-- Retailer: Nikora, Vazha-Pshavela branch, Tbilisi.

INSERT INTO city (id, country_code, name_ka, name_en, active)
VALUES ('city_tbilisi', 'GE', 'თბილისი', 'Tbilisi', true);

INSERT INTO retailer (id, brand_name_ka, brand_name_en, aliases, disclaimer)
VALUES (
  'retailer_nikora',
  'ნიკორა',
  'Nikora',
  ARRAY['nikora', 'ნიკორა'],
  NULL
);

INSERT INTO store_branch (id, retailer_id, city_id, label, active, modes)
VALUES (
  'branch_nikora_vazha_pshavela',
  'retailer_nikora',
  'city_tbilisi',
  'Nikora — Vazha-Pshavela Ave, Tbilisi',
  true,
  ARRAY['IN_STORE']
);
