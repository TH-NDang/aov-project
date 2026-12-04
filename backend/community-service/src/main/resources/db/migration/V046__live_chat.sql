-- The site's own chat beside a live broadcast (ADR-046). A room is the broadcast's video ('youtube:' and its id), so
-- every place that shows the same stream shares one room. Messages of the broadcast's own platform are read from it
-- while someone watches and are never stored.
CREATE TABLE community.live_chat_message (
    id UUID PRIMARY KEY,
    room VARCHAR(40) NOT NULL CHECK (room ~ '^youtube:[A-Za-z0-9_-]{11}$'),
    actor VARCHAR(1000) NOT NULL,
    -- The name the account wrote under, kept as it was then.
    author_name VARCHAR(200) NOT NULL,
    body VARCHAR(200) NOT NULL CHECK (length(body) > 0),
    created_at TIMESTAMPTZ NOT NULL,
    -- Hidden by its author or by a moderator; hidden messages are never shown again.
    hidden_at TIMESTAMPTZ,
    hidden_by VARCHAR(1000)
);

CREATE INDEX live_chat_message_room_time ON community.live_chat_message (room, created_at DESC, id);
CREATE INDEX live_chat_message_actor_time ON community.live_chat_message (actor, created_at DESC);

-- Accounts that may not write in any room until a time; a moderator sets it from Admin.
CREATE TABLE community.live_chat_mute (
    actor VARCHAR(1000) PRIMARY KEY,
    muted_until TIMESTAMPTZ NOT NULL,
    reason VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL,
    created_by VARCHAR(1000) NOT NULL
);
