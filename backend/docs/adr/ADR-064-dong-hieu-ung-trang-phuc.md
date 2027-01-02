# ADR-064 — Dòng hiệu ứng của trang phục

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-19

## Bối cảnh

Trong game, mỗi trang phục có một bảng chi tiết liệt kê những gì trang phục thay đổi: tạo hình, hiệu ứng chiêu, âm
thanh, lồng tiếng, bối cảnh, biến về, khung viền, động tác sảnh… Mỗi dòng có một icon nhỏ phía trước; dòng đặc biệt
(vàng) và độc tôn (xanh hồng) đứng đầu. Bộ icon này đã được vẽ lại thành vector (`SkinFeatureIcon` trong `@aov/ui`,
PR #352) nhưng dữ liệu chưa có chỗ nào ghi trang phục nào có những dòng nào.

Chủ dự án muốn ghi lại phần này cho từng trang phục và dùng nó để kiểm tra: trang phục có hiệu ứng thì cần có video.
Lượt chụp game ngày 17/12/2026 có bảng chi tiết của 327 trang phục (85 tướng đầu danh sách).

## Quyết định

- Thêm `hero.hero_skin_feature_list` (một danh sách cho mỗi trang phục và thị trường) và `hero.hero_skin_feature_line`
  (dòng theo thứ tự game hiện: `kind` là icon, `text` là chữ). `kind` null là dòng tiêu đề game viết không kèm icon,
  như tên trang phục Quán quân.
- Dữ liệu theo **thị trường** vì mỗi bản game viết chữ theo cách riêng; Wiki đọc thị trường của trang (mặc định `VN`).
- Giống ngày ra mắt (ADR-053) và cửa hàng, danh sách đi theo game chứ không theo patch: sửa có hiệu lực ngay, không cần
  bản nháp, có `expectedVersion` và audit. Một lần lưu thay cả danh sách, vì người sửa xem và sắp lại cả bảng một lúc.
- 16 loại icon đặt tên theo hình (`SKILL`, `SOUND`, `VOICE`, `SCENE`, `RECALL`, `FRAME`, `SPARKLE`, `DANCER`, `MASKS`,
  `LOOK`, `STAR`, `SHADES`, `BURST`, `POSE`, `WINGS`, `MONSTER`), khớp khóa của `SkinFeatureIcon`. Game có lúc đặt icon
  không khớp nghĩa của chữ (trang phục hợp tác); dữ liệu ghi đúng icon game hiện, không sửa theo nghĩa.
- `V119` nạp sẵn dòng của 327 trang phục Việt Nam: icon so với bộ đã vẽ, chữ đọc bằng OCR (Tesseract tiếng Việt, sửa
  theo từ điển âm tiết và tên trang phục), vài trang phục sửa tay. Chỉ nạp cho trang phục có thật và chưa có danh sách,
  nên chạy trên dữ liệu đã sửa tay không ghi đè.
- Admin: trang Trang phục của tướng có phần "Hiệu ứng trong game" dưới từng trang phục để sửa, thêm, xếp lại, xóa dòng.
  Wiki: khung xem trang phục hiện danh sách kèm icon đơn sắc dưới phần thông tin. Bản đầu không hiện gì khi trang phục
  chưa có dòng; từ 22/12/2026 thì xem mục bổ sung dưới đây.
- API: đọc công khai `GET /heroes/{heroId}/skin-features?region=`; Admin đọc, lưu, xóa từng trang phục và nhập hàng
  loạt tối đa 500 trang phục (`replace` mới thay danh sách đã có).

### Bổ sung 22/12/2026: trang phục không có mục hiệu ứng

Để trống thì không phân biệt được trang phục trong game không có mục hiệu ứng với trang phục chưa ai ghi. Chủ dự án
muốn thấy rõ hai trường hợp này.

- Danh sách **không có dòng nào** là một ghi nhận: đã xem trong game và trang phục không có mục hiệu ứng. Trang phục
  chưa ghi thì không có danh sách. Không thêm cột và không cần migration.
- Lưu và nhập hàng loạt nhận `lines` rỗng (0–16 dòng). Xóa danh sách đưa trang phục về trạng thái chưa ghi.
- Wiki hiện "Không có hiệu ứng" hoặc "Chưa ghi nhận" thay cho khoảng trống. Admin cũng hiện hai trạng thái này và có ô
  chọn "Trong game không có mục hiệu ứng" trong biểu mẫu sửa.

### Bổ sung 23/12/2026: trang phục gần như không có hiệu ứng

Vài trang phục bậc A có mục hiệu ứng trong game, nhưng mục đó chỉ có một dòng tạo hình. Chủ dự án quyết định Wiki ghi
các trang phục này là "Gần như không có hiệu ứng", vẫn liệt kê các dòng của game và không gắn video hiệu ứng.

- Thêm cột `almost_none` vào `hero.hero_skin_feature_list` (`V122`). Các dòng của game không đổi. Đánh dấu do người biên
  tập chọn, không tính từ mã bậc, vì mã bậc là nhãn tự do.
- Wiki và Admin hiện "Gần như không có hiệu ứng" phía trên các dòng; Admin có ô chọn trong biểu mẫu sửa.
- Lưu và nhập hàng loạt nhận `almostNone`; không gửi thì giữ như đã ghi, để một lượt chụp lại không xóa mất đánh dấu.
  Danh sách không có dòng nào không được đánh dấu.
- Quy ước: đánh dấu trang phục bậc A (kể cả A Hữu hạn) và thưởng hạng mà game chỉ ghi dòng tạo hình (`LOOK`). Trang
  phục cùng bậc có dòng hiệu ứng chiêu (`SKILL`) vẫn là có hiệu ứng. Lúc quyết định có 13 trang phục được đánh dấu.

### Bổ sung 25/12/2026: dòng do Wiki tự dịch

Trang phục không bán ở Việt Nam chỉ có bảng chi tiết trong game của thị trường khác, nên Wiki tự dịch các dòng đó. Tên
trang phục tự dịch đã có biểu tượng và lời nhắc có thể sai theo yêu cầu của chủ dự án; các dòng hiệu ứng làm theo cách đó.

- Thêm cột `translated_from` vào `hero.hero_skin_feature_line` (`V130`): chữ gốc của game mà dòng được dịch từ đó. Null
  nghĩa là dòng ghi đúng chữ của game. Ghi theo từng dòng để sau này đối chiếu và sửa được từng câu.
- Lưu và nhập hàng loạt nhận `translatedFrom` ở từng dòng. Một lần lưu thay cả danh sách, nên dòng gửi không kèm
  `translatedFrom` được hiểu là chữ của game.
- Wiki đặt một biểu tượng dịch cạnh tiêu đề "Hiệu ứng", bấm hoặc chỉ vào thì hiện lời nhắc có thể sai và các dòng gốc.
  Một biểu tượng cho cả danh sách là đủ, vì trong thực tế một trang phục hoặc dịch hết hoặc không dịch dòng nào.
- Admin ghi "Tự dịch, có thể sai" cạnh tiêu đề và có ô chữ gốc cho từng dòng trong biểu mẫu sửa.

### Bổ sung 02/01/2027: icon ACE

Trang phục Cloud Paradise của Violet có một dòng mang icon chưa gặp ở 327 trang phục đầu: chữ ACE vàng trong vòng quỹ
đạo. Thêm loại `ACE` (nhóm đặc biệt, màu vàng) vào enum, ràng buộc của cột `kind` (`V139`), `SkinFeatureIcon` và danh
sách chọn ở Admin. Migration không sửa dòng nào; dòng của Violet được chọn lại icon ở Admin.

## Hệ quả

- Có thể so trang phục có hiệu ứng với trang phục có video ngay trong dữ liệu.
- Chữ đọc bằng OCR nên có thể còn vài chữ sai; biên tập viên sửa ở Admin. 40 tướng sau Zip chưa được chụp nên chưa có
  dòng nào, cần một lượt chụp nữa rồi nhập qua `POST admin/skin-features/import`.
- Thêm migration `V118`, `V119`, mã lỗi `HERO_SKIN_FEATURES_NOT_FOUND`, `HERO_SKIN_FEATURES_CONFLICT`, aggregate
  `HERO_SKIN_FEATURES`.

## Kiểm chứng

- `SkinFeaturesTest`: lưu lần đầu (gọn chữ, dòng tiêu đề, audit), sai phiên bản, trang phục không có, dòng rỗng hoặc quá
  nhiều, nhập giữ hoặc thay, nhập không đổi, trùng trang phục, đọc công khai theo thứ tự và tướng chưa xuất bản.
- `V118` và `V119` chạy trên Postgres 16 với một trang phục cố ý bị thiếu: trang phục đó bị bỏ qua, các dòng còn lại
  đúng thứ tự.
- Admin `hero-skins-view.test.tsx`: hiện dòng kèm icon và lưu cả danh sách theo thứ tự game; ghi trang phục không có mục
  hiệu ứng; giữ và sửa chữ gốc của dòng tự dịch.
- Wiki `skin-feature-reading.test.ts`: phân biệt có dòng, gần như không có hiệu ứng, không có mục hiệu ứng và chưa ghi;
  nhận ra danh sách tự dịch.
