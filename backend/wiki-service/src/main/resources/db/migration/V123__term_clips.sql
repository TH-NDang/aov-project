-- A short clip that shows what a glossary term means (ADR-070): the video, the still shown before it plays, how fast it
-- runs against the game, and the words beside its one or two pictures in every language. A term is named by its
-- reference key without a foreign key, as in terminology.term_slug: its entry is stored again with a new id on every
-- settings save. The two assets belong to the media module, which asks this one before it deletes either.
CREATE TABLE terminology.term_clip (
    id UUID PRIMARY KEY,
    reference_key VARCHAR(128) NOT NULL UNIQUE,
    video_asset_id UUID NOT NULL,
    still_asset_id UUID NOT NULL,
    speed NUMERIC(4, 2) NOT NULL CHECK (speed > 0),
    captions JSONB NOT NULL CHECK (jsonb_typeof(captions) = 'array' AND jsonb_array_length(captions) > 0),
    lock_version BIGINT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    updated_by_issuer TEXT NOT NULL,
    updated_by_subject TEXT NOT NULL
);
