-- Overlook's homes bought (`homes.ts`): each home by its key, the one account that owns it (one home an account), who
-- else may come in (`private`, `company`, `guild` or `open`), the Aurem it cost and when it was bought.
CREATE TABLE homes (
  key TEXT PRIMARY KEY,
  account_id TEXT NOT NULL UNIQUE REFERENCES accounts (id) ON DELETE CASCADE,
  entry TEXT NOT NULL DEFAULT 'private' CHECK (entry IN ('private', 'company', 'guild', 'open')),
  paid INTEGER NOT NULL,
  bought_at INTEGER NOT NULL
);
