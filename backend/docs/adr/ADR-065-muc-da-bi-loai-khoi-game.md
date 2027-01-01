# ADR-065 — Mục đã bị loại khỏi game

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-21

## Bối cảnh

Trang bị, phù hiệu, ngọc và phụ trợ có thể bị game loại bỏ. Kho ghi việc này bằng một thay đổi `REMOVED` gắn với bản
cập nhật đã loại mục (ví dụ phù hiệu Cả lợi và hại bị loại ở bản 06/07/2021, thay bằng Luyện kim). Từ bản đó trở đi,
danh sách công khai không còn mục ấy, đúng như game.

Nhưng ba chỗ vẫn cần đọc lại mục đã bị loại:

- Trang riêng của mục trên Wiki báo "Không tìm thấy mục này", dù kho đã xuất bản nó.
- Trang bản cập nhật liệt kê mục ở phần "Bị gỡ" nhưng không có ảnh, vì kho của bản đó không còn mục.
- Ván đấu cũ không gắn bản cập nhật (Wiki chỉ có mùa từ S3 2024, nên ván năm 2021 không chọn được bản) được kiểm tra
  theo danh sách hôm nay. Phù hiệu Cả lợi và hại mà video cho thấy trong ASL Spring 2021 bị từ chối khi xuất bản
  (`unavailableInPatch`).

Phụ trợ cũ không có bản (legacy, `REMOVED`, patch null) đã có đường đọc riêng `GET /spells/archived`; mục bị loại bằng
thay đổi đã ghi thì chưa có.

## Quyết định

- Mỗi kho có thêm `GET /{items|enchantments|arcana|spells}/removed?region&locale&page&size`. Kho đọc ở bản hiện hành
  của thị trường, lấy các mục có thay đổi `ADDED`/`REMOVED` cuối cùng (tới bản đó) là `REMOVED`, và trả mỗi mục như
  người đọc thấy ở bản đã loại nó: `PageSlice` của `{entry, removedInPatchVariantId, removedInPatchCode}`, sắp theo
  `code`. Mục được thêm lại sau đó không còn trong danh sách này. Không nhận mùa hay bản, vì danh sách của một bản cũ
  đã có những gì game có lúc ấy.
- Danh sách và chi tiết hiện hành giữ nguyên quy tắc: không trả mục đã bị loại. `/spells/archived` giữ nguyên.
- Wiki: mục đã bị loại có trang riêng, ghi "Đã bị loại khỏi game ở bản …" và dẫn tới trang bản cập nhật đó. Trong kho,
  chúng nằm trong nhóm gập dưới danh sách hôm nay ("Trang bị cũ", "Phù hiệu cũ", "Ngọc cũ"); phụ trợ đã bị loại vào
  nhóm "Phụ trợ cũ" có sẵn. Trang bản cập nhật lấy ảnh từ danh sách này. Tìm kiếm tìm được chúng, đánh dấu "Đã gỡ".
- community-service: ván **không gắn bản** đọc danh sách hôm nay rồi thêm các mục đã bị loại mà danh sách chưa có, mỗi
  mục mang `removedInPatch`. Nhờ vậy ván cũ chọn và xuất bản được mục video cho thấy. Ván có bản giữ đúng danh sách của
  bản ấy. Snapshot của ván đã xuất bản giữ `removedInPatch` cùng các tham chiếu khác.
- Mục đã bị loại không dùng để nhận diện ảnh và không được gợi ý build, vì một ván hôm nay không thể có chúng.
- Admin: trong ô chọn phù hiệu, trang bị, ngọc và phụ trợ, mục đã bị loại có dòng "Đã bị loại" dưới tên; di chuột
  vào thấy bản đã loại nó.

## Hệ quả

- Ghi một mục bị loại chỉ cần thay đổi `REMOVED` có nguồn như hiện nay; Wiki và Admin tự đọc lại mục ấy.
- Ván không gắn bản có thể chọn nhầm mục đã bị loại cho một ván gần đây. Nhãn "Đã bị loại" trong Admin nhắc người ghi;
  cách chắc chắn vẫn là gắn bản cho ván khi Wiki có mùa của nó.
- Trang của mục đã bị loại chưa được dựng sẵn cho máy tìm kiếm (prerender); người đọc vẫn mở được qua `200.html`.

## Bổ sung 28/12/2026 — hai phụ trợ mùa của đầu năm 2026

Lá chắn sinh mệnh và Tụ bảo bồn đi cùng cơ chế mùa "Linh bảo xuất kích". Kho có Lá chắn sinh mệnh như một hồ sơ lưu trữ và Tụ
bảo bồn như một bản nháp, đều không gắn bản, nên ván đấu năm 2026 có hai phụ trợ này trên video không ghi được.

- V135 thêm cho mỗi phụ trợ một dữ liệu nền gắn bản 2026-01-07, thay đổi `ADDED` ở bản đó và `REMOVED` ở bản 2026-06-26.
  Tại Việt Nam hai bản này mở ngày 21/01/2026 và 08/07/2026.
- Ngày thêm đọc từ bài cập nhật 21/01/2026, có tên và số liệu của cả hai. Ngày bỏ là **suy ra**: bài cập nhật 08/04/2026 còn
  nhắc cả hai, bài cập nhật 08/07/2026 không còn nhắc nữa, và lần cuối thấy trong ván giải là ngày 03/07/2026. Bài 08/07/2026
  không có câu nào nói thẳng là đã bỏ.
- Tên tiếng Anh lấy từ bài cập nhật của Indonesia (Life Shield, Gathering Treasures), tên tiếng Trung từ bài của Đài Loan
  (源寶金鐘罩, 源寶招財). Chưa tìm được bài của Thái Lan có hai tên này, nên người đọc tiếng Thái và Indonesia thấy tên tiếng
  Anh.
- `/spells/archived` không còn trả phụ trợ đã có một revision đã xuất bản gắn bản. Nếu không, Lá chắn sinh mệnh sẽ hiện hai
  lần trong nhóm "Phụ trợ cũ".

## Bổ sung 29/12/2026 — phụ trợ mùa của nửa cuối năm 2025

Viện binh liên hiệp là cơ chế của mùa mở ngày 09/07/2025. Kho chỉ có nó như một hồ sơ lưu trữ không gắn bản, nên 32 chỗ
trong các ván giải từ tháng 8 đến tháng 12/2025 có phụ trợ này trên video không ghi được.

- V136 thêm ba snapshot theo ba bài cập nhật chính thức: 09/07/2025 (thêm vào, hồi chiêu 90 giây, máy bay 3200 máu),
  31/07/2025 (hồi chiêu 60 giây, 3600 máu, công vật lý 100, lá chắn 120 + 4%) và 18/12/2025 (3250 máu).
- Ngày bỏ là bản 2026-01-07, mở tại Việt Nam ngày 21/01/2026. Nguồn là bài báo của Sforum ngày 14/01/2026: phụ trợ này bị
  xóa ở mùa S1 2026 và được thay bằng Tụ bảo bồn và Lá chắn sinh mệnh. Bài cập nhật chính thức ngày 21/01/2026 không nhắc
  tới nó.
- Tên và mô tả năm ngôn ngữ lấy nguyên từ hồ sơ lưu trữ đang hiện trên Wiki, chỉ thay số liệu theo từng bản. Chỉ số công
  vật lý 60 trong hồ sơ cũ chưa theo bài 31/07/2025.

## Bổ sung 02/01/2027 — phụ trợ Cấm trụ của năm 2021

Cấm trụ (vô hiệu hóa một công trình trong 5 giây) chỉ có trong kho như một hồ sơ lưu trữ không gắn bản, nên ván giải năm
2021 có phụ trợ này trên video không xuất bản được (`unavailableInPatch`).

- V138 thêm một dữ liệu nền gắn bản 2021-01-19, bản đầu tiên Wiki có, như các phụ trợ khác của thời đó, và thay đổi
  `REMOVED` ở bản 2022-01-24.
- Nguồn của ngày bỏ là bài cập nhật beta 35 của Garena Thái Lan: bỏ phụ trợ này và thêm một phụ trợ giảm 20% sát thương,
  tức Suy nhược. Trong các ván giải đã đọc từ video, Cấm trụ thấy lần cuối ngày 29/12/2021 và Suy nhược thấy lần đầu ngày
  11/02/2022.
- Tên và mô tả năm ngôn ngữ giữ nguyên từ hồ sơ lưu trữ. Chưa có nguồn nào kiểm lại hồi chiêu 60 giây của riêng năm 2021.
