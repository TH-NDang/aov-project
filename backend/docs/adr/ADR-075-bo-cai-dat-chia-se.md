# ADR-075 — Bộ cài đặt chia sẻ bằng một mã

**Trạng thái:** Đề xuất  
**Ngày:** 2026-12-24

## Bối cảnh

Trang "Cài đặt game" của Wiki là phần trưng bày để đọc: không có ô chọn (chủ dự án, 13/12/2026). Ngày 24/12/2026 chủ dự án
muốn thêm một phần để gửi cả loạt cài đặt một lần và dán để xem bộ của người khác, giống các game có mã bố cục, mã độ
nhạy. Liên Quân hiện chưa có mã nào như vậy, nên đây là mã của Wiki. Chủ dự án nói thêm: sau này Wiki phải dùng được cho
nhiều khu vực.

Trước 13/12/2026 trang có một mã bộ cài đặt (`?setup=`, gỡ trong 04a8c58). Mã đó dựa vào số của từng cài đặt trong danh
mục cũ, không ghi khu vực, và những số ấy đã mất khi danh mục được làm lại.

## Quyết định

- **Một tab riêng "Bộ cài đặt"** (`/vi/cai-dat/bo-cai-dat`, `/en/settings/setup`), đứng tách ở cuối thanh tab. Các tab đọc
  vẫn là phần trưng bày; chỉ tab này có ô chọn. Người đọc chọn từng mục theo chủ đề; bấm lại ô đã chọn để bỏ. Bộ của họ
  nằm trong trình duyệt (`localStorage`, dưới dạng mã). "Xem và gửi" mở bộ đúng như người nhận thấy, với "Chép mã", "Chép
  dạng chữ" (dán vào chat, cuối có link) và tấm chia sẻ của Wiki (ADR-067). Ô "Dán mã hoặc link" đọc link có `?set=`, chữ
  đã chép, hoặc mã trần; dán vào là mở luôn. Bộ được gửi có "Lấy về để sửa" (có "Hoàn tác").
- **Mã:** `<khu vực><phiên bản>-<các lựa chọn>`, ví dụ `vn1-0750a1`. Khu vực là mã thị trường của Wiki viết thường (VN,
  TH, TW, ID…), là thị trường người đọc đang xem khi tạo bộ. Mỗi lựa chọn là ba ký tự hệ 36: hai cho số của cài đặt, một
  cho giá trị, xếp theo số. Giá trị là vị trí lựa chọn trong danh sách của game, 0/1 cho công tắc (Tắt/Bật), 0–10 cho
  thanh trượt không có nấc tên. Phiên bản 1 chứa số tới 1295 và giá trị tới 35.
- **Số của cài đặt là vĩnh viễn** (`settings-numbers.ts`): không đổi, không cấp lại. Cài đặt bị bỏ khỏi trang chuyển số
  sang `RETIRED_NUMBERS`; cài đặt mới lấy số kế tiếp. Một số chỉ một cài đặt ở game của mọi khu vực. Nhờ vậy mã đã gửi
  luôn đọc được như cũ. Test kiểm tra mỗi cài đặt có số riêng và không trùng số đã nghỉ.
- **Mã lạ không làm hỏng trang:** lựa chọn có số hoặc giá trị Wiki chưa biết bị bỏ qua và được đếm ("2 mục trong mã này
  chưa có trên Wiki").
- **Nhiều khu vực:** danh sách cài đặt hiện là của game Việt Nam, khu vực duy nhất đã đối chiếu (`MARKET_SETTINGS`). Bộ
  của khu vực khác vẫn đọc bằng danh sách đó. Khi một khu vực được đối chiếu, nó có danh sách riêng, và mục mà game ở đó
  không có được ghi "Không có ở khu vực bạn chọn". Khu vực chưa đối chiếu thì Wiki không nói gì, vì thiếu dữ liệu không
  phải bằng chứng (như ADR-072). Nếu game của một khu vực có mã riêng, bộ đọc mã đó thêm vào cùng chỗ đọc chữ dán.

## Đánh đổi

- Game đổi thứ tự lựa chọn của một cài đặt (chèn lựa chọn mới vào giữa) thì mã cũ đọc sai giá trị. Khi đó cần phiên bản 2
  chuyển các giá trị cũ sang vị trí mới.
- Thanh trượt chỉ có 11 nấc, gần đúng với thanh trượt của game.
- Link `?set=` xem trước trong ứng dụng chat bằng phần đầu chung của tab, chưa có ảnh vẽ riêng cho từng bộ.
- Bộ chỉ nằm trong một trình duyệt; tài khoản Wiki chưa lưu bộ.
