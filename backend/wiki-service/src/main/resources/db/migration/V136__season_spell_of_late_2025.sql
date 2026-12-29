-- Allied Reinforcements came into the game with the season of 2025-06-19 and was used in tournament games until December
-- 2025. The wiki kept it as an archive entry without a patch, so a game of that season could not hold it (ADR-065, V135).
--
-- It gets a snapshot for each patch that set its figures (2025-06-19, 2025-07-31, 2025-12-18), the change of each patch
-- and the change that removed it at 2026-01-07. The names and the text are the ones the wiki already shows; only the
-- figures differ between the snapshots. Older snapshots stay as they are. A database without the spell or without one of
-- the four patches is left unchanged.
CREATE TEMPORARY TABLE reinforcement_text (
    locale TEXT NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL
) ON COMMIT DROP;

INSERT INTO reinforcement_text (locale, name, description) VALUES
    ('vi-VN', 'Viện binh liên hiệp',
     E'Triệu hồi máy bay hỗ trợ tại 1 trụ hoặc vị trí trụ đã bị phá (trừ công trình không thể khóa mục tiêu).\nMáy bay đi theo lính để đẩy đường.\nMỗi 3 giây, máy bay tạo lá chắn bằng {shield} + {percent}% máu tối đa cho tướng đồng minh trong phạm vi, kéo dài 6 giây.\nHợp thể: 2 máy bay lại gần nhau trong phạm vi 8m sẽ gộp thành 1 máy bay lớn, tăng 25% máu tối đa, đánh thường bắn liên tục 2 phát đạn, mỗi phát gây 75% sát thương.\nChỉ số máy bay: {health} máu, 60 công kích, {attack} công vật lý, 60 giáp, 50 giáp phép, 3400 tốc chạy, 7500 tầm đánh.\n(Nguyện ánh sáng văn minh dẫn lối cho chiến thắng của người.)\nHồi chiêu: {cooldown} giây.'),
    ('en-US', 'Allied Reinforcements',
     E'Summons a support aircraft at a tower or where a destroyed tower stood (except structures that cannot be targeted).\nThe aircraft follows minions to push the lane.\nEvery 3 seconds, the aircraft gives allied heroes in range a shield of {shield} + {percent}% Max HP for 6 seconds.\nFusion: 2 aircraft within 8m of each other merge into 1 large aircraft with 25% more Max HP, whose normal attacks fire 2 shots in a row, each dealing 75% damage.\nAircraft stats: {health} HP, 60 attack, {attack} Attack Damage, 60 Armor, 50 Magic Defense, 3400 Movement Speed, 7500 Attack Range.\n(May the light of civilization lead you to victory.)\nCooldown: {cooldown} seconds.'),
    ('zh-TW', '聯邦增援',
     E'於一座防禦塔或已被摧毀的防禦塔位置召喚支援飛機（無法鎖定的建築除外）。\n飛機會跟隨小兵推進。\n每3秒為範圍內的友方英雄產生相當於{shield} + {percent}%最大生命的護盾，持續6秒。\n合體：2架飛機在8m範圍內靠近時會合併為1架大型飛機，最大生命提高25%，普攻連續發射2發子彈，每發造成75%傷害。\n飛機屬性：{health}生命、60攻擊、{attack}物理攻擊、60物理防禦、50魔法防禦、3400跑速、7500射程。\n（願文明之光引領你走向勝利。）\n冷卻時間：{cooldown}秒。'),
    ('th-TH', 'Allied Reinforcements',
     E'เรียกเครื่องบินสนับสนุนที่ป้อม 1 แห่งหรือตำแหน่งป้อมที่ถูกทำลาย (ยกเว้นสิ่งก่อสร้างที่กำหนดเป้าหมายไม่ได้)\nเครื่องบินจะบินตามมินเนี่ยนเพื่อดันเลน\nทุก 3 วินาที สร้างโล่เท่ากับ {shield} + {percent}% ของ HP สูงสุดให้ฮีโร่ฝ่ายเดียวกันในระยะ เป็นเวลา 6 วินาที\nรวมร่าง: เครื่องบิน 2 ลำที่อยู่ใกล้กันในระยะ 8 ม. จะรวมเป็นเครื่องบินใหญ่ 1 ลำ HP สูงสุดเพิ่ม 25% การโจมตีปกติยิงต่อเนื่อง 2 นัด นัดละ 75% ของความเสียหาย\nค่าสถานะเครื่องบิน: HP {health} โจมตี 60 พลังโจมตี {attack} เกราะ 60 ต้านทานเวท 50 ความเร็วเคลื่อนที่ 3400 ระยะโจมตี 7500\n(ขอให้แสงแห่งอารยธรรมนำทางชัยชนะแก่ท่าน)\nคูลดาวน์: {cooldown} วินาที'),
    ('id-ID', 'Allied Reinforcements',
     E'Memanggil pesawat bantuan di 1 tower atau lokasi tower yang sudah hancur (kecuali bangunan yang tidak bisa ditarget).\nPesawat mengikuti minion untuk mendorong lane.\nSetiap 3 detik, pesawat memberi shield sebesar {shield} + {percent}% Max HP kepada hero kawan di area selama 6 detik.\nPenggabungan: 2 pesawat yang berdekatan dalam radius 8m bergabung menjadi 1 pesawat besar, Max HP +25%, dan Normal Attack menembakkan 2 peluru beruntun, masing-masing 75% damage.\nAtribut pesawat: {health} HP, 60 serangan, {attack} Attack Damage, 60 Armor, 50 Magic Defense, 3400 Movement Speed, 7500 jarak serang.\n(Semoga cahaya peradaban menuntunmu menuju kemenangan.)\nCooldown: {cooldown} detik.');

-- One row per patch, oldest first. The last one changes no figure: it takes the spell out of the game.
CREATE TEMPORARY TABLE reinforcement_step (
    step INTEGER NOT NULL, variant_code TEXT NOT NULL, kind TEXT NOT NULL, cooldown INTEGER, health INTEGER,
    attack INTEGER, shield INTEGER, percent INTEGER, source_url TEXT NOT NULL, summary JSONB NOT NULL
) ON COMMIT DROP;

INSERT INTO reinforcement_step VALUES
    (1, '2025-06-19', 'ADDED', 90, 3200, 60, 100, 3,
     'https://lienquan.garena.vn/chi-tiet-ban-cap-nhat-ngay-hoi-lien-quan-9-7-2025/',
     '[{"locale": "vi-VN", "text": "Thêm vào game làm cơ chế của mùa."},
       {"locale": "en-US", "text": "Added as the feature of the season."},
       {"locale": "zh-TW", "text": "作為賽季機制加入遊戲。"},
       {"locale": "th-TH", "text": "เพิ่มเข้ามาในเกมเป็นระบบประจำซีซัน"},
       {"locale": "id-ID", "text": "Ditambahkan sebagai fitur musim."}]'),
    (2, '2025-07-31', 'BUFF', 60, 3600, 100, 120, 4,
     'https://lienquan.garena.vn/dieu-chinh-giua-mua-pb-ngay-hoi-lien-quan-31-7-2025/',
     '[{"locale": "vi-VN", "text": "Hồi chiêu: 90 → 60 giây.\nMáu của máy bay: 3200 → 3600.\nCông vật lý của máy bay: 60 → 100.\nLá chắn: 100 + 3% → 120 + 4% máu tối đa."},
       {"locale": "en-US", "text": "Cooldown: 90 → 60 seconds.\nAircraft HP: 3200 → 3600.\nAircraft Attack Damage: 60 → 100.\nShield: 100 + 3% → 120 + 4% Max HP."},
       {"locale": "zh-TW", "text": "冷卻時間：90 → 60秒。\n飛機生命：3200 → 3600。\n飛機物理攻擊：60 → 100。\n護盾：100 + 3% → 120 + 4%最大生命。"},
       {"locale": "th-TH", "text": "คูลดาวน์: 90 → 60 วินาที\nHP ของเครื่องบิน: 3200 → 3600\nพลังโจมตีของเครื่องบิน: 60 → 100\nโล่: 100 + 3% → 120 + 4% ของ HP สูงสุด"},
       {"locale": "id-ID", "text": "Cooldown: 90 → 60 detik.\nHP pesawat: 3200 → 3600.\nAttack Damage pesawat: 60 → 100.\nShield: 100 + 3% → 120 + 4% Max HP."}]'),
    (3, '2025-12-18', 'NERF', 60, 3250, 100, 120, 4,
     'https://lienquan.garena.vn/dieu-chinh-giua-mua-pb-quang-minh-hac-am-18-12-2025/',
     '[{"locale": "vi-VN", "text": "Máu của máy bay: 3600 → 3250."},
       {"locale": "en-US", "text": "Aircraft HP: 3600 → 3250."},
       {"locale": "zh-TW", "text": "飛機生命：3600 → 3250。"},
       {"locale": "th-TH", "text": "HP ของเครื่องบิน: 3600 → 3250"},
       {"locale": "id-ID", "text": "HP pesawat: 3600 → 3250."}]'),
    (4, '2026-01-07', 'REMOVED', NULL, NULL, NULL, NULL, NULL,
     'https://cellphones.com.vn/sforum/lien-quan-xoa-ve-binh-lien-hiep',
     '[{"locale": "vi-VN", "text": "Bị loại khỏi game khi mùa S1 2026 bắt đầu."},
       {"locale": "en-US", "text": "Removed from the game when season S1 2026 began."},
       {"locale": "zh-TW", "text": "於S1 2026賽季開始時自遊戲中移除。"},
       {"locale": "th-TH", "text": "ถูกนำออกจากเกมเมื่อซีซัน S1 2026 เริ่มขึ้น"},
       {"locale": "id-ID", "text": "Dihapus dari game saat musim S1 2026 dimulai."}]');

DO $$
DECLARE
    current_step RECORD;
    spell_id UUID;
    season_ruleset UUID;
    latest spell.spell_revision%ROWTYPE;
    previous UUID;
    snapshot UUID;
    author_issuer CONSTANT TEXT := 'migration';
    author_subject CONSTANT TEXT := 'V136';
BEGIN
    SELECT owner.id INTO spell_id FROM spell.spell owner
    WHERE owner.code = 'vien-binh-lien-hiep'
      AND NOT EXISTS (SELECT 1 FROM spell.spell_patch_change_set change WHERE change.owner_id = owner.id)
      AND NOT EXISTS (
        SELECT 1 FROM spell.spell_revision dated
        WHERE dated.owner_id = owner.id AND dated.state = 'PUBLISHED'
          AND dated.effective_from_patch_variant_id IS NOT NULL);
    SELECT variant.ruleset_id INTO season_ruleset FROM patch.patch_variant variant
    JOIN reinforcement_step known ON known.variant_code = variant.variant_code
    WHERE variant.status = 'PUBLISHED'
    GROUP BY variant.ruleset_id HAVING count(*) = (SELECT count(*) FROM reinforcement_step);
    IF spell_id IS NULL OR season_ruleset IS NULL THEN
        RETURN;
    END IF;

    SELECT * INTO latest FROM spell.spell_revision
    WHERE owner_id = spell_id AND ruleset_id = season_ruleset AND state <> 'DISCARDED'
    ORDER BY revision_no DESC LIMIT 1;
    IF latest.id IS NULL THEN
        RETURN;
    END IF;

    -- An entry holds one draft at most, and the snapshots below start as drafts.
    UPDATE spell.spell_revision
    SET state = 'DISCARDED', version = version + 1, updated_at = now(),
        updated_by_issuer = author_issuer, updated_by_subject = author_subject
    WHERE owner_id = spell_id AND ruleset_id = season_ruleset AND state = 'DRAFT';

    FOR current_step IN
        SELECT known.*, variant.id AS variant_id FROM reinforcement_step known
        JOIN patch.patch_variant variant
          ON variant.variant_code = known.variant_code AND variant.ruleset_id = season_ruleset
        ORDER BY known.step
    LOOP
        snapshot := previous;
        IF current_step.kind <> 'REMOVED' THEN
            snapshot := gen_random_uuid();
            INSERT INTO spell.spell_revision (id, owner_id, ruleset_id, revision_no, state, version, cause,
                effective_from_patch_variant_id, source_revision_id, icon_asset_id, gameplay, created_at, updated_at,
                created_by_issuer, created_by_subject, updated_by_issuer, updated_by_subject)
            SELECT snapshot, spell_id, season_ruleset, max(known.revision_no) + 1, 'DRAFT', 1,
                CASE WHEN previous IS NULL THEN 'DATA_BASELINE' ELSE 'GAME_PATCH' END, current_step.variant_id,
                previous, latest.icon_asset_id,
                latest.gameplay || jsonb_build_object('legacy', false, 'availability', 'AVAILABLE',
                    'cooldownSeconds', current_step.cooldown),
                now(), now(), author_issuer, author_subject, author_issuer, author_subject
            FROM spell.spell_revision known
            WHERE known.owner_id = spell_id AND known.ruleset_id = season_ruleset;

            INSERT INTO spell.spell_translation (id, revision_id, locale, target_key, name, description)
            SELECT gen_random_uuid(), snapshot, copy.locale, '', copy.name,
                replace(replace(replace(replace(replace(copy.description,
                    '{cooldown}', current_step.cooldown::text), '{health}', current_step.health::text),
                    '{attack}', current_step.attack::text), '{shield}', current_step.shield::text),
                    '{percent}', current_step.percent::text)
            FROM reinforcement_text copy;

            UPDATE spell.spell_revision
            SET state = 'PUBLISHED', version = 2, published_at = now(), publication_sequence = 1 + (
                SELECT coalesce(max(known.publication_sequence), 0) FROM spell.spell_revision known
                WHERE known.owner_id = spell_id AND known.ruleset_id = season_ruleset)
            WHERE id = snapshot;
        END IF;

        INSERT INTO spell.spell_patch_change_set (id, owner_id, ruleset_id, patch_variant_id, from_revision_id,
            to_revision_id, kinds, translations, source_url, recorded_at, recorded_by_issuer, recorded_by_subject)
        VALUES (gen_random_uuid(), spell_id, season_ruleset, current_step.variant_id, previous, snapshot,
            jsonb_build_array(current_step.kind), current_step.summary, current_step.source_url, now(),
            author_issuer, author_subject);
        previous := snapshot;
    END LOOP;

    UPDATE platform.catalog_cache_epoch SET epoch = epoch + 1 WHERE id = 1;
END $$;
