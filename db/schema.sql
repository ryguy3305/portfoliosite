-- Fish signed by visitors on /sign. Run once against DATABASE_URL:
--   psql "$DATABASE_URL" -f db/schema.sql   (or paste into the Neon SQL editor)
CREATE TABLE IF NOT EXISTS fish (
  id serial PRIMARY KEY,
  name text NOT NULL,
  message text,
  variety smallint,  -- stock pattern index, with seed; or null when painted
  seed real,
  colors text,       -- the variety's colors as palette digits
  paint text,        -- PAINT_ROWS × PAINT_COLS palette digits, when painted
  ip_hash text NOT NULL,
  ip text,           -- the signer's IP, for tracking down trolls
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fish_ip_recent ON fish (ip_hash, created_at);
ALTER TABLE fish ADD COLUMN IF NOT EXISTS ip text;
