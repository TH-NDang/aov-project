-- A season may stand one tier below its circuit (ADR-076, point 8): a tournament of tier S or A goes down one when it
-- misses two of three things: its prize (300,000 USD for S, 50,000 USD for A), its field (12 teams of 3 regions for S;
-- for A a team of the region in the first eight of an S event that year), and a draft where a team cannot pick a hero
-- again in a series. A lost video never counts, as it says what the site holds and not how big an event was.
--
-- 21 of the 189 tournaments published on 24/12/2026 change. A tournament changes only while its tier is still the one
-- the review saw, so a tier set by hand since then stays.
CREATE TEMP TABLE season_tier (code text PRIMARY KEY, old_tier text NOT NULL, new_tier text NOT NULL) ON COMMIT DROP;
INSERT INTO season_tier (code, old_tier, new_tier) VALUES
-- An international event of 8 teams with a small prize
    ('throne-of-glory-2017', 'S', 'A'),
-- Arena of Glory of 2017: prizes of 11,500 to 34,800 USD, one ban a side
    ('arena-of-glory-2017-spring', 'A', 'B'),
    ('arena-of-glory-2017-summer', 'A', 'B'),
    ('arena-of-glory-2017-winter', 'A', 'B'),
-- Indonesia's first two seasons: heroes could be picked again, its teams went out in the groups of AWC and AIC 2018
    ('aov-star-league-season-1', 'A', 'B'),
    ('aov-star-league-season-2', 'A', 'B'),
-- Indonesia's seasons of 2021 to 2024: prizes of 16,000 to 34,000 USD, no team in the first eight of an S event
    ('aov-star-league-2021-spring', 'A', 'B'),
    ('aov-star-league-2021-winter', 'A', 'B'),
    ('aov-star-league-2022-spring', 'A', 'B'),
    ('aov-star-league-2022-winter', 'A', 'B'),
    ('aov-star-league-2023-spring', 'A', 'B'),
    ('aov-star-league-2023-winter', 'A', 'B'),
    ('aov-star-league-2024-spring', 'A', 'B'),
    ('aov-star-league-2024-winter', 'A', 'B'),
-- The qualifiers of those seasons stay two tiers below them
    ('aov-star-league-2022-winter-malaysia', 'C', 'D'),
    ('aov-star-league-2022-winter-philippines', 'C', 'D'),
    ('aov-star-league-2022-winter-singapore', 'C', 'D'),
    ('aov-star-league-2024-spring-play-ins', 'C', 'D'),
    ('aov-star-league-2024-spring-qualifiers-wave-1', 'C', 'D'),
    ('aov-star-league-2024-spring-qualifiers-wave-2', 'C', 'D'),
    ('arena-of-glory-2017-winter-promotion', 'C', 'D');

CREATE TEMP TABLE season_tier_change ON COMMIT DROP AS
SELECT event.id, ranked.old_tier, ranked.new_tier
  FROM season_tier ranked
  JOIN tournament.tournament event ON event.code = ranked.code
 WHERE event.content ->> 'tier' = ranked.old_tier;

UPDATE tournament.tournament event
   SET content = jsonb_set(event.content, '{tier}', to_jsonb(change.new_tier)),
       version = event.version + 1
  FROM season_tier_change change
 WHERE event.id = change.id;

-- The copy readers see, frozen when the competition was published.
UPDATE tournament.competition_plan plan
   SET published_snapshot = jsonb_set(plan.published_snapshot, '{tournament,tier}', to_jsonb(change.new_tier))
  FROM season_tier_change change
 WHERE plan.id = change.id AND plan.published_snapshot #>> '{tournament,tier}' = change.old_tier;
