-- What the Taiwanese shop asks for a hero, read from Garena Taiwan's own posts on 2026-12-23 (ADR-072): the list price
-- of a launch post, or the struck-through price of the sale of March 2024, never an offer. Each step is dated by its
-- post, since the price may have changed later. Rows matching no hero insert nothing, and a step an editor already
-- saved for that day stays.
INSERT INTO hero.hero_shop_price
    (hero_id, region_code, availability, gold_price, voucher_price, captured_on, needs_review, note, source_url,
     updated_at)
SELECT hero.id, 'TW', 'ON_SALE', seed.gold_price, seed.voucher_price, seed.captured_on, seed.needs_review, seed.note,
       'https://moba.garena.tw/news/show/' || seed.post, now()
FROM (VALUES
    ('hayate',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 亥犽.'),
    ('celica',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 希露卡.'),
    ('eland-orr',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 蘭鐸.'),
    ('bonnie',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 邦尼.'),
    ('dirak',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 狄拉克.'),
    ('ishar',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 依夏.'),
    ('ryoma',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 龍馬.'),
    ('dextra',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 夜姬.'),
    ('riktor',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 瑞克.'),
    ('tachi',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 霧己.'),
    ('bijan',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 貝揚.'),
    ('ata',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 阿塔.'),
    ('baldum',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 伯頓.'),
    ('roxie',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 諾可西.'),
    ('arum',20888,590,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 艾瑞.'),
    ('fennik',18888,490,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 菲尼克.'),
    ('wisp',18888,490,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 靈靈.'),
    ('slimz',18888,490,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 史蘭茲.'),
    ('lauriel',18888,490,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 蘿兒.'),
    ('preyta',18888,490,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 普雷塔.'),
    ('ignis',18888,490,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 伊耿士.'),
    ('kil-groth',18888,490,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 凱格路士.'),
    ('skud',18888,490,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 司科德.'),
    ('aya',18888,490,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 芽芽.'),
    ('krizzix',18888,490,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 卡瑞茲.'),
    ('d-arcy',23888,690,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 達爾西.'),
    ('wiro',23888,690,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 維羅.'),
    ('zip',23888,690,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 皮皮.'),
    ('ormarr',13888,490,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 渥馬爾.'),
    ('lumburr',13888,390,DATE '2024-03-04',4584,false,'Giá gốc trong bài giảm giá tháng 3/2024. Tên Đài Loan: 朗博.'),
    ('sephera',18888,490,DATE '2018-12-07',1462,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 瀾.'),
    ('capheny',20888,590,DATE '2019-03-13',1559,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 卡芬妮.'),
    ('enzo',20888,590,DATE '2019-07-22',1814,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 銀晝.'),
    ('volkath',23888,690,DATE '2019-12-28',2245,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 安格列.'),
    ('laville',20888,590,DATE '2020-04-12',2400,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 拉維爾.'),
    ('zata',20888,590,DATE '2020-05-21',2480,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 颯枷.'),
    ('allain',20888,590,DATE '2020-06-16',2533,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 亞連.'),
    ('yue',20888,590,DATE '2022-01-18',3444,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 令月.'),
    ('teeri',20888,590,DATE '2022-09-21',3799,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 緹莉.'),
    ('kaine',18888,490,DATE '2023-07-12',4218,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 凱恩.'),
    ('dolia',20888,590,DATE '2024-07-03',4775,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 朵莉亞.'),
    ('biron',20888,590,DATE '2024-10-09',4920,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 狂鐵.'),
    ('bolt-baron',20888,590,DATE '2024-12-09',4996,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 司空震.'),
    ('billow',20888,590,DATE '2025-01-08',5039,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 比洛爾.'),
    ('heino',20888,590,DATE '2025-04-16',5170,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 海諾.'),
    ('dyadia',20888,590,DATE '2026-02-28',5500,false,'Giá gốc trong bài mở bán. Tên Đài Loan: 少司緣.'),
    ('stuart',23888,690,DATE '2023-11-08',4390,true,'Giá gốc trong bài mở bán. Tên Đài Loan: 森圖爾特. Ghép tên theo âm đọc và ngày mở bán, chưa đối chiếu ảnh.')
) AS seed(code, gold_price, voucher_price, captured_on, post, needs_review, note)
JOIN hero.hero hero ON hero.code = seed.code
ON CONFLICT DO NOTHING;

-- The two skins of the library that Vietnam never got. Their way to get them elsewhere is not known yet, so those
-- markets only say they have the skin.
INSERT INTO hero.hero_skin_acquisition
    (hero_id, skin_key, region_code, method, captured_on, needs_review, note, source_url, updated_at)
SELECT skin.hero_id, skin.skin_key, seed.region_code, seed.method, DATE '2026-12-12', false, seed.note,
       seed.source_url, now()
FROM (VALUES
    ('dolia','dolia-phantom-mermaid-1','VN','NOT_RELEASED','Máy chủ Việt Nam chưa có trang phục này.',NULL),
    ('dolia','dolia-phantom-mermaid-1','TH','UNKNOWN',NULL,'https://www.youtube.com/watch?v=OF_-x9vHjFQ'),
    ('dolia','dolia-phantom-mermaid-1','ID','UNKNOWN',NULL,NULL),
    ('erin','erin-miraculous-journey-1','VN','NOT_RELEASED','Máy chủ Việt Nam chưa có trang phục này.',NULL),
    ('erin','erin-miraculous-journey-1','TH','UNKNOWN',NULL,'https://www.youtube.com/watch?v=edj9rDzuqt8')
) AS seed(code, skin_key, region_code, method, note, source_url)
JOIN hero.hero hero ON hero.code = seed.code
JOIN hero.hero_skin skin ON skin.hero_id = hero.id AND skin.skin_key = seed.skin_key
ON CONFLICT DO NOTHING;

-- Cached skin libraries were built without the markets of a skin.
UPDATE platform.catalog_cache_epoch SET epoch = epoch + 1 WHERE id = 1;
