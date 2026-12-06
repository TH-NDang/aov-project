-- The Wiki skin library filters by rank, read from the badge code, and by theme, read from the badge group. A badge
-- that names both a rank and a theme (S+ AOV Day 2024, SS Giap Thin) is therefore filed under its theme. Families that
-- were each a filter choice of their own are gathered into a few theme groups; groups left empty are removed.
INSERT INTO hero.skin_badge_group(id,code,kind,created_at,updated_at)
SELECT gen_random_uuid(),seeds.code,'THEME',now(),now()
FROM (VALUES ('theme-hop-tac'),('theme-giai-dau'),('theme-sinh-nhat'),('theme-le-hoi'),('theme-series')) AS seeds(code)
WHERE NOT EXISTS (SELECT 1 FROM hero.skin_badge_group g WHERE g.code=seeds.code);

-- Names an editor already gave a group are kept.
INSERT INTO hero.skin_badge_group_translation(group_id,locale,display_name)
SELECT g.id,seeds.locale,seeds.display_name
FROM hero.skin_badge_group g
JOIN (VALUES
    ('theme-hop-tac','vi-VN','Hợp tác'),('theme-hop-tac','en-US','Collab'),
    ('theme-giai-dau','vi-VN','Giải đấu'),('theme-giai-dau','en-US','Esports'),
    ('theme-sinh-nhat','vi-VN','Sinh nhật'),('theme-sinh-nhat','en-US','Anniversary'),
    ('theme-le-hoi','vi-VN','Lễ hội'),('theme-le-hoi','en-US','Festivals'),
    ('theme-series','vi-VN','Series'),('theme-series','en-US','Series'),
    ('theme-thuong-hang','en-US','Rank Rewards'),
    ('theme-so-su-menh','en-US','Battle Pass'),
    ('theme-aov-day','en-US','AOV Day'),
    ('theme-tan-xuan','en-US','Lunar New Year'),
    ('rank-a','en-US','A'),('rank-s','en-US','S'),('rank-s-plus','en-US','S+'),('rank-ss','en-US','SS'),
    ('rank-ss-plus','en-US','SS+'),('rank-sss','en-US','SSS'),('rank-sss-plus','en-US','SSS+')
) AS seeds(code,locale,display_name) ON seeds.code=g.code
ON CONFLICT (group_id,locale) DO NOTHING;

-- Codes are <family>-<region>-<n>; only the family decides the theme.
WITH families AS (
    SELECT id,CASE
        WHEN code ~ '^(attack-on-titan|bleach|bugcat-capoo|cinnamoroll|collaboration-limited|demon-slayer|empresses-in-the-palace|harley-quinn|hunter-x-hunter|jujutsu-kaisen|kuromi|lien-quan-dan-da-dan|my-melody|pompompurin|sailor-moon-cosmos|snk|ten-sura-slime|tham-tu-lung-danh-conan|ultraman)-[a-z]+-[0-9]+$'
            THEN 'theme-hop-tac'
        WHEN code ~ '^((aic|apl)-[0-9]{4}|aog|awc|fmvp)-[a-z]+-[0-9]+$' THEN 'theme-giai-dau'
        WHEN code ~ '^(5th-anniversary|lien-quan-2-nam|lien-quan-[0-9]+th|sinh-nhat-1-tuoi)-[a-z]+-[0-9]+$'
            THEN 'theme-sinh-nhat'
        WHEN code ~ '^(christmas|halloween|halloween-gioi-han|valentine|football-fever|le-hoi-5v5(-[0-9]{4})?|(a|s|ss|sss)(-plus)?-5v5-[0-9]{4})-[a-z]+-[0-9]+$'
            THEN 'theme-le-hoi'
        WHEN code ~ '^((a|s|ss|sss)(-plus)?-(giap-thin|at-ty|binh-ngo)(-[0-9]{4})?|tan-xuan|tuyet-sac-tan-xuan)-[a-z]+-[0-9]+$'
            THEN 'theme-tan-xuan'
        WHEN code ~ '^(dimension-breaker|wave|echo|evo-[0-9]+|mystic|nova|magic-school|miss-aov|viet-nam|chien-binh-hoi-tu)-[a-z]+-[0-9]+$'
            THEN 'theme-series'
    END AS group_code
    FROM hero.skin_badge
)
UPDATE hero.skin_badge badge
SET group_id=groups.id,version=badge.version+1,updated_at=now()
FROM families
JOIN hero.skin_badge_group groups ON groups.code=families.group_code
WHERE badge.id=families.id AND badge.group_id IS DISTINCT FROM groups.id;

-- The groups merged above, once no badge is filed under them.
DELETE FROM hero.skin_badge_group_translation t
USING hero.skin_badge_group g
WHERE t.group_id=g.id
    AND g.code IN ('theme-aic','theme-apl','theme-aog','theme-valentine','theme-dimension-breaker','theme-wave')
    AND NOT EXISTS (SELECT 1 FROM hero.skin_badge b WHERE b.group_id=g.id);
DELETE FROM hero.skin_badge_group g
WHERE g.code IN ('theme-aic','theme-apl','theme-aog','theme-valentine','theme-dimension-breaker','theme-wave')
    AND NOT EXISTS (SELECT 1 FROM hero.skin_badge b WHERE b.group_id=g.id);

-- Cached skin libraries were built with the old groups and without the new fields.
UPDATE platform.catalog_cache_epoch SET epoch = epoch + 1 WHERE id = 1;
