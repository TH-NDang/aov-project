-- YouTube channels readers suggest (ADR-109): for a page of the site, or for a person the site has no page of yet, who
-- is then told by a name, what they are and a region. "channel_key" is the channel the link names, so the same channel
-- is known again however it is written. An approved nomination gets the page that was made from it.
CREATE TABLE community.channel_suggestion (
    id          UUID PRIMARY KEY,
    version     BIGINT        NOT NULL DEFAULT 0,
    page_id     UUID REFERENCES community.page(id),
    name        VARCHAR(200),
    person      VARCHAR(30) CHECK (person IN ('CREATOR', 'PLAYER')),
    country     VARCHAR(100),
    channel_key VARCHAR(200)  NOT NULL,
    url         VARCHAR(2000) NOT NULL,
    note        VARCHAR(2000),
    actor       VARCHAR(1000) NOT NULL,
    actor_name  VARCHAR(200)  NOT NULL,
    status      VARCHAR(30)   NOT NULL,
    resolution  VARCHAR(2000),
    reviewed_by VARCHAR(1000),
    created_at  TIMESTAMPTZ   NOT NULL,
    CHECK (page_id IS NOT NULL OR (name IS NOT NULL AND person IS NOT NULL)),
    CHECK ((name IS NULL) = (person IS NULL))
);

-- An account waits for one answer about a channel at a time.
CREATE UNIQUE INDEX channel_suggestion_waiting_once ON community.channel_suggestion
    (actor, channel_key, coalesce(page_id, '00000000-0000-0000-0000-000000000000')) WHERE status = 'PENDING';
CREATE INDEX channel_suggestion_waiting ON community.channel_suggestion(created_at) WHERE status = 'PENDING';
CREATE INDEX channel_suggestion_sender ON community.channel_suggestion(actor, created_at DESC);
