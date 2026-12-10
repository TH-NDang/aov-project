-- A patch is played on the game's test server before it reaches the markets. The day the test server opened it puts
-- the patch on the Wiki's test server page until it comes out in the reader's market (ADR-052). Empty for every patch
-- recorded so far.
ALTER TABLE patch.patch_variant ADD COLUMN test_opened_on DATE;
