-- Two spells came into the game with the season mode of S1 2026 (patch 2026-01-07) and were still used in tournament
-- games of S2 2026, the last on 2026-07-03. The notes of the next patch, 2026-06-26, which opened S3, no longer have
-- the season mode. The wiki kept them as an archive entry and a draft without a patch, so a game of those seasons could
-- not hold them (ADR-065 offers a removed entry only when a recorded change took it out at a patch).
--
-- Each gets a baseline that applies from the patch that brought it in, the change that added it and the change that
-- removed it. Names follow the notes of Vietnam, Taiwan and, in English, Indonesia; no Thai note with the two names was
-- found, so Thai readers get the English one. Older snapshots stay as they are. A database without the spells or the
-- patches is left unchanged.
CREATE TEMPORARY TABLE season_spell_text (
    code TEXT NOT NULL, locale TEXT NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL
) ON COMMIT DROP;

INSERT INTO season_spell_text (code, locale, name, description) VALUES
    ('la-chan-sinh-menh', 'vi-VN', 'Lá chắn sinh mệnh',
     E'Linh bảo tạo lá chắn hấp thu 700–1400 (+20% máu đã mất) sát thương trong 5 giây.\nHồi chiêu: 90 giây.'),
    ('la-chan-sinh-menh', 'en-US', 'Life Shield',
     E'The wisp creates a shield that absorbs 700–1400 (+20% of lost HP) damage for 5 seconds.\nCooldown: 90 seconds.'),
    ('la-chan-sinh-menh', 'zh-TW', '源寶金鐘罩',
     E'源寶產生護盾，吸收700–1400（+20%已損失生命）點傷害，持續5秒。\n冷卻時間：90秒。'),
    ('la-chan-sinh-menh', 'th-TH', 'Life Shield',
     E'วิญญาณสมบัติสร้างโล่ดูดซับความเสียหาย 700–1400 (+20% HP ที่เสียไป) เป็นเวลา 5 วินาที\nคูลดาวน์: 90 วินาที'),
    ('la-chan-sinh-menh', 'id-ID', 'Life Shield',
     E'Roh pusaka menciptakan shield yang menyerap 700–1400 (+20% HP yang hilang) damage selama 5 detik.\nCooldown: 90 detik.'),
    ('tu-bao-bon', 'vi-VN', 'Tụ bảo bồn',
     E'Túi Tụ Bảo nhận 10 cộng dồn mỗi 10 giây và thêm 10 cộng dồn mỗi lần hạ gục hoặc hỗ trợ.\nKích hoạt khi có từ 200 cộng dồn: rút vàng, có 10% tỷ lệ nhận thêm 50% vàng.'),
    ('tu-bao-bon', 'en-US', 'Gathering Treasures',
     E'The Fortune Pouch gains 10 stacks every 10 seconds and 10 more for each kill or assist.\nActive from 200 stacks: withdraws gold, with a 10% chance of 50% more gold.'),
    ('tu-bao-bon', 'zh-TW', '源寶招財',
     E'聚寶袋每10秒獲得10層聚寶，每次擊殺或助攻額外獲得10層。\n達到200層及以上時可主動提取金幣，有10%機率額外獲得50%金幣。'),
    ('tu-bao-bon', 'th-TH', 'Gathering Treasures',
     E'ถุงโชคลาภได้รับ 10 สแต็กทุก 10 วินาที และได้รับเพิ่ม 10 สแต็กทุกครั้งที่สังหารหรือช่วยสังหาร\nใช้งานได้เมื่อมีตั้งแต่ 200 สแต็ก: ถอนทอง มีโอกาส 10% ได้รับทองเพิ่ม 50%'),
    ('tu-bao-bon', 'id-ID', 'Gathering Treasures',
     E'Fortune Pouch mendapat 10 stack setiap 10 detik dan 10 stack lagi untuk setiap kill atau assist.\nAktif mulai 200 stack: menarik gold, dengan peluang 10% mendapat tambahan 50% gold.');

DO $$
DECLARE
    added_patch patch.patch_variant%ROWTYPE;
    removed_patch patch.patch_variant%ROWTYPE;
    season_spell RECORD;
    latest spell.spell_revision%ROWTYPE;
    baseline UUID;
    changed BOOLEAN := FALSE;
    author_issuer CONSTANT TEXT := 'migration';
    author_subject CONSTANT TEXT := 'V135';
BEGIN
    SELECT * INTO added_patch FROM patch.patch_variant WHERE variant_code = '2026-01-07' AND status = 'PUBLISHED';
    SELECT * INTO removed_patch FROM patch.patch_variant
    WHERE variant_code = '2026-06-26' AND status = 'PUBLISHED' AND ruleset_id = added_patch.ruleset_id;
    IF added_patch.id IS NULL OR removed_patch.id IS NULL THEN
        RETURN;
    END IF;

    FOR season_spell IN
        SELECT owner.id, owner.code FROM spell.spell owner
        WHERE owner.code IN (SELECT code FROM season_spell_text)
          AND NOT EXISTS (SELECT 1 FROM spell.spell_patch_change_set change WHERE change.owner_id = owner.id)
          AND NOT EXISTS (
            SELECT 1 FROM spell.spell_revision dated
            WHERE dated.owner_id = owner.id AND dated.state = 'PUBLISHED'
              AND dated.effective_from_patch_variant_id IS NOT NULL)
    LOOP
        SELECT * INTO latest FROM spell.spell_revision
        WHERE owner_id = season_spell.id AND ruleset_id = added_patch.ruleset_id AND state <> 'DISCARDED'
        ORDER BY revision_no DESC LIMIT 1;
        IF latest.id IS NULL THEN
            CONTINUE;
        END IF;

        -- The draft without a patch becomes this baseline: it was never published, and an entry holds one draft at most.
        UPDATE spell.spell_revision
        SET state = 'DISCARDED', version = version + 1, updated_at = now(),
            updated_by_issuer = author_issuer, updated_by_subject = author_subject
        WHERE owner_id = season_spell.id AND ruleset_id = added_patch.ruleset_id AND state = 'DRAFT';

        baseline := gen_random_uuid();
        INSERT INTO spell.spell_revision (id, owner_id, ruleset_id, revision_no, state, version, cause,
            effective_from_patch_variant_id, icon_asset_id, gameplay, created_at, updated_at,
            created_by_issuer, created_by_subject, updated_by_issuer, updated_by_subject)
        SELECT baseline, season_spell.id, added_patch.ruleset_id, max(known.revision_no) + 1, 'DRAFT', 1,
            'DATA_BASELINE', added_patch.id, latest.icon_asset_id,
            latest.gameplay || '{"legacy": false, "availability": "AVAILABLE"}'::jsonb, now(), now(),
            author_issuer, author_subject, author_issuer, author_subject
        FROM spell.spell_revision known
        WHERE known.owner_id = season_spell.id AND known.ruleset_id = added_patch.ruleset_id;

        INSERT INTO spell.spell_translation (id, revision_id, locale, target_key, name, description)
        SELECT gen_random_uuid(), baseline, copy.locale, '', copy.name, copy.description
        FROM season_spell_text copy WHERE copy.code = season_spell.code;

        UPDATE spell.spell_revision
        SET state = 'PUBLISHED', version = 2, published_at = now(), publication_sequence = 1 + (
            SELECT coalesce(max(known.publication_sequence), 0) FROM spell.spell_revision known
            WHERE known.owner_id = season_spell.id AND known.ruleset_id = added_patch.ruleset_id)
        WHERE id = baseline;

        INSERT INTO spell.spell_patch_change_set (id, owner_id, ruleset_id, patch_variant_id, from_revision_id,
            to_revision_id, kinds, translations, source_url, recorded_at, recorded_by_issuer, recorded_by_subject)
        VALUES
            (gen_random_uuid(), season_spell.id, added_patch.ruleset_id, added_patch.id, NULL, baseline, '["ADDED"]',
             '[{"locale": "vi-VN", "text": "Thêm vào game cùng cơ chế mùa Linh bảo xuất kích."},
               {"locale": "en-US", "text": "Added with the season mode Sprite Strike."},
               {"locale": "zh-TW", "text": "隨賽季玩法「源寶出擊」加入遊戲。"},
               {"locale": "th-TH", "text": "เพิ่มเข้ามาพร้อมโหมดประจำซีซัน Sprite Strike"},
               {"locale": "id-ID", "text": "Ditambahkan bersama mode musim Sprite Strike."}]',
             'https://lienquan.garena.vn/chi-tiet-ban-cap-nhat-tan-nien-khoi-the-21-01-2026/', now(),
             author_issuer, author_subject),
            (gen_random_uuid(), season_spell.id, added_patch.ruleset_id, removed_patch.id, baseline, baseline,
             '["REMOVED"]',
             '[{"locale": "vi-VN", "text": "Bị loại khỏi game khi cơ chế mùa Linh bảo xuất kích kết thúc."},
               {"locale": "en-US", "text": "Removed from the game when the season mode Sprite Strike ended."},
               {"locale": "zh-TW", "text": "隨賽季玩法「源寶出擊」結束，自遊戲中移除。"},
               {"locale": "th-TH", "text": "ถูกนำออกจากเกมเมื่อโหมดประจำซีซัน Sprite Strike สิ้นสุดลง"},
               {"locale": "id-ID", "text": "Dihapus dari game saat mode musim Sprite Strike berakhir."}]',
             'https://lienquan.garena.vn/chi-tiet-ban-cap-nhat-ngay-hoi-lien-quan-08-07-2026/', now(),
             author_issuer, author_subject);
        changed := TRUE;
    END LOOP;

    IF changed THEN
        UPDATE platform.catalog_cache_epoch SET epoch = epoch + 1 WHERE id = 1;
    END IF;
END $$;
