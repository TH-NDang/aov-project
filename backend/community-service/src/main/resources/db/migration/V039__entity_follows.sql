-- Accounts follow competitions, teams, players and people that have no page of their own to follow (spec 04, follows).
-- entity_id is the competition, team or player of the registry, or the page of a person; a follow of a team, player or
-- person moves to the page standing for it once that page is published.
CREATE TABLE community.entity_follow (
    id uuid PRIMARY KEY,
    kind varchar(16) NOT NULL CHECK (kind IN ('COMPETITION', 'TEAM', 'PLAYER', 'PERSON')),
    entity_id uuid NOT NULL,
    actor varchar(1000) NOT NULL,
    created_at timestamptz NOT NULL,
    UNIQUE (kind, entity_id, actor)
);
CREATE INDEX entity_follow_by_actor ON community.entity_follow(actor, created_at DESC);
