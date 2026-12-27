-- The sentence recorded with an item's removal, with or without a patch (ADR-065, ADR-083), was in Vietnamese and
-- English only, so readers of the Chinese, Thai and Indonesian wiki (ADR-084) got the English one. Adds the missing
-- languages to it.
--
-- A recorded change stays as it was confirmed, so its guard is off for this update only, as V115 did: no recorded word
-- changes, languages are added. A database without these records is left unchanged.
ALTER TABLE item.item_patch_change_set DISABLE TRIGGER item_change_immutable;

WITH sentence (english, chinese, thai, indonesian) AS (VALUES
    ('Removed from the game.',
     '已自遊戲中移除。',
     'ถูกนำออกจากเกม',
     'Dihapus dari game.'),
    ('Removed from the game with the rest of its line.',
     '與同系列裝備一同自遊戲中移除。',
     'ถูกนำออกจากเกมพร้อมไอเทมอื่นในสายเดียวกัน',
     'Dihapus dari game bersama item lain di rangkaiannya.'),
    ('Removed from the game in 2017.',
     '於2017年自遊戲中移除。',
     'ถูกนำออกจากเกมในปี 2017',
     'Dihapus dari game pada tahun 2017.'),
    ('Removed from the game in 2018.',
     '於2018年自遊戲中移除。',
     'ถูกนำออกจากเกมในปี 2018',
     'Dihapus dari game pada tahun 2018.'),
    ('Removed from the game in late 2018.',
     '於2018年底自遊戲中移除。',
     'ถูกนำออกจากเกมปลายปี 2018',
     'Dihapus dari game pada akhir 2018.'),
    ('Removed from the game, year unknown. It was still there in 2018.',
     '已自遊戲中移除，年份不詳。2018年時仍在遊戲中。',
     'ถูกนำออกจากเกม แต่ไม่ทราบปี ในปี 2018 ยังมีอยู่',
     'Dihapus dari game, tahunnya belum diketahui. Pada 2018 masih ada.'),
    ('Removed from the game around 2020, when support items were split into Earth, Water and Fire lines.',
     '約於2020年自遊戲中移除，當時輔助裝備重新分為大地、潮汐、烈焰三個系列。',
     'ถูกนำออกจากเกมราวปี 2020 เมื่อไอเทมซัพพอร์ตถูกแบ่งใหม่เป็นสามสาย ดิน น้ำ และไฟ',
     'Dihapus dari game sekitar tahun 2020, saat item support dibagi ulang menjadi tiga elemen: tanah, air, dan api.')
), added AS (
    SELECT english, chosen.locale, chosen.words
    FROM sentence
    CROSS JOIN LATERAL (VALUES ('zh-TW', chinese), ('th-TH', thai), ('id-ID', indonesian)) chosen (locale, words)
)
UPDATE item.item_patch_change_set change
SET translations = change.translations || (
    SELECT jsonb_agg(jsonb_build_object('locale', added.locale, 'text', added.words) ORDER BY added.locale)
    FROM added
    WHERE change.translations @> jsonb_build_array(jsonb_build_object('locale', 'en-US', 'text', added.english))
      AND NOT change.translations @> jsonb_build_array(jsonb_build_object('locale', added.locale)))
WHERE change.kinds = '["REMOVED"]'::jsonb
  AND EXISTS (
    SELECT 1 FROM added
    WHERE change.translations @> jsonb_build_array(jsonb_build_object('locale', 'en-US', 'text', added.english))
      AND NOT change.translations @> jsonb_build_array(jsonb_build_object('locale', added.locale)));

ALTER TABLE item.item_patch_change_set ENABLE TRIGGER item_change_immutable;
