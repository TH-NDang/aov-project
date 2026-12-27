-- How often each published post was read, and what each account read and watched (ADR-093). The count holds nobody's
-- name: who already counted within the day is remembered by the running service alone.
CREATE TABLE community.post_view_count (
    post_id UUID PRIMARY KEY REFERENCES community.post(id),
    views BIGINT NOT NULL CHECK (views > 0)
);

-- The same views by day, for Admin. A day is one of Vietnam's calendar.
CREATE TABLE community.post_view_day (
    post_id UUID NOT NULL REFERENCES community.post(id),
    day DATE NOT NULL,
    views BIGINT NOT NULL CHECK (views > 0),
    PRIMARY KEY (post_id, day)
);
CREATE INDEX post_view_day_day ON community.post_view_day(day);

-- One row per account and per post or video. `subject` is the post's id or the video's YouTube id. For a video, `second`
-- is where it was left, `left_at` when a broadcast that was on was left, and `video` what its line shows.
CREATE TABLE community.history_entry (
    id UUID PRIMARY KEY,
    actor VARCHAR(1000) NOT NULL,
    kind VARCHAR(8) NOT NULL CHECK (kind IN ('POST', 'VIDEO')),
    subject VARCHAR(40) NOT NULL,
    seen_at TIMESTAMPTZ NOT NULL,
    second INTEGER CHECK (second >= 0),
    left_at TIMESTAMPTZ,
    done BOOLEAN NOT NULL DEFAULT false,
    video JSONB,
    UNIQUE (actor, kind, subject)
);
CREATE INDEX history_entry_recent ON community.history_entry(actor, seen_at DESC, id);
