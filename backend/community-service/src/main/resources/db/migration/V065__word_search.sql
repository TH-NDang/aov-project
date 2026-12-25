-- The public search of Stream: teams, players and people of published competitions, published community pages and
-- published posts. Names are folded by search_key on both sides, so accents, the crossed d, case and punctuation never
-- count, and the words of a search may come in any order.

-- How well a folded search matches the names of a record (search_names, or any text between bars): 0 the whole of a
-- name, 1 its start, 2 the search starts a word inside a name, 3 every word of the search starts a word of the names in
-- any order, 4 every word is inside the names, or the search is with the spaces of both left out, 6 none. A search of
-- one or two letters ranks only as a whole name or the start of one, so that a short conjunction such as "va" does not
-- match every name with those letters in it. An empty search ranks all alike.
CREATE FUNCTION tournament.word_match_rank(search_key text, search_names text) RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $function$
    SELECT CASE
        WHEN coalesce(search_key, '') = '' THEN 0
        WHEN search_names IS NULL THEN 6
        WHEN position('|' || search_key || '|' IN search_names) > 0 THEN 0
        WHEN position('|' || search_key IN search_names) > 0 THEN 1
        WHEN char_length(search_key) < 3 THEN 6
        WHEN position(' ' || search_key IN search_names) > 0 THEN 2
        WHEN NOT EXISTS (SELECT 1 FROM unnest(string_to_array(search_key, ' ')) AS word(part)
                          WHERE position('|' || part IN search_names) = 0
                            AND position(' ' || part IN search_names) = 0) THEN 3
        WHEN NOT EXISTS (SELECT 1 FROM unnest(string_to_array(search_key, ' ')) AS word(part)
                          WHERE position(part IN search_names) = 0)
          OR position(replace(search_key, ' ', '') IN replace(search_names, ' ', '')) > 0 THEN 4
        ELSE 6
    END;
$function$;

-- word_match_rank for names, with 5 for names spelled nearly like a search of four letters or more: each word of it is
-- inside the names or, from four letters on, close to one of their words by pg_trgm's word similarity (at least 0.5,
-- one letter changed in a word of five: "talen", "saigon fantom"). A word that is neither keeps the record out, however
-- well the others match.
CREATE FUNCTION tournament.search_rank(search_key text, search_names text) RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $function$
    SELECT CASE
        WHEN ranked.rank < 6 THEN ranked.rank
        WHEN char_length(search_key) >= 4 AND search_names IS NOT NULL
             AND NOT EXISTS (SELECT 1 FROM unnest(string_to_array(search_key, ' ')) AS word(part)
                              WHERE position(part IN search_names) = 0
                                AND (char_length(part) < 4 OR public.word_similarity(part, search_names) < 0.5)) THEN 5
        ELSE 6
    END
      FROM (SELECT tournament.word_match_rank(search_key, search_names) AS rank) AS ranked;
$function$;

-- How many words a name has, to put the closest of equally ranked names first: "flash" is closer to Team Flash than to
-- WANIN Flash Wolves.
CREATE FUNCTION tournament.name_words(name text) RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $function$
    SELECT coalesce(array_length(string_to_array(tournament.search_key(coalesce(name, '')), ' '), 1), 0);
$function$;

-- The public list of pages searches what readers see, the published names, not the draft.
ALTER TABLE community.page
    ADD COLUMN published_search_names text GENERATED ALWAYS AS (
        tournament.search_names(ARRAY[published_content ->> 'name', code, published_content ->> 'shortName'])
    ) STORED;

-- A post is searched by its title and text, folded once when it is written rather than at every search.
ALTER TABLE community.post
    ADD COLUMN search_names text GENERATED ALWAYS AS (tournament.search_names(ARRAY[title, body])) STORED;

ANALYZE community.page;
ANALYZE community.post;
