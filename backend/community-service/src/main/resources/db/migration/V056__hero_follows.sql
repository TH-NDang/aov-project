-- Accounts also follow heroes of the Wiki (ADR-073): their feed lifts the posts about a hero they follow. entity_id is
-- the hero's id in the Wiki, whose database this service does not see.
ALTER TABLE community.entity_follow DROP CONSTRAINT entity_follow_kind_check;
ALTER TABLE community.entity_follow ADD CONSTRAINT entity_follow_kind_check
    CHECK (kind IN ('COMPETITION', 'TEAM', 'PLAYER', 'PERSON', 'HERO'));
