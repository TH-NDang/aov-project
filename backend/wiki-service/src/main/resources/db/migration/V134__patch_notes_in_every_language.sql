-- ADR-094: patch notes are recorded in Vietnamese, and the readers of the other languages (ADR-084) get their own words
-- for them. A recorded change set stays as it is: a translation belongs to the Vietnamese sentence itself, wherever the
-- history says it (a summary, the developer's reason, the text or the worded value of a line). A sentence that changes
-- loses its translation, so readers never get the words of an older one.
CREATE TABLE hero.hero_change_text (
    locale VARCHAR(16) NOT NULL CHECK (locale <> 'vi-VN'),
    -- SHA-256 of the source in lower-case hex: a sentence may be longer than an index entry can hold.
    digest CHAR(64) NOT NULL CHECK (digest ~ '^[0-9a-f]{64}$'),
    source TEXT NOT NULL CHECK (length(btrim(source)) BETWEEN 1 AND 20000),
    text TEXT NOT NULL CHECK (length(btrim(text)) BETWEEN 1 AND 20000),
    updated_at TIMESTAMPTZ NOT NULL,
    updated_by_issuer TEXT NOT NULL,
    updated_by_subject TEXT NOT NULL,
    PRIMARY KEY (locale, digest)
);

-- Three recorded changes of enchantments were in Vietnamese only, and a recorded change of a released patch cannot be
-- written again. Adds the other languages, as V133 did for removed items: no recorded word changes. A database without
-- these records is left unchanged.
ALTER TABLE enchantment.enchantment_patch_change_set DISABLE TRIGGER enchantment_change_immutable;

WITH sentence (vietnamese, english, chinese, thai, indonesian) AS (VALUES
    ('Bị loại khỏi game, thay bằng Luyện kim.',
     'Removed from the game, replaced by Alchemy.',
     '已自遊戲中移除，由煉金術取代。',
     'ถูกนำออกจากเกม แทนที่ด้วย Alchemy',
     'Dihapus dari game, digantikan oleh Alchemy.'),
    ('Bổ sung Cứu viện tại cấp II của hệ Rừng nguyên sinh trong patch 29/09/2026.',
     'Rescue added at tier II of Afata in the 29/09/2026 patch.',
     '於2026/09/29版本在暗影森林II級新增生命援護。',
     'เพิ่ม Rescue ที่ระดับ II ของสาย Afata ในแพตช์ 29/09/2026',
     'Rescue ditambahkan di tingkat II Afata pada patch 29/09/2026.'),
    ('Bổ sung Sân nhà tại cấp II của hệ Vực hỗn mang trong patch 29/09/2026.',
     'Home Ground added at tier II of Lokheim in the 29/09/2026 patch.',
     '於2026/09/29版本在魔能深淵II級新增地頭蛇。',
     'เพิ่ม Home Ground ที่ระดับ II ของสาย Lokheim ในแพตช์ 29/09/2026',
     'Home Ground ditambahkan di tingkat II Lokheim pada patch 29/09/2026.')
), added AS (
    SELECT vietnamese, chosen.locale, chosen.words
    FROM sentence
    CROSS JOIN LATERAL (VALUES ('en-US', english), ('zh-TW', chinese), ('th-TH', thai), ('id-ID', indonesian))
        chosen (locale, words)
)
UPDATE enchantment.enchantment_patch_change_set change
SET translations = change.translations || (
    SELECT jsonb_agg(jsonb_build_object('locale', added.locale, 'text', added.words) ORDER BY added.locale)
    FROM added
    WHERE change.translations @> jsonb_build_array(jsonb_build_object('locale', 'vi-VN', 'text', added.vietnamese))
      AND NOT change.translations @> jsonb_build_array(jsonb_build_object('locale', added.locale)))
WHERE EXISTS (
    SELECT 1 FROM added
    WHERE change.translations @> jsonb_build_array(jsonb_build_object('locale', 'vi-VN', 'text', added.vietnamese))
      AND NOT change.translations @> jsonb_build_array(jsonb_build_object('locale', added.locale)));

ALTER TABLE enchantment.enchantment_patch_change_set ENABLE TRIGGER enchantment_change_immutable;
