-- Shared tournament formats (spec 04, shared formats, 29/11/2026; ADR-041). A format is a reusable list of stage rules:
-- how each stage is played (format, best-of, legs), scored (points, tiebreakers) and left (advancing teams), with its
-- draft and side rules. It holds no teams, days, game updates or sources: those belong to each tournament. A tournament
-- copies the rules into its own plan and remembers the format's id, version and name in content.formatTemplate, so
-- changing or removing a format never rewrites a tournament. Only Admin reads this table.
CREATE TABLE tournament.format_template (
    id uuid PRIMARY KEY,
    version bigint NOT NULL,
    name varchar(200) NOT NULL CHECK (btrim(name) <> ''),
    note varchar(2000),
    stages jsonb NOT NULL CHECK (jsonb_typeof(stages) = 'array' AND jsonb_array_length(stages) > 0),
    created_at timestamptz NOT NULL,
    updated_at timestamptz NOT NULL,
    edited_by varchar(1000) NOT NULL,
    edited_by_name varchar(200)
);

CREATE UNIQUE INDEX format_template_name ON tournament.format_template (lower(name));
