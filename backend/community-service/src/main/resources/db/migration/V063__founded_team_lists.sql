-- V062 wrote the aliases and former logos of the two teams it founded as the text "[]" instead of an empty list, which
-- the service cannot read, so every page that holds one of them failed. The copies of their matches, games and plans
-- hold the same text. Does nothing where the text is not there.
DO $$
DECLARE
    founded text[] := ARRAY['547effe2-ce6d-4c17-a26b-51ed8b949c4a', 'bbe117a7-230c-45ae-8c40-281f35c0a19e'];
    place record;
BEGIN
    UPDATE tournament.team
       SET content = content
                     || CASE WHEN content ->> 'aliases' = '[]' THEN '{"aliases":[]}' ELSE '{}' END::jsonb
                     || CASE WHEN content ->> 'formerLogos' = '[]' THEN '{"formerLogos":[]}' ELSE '{}' END::jsonb,
           version = version + 1, updated_at = now()
     WHERE CAST(id AS text) = ANY (founded)
       AND 'string' IN (jsonb_typeof(content -> 'aliases'), jsonb_typeof(content -> 'formerLogos'));

    FOR place IN
        SELECT * FROM (VALUES
            ('tournament', 'content'),
            ('series', 'content'),
            ('game', 'content'),
            ('game', 'published_snapshot'),
            ('game_publication', 'snapshot'),
            ('competition_plan', 'content'),
            ('competition_plan', 'published_snapshot'),
            ('plan_revision', 'content')
        ) AS held(relation, field)
    LOOP
        EXECUTE format($sql$
            UPDATE tournament.%1$I
               SET %2$I = CAST(replace(replace(CAST(%2$I AS text), '"aliases": "[]"', '"aliases": []'),
                                       '"formerLogos": "[]"', '"formerLogos": []') AS jsonb)
             WHERE %2$I -> 'teams' ?| $1
               AND CAST(%2$I AS text) ~ '"(aliases|formerLogos)": "\[\]"'
            $sql$, place.relation, place.field) USING founded;
    END LOOP;
END
$$;
