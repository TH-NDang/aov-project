-- The tiers of tournaments follow the site's own rule (ADR-076) instead of the tiers of the page they were imported
-- from, which ranks Honor of Kings and Arena of Valor together: how far a tournament stands from the international
-- events. S is an international event whose teams earn their places in the regions; A the first league of a region with
-- places straight into S; B a way straight into S, a second league, or a league without such places; C the qualifiers
-- and relegation of A; D the qualifiers of B, open qualifiers, and matches for show or practice.
--
-- 100 of the 189 tournaments published on 24/12/2026 change; the others already had the tier the rule gives them. A
-- tournament changes only while its tier is still the one the review saw, so a tier set by hand since then stays.
CREATE TEMP TABLE site_tier (code text PRIMARY KEY, old_tier text NOT NULL, new_tier text NOT NULL) ON COMMIT DROP;
INSERT INTO site_tier (code, old_tier, new_tier) VALUES
-- Garena's international events: AIC, APL and Throne of Glory
    ('arena-of-valor-international-championship-2023', 'A', 'S'),
    ('arena-of-valor-international-championship-2024', 'A', 'S'),
    ('arena-of-valor-international-championship-2025', 'A', 'S'),
    ('arena-of-valor-international-championship-2026', 'A', 'S'),
    ('arena-of-valor-premier-league-2020', 'A', 'S'),
    ('arena-of-valor-premier-league-2022', 'A', 'S'),
    ('arena-of-valor-premier-league-2023', 'A', 'S'),
    ('arena-of-valor-premier-league-2024', 'A', 'S'),
    ('arena-of-valor-premier-league-2025', 'A', 'S'),
    ('arena-of-valor-premier-league-2026', 'A', 'S'),
    ('throne-of-glory-2017', 'A', 'S'),
-- Seasons of Indonesia's league whose best teams went straight to AIC or APL
    ('aov-star-league-2023-spring', 'B', 'A'),
    ('aov-star-league-2023-winter', 'B', 'A'),
    ('aov-star-league-2024-spring', 'B', 'A'),
    ('aov-star-league-2024-winter', 'B', 'A'),
-- Ways straight into AIC or APL
    ('arena-of-valor-international-championship-2023-wild-card', 'A', 'B'),
    ('arena-of-valor-international-championship-2026-wildcard', 'A', 'B'),
    ('arena-of-valor-premier-league-2020-indonesia', 'A', 'B'),
    ('arena-of-valor-premier-league-2020-taiwan', 'A', 'B'),
    ('arena-of-valor-premier-league-2020-thailand', 'A', 'B'),
    ('arena-of-valor-premier-league-2023-wild-card', 'A', 'B'),
    ('arena-of-valor-premier-league-2025-wildcard', 'A', 'B'),
    ('arena-of-valor-premier-league-2026-wildcard', 'A', 'B'),
-- Ways of a country or a region straight into AIC or AWC
    ('arena-of-valor-international-championship-2017-asia-korea', 'S', 'B'),
    ('arena-of-valor-international-championship-2017-asia-taiwan', 'S', 'B'),
    ('arena-of-valor-international-championship-2018-india', 'S', 'B'),
    ('arena-of-valor-international-championship-2018-indonesia', 'S', 'B'),
    ('arena-of-valor-international-championship-2018-thailand', 'S', 'B'),
    ('arena-of-valor-international-championship-2020-taiwan', 'S', 'B'),
    ('arena-of-valor-international-championship-2020-thailand', 'S', 'B'),
    ('arena-of-valor-international-championship-2021-japan', 'S', 'B'),
    ('arena-of-valor-international-championship-2021-msp', 'S', 'B'),
    ('arena-of-valor-international-championship-2021-thailand', 'S', 'B'),
    ('arena-of-valor-international-championship-2022-arabia-cup', 'S', 'B'),
    ('arena-of-valor-international-championship-2022-europe', 'S', 'B'),
    ('arena-of-valor-international-championship-2022-south-asia', 'S', 'B'),
    ('arena-of-valor-international-championship-2022-thailand', 'S', 'B'),
    ('arena-of-valor-international-championship-2022-turkey', 'S', 'B'),
    ('arena-of-valor-international-championship-2022-wild-card', 'S', 'B'),
    ('arena-of-valor-world-cup-2019-japan', 'S', 'B'),
    ('arena-of-valor-world-cup-2019-taiwan', 'S', 'B'),
    ('arena-of-valor-world-cup-2019-valor-series', 'S', 'B'),
    ('arena-of-valor-world-cup-2021-msp', 'S', 'B'),
    ('penta-storm-awc-qualifier-2018', 'S', 'B'),
    ('penta-storm-awc-qualifier-2019', 'S', 'B'),
    ('road-to-awc-2019', 'S', 'B'),
    ('road-to-awc-2021-thailand', 'S', 'B'),
-- Qualifiers and relegation of the leagues of tier A
    ('arena-of-glory-2017-winter-promotion', 'A', 'C'),
    ('arena-of-glory-2018-spring-promotion-round-1', 'A', 'C'),
    ('arena-of-glory-2018-spring-promotion-round-2', 'A', 'C'),
    ('arena-of-glory-2018-winter-hanoi', 'A', 'C'),
    ('arena-of-glory-2018-winter-ho-chi-minh-city', 'A', 'C'),
    ('arena-of-glory-2018-winter-promotion', 'A', 'C'),
    ('arena-of-glory-2019-spring-hanoi', 'A', 'C'),
    ('arena-of-glory-2019-spring-ho-chi-minh-city', 'A', 'C'),
    ('arena-of-glory-promotion-relegation-playoffs-2021-spring', 'A', 'C'),
    ('arena-of-glory-promotion-relegation-playoffs-2022-spring', 'A', 'C'),
    ('arena-of-glory-promotion-relegation-playoffs-2022-winter', 'A', 'C'),
    ('arena-of-glory-promotion-relegation-playoffs-2023-spring', 'A', 'C'),
    ('arena-of-glory-promotion-relegation-playoffs-2023-winter', 'A', 'C'),
    ('arena-of-glory-promotion-relegation-playoffs-2024-spring', 'A', 'C'),
    ('arena-of-glory-promotion-relegation-playoffs-2024-winter', 'A', 'C'),
    ('arena-of-glory-promotion-relegation-playoffs-2025-spring', 'A', 'C'),
    ('garena-challenger-series-2018-spring-promotion', 'A', 'C'),
    ('rov-pro-league-season-2-relegation', 'A', 'C'),
-- Qualifiers of Indonesia's league
    ('aov-star-league-2022-winter-malaysia', 'B', 'C'),
    ('aov-star-league-2022-winter-philippines', 'B', 'C'),
    ('aov-star-league-2022-winter-singapore', 'B', 'C'),
    ('aov-star-league-2024-spring-play-ins', 'B', 'C'),
    ('aov-star-league-2024-spring-qualifiers-wave-1', 'B', 'C'),
    ('aov-star-league-2024-spring-qualifiers-wave-2', 'B', 'C'),
    ('aov-star-league-season-4-qualifier', 'B', 'C'),
-- Qualifiers of the second leagues
    ('arena-of-glory-series-b-2021-winter-hanoi-qualifier', 'B', 'D'),
    ('arena-of-glory-series-b-2021-winter-hcmc-qualifier', 'B', 'D'),
    ('arena-of-glory-series-b-2022-spring-hanoi-qualifier', 'B', 'D'),
    ('arena-of-glory-series-b-2022-spring-hcmc-qualifier', 'B', 'D'),
    ('arena-of-glory-series-b-2022-winter-hanoi-qualifier', 'B', 'D'),
    ('arena-of-glory-series-b-2022-winter-hcmc-qualifier', 'B', 'D'),
    ('rov-thailand-esports-premier-league-2026-wildcard', 'B', 'D'),
-- Open qualifiers, and qualifiers of a qualifier
    ('arena-of-valor-international-championship-2021-msp-philippines', 'S', 'D'),
    ('arena-of-valor-international-championship-2022-south-asia-bangladesh', 'S', 'D'),
    ('arena-of-valor-international-championship-2022-south-asia-cambodia', 'S', 'D'),
    ('arena-of-valor-international-championship-2022-south-asia-myanmar', 'S', 'D'),
    ('arena-of-valor-international-championship-2022-south-asia-pakistan', 'S', 'D'),
    ('arena-of-valor-international-championship-2022-turkey-elite-invitational', 'S', 'D'),
    ('arena-of-valor-international-championship-2022-turkey-open-qualifiers', 'S', 'D'),
    ('arena-of-valor-international-championship-2022-turkey-open-qualifiers-week-1', 'S', 'D'),
    ('arena-of-valor-international-championship-2022-turkey-open-qualifiers-week-2', 'S', 'D'),
    ('arena-of-valor-international-championship-2022-turkey-open-qualifiers-week-3', 'S', 'D'),
    ('arena-of-valor-international-championship-2022-turkey-open-qualifiers-week-4', 'S', 'D'),
    ('arena-of-valor-world-cup-2019-japan-online-qualifier-1', 'S', 'D'),
    ('arena-of-valor-world-cup-2021-msp-malaysia', 'S', 'D'),
    ('arena-of-valor-world-cup-2021-msp-philippines', 'S', 'D'),
-- Matches for show or for practice
    ('arena-of-valor-premier-league-2020-showmatch', 'S', 'D'),
    ('arena-of-valor-world-cup-2018-bootcamp', 'S', 'D'),
-- Friendlies before a season
    ('garena-challenger-series-2021-summer-preseason-friendlies', 'A', 'D'),
    ('garena-challenger-series-2022-spring-preseason-friendlies', 'A', 'D'),
    ('garena-challenger-series-2022-summer-preseason-friendlies', 'A', 'D'),
    ('garena-challenger-series-2023-spring-preseason-friendlies', 'A', 'D'),
    ('garena-challenger-series-2023-summer-preseason-friendlies', 'A', 'D');

CREATE TEMP TABLE site_tier_change ON COMMIT DROP AS
SELECT event.id, ranked.old_tier, ranked.new_tier
  FROM site_tier ranked
  JOIN tournament.tournament event ON event.code = ranked.code
 WHERE event.content ->> 'tier' = ranked.old_tier;

UPDATE tournament.tournament event
   SET content = jsonb_set(event.content, '{tier}', to_jsonb(change.new_tier)),
       version = event.version + 1
  FROM site_tier_change change
 WHERE event.id = change.id;

-- The copy readers see, frozen when the competition was published.
UPDATE tournament.competition_plan plan
   SET published_snapshot = jsonb_set(plan.published_snapshot, '{tournament,tier}', to_jsonb(change.new_tier))
  FROM site_tier_change change
 WHERE plan.id = change.id AND plan.published_snapshot #>> '{tournament,tier}' = change.old_tier;
