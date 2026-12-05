-- Each owner's home behind its house's shared door (`homes.ts`): anyone may buy any house, so a house's key names no
-- one home. Each home is its own id, minted by the page as it is bought (by this migration for one owned before),
-- behind the house it is in (`key`), owned by one account (one home an account), with who else may come in, the Aurem
-- it cost and when it was bought. A home owned keeps its
-- pieces under its room's new name (`home-<key>-<id>`); a sold home's, no one's now, go. The table keeps a name of its
-- own: the old code still serving until the accounts deploy finds no `homes` and fails, keeping nothing.
CREATE TABLE homes_owned (
  id TEXT NOT NULL PRIMARY KEY,
  key TEXT NOT NULL,
  account_id TEXT NOT NULL UNIQUE REFERENCES accounts (id) ON DELETE CASCADE,
  entry TEXT NOT NULL DEFAULT 'private' CHECK (entry IN ('private', 'company', 'guild', 'open')),
  paid INTEGER NOT NULL,
  bought_at INTEGER NOT NULL
);
INSERT INTO homes_owned (id, key, account_id, entry, paid, bought_at)
  SELECT lower(hex(randomblob(8))), key, account_id, entry, paid, bought_at FROM homes;
UPDATE dwellings
  SET space = (SELECT 'home-' || key || '-' || id FROM homes_owned WHERE 'home-' || key = dwellings.space)
  WHERE space IN (SELECT 'home-' || key FROM homes_owned);
DELETE FROM dwellings WHERE space LIKE 'home-%' AND space NOT IN (SELECT 'home-' || key || '-' || id FROM homes_owned);
DROP TABLE homes;
CREATE INDEX homes_owned_by_key ON homes_owned (key);
