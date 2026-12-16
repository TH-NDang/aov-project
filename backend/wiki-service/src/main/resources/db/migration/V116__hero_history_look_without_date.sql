-- An old look may be kept without knowing when the hero was redrawn (ADR-044, addendum 16/12/2026): Liquipedia keeps the
-- default art of many heroes from before their redraw, but not the day it changed. Such a moment has neither a date nor
-- a precision; every other kind still needs both.
ALTER TABLE hero.hero_history_entry ALTER COLUMN happened_on DROP NOT NULL;
ALTER TABLE hero.hero_history_entry ALTER COLUMN date_precision DROP NOT NULL;
ALTER TABLE hero.hero_history_entry ADD CONSTRAINT hero_history_entry_date_check
    CHECK ((happened_on IS NULL) = (date_precision IS NULL) AND (happened_on IS NOT NULL OR kind = 'NEW_LOOK'));
