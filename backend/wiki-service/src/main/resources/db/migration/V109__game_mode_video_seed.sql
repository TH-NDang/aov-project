-- Starter videos for the game mode pages (ADR-019, 09/12/2026): official Garena VN channels first, then known
-- creators, only videos that embed and name the mode in their title. Modes missing here have no good video yet.
-- Rows land only where the mode exists; a video already attached to the mode is left as it is.
INSERT INTO video.subject_video (id, subject_kind, subject_id, subject_key, purpose, title, note, url, provider,
                                 provider_video_id, start_seconds, duration_seconds, channel_name, published_on,
                                 published_at, locale, patch_variant_id, display_order, status, origin, version,
                                 created_at, updated_at)
SELECT gen_random_uuid(), 'GAME_MODE', m.id, NULL, v.purpose, v.title, NULL,
       'https://www.youtube.com/watch?v=' || v.youtube_id, 'YOUTUBE', v.youtube_id, 0, v.duration_seconds,
       v.channel_name, v.published_on, NULL, 'vi-VN', NULL, v.display_order, 'PUBLISHED', 'MANUAL', 1, now(), now()
FROM (VALUES
    ('5v5', 1, 'INTRO', '1AQjTv9byHI', 'VALOR TALK | CẬP NHẬT CƠ CHẾ CHIẾN TRƯỜNG', 131, 'Garena Liên Quân Mobile', DATE '2026-09-20'),
    ('cup-vinh-quang', 1, 'INTRO', 'IyWIJlg60O8', '[TRAILER] CÚP VINH QUANG - CHIẾN CÙNG TỔ ĐỘI, RINH CÚP VẺ VANG', 121, 'Garena Liên Quân Mobile', DATE '2021-04-28'),
    ('cup-vinh-quang', 2, 'GUIDE_BASIC', 'oq6zHQh6Hgs', 'CÚP VINH QUANG - HƯỚNG DẪN THAM GIA', 125, 'Garena Liên Quân Mobile', DATE '2021-04-29'),
    ('cup-vinh-quang', 3, 'GUIDE_ADVANCED', 'R2i76FwgwPM', 'Vấn Đề Kỹ Năng: Lụm Cup Vinh Quang Sao Cho Chuẩn ?', 568, 'Ha Le Quyen', DATE '2025-01-10'),
    ('cup-vinh-quang', 4, 'OTHER', 'NwEAATclzo8', 'Tại Sao Cup Vinh Quang Là Chế Độ Khó Nhất Liên Quân ?', 1019, 'Ha Le Quyen', DATE '2026-01-25'),
    ('3v3', 1, 'INTRO', 'NhJHYRNQmNk', 'Chiến trường 3v3 thay đổi diện mạo mới', 76, 'Garena Liên Quân Mobile', DATE '2020-09-22'),
    ('3v3', 2, 'OTHER', 'zPX90G5dWx4', 'Tôi review và đánh giá chế độ Đấu 3v3 trong Liên Quân', 492, 'Ha Le Quyen', DATE '2024-07-18'),
    ('1v1-pvp', 1, 'OTHER', 'OI_E9kX4Jt4', 'Tại Sao Map Solo 1v1 Là Chế Độ Rác Nhất Liên Quân', 493, 'Ha Le Quyen', DATE '2024-12-07'),
    ('1v1-pvp', 2, 'OTHER', 'y3uN-JtSyvE', 'Nailiu tiết lộ bí kíp làm trùm solo 1v1 & cái tên duy nhất có thể làm khó mình? - Meet The Solo King', 349, 'Liên Quân Mobile eSports-Garena', DATE '2026-06-15'),
    ('sieu-boss-dai-chien', 1, 'GUIDE_BASIC', 'o5HjimuHq6E', 'Siêu boss đại chiến không khó như mọi người nghĩ', 506, 'PanKaiDoMoba', DATE '2026-09-29'),
    ('sieu-boss-dai-chien', 2, 'GUIDE_ADVANCED', '_wrIPRza9Zg', 'Bí quyết DIỆT BOSS DƯỚI 1 PHÚT - BUILD ĐỒ chi tiết cho từng tướng trong SIÊU BOSS ĐẠI CHIẾN', 904, 'Teacher Veres - Veres Montage', DATE '2026-10-09'),
    ('hon-chien-phu-hieu', 1, 'INTRO', '7j9_wrq5RdA', 'Tôi review và đánh giá chế độ Hỗn Chiến Phù Hiệu trong Liên Quân', 523, 'Ha Le Quyen', DATE '2026-04-12'),
    ('hon-chien-phu-hieu', 2, 'GUIDE_ADVANCED', 'uCFhAF9zU0s', 'Đây Là Combo Mạnh Nhất Dành Cho Hayate Hỗn Chiến Phù Hiệu Mới', 1027, 'Minhtuongfw', DATE '2026-07-14'),
    ('hon-chien-phu-hieu', 3, 'OTHER', 'LWcqpK57E6A', 'Tôi Đã Thực Sự Đạt 100k HP Trong Chế Độ Hỗn Chiến Với Phù Hiệu Này!', 549, 'Ha Le Quyen', DATE '2026-07-14'),
    ('co-lien-quan', 1, 'INTRO', 'dqjv2uQotYk', 'BẢN CẬP NHẬT CỜ LIÊN QUÂN | Chế độ bom tấn Cờ Liên Quân', 167, 'Garena Liên Quân Mobile', DATE '2020-03-26'),
    ('co-lien-quan', 2, 'GUIDE_BASIC', 'HlfGxISBd18', 'CỜ LIÊN QUÂN | Luật chơi để giành TOP 1', 70, 'Garena Liên Quân Mobile', DATE '2020-02-10'),
    ('dau-moc', 1, 'INTRO', 'Tfv8SsaqQ7M', 'Tôi review và đánh giá chế độ Đấu Móc trong Liên Quân', 291, 'Ha Le Quyen', DATE '2024-08-17'),
    ('dau-moc', 2, 'GUIDE_BASIC', 'irF0W7nZDpw', 'Liên Quân Mobile: Hướng dẫn chơi chế độ "Đấu Móc" - Hook War Realm of Valor', 566, 'Mobile MOBA Việt', DATE '2016-12-30'),
    ('dau-nhan-ban', 1, 'INTRO', 'uwfBF3lxpBE', '[Trailer] Đường tới Đấu trường Nhân Bản 17.10', 72, 'Liên Quân Mobile eSports-Garena', DATE '2018-10-09'),
    ('dau-nhan-ban', 2, 'GUIDE_BASIC', 'xr5ZGBdtWk4', 'Hướng dẫn chế độ mới Đấu trường Nhân bản', 80, 'Liên Quân Mobile eSports-Garena', DATE '2018-10-11'),
    ('dau-nhan-ban', 3, 'OTHER', 'C7ktnl_ygOE', 'Tôi review và đánh giá chế độ Đấu Trường Nhân Bản trong Liên Quân', 391, 'Ha Le Quyen', DATE '2024-07-31'),
    ('dau-nhan-ban', 4, 'OTHER', 'pOinxYb9Sbk', 'Đấu Nhân Bản Là Một Chế Độ Cực Ảo', 493, 'Ha Le Quyen', DATE '2026-07-01'),
    ('vo-tan-giao-tranh', 1, 'INTRO', 'wsZAKgcelig', 'Tôi Trải Nghiệm Chế Độ Giải Trí "Vô Tận Giao Tranh"', 860, 'Minhtuongfw', DATE '2026-10-21'),
    ('vo-tan-giao-tranh', 2, 'OTHER', 'HadQR2J81mQ', 'VUX CƯỜI NƯỚC MẮT VỚI CƠN MƯA ĐẠN THẦN QUANG VÀ LẦN ĐẦU CHƠI CHẾ ĐỘ VÔ TẬN GIAO TRANH', 1423, 'VuxGaming', DATE '2025-02-12'),
    ('5v5-hoai-niem', 1, 'INTRO', 'teMRLbj7vHU', 'Tôi review và đánh giá chế độ 5V5 Hoài Niệm trong Liên Quân', 415, 'Ha Le Quyen', DATE '2024-10-26'),
    ('lien-chieu', 1, 'INTRO', 'VHCHzpa1QFY', 'Tôi review và đánh giá chế độ Liên Chiêu trong Liên Quân', 421, 'Ha Le Quyen', DATE '2024-05-04'),
    ('dau-truong-ulti', 1, 'INTRO', 'xqFB5Vy6iVI', 'Bạn đã tham gia chế độ chơi mới ĐẤU TRƯỜNG ULTI chưa?', 69, 'Garena Liên Quân Mobile', DATE '2022-07-24'),
    ('dau-truong-ulti', 2, 'OTHER', 'C7vkNnyAbkc', 'Tôi review và đánh giá chế độ Đấu Trường ULTI trong Liên Quân', 526, 'Ha Le Quyen', DATE '2024-07-09'),
    ('dau-nhanh-5v5', 1, 'INTRO', '_BXcN3lkt5o', 'Chế độ Đấu nhanh 5v5', 74, 'Garena Liên Quân Mobile', DATE '2022-06-10'),
    ('dau-nhanh-5v5', 2, 'OTHER', 'dXOMHB4rRZk', 'Tôi review và đánh giá chế độ Đấu Nhanh trong Liên Quân', 530, 'Ha Le Quyen', DATE '2024-07-20'),
    ('vua-toc-do', 1, 'INTRO', '5IslvBD1otE', 'Tôi review và đánh giá chế độ Đua Xe trong Liên Quân', 619, 'Ha Le Quyen', DATE '2024-07-23'),
    ('hon-chien-phu-hieu-2v2', 1, 'INTRO', '894WemiPMUQ', 'Hỗn Chiến Phù Hiệu 2v2 Có Gì Hay? | Zior', 447, 'Chủ kênh này không nghiện geam', DATE '2026-09-02'),
    ('hon-chien-phu-hieu-2v2', 2, 'OTHER', 'lEHhJvIWnZY', 'Huỷ Diệt Tế Đàng Cùng Bộ Đôi Cực Mạnh Trong Chế Độ HỖN CHIẾN PHÙ HIỆU 2V2', 696, 'WEDOT', DATE '2026-09-03'),
    ('dau-truong-sieu-toc', 1, 'INTRO', '22Mm8QI14cg', 'Tôi review và đánh giá chế độ Đấu Trường Siêu Tốc trong Liên Quân', 411, 'Ha Le Quyen', DATE '2024-07-25'),
    ('10v10', 1, 'INTRO', '0RBhjHaDxvI', 'CẬP NHẬT PHIÊN BẢN | CHIẾN TRƯỜNG 10v10', 219, 'Liên Quân Mobile eSports-Garena', DATE '2019-05-26'),
    ('10v10', 2, 'OTHER', 'vKf2wHi8rxI', 'Tôi review và đánh giá chế độ Đấu Trường 10v10 trong Liên Quân', 505, 'Ha Le Quyen', DATE '2024-08-06'),
    ('che-do-bong-da', 1, 'INTRO', 'ummdDB15bQs', 'Ingame Trailer Chế Độ Bóng Đá', 61, 'Garena Liên Quân Mobile', DATE '2022-11-27'),
    ('che-do-bong-da', 2, 'GUIDE_BASIC', 'b_1Vwv_G0Jk', '[Trailer] Tất tần tật về chế độ bóng đá', 187, 'Liên Quân Mobile eSports-Garena', DATE '2018-06-25')
) AS v (mode_code, display_order, purpose, youtube_id, title, duration_seconds, channel_name, published_on)
JOIN gamemode.game_mode m ON m.code = v.mode_code
ON CONFLICT ON CONSTRAINT subject_video_unique DO NOTHING;
