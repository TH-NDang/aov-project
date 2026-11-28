-- The country a member shows beside their name; null until they choose one.
ALTER TABLE community.member ADD COLUMN region VARCHAR(2)
    CONSTRAINT member_region_code CHECK (region ~ '^[A-Z]{2}$');
