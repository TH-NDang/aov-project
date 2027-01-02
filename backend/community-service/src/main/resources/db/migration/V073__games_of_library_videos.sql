-- What the descriptions of the library's player's-view videos tell about the heroes (ADR-105). "games" are the games a
-- description lists with their times: each with its number, where it starts, what the channel wrote as the pick, and the
-- hero that names. "player_words" are the sentences of one that lists none, kept so that heroes the Wiki adds later are
-- found in them too. Videos stored before this get theirs when their facts are read again, as the uploads of the last
-- month are.
ALTER TABLE community.library_video
    ADD COLUMN games        JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(games) = 'array'),
    ADD COLUMN player_words TEXT;
