# ADR-083 — Trang bị bị bỏ trước bản đầu tiên của Wiki

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-25

## Bối cảnh

ADR-065 ghi mục bị loại bằng một thay đổi `REMOVED` gắn với bản cập nhật đã loại nó. Bản cũ nhất Wiki có là 19/01/2021,
nên những trang bị bị bỏ trước đó (Khiên Asterion và Huyết giáp năm 2018, Thương trừ tà năm 2017, dòng phong thạch và
hải thạch khoảng năm 2020) không có bản nào để gắn. Tạo một bản giả cho chúng là ghi sai lịch sử, còn xuất bản dữ liệu
nền không kèm thay đổi thì mục lại hiện như đang có trong game.

Phụ trợ cũ đã có lối riêng cho việc này (`legacy`, `availability=REMOVED`, bản trống, `GET /spells/archived`), nhưng lối
đó để dấu "đã bỏ" trong nội dung và không giữ nguồn.

## Quyết định

- Thay đổi `REMOVED` của **trang bị** được phép không có bản. Nó vẫn là một thay đổi đã ghi: có câu tóm tắt, có nguồn,
  không sửa được sau khi ghi. V129 bỏ `NOT NULL` ở `item.item_patch_change_set.patch_variant_id`, và chỉ cho trống khi
  `kinds` đúng là `["REMOVED"]`, mỗi trang bị một lần trong một ruleset.
- Không có bản nghĩa là **trước mọi bản Wiki biết** (thứ tự 0, như dữ liệu nền chưa rõ bản). Vì vậy chỉ nhận dữ liệu nền
  đã xuất bản của trang bị chưa có revision nào gắn bản; trang bị đã có mặt ở một bản thì phải ghi bản loại nó.
- Mọi danh sách hiện hành, chi tiết, tham chiếu và danh sách theo bản trong Admin bỏ qua trang bị này. Nếu sau này game
  thêm lại, một thay đổi `ADDED` có bản đưa nó về như ADR-065.
- Đọc bằng `GET /items/archived?region&locale&page&size`, trả `PageSlice` của `{entry, removalSummary}`, trong đó
  `removalSummary` là câu tóm tắt theo ngôn ngữ người đọc (ví dụ "Bị loại khỏi game năm 2018."). `/items/removed` giữ
  nguyên, luôn có bản. Nhật ký thay đổi theo bản không liệt kê việc bỏ không có bản.
- Wiki gộp hai danh sách vào nhóm "Trang bị cũ", tìm kiếm và trang riêng. Mục có bản ghi "Bị loại ở bản …", mục không có
  bản ghi câu tóm tắt.

## Hệ quả

- community-service không đổi: ván không gắn bản vẫn chỉ thêm các mục trong `/items/removed`. Muốn nhập ván trước 2021
  có những món này thì đọc thêm `/items/archived` và cần một dấu "đã bỏ" không dựa vào mã bản.
- Admin chưa có nút ghi việc bỏ không có bản; ghi qua API `POST /admin/items/{id}/changes` với `patchVariantId` trống.
- Phù hiệu, ngọc và phụ trợ giữ quy tắc cũ. Khi cần, chúng dùng lại `CatalogChanges.undatedRemoval`.

## Bổ sung 27/12/2026 — câu tóm tắt ở mọi ngôn ngữ

Câu tóm tắt của 14 lần bỏ không có bản và 11 lần bỏ có bản (ADR-065) được ghi trước khi Wiki có tiếng Trung (Đài Loan),
Thái và Indonesia (ADR-084), nên người đọc ba ngôn ngữ này gặp câu tiếng Anh. V133 thêm ba bản dịch vào các câu đã ghi,
không đổi chữ nào đã có. Đây là lần duy nhất chốt "không sửa được" được mở; việc bỏ ghi từ nay cần đủ năm ngôn ngữ ngay
lúc ghi.
