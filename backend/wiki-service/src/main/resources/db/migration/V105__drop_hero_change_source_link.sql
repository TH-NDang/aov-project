-- A hero change keeps no source link of its own any more (ADR-016, owner 2026-12-03): a patch names its official notes
-- once, in patch.variant_source, and Admin has asked for no link per hero since 2026-11-28. Before the column goes, every
-- address a hero change still carries joins its patch's links when the patch does not list it yet, labelled as V085
-- labelled them. That covers the column and the source lines (the Vietnamese word for "Source", a colon, the address)
-- early summaries were written with for the same purpose; those lines then leave the summaries, which keep the rest of
-- their text. The migration stops rather than lose an address that cannot join the list (not a web address, or past the
-- twenty links a patch holds).
SELECT set_config('hero.change_history_rewrite', 'on', true);

CREATE TEMPORARY TABLE recorded_hero_source ON COMMIT DROP AS
SELECT c.patch_variant_id AS variant_id, btrim(c.source_url) AS url, c.created_at AS seen
FROM hero.hero_patch_change_set c
WHERE nullif(btrim(c.source_url), '') IS NOT NULL
UNION ALL
SELECT c.patch_variant_id, line.m[1], c.created_at
FROM hero.hero_patch_change_translation t
         JOIN hero.hero_patch_change_set c ON c.id = t.change_set_id
         CROSS JOIN LATERAL regexp_matches(t.summary, '^[ \t]*Nguồn:[ \t]*(https?://\S+)[ \t\r]*$', 'gin') AS line(m);

DO $$
DECLARE
    unfit TEXT;
BEGIN
    SELECT string_agg(DISTINCT url, ', ') INTO unfit
    FROM recorded_hero_source
    WHERE url !~* '^https?://' OR length(url) > 2048;
    IF unfit IS NOT NULL THEN
        RAISE EXCEPTION 'Hero change links that cannot join their patch''s links: %', unfit;
    END IF;
END $$;

WITH recorded AS (
    SELECT variant_id, url, min(seen) AS first_seen
    FROM recorded_hero_source
    GROUP BY variant_id, url
), fresh AS (
    SELECT r.variant_id, r.url,
           row_number() OVER (PARTITION BY r.variant_id ORDER BY r.first_seen, r.url) AS n,
           (SELECT coalesce(max(s.position) + 1, 0) FROM patch.variant_source s WHERE s.variant_id = r.variant_id)
               AS next_position,
           lower(substring(r.url FROM '^[a-zA-Z]+://(?:www\.)?([^/:?#]+)')) AS host
    FROM recorded r
    WHERE NOT EXISTS (SELECT 1 FROM patch.variant_source s WHERE s.variant_id = r.variant_id AND s.url = r.url)
)
INSERT INTO patch.variant_source (id, variant_id, position, url, label, locale)
SELECT gen_random_uuid(), variant_id, next_position + n - 1, url,
       CASE
           WHEN host = 'lienquan.garena.vn' OR host LIKE '%.lienquan.garena.vn' THEN 'Việt Nam'
           WHEN (host = 'rov.in.th' OR host LIKE '%.rov.in.th') AND url ~* 'expserver' THEN 'Thái Lan · Thử nghiệm'
           WHEN host = 'rov.in.th' OR host LIKE '%.rov.in.th' THEN 'Thái Lan'
           WHEN host = 'exp.moba.garena.tw' THEN 'Đài Loan · Thử nghiệm'
           WHEN host = 'moba.garena.tw' OR host LIKE '%.moba.garena.tw' THEN 'Đài Loan'
           WHEN host LIKE '%aov.garena.co.id' THEN 'Indonesia'
           ELSE left(coalesce(nullif(host, ''), 'Nguồn'), 80)
       END,
       CASE
           WHEN host = 'lienquan.garena.vn' OR host LIKE '%.lienquan.garena.vn' THEN 'vi-VN'
           WHEN host = 'rov.in.th' OR host LIKE '%.rov.in.th' THEN 'th-TH'
           WHEN host LIKE '%moba.garena.tw' THEN 'zh-TW'
           -- Indonesia posts its notes in English too, as an address ending in "en".
           WHEN host LIKE '%aov.garena.co.id' AND url ~* '(-|[0-9])en/?$' THEN 'en'
           WHEN host LIKE '%aov.garena.co.id' THEN 'id-ID'
       END
FROM fresh;

DO $$
DECLARE
    crowded TEXT;
BEGIN
    SELECT string_agg(variant_id::TEXT, ', ') INTO crowded
    FROM (SELECT variant_id FROM patch.variant_source GROUP BY variant_id HAVING count(*) > 20) over_limit;
    IF crowded IS NOT NULL THEN
        RAISE EXCEPTION 'Patches that would hold more than twenty links: %', crowded;
    END IF;
END $$;

-- A summary that is nothing but its link keeps it, so no summary is left empty; its address is on the patch now.
WITH stripped AS (
    SELECT change_set_id, locale,
           btrim(regexp_replace(summary, '^[ \t]*Nguồn:[ \t]*https?://\S+[ \t\r]*(\n|$)', '', 'gin'), E' \t\r\n')
               AS summary
    FROM hero.hero_patch_change_translation
    WHERE summary ~* '(^|\n)[ \t]*Nguồn:[ \t]*https?://'
)
UPDATE hero.hero_patch_change_translation t
SET summary = s.summary
FROM stripped s
WHERE t.change_set_id = s.change_set_id
  AND t.locale = s.locale
  AND s.summary <> ''
  AND s.summary <> t.summary;

ALTER TABLE hero.hero_patch_change_set DROP COLUMN source_url;
