-- Each home's and cabin's pieces (`homes.ts`), by its room's name: the pieces as JSON, a cabin's entry (a home's is
-- its row's in `homes`), and the id of the change that kept them last, which marks a change kept in one batch with
-- its asker's save and tells a room whose answer was lost whether its change was kept.
CREATE TABLE dwellings (
  space TEXT PRIMARY KEY,
  pieces TEXT NOT NULL DEFAULT '[]',
  entry TEXT NOT NULL DEFAULT 'private' CHECK (entry IN ('private', 'company', 'guild', 'open')),
  txn TEXT NOT NULL DEFAULT ''
);
