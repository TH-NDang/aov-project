-- What the running service last read from YouTube, so that a start goes on with it instead of an empty feed (ADR-098).
-- `answer` is JSON that only the service itself reads back, by the name it kept it under. Rows can be deleted at any
-- time: what is missing is read from YouTube again.
CREATE TABLE community.kept_youtube_answer (
    name TEXT PRIMARY KEY,
    answer TEXT NOT NULL,
    read_at TIMESTAMPTZ NOT NULL
);
