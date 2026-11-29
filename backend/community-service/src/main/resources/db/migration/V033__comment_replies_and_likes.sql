-- Replies and likes on post comments (spec 04). A reply names the comment it answers, which answers none: threads are
-- one level deep. A like is one row per comment and account, written with ON CONFLICT so repeats never fail.
ALTER TABLE community.comment ADD COLUMN parent_id UUID REFERENCES community.comment(id);
CREATE INDEX comment_replies ON community.comment(parent_id) WHERE parent_id IS NOT NULL;

CREATE TABLE community.comment_like (
    id UUID PRIMARY KEY,
    comment_id UUID NOT NULL REFERENCES community.comment(id),
    actor VARCHAR(1000) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    UNIQUE (comment_id, actor)
);
