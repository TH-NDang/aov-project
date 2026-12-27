# ADR-094 — Ghi chú cập nhật ở nhiều ngôn ngữ

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-27

## Bối cảnh

ADR-084 mở Wiki bằng tiếng Trung, tiếng Thái và tiếng Indonesia. Tướng, chiêu, trang bị và chế độ chơi đã có chữ của ba ngôn
ngữ đó, còn trang ghi chú cập nhật thì gần như chỉ có tiếng Việt, kể cả ở trang tiếng Anh. Ngày 27/12/2026 có 1.026 change
set của tướng: 964 câu tóm tắt, 350 lý do chỉnh sửa và mọi dòng thay đổi chỉ có tiếng Việt. Chủ dự án yêu cầu dịch nốt.

Tóm tắt và lý do lưu theo locale nên nhận thêm ngôn ngữ được. Dòng thay đổi thì không: `description`, `mechanicKey`, và giá trị
viết bằng chữ ("30%, kéo dài 2 giây") chỉ có một chỗ chứa. Các dòng đó còn được máy đọc bằng tiếng Việt: Wiki dựa vào chữ
của dòng để biết chiêu có đổi cách hoạt động không (video cũ còn đúng không), dựa vào `mechanicKey` để xếp dòng vào chiêu, và
bộ đọc công thức nhận tên chỉ số tiếng Việt.

## Quyết định

1. **Bản dịch gắn với câu tiếng Việt, không gắn với chỗ đứng**, như ADR-086. Bảng `hero.hero_change_text` giữ
   (ngôn ngữ, câu tiếng Việt) → chữ. Một câu dùng ở nhiều change set chỉ dịch một lần; câu bị sửa thì bản dịch cũ hết khớp và
   người đọc thấy lại tiếng Việt, không bao giờ thấy bản dịch của câu khác.
2. **Change set đã ghi không bị đụng tới.** Dịch không phải ghi lại 964 change set, không cần mở khóa lịch sử.
3. **Một bảng cho cả tóm tắt, lý do, tên cơ chế, câu của dòng và giá trị viết bằng chữ.** Tóm tắt và lý do ghi riêng cho một
   locale vẫn được ưu tiên; bảng này chỉ thay cho chữ tiếng Việt.
4. **API công khai thay tóm tắt và lý do tại chỗ, còn dòng thay đổi thì kèm thêm `translation`.** Chữ gốc của dòng giữ nguyên
   để máy đọc; Wiki hiện `translation` khi có. Thứ tự ngôn ngữ như mọi danh mục: locale yêu cầu, tiếng Anh, tiếng Việt.
   Người đọc tiếng Việt nhận đúng câu trả lời như trước, không tốn thêm truy vấn.
5. **Admin đọc chữ đã ghi**, không đọc bản dịch: chữ đọc ở đó được gửi lại khi sửa change set.
6. **Giá trị Wiki tự đọc được thì không cần dịch.** "3% máu tối đa" hay "150 + 50/cấp chiêu" đã được viết lại theo ngôn ngữ của
   người đọc từ công thức; chỉ giá trị bộ đọc không hiểu mới cần chữ riêng.
7. **Lời giới thiệu của bản cập nhật** đi cùng tên: `PUT admin/patches/{id}/title` nhận thêm `summary`.

### Bổ sung ngày 2026-12-27: tên trong bản cập nhật cũ

Trang bản cập nhật đọc tướng ở đúng patch đó. Revision cũ được ghi trước khi có bản dịch, nên trên trang không phải tiếng Việt
còn 238 tên chiêu hiện tiếng Việt, và ở trang tiếng Trung 299 lượt tên tướng hiện tên tiếng Anh hoặc tiếng Việt. Cả 400 tên
chiêu thiếu bản dịch đều trùng từng chữ với tên hiện nay.

- Khi đọc ở mốc lịch sử, revision mới nhất mà thị trường đã tới cho revision cũ mượn bản dịch, theo quy tắc 1: chữ tiếng Việt
  phải y hệt. Mô tả đã đổi thì chỉ mượn tên, không bao giờ mượn mô tả mang số của bản khác.
- Không ghi thêm revision nào. Dịch thêm một ngôn ngữ cho revision hiện hành là mọi bản cũ có theo.
- Không áp dụng cho trang phục và đặc điểm; người đọc tiếng Việt không tốn thêm truy vấn.

## Phương án đã cân nhắc

- **Thêm cột ngôn ngữ vào từng bảng dòng thay đổi** (`mechanic_change_translation`, `other_change_translation`…). Bốn bảng mới,
  và mỗi lần biên tập viên sửa change set thì mọi dòng được ghi lại với id mới, kéo theo mọi bản dịch.
- **Lưu bản dịch bằng `PUT admin/hero-changes/{id}`.** Phải gửi lại nguyên mọi dòng của 964 change set chỉ để thêm chữ, và vẫn
  không có chỗ cho chữ của dòng.
- **Thay hẳn chữ của dòng ở API công khai.** Gọn hơn, nhưng Wiki sẽ xếp sai chiêu và đoán sai video nào còn đúng ở trang không
  phải tiếng Việt.

## Đánh đổi

- Hai câu tiếng Việt giống hệt nhau luôn có chung bản dịch.
- Sửa một dấu phẩy cũng làm mất bản dịch của câu đó. Người ghi change set phải gửi bản dịch của câu mới.
- Trang Dịch của Admin (ADR-048) chưa đếm ghi chú cập nhật; dòng còn thiếu nhận ra bằng cách đọc API công khai ở ngôn ngữ đó và
  tìm dòng không có `translation`.
- Bản dịch của câu không còn trong lịch sử vẫn nằm trong bảng cho tới khi có người xóa. Nó không hiện ở đâu.

## Kiểm chứng

- Backend: `HeroChangeTextsTest` (thay chữ, thứ tự ngôn ngữ, ghi, thay, xóa, từ chối), `DomainCoreIntegrationTest` (ghi rồi đọc ở
  trang bản cập nhật và lịch sử tướng, Admin vẫn đọc chữ đã ghi).
- Wiki: `change-words.test.ts` (dòng hiện chữ của người đọc, chữ gốc vẫn xếp chiêu và nhận ra chiêu đổi cách hoạt động).
- Bổ sung 2026-12-27: `LaterTranslationsTest` (mượn trọn, chỉ mượn tên, không mượn khi tên đã đổi), `HeroQueriesTest` (đọc một patch
  cũ bằng tiếng Trung và tiếng Việt).
