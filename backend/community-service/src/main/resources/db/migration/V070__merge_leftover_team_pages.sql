-- The duplicate pages the check of every published tournament still found (spec 04, teams that were split): three teams
-- whose careers lead to a page without a match, two whose matches and roster stand apart, and six empty pages that only
-- a place in a ranking names.
SELECT split.kept, split.duplicate, tournament.merge_team(duplicate.id, kept.id)
  FROM (VALUES
    ('mvp', 'mvp-ea3db5ef'),
    ('oneforall', '0nef0rall'),
    ('xt', 'extreme-gaming'),
    ('boom-esports-b9fbe8e1', 'boom-esports-vn'),
    ('rex-regum-qeon-vietnam', 'rex-regum-qeon-vn'),
    ('z9-gaming', 'z9'),
    ('yalla-esports', 'yla'),
    ('purple-mood-e-sport', 'purple-mood-e-sport-winner'),
    ('neoes-national', 'neolution-e-sports-national'),
    ('sudlor-by-mana', 'sudlor'),
    ('nc-lions-33a29bd9', 'nc-lions')
  ) AS split(kept, duplicate)
  JOIN tournament.team kept ON kept.code = split.kept
  JOIN tournament.team duplicate ON duplicate.code = split.duplicate;

-- The fourth place of Road to APL 2020 in Thailand is the Thai team of EVOS, not the Indonesian one.
SELECT tournament.hand_over_events(ARRAY[event.id], source.id, target.id)
  FROM tournament.tournament event
  JOIN tournament.team source ON source.code = 'evos-esports' AND source.deleted_at IS NULL
  JOIN tournament.team target ON target.code = 'evos-esports-th' AND target.deleted_at IS NULL
 WHERE event.code = 'arena-of-valor-premier-league-2020-thailand' AND event.deleted_at IS NULL;

-- Leftovers of a page's markup and an editor's remark are not names of a team.
UPDATE tournament.team
   SET content = jsonb_set(content, '{aliases}', (
           SELECT coalesce(jsonb_agg(alias.name ORDER BY alias.position), '[]')
             FROM jsonb_array_elements_text(content -> 'aliases') WITH ORDINALITY AS alias(name, position)
            WHERE alias.name !~ '<!--|\.winner$|hồ sơ trùng')),
       version = version + 1, updated_at = now()
 WHERE code IN ('mvp', 'xt', 'purple-mood-e-sport', 'nc-lions-33a29bd9')
   AND CAST(content -> 'aliases' AS text) ~ '<!--|\.winner"|hồ sơ trùng';
