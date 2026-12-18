INSERT INTO sections (slug, name, sort_order)
VALUES ('fashion', 'Fashion', 50)
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
