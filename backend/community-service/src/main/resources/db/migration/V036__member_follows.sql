-- Accounts follow members as they follow pages.
CREATE TABLE community.member_follow (
    id UUID PRIMARY KEY,
    member_id UUID NOT NULL REFERENCES community.member(id),
    actor VARCHAR(1000) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    UNIQUE (member_id, actor)
);

CREATE INDEX member_follow_by_actor ON community.member_follow(actor, created_at DESC);
