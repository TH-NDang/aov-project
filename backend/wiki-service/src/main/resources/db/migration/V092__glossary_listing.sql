-- Whether the Wiki's glossary lists a term. The words V088 added for Stream post translation (ranks, big monsters,
-- lanes, roles, match phases, skill words, player slang) are not glossary terms (owner, 2026-11-28): post translation
-- still reads them from the reference catalog, but the glossary, its pages and the Wiki search leave them out. Only a
-- term V088 created is hidden; an editor can list one again in Admin.
ALTER TABLE terminology.entry
    ADD COLUMN in_glossary BOOLEAN NOT NULL DEFAULT TRUE;

UPDATE terminology.entry
SET in_glossary = FALSE
WHERE kind = 'term'
  AND auto_match = FALSE
  AND reference_key IN (
    'phep-bo-tro', 'hang-dong', 'hang-bac', 'hang-vang', 'bach-kim', 'kim-cuong', 'tinh-anh', 'cao-thu',
    'chien-tuong', 'chien-than', 'caesar', 'caesar-tien-phong', 'rong', 'king-kong', 'bua-xanh', 'bua-do',
    'duong-caesar', 'duong-rong', 'duong-giua', 'di-rung', 'do-don', 'dau-si', 'sat-thu', 'phap-su', 'xa-thu',
    'tro-thu', 'quan-huy', 'ngoc', 'o-ngoc', 'phu-hieu', 'trang-bi', 'dau-tran', 'giua-tran', 'cuoi-tran',
    'chieu-cuoi', 'hoi-chieu', 'danh-thuong', 'sat-thuong', 'ba-dao', 'ganh-team', 'cau-mau', 'farm-no', 'lat-keo',
    'do-thu', 'giao-tranh', 'mo-giao-tranh', 'cam-mat');

UPDATE terminology.configuration
SET version = version + 1, updated_at = now();
