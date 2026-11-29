-- How the player's dialogue moves on (`click` or `auto`), kept with their controls; null until the page sends one.
ALTER TABLE binds ADD COLUMN pace TEXT;
