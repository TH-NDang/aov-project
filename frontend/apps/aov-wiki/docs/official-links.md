# Trang Link chính thức

`/official-links` (`/vi/link-chinh-thuc`, `/en/official-links`) liệt kê các trang chính thức của game ở Việt Nam, Thái Lan,
Đài Loan và Indonesia, xếp theo việc người đọc cần làm. Trang chỉ mở từ chân trang, không có trong mục lục (chủ dự án,
23/12/2026).

## Danh sách link

- Danh sách nằm trong `src/lib/official-links.ts`, theo khu vực rồi theo nhu cầu. Không có bảng trong database và không
  có trang Admin: danh sách đổi vài lần một năm, và mỗi lần đổi cần người kiểm tra.
- **Chỉ thêm trang mà chính Garena dẫn tới**: có liên kết từ trang chủ game của khu vực, từ kênh mạng xã hội chính thức,
  hoặc từ trang hỗ trợ của Garena. Kết quả tìm kiếm và bài của báo không đủ. Mở trang bằng trình duyệt rồi mới ghi ngày.
- Khu vực thiếu trang cho một việc chính (tải, nạp, nhập giftcode, hỗ trợ) thì ô đó ghi "Chưa tìm thấy trang chính thức",
  không đặt link thay thế. Các mục khác không có link thì không hiện.
- Chỉ tìm thấy một máy chủ thử nghiệm, do Garena Việt Nam mở (`mctn.lienquan.garena.vn`). Trang thử nghiệm của Đài Loan
  dẫn người chơi tới đó, và Thái Lan đăng ghi chú thử nghiệm trong mục Patch Note. Nên khu vực nào cũng có mục Máy chủ
  thử nghiệm (chủ dự án, 23/12/2026); ở Thái Lan và Indonesia, link ghi rõ đó là máy chủ của Việt Nam.
- **QooApp là ngoại lệ duy nhất** (chủ dự án, 23/12/2026): máy Android ở Việt Nam tải bản Thái Lan, Đài Loan, Indonesia qua
  kho này. QooApp không phải của Garena, nên ba link nằm riêng trong `OUTSIDE_STORE`, không trộn vào `OFFICIAL_LINKS`, và
  trang nói rõ đó là kho bên thứ ba. Mỗi số trong link đã được so với mã gói của game (`com.garena.game.kgth`, `kgtw`,
  `kgid`). Không có bản QooApp cho iPhone.
- Lưu ý VPN chỉ có ở Đài Loan: từ mạng Việt Nam, game dừng ở 89% khi tải, bật VPN thì vào được sảnh (thử trên điện thoại
  ngày 23/12/2026). Vào sảnh rồi tắt được VPN là kinh nghiệm của chủ dự án. Thái Lan và Indonesia chưa thử nên trang không
  nói gì.
- Thêm một link: thêm dòng `link(url, tên tiếng Việt, tên tiếng Anh, ngày mở)`; ngày mặc định là ngày của cả danh sách.

Những trang đã xem và không đưa vào (23/12/2026):

| Trang | Lý do |
|---|---|
| `www.termgame.com` | Chứng chỉ không khớp tên miền; `termgame.com` thì đúng |
| `covqualifier.aov.garena.co.id` | Trang chủ Indonesia có dẫn tới, nhưng chứng chỉ không hợp lệ |
| `skin.lienquan.garena.vn`, `esports.moba.garena.tw` | Nội dung đã dừng từ 2024 và 2021 |
| Trang nhập giftcode của Thái Lan, Indonesia | Không tìm thấy trang chính thức nào |

## Trên trang

- Đầu trang là bộ chọn khu vực, mỗi khu vực có địa chỉ riêng (`/official-links/th`). Không có khu vực trong địa chỉ thì
  dùng thị trường người đọc đang xem, rồi tới Việt Nam. Địa chỉ chuẩn cho máy tìm kiếm luôn là trang không có khu vực.
- Tên miền gốc được viết sáng, phần còn lại mờ (`site-address.ts`), như thanh địa chỉ của trình duyệt, vì đó là chỗ phân
  biệt trang thật với trang giả. Với mạng xã hội thì tên tài khoản được viết sáng.
- Máy tính: bốn ô việc chính, một hàng tài khoản mạng xã hội, rồi ba danh sách để đọc. Điện thoại: hai nút cửa hàng, các
  việc còn lại là một nhóm dòng bấm được, mạng xã hội là hàng nút biểu tượng.
- Ghi chú "Tải từ Việt Nam" nằm ngay dưới các việc chính (điện thoại: ngay dưới hai nút cửa hàng), viền nét đứt và không
  có nền để không lẫn với trang chính thức. Khu vực Việt Nam không có ghi chú này.
- Ngày cạnh dấu ✓ là ngày gần nhất trang đó còn mở được; ô có nhiều link ghi ngày cũ nhất trong nhóm.

## Kiểm tra mỗi ngày

- `infra/scripts/scheduled.sh pages` chạy `scripts/official-links-check.mts` một lần mỗi ngày, sau lượt prerender. Script mở
  từng link và ghi `official-links-status.json` vào thư mục site; trang đọc file đó để đổi ngày và báo link hỏng. Chưa có
  file (máy dev, trước lượt đầu tiên) thì trang dùng ngày ghi trong danh sách.
- Link bị coi là hỏng ngay khi: tên miền mất, chứng chỉ sai hoặc hết hạn, trả 404/410, hoặc dẫn sang tên miền không phải
  của Garena. Máy chủ không trả lời hoặc trả 5xx thì sau ba ngày liền mới coi là hỏng.
- Máy chủ từ chối chương trình (403, 429…) không nói gì về trang, nên ngày cũ được giữ nguyên.
- Link hỏng không còn bấm được, vì tên miền có thể đã thuộc về người khác; trang ghi "Không mở được từ …". Chủ dự án nhận
  email khi danh sách link hỏng thay đổi và khi tất cả mở lại được (`infra/README.md`, Cảnh báo qua email).
- Không link nào mở được trong một lượt thì lỗi ở mạng của máy chủ: không ghi gì, lượt sau thử lại.
- Xem thử kết quả mà không ghi file: `node --experimental-strip-types scripts/official-links-check.mts`.
