-- The tier the service works out for each published tournament (ADR-078): its points, what they come from, and the tier
-- it had before. applied_at is when a tier was last written into the copy readers see, so answers kept in memory know.
CREATE TABLE tournament.tier_assessment (
    tournament_id uuid PRIMARY KEY REFERENCES tournament.tournament (id) ON DELETE CASCADE,
    tier varchar(10) NOT NULL CHECK (tier IN ('S', 'A', 'B', 'C', 'D')),
    score jsonb NOT NULL,
    previous_tier varchar(10) CHECK (previous_tier IN ('S', 'A', 'B', 'C', 'D')),
    changed_at timestamptz NOT NULL,
    assessed_at timestamptz NOT NULL,
    applied_at timestamptz
);

-- A cancelled tournament (status CANCELLED) is over like a finished one, whatever its dates say.
CREATE OR REPLACE FUNCTION tournament.recency_rank(status text, starts_on date, ends_on date, season_year integer, today date) RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $function$
    SELECT CASE
        WHEN starts_on IS NULL AND ends_on IS NULL THEN
            CASE WHEN status = 'ONGOING' THEN 0
                 WHEN status IN ('UPCOMING', 'ANNOUNCED') THEN 1
                 WHEN season_year IS NOT NULL THEN 2
                 ELSE 3 END
        WHEN status IN ('FINISHED', 'CANCELLED') THEN 2
        WHEN coalesce(starts_on, ends_on) > today + 30 THEN 2
        WHEN coalesce(starts_on, ends_on) > today THEN 1
        WHEN coalesce(ends_on, starts_on) >= today OR (ends_on IS NULL AND status = 'ONGOING') THEN 0
        ELSE 2
    END;
$function$;
