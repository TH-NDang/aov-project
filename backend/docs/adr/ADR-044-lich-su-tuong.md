# ADR-044 — Lịch sử đáng nhớ của tướng

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-03

## Bối cảnh

Chủ dự án muốn Wiki kể lại những điều đáng nhớ của một tướng: tướng nào đã bị thay, tên cũ, ảnh cũ và các dấu ấn khác.
Ví dụ trên Liquipedia: Batman bị gỡ và Kaine thay chỗ, The Joker được thay bằng Stuart, Payna được thay bằng Helen;
22 tướng còn ảnh mặc định cũ trước khi vẽ lại (Airi, Butterfly, Nakroth, Zuka…). Với người chơi, ba trường hợp đầu vẫn là
tướng cũ được đổi tên và làm lại bộ chiêu; tên và ngoại hình lúc đầu (Batman, The Joker) trở thành một trang phục.

Dữ liệu hiện có chỉ giữ một phần:

- Thay đổi theo patch đã ghi lúc tướng ra mắt (`introducesHero`) và các đợt làm lại (`REWORK`), đôi khi có câu như
  "thay cho Batman" trong tóm tắt, nhưng không có tên cũ hay ảnh cũ ở dạng đọc được.
- ADR-016 giữ quy tắc: xem một patch cũ trên trang tướng chỉ đổi kỹ năng; hồ sơ, tên và ảnh tướng vẫn là hiện tại.
- Thư viện ảnh (ADR-027) giữ được ảnh cũ nhưng không kể chuyện gì đã xảy ra, vào lúc nào.

## Quyết định

- Trang tướng trên Wiki có mục **Lịch sử**: một dòng thời gian, cũ trước mới sau, gộp hai nguồn:
  - **Từ thay đổi theo patch**, tính khi đọc, không lưu thêm: lần ra mắt (thay đổi có `introducesHero` hoặc loại
    `RELEASE`) và mỗi lần làm lại (loại `REWORK`). Ngày là ngày phát hành của patch ở thị trường đang đọc.
  - **Dấu ấn biên tập** ở `hero.hero_history_entry`: loại (`RELEASE`, `REPLACED`, `RENAMED`, `NEW_LOOK`, `MOMENT`),
    ngày và độ chính xác của ngày (ngày, tháng hoặc năm), patch nếu có, tên cũ, liên kết nguồn, tiêu đề và nội dung
    theo ngôn ngữ (`hero_history_text`), tối đa 8 ảnh có chú thích (`hero_history_image`).
- Một dấu ấn biên tập gắn cùng patch với một mốc tính từ thay đổi thì thay mốc đó, vì nó kể kỹ hơn. Một dấu ấn
  `RELEASE` hoặc `REPLACED` thay lần ra mắt tính từ thay đổi.
- `RENAMED` là cùng tướng đổi tên, có thể kèm làm lại bộ chiêu (Batman thành Kaine, The Joker thành Stuart, Payna
  thành Helen, theo cách chủ dự án chọn ngày 2026-12-04); `REPLACED` dành cho tướng mới thế chỗ một tướng khác đã bị
  gỡ. Hai loại này bắt buộc có tên cũ, các loại khác không được có. Wiki hiện tên cũ gạch ngang rồi đến tên hiện tại.
- Dấu ấn là dữ liệu biên tập như thư viện ảnh: thêm, sửa, xóa có hiệu lực ngay, không cần xuất bản lại tướng. Mỗi thay
  đổi ghi nhật ký (`HERO_HISTORY_ENTRY_RECORDED`, `_REVISED`, `_REMOVED`) và dùng `expectedVersion` để không ghi đè
  nhau.
- Ảnh của dấu ấn phải có sẵn trong media, đang dùng được và là ảnh của tướng (đại diện, chân dung, nền, trang phục,
  icon kỹ năng, sticker) hoặc loại "khác". Module hero báo chúng là nơi dùng ảnh (`HISTORY:<loại>`).
- Wiki chỉ đọc lịch sử của tướng đã xuất bản, qua `GET /heroes/{heroId}/history?locale=`, theo ngôn ngữ đọc và
  ngôn ngữ dự phòng thường dùng; ảnh không còn dùng được thì bỏ qua.
- Giữ nguyên quy tắc của ADR-016: patch cũ vẫn hiện ảnh và tên hiện tại. Ảnh cũ và tên cũ chỉ hiện trong mục Lịch sử.
- Tìm theo tên cũ (gõ "Batman" ra Kaine) dùng tên gọi khác trong thiết lập thuật ngữ, không cần thêm gì ở đây.

## Hệ quả

- Kaine, Stuart, Helen và các tướng có ảnh cũ kể được lịch sử của mình mà không phải tạo bản tướng giả cho từng thời kỳ.
- Lần ra mắt và các đợt làm lại hiện ngay cho mọi tướng có thay đổi đã ghi, trước khi ai viết dấu ấn nào.
- Thêm migration `V104` (ba bảng `hero_history_*`), API Admin `admin/heroes/{heroId}/history` và API công khai
  `heroes/{heroId}/history`. Admin có mục "Lịch sử đáng nhớ" trong trang tướng.
- Nếu sau này muốn xem patch cũ với đúng ảnh cũ, cần một quyết định mới thay quy tắc của ADR-016.
