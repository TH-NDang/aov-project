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

## Bổ sung 16/12/2026 — ảnh cũ chưa rõ ngày

Chủ dự án muốn đưa 37 ảnh cũ của 29 tướng lấy từ thẻ "Old Arts" trên Liquipedia lên Wiki. Liquipedia giữ ảnh nhưng hầu
như không ghi ngày tướng được vẽ lại (chỉ Arthur và Veera có khoảng năm), nên bắt buộc có ngày sẽ phải đoán.

- Riêng loại `NEW_LOOK` được để trống ngày: không có `happenedOn` thì cũng không có `datePrecision` (migration `V116`).
  Các loại khác vẫn bắt buộc có ngày; thiếu ngày trả 422 `HERO_INVALID_CONTENT`.
- Dấu ấn chưa rõ ngày đứng sau mọi mốc có ngày. Wiki ghi "Chưa rõ ngày" ở chỗ của ngày; Admin có lựa chọn "Chưa rõ"
  trong ô "Biết tới" khi loại là ảnh cũ (`NEW_LOOK`).
- Ảnh cũ là media bình thường (ADR-017): chủ sở hữu Tencent Games, nguồn là trang tệp trên Liquipedia, nên nút nguồn
  của ảnh trên Wiki ghi đúng ai giữ bản quyền. Công cụ `research/hero-old-art` tải ảnh lên và tạo các dấu ấn này.
- Khi tìm được ngày, biên tập viên sửa dấu ấn và chọn độ chính xác như mọi dấu ấn khác.

## Bổ sung 16/12/2026 — ảnh cũ gọi theo tên trang phục

Phần lớn ảnh cũ là ảnh của một trang phục tướng vẫn còn (trang phục mặc định hoặc một trang phục khác), chỉ là đã được
vẽ lại. Chủ dự án muốn ảnh mang tên của trang phục đó theo ngôn ngữ người đọc thay vì tên tiếng Anh của Liquipedia.

- Mỗi ảnh của dấu ấn có thể ghi `skinKey`, là khóa trang phục của chính tướng đó (bảng `hero.hero_skin`, migration
  `V117`). Khóa không thuộc tướng trả 422 `HERO_INVALID_CONTENT`. Bỏ trống khi ảnh không phải trang phục, như icon kỹ
  năng.
- Wiki đặt tên ảnh theo trang phục, lấy từ danh mục trang phục công khai theo ngôn ngữ đang đọc (cùng nguồn với mục
  Trang phục của trang tướng). Trang phục gốc `<mã tướng>-mac-dinh-1` không có trong danh mục nên Wiki gọi là
  "Mặc định"/"Default". `label` khi đó là ghi chú đứng sau tên, như khoảng năm ảnh được dùng; ảnh không gắn trang phục
  vẫn dùng `label` làm tên như trước.
- Tên trang phục đổi ở một chỗ thì ảnh cũ đổi theo; thiếu bản dịch thì dùng ngôn ngữ dự phòng như mục Trang phục.
- Admin có ô chọn trang phục cho từng ảnh trong dấu ấn. Công cụ `research/hero-old-art` gắn trang phục cho các ảnh
  đã đối chiếu chắc; ảnh còn phải đoán để trống tới khi chủ dự án xác nhận.

## Bổ sung 16/12/2026 — gọi là "Ảnh cũ"

Chủ dự án thấy chữ "Ngoại hình mới" và các câu "trước lần vẽ lại" không hợp với các dấu ấn này: thứ người đọc cần biết
chỉ là đây là ảnh cũ. Một số ảnh còn là trang phục đã bị bỏ khỏi game, không hề được vẽ lại.

- Loại `NEW_LOOK` giữ khóa trong dữ liệu và API, nhưng Wiki và Admin gọi tên là "Ảnh cũ"/"Old art". Admin gợi ý thêm ảnh
  mặc định hay trang phục trước đây của tướng.
- Wiki không in tiêu đề dấu ấn khi tiêu đề chỉ nhắc lại tên loại, nên dấu ấn có tiêu đề "Ảnh cũ" hiện một lần chữ
  "Ảnh cũ" cạnh ngày.
- Công cụ `research/hero-old-art` ghi tiêu đề "Ảnh cũ"/"Old art" và không ghi phần mô tả. Ảnh trang phục đã bị bỏ khỏi
  game giữ tên tiếng Anh của Liquipedia.

## Bổ sung 27/12/2026 — nhãn ảnh theo ngôn ngữ người đọc

`label` của ảnh chỉ lưu một lần, bằng tiếng Việt, nên trang ở ngôn ngữ khác hiện "Chiêu 1" hay "Hình nền mặc định cũ".
Wiki có bảng các nhãn chung ("Nội tại", "Chiêu 1–3", "Chiêu cuối", "Hình nền mặc định cũ", "Gương mặt cũ") và hiện chúng
theo ngôn ngữ đang đọc. Tên riêng và khoảng năm giữ nguyên ở mọi ngôn ngữ. Thêm một nhãn chung mới thì thêm vào
`PICTURE_WORDS` trong `hero-history-timeline.ts`; nhãn chưa có trong bảng vẫn hiện như đã lưu.
