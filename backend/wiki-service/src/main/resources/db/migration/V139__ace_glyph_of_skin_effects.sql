-- The game puts one more glyph in front of an effect line: ACE in a gold orbit, first seen on Violet's Cloud Paradise
-- (ADR-064). The list of kinds gets it; no line changes here.
ALTER TABLE hero.hero_skin_feature_line DROP CONSTRAINT hero_skin_feature_line_kind_check;
ALTER TABLE hero.hero_skin_feature_line ADD CONSTRAINT hero_skin_feature_line_kind_check
    CHECK (kind IN ('SKILL', 'SOUND', 'VOICE', 'SCENE', 'RECALL', 'FRAME', 'SPARKLE', 'DANCER', 'MASKS', 'LOOK',
        'STAR', 'SHADES', 'BURST', 'POSE', 'ACE', 'WINGS', 'MONSTER'));
