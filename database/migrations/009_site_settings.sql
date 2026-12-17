CREATE TABLE site_settings (
  key text PRIMARY KEY,
  value text NOT NULL
);

INSERT INTO site_settings (key, value) VALUES ('ads_enabled', 'true');
