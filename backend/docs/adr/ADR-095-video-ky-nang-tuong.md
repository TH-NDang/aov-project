# ADR-095 — Video kỹ năng quay trong game trên trang tướng

**Trạng thái:** Đề xuất  
**Ngày:** 2026-12-28

## Bối cảnh

Trang tướng mô tả kỹ năng bằng chữ và bảng số. Chủ dự án muốn (28/12/2026) có video cho thấy từng kỹ năng chạy thế nào
trong game: nhiều trường hợp cho mỗi kỹ năng, đoạn quan trọng được làm chậm hoặc làm nổi, không có tên tài khoản, chữ
theo ngôn ngữ của người đọc, và một trình xem đi qua lại giữa các kỹ năng, bấm vào mục nào thì tua tới mục đó. Chủ dự án
nêu hai cách: mỗi kỹ năng một video, hoặc một video đầy đủ có thanh tiến trình.

Mục "Video kỹ năng" đang có trên trang tướng giữ liên kết tới YouTube, không tua theo tình huống được và chữ đã nằm sẵn
trong hình. [ADR-070](ADR-070-clip-minh-hoa-thuat-ngu.md) đã cho Media nhận MP4 cho clip thuật ngữ.

## Quyết định

- **Mỗi kỹ năng một tệp, xem như một phim.** Tệp tách theo kỹ năng, cộng một tệp combo, để quay lại một kỹ năng không
  phải dựng lại cả phim. Trình xem phát nối các tệp trên một thanh tiến trình chung, nên người đọc có cả hai cách chủ dự
  án nêu.
- **Tệp là asset của Media, loại `SKILL_DEMO`**, nhận MP4 như `TERM_CLIP`. Mỗi video có một ảnh đứng thay khi chưa phát.
- **Gắn ở bảng riêng** `hero.hero_skill_demo` (V135), khóa `(hero_id, demo_key)`. Đây là dữ liệu biên tập cạnh tướng như
  dòng hiệu ứng trang phục ([ADR-064](ADR-064-dong-hieu-ung-trang-phuc.md)): lưu có hiệu lực ngay, không qua bản nháp, có
  `version` chống ghi đè.
- **Tình huống nằm trong một khối JSONB `cases`.** Mỗi tình huống có giây bắt đầu, tên, những điều cần chú ý (kèm điểm
  theo phần trăm khung hình, hoặc không có điểm thì là một dòng chữ) và các đoạn quay chậm. Chúng luôn được đọc và ghi
  cùng nhau, không truy vấn riêng, nên không tách bảng.
- **Chữ không nằm trong tệp.** Tên tình huống và chú thích là chữ của trang, theo từng ngôn ngữ, nên mọi ngôn ngữ dùng
  chung một tệp. Vòng tròn chỉ điểm cũng do trang vẽ.
- **Trang tướng** đặt trình xem ngay dưới phần chữ của bộ kỹ năng. Chưa bấm phát thì chỉ có ảnh, không tải video; đang
  phát thì tải sẵn video của kỹ năng kế tiếp. Chọn kỹ năng ở phần chữ thì trình xem chuyển theo; chọn trong trình xem thì
  phần chữ đứng yên, vì chữ mỗi kỹ năng cao thấp khác nhau sẽ đẩy trình xem đi chỗ khác. Tướng chưa có video thì không có
  gì hiện ra.

## Đánh đổi

- Chữ của chính game trong hình ("Choáng", "Không thể chọn") vẫn là tiếng Việt ở mọi ngôn ngữ.
- `skill_key` không có khóa ngoại vì bộ kỹ năng là nội dung theo bản. Kỹ năng bị bỏ thì trang bỏ video của nó, dòng dữ
  liệu vẫn còn cho biên tập viên.
- Kỹ năng đổi ở bản mới thì video cũ có thể sai mà không tự biết. Bảng chưa ghi bản đã quay; thêm khi cần đánh dấu video
  cũ như ở mục Video.
- Admin chưa có biểu mẫu: video được gắn qua API quản trị, như clip thuật ngữ.

## Kiểm chứng

- `SkillDemoRulesTest`: tình huống đúng thứ tự, chú thích nằm trong tình huống, mỗi ngôn ngữ một câu.
- `SkillDemosIntegrationTest`: gắn, thay, bỏ; tệp sai loại; tệp mất; tướng chưa xuất bản; quyền; `ETag`; Media báo đang dùng.
- `apps/aov-wiki/tests/skill-demo.test.ts`: nối phim, tua, chọn ngôn ngữ, chú thích theo giây.
- Xem trên Wiki chạy cục bộ với 5 video của Murad ở 1440px, 390px và toàn màn hình, tiếng Việt, Trung và Thái (28/12/2026).
