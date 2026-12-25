# Trang Link chính thức

`/official-links` (`/vi/link-chinh-thuc`, `/en/official-links`) liệt kê các trang chính thức của game ở Việt Nam, Thái Lan,
Đài Loan và Indonesia, xếp theo việc người đọc cần làm. Trang là một mục của Wiki, nhóm Tham khảo, dấu con dấu sáp
`wax-seal` (chủ dự án, 24/12/2026; trước đó chỉ mở từ chân trang): có ở sidebar, mục lục của điện thoại, trang chủ và ô tìm
kiếm (gõ "giftcode", "nạp quân huy", "fanpage"… cũng ra). Chân trang không nhắc lại mục lục nên không còn link này.

## Danh sách link

- Danh sách nằm trong `src/lib/official-links.ts`, theo khu vực rồi theo nhu cầu. Không có bảng trong database và không
  có trang Admin: danh sách đổi vài lần một năm, và mỗi lần đổi cần người kiểm tra.
- **Chỉ thêm trang mà chính Garena dẫn tới**: có liên kết từ trang chủ game của khu vực, từ kênh mạng xã hội chính thức,
  hoặc từ trang hỗ trợ của Garena. Kết quả tìm kiếm và bài của báo không đủ. Mở trang bằng trình duyệt rồi mới ghi ngày.
- Mạng xã hội liệt kê **mọi tài khoản đang dùng**, cả tài khoản riêng cho giải đấu hoặc cộng đồng (chủ dự án, 24/12/2026);
  tên ghi rõ loại ("YouTube giải đấu"). Tài khoản mà trang của Garena không dẫn tới thì phải có dấu xác minh của mạng xã
  hội và mang tên game: ba tài khoản TikTok của Thái Lan, Đài Loan và Indonesia thuộc loại này. Threads đi theo Instagram
  cùng tên. Ở Việt Nam, **Cao Thủ Liên Quân** là kênh tin giải đấu chính thức: trang Facebook do Garena quản lý, và
  các bài giải đấu trên trang chủ dẫn tới Facebook, hai tài khoản TikTok và Threads của kênh. Tài khoản giải đấu có thể
  nằm thêm trong mục Giải đấu; lượt kiểm tra chỉ mở mỗi địa chỉ một lần.
- Chỉ Việt Nam có hai kênh YouTube, mô tả video của kênh giải đấu nói rõ như vậy. Thái Lan và Đài Loan
  phát giải ngay trên kênh của game, Indonesia cũng chỉ có một kênh (tìm trên YouTube ngày 24/12/2026: không có kênh
  Garena nào khác có dấu xác minh).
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

Những trang đã xem và không đưa vào (23 và 24/12/2026):

| Trang | Lý do |
|---|---|
| `www.termgame.com` | Chứng chỉ không khớp tên miền; `termgame.com` thì đúng |
| `covqualifier.aov.garena.co.id` | Trang chủ Indonesia có dẫn tới, nhưng chứng chỉ không hợp lệ |
| `skin.lienquan.garena.vn`, `esports.moba.garena.tw` | Nội dung đã dừng từ 2024 và 2021 |
| `redeem.rov.in.th` | Trang nhập mã của Thái Lan, Instagram chính thức dẫn tới; chỉ mở theo sự kiện, đang báo hết hạn |
| Trang nhập giftcode của Indonesia | Không tìm thấy trang chính thức nào |
| Discord "Garena Liên Quân Mobile" (`discord.gg/lqm`) | Tự ghi là chính thức nhưng không có dấu xác minh, chưa thấy trang nào của Garena dẫn tới |
| Instagram `caothulienquan.official` | Tài khoản đang để riêng tư |
| Discord "RoV MVP Club" | Link mời trên trang của Garena Thái Lan không còn dùng được |
| `facebook.com/garena.aov` | Trang chủ Indonesia có dẫn tới, nhưng là trang của Malaysia và Singapore |

## Trên trang

- Đầu trang là bộ chọn khu vực, mỗi khu vực có địa chỉ riêng (`/official-links/th`). Không có khu vực trong địa chỉ thì
  dùng thị trường người đọc đang xem, rồi tới Việt Nam. Địa chỉ chuẩn cho máy tìm kiếm luôn là trang không có khu vực.
- Tên miền gốc được viết sáng, phần còn lại mờ (`site-address.ts`), như thanh địa chỉ của trình duyệt, vì đó là chỗ phân
  biệt trang thật với trang giả. Với mạng xã hội thì tên tài khoản được viết sáng.
- Máy tính: bốn ô việc chính xếp hai cột, mỗi trang là một thanh ghi tên và đủ tên miền, không bao giờ cắt bớt tên miền; hai
  cửa hàng ứng dụng đứng cạnh nhau khi ô đủ rộng. Dưới đó là tài khoản mạng xã hội ba cột (hai cột khi cửa sổ hẹp), rồi ba danh sách để đọc. Điện
  thoại: header ghi tên trang, dòng nhắc kèm nút chia sẻ, hai nút cửa hàng, các việc còn lại là một nhóm dòng bấm được, mạng
  xã hội là hàng nút biểu tượng.
- Ghi chú "Tải từ Việt Nam" nằm ngay dưới các việc chính (điện thoại: ngay dưới hai nút cửa hàng), viền nét đứt và không
  có nền để không lẫn với trang chính thức. Khu vực Việt Nam không có ghi chú này.
- Ngày cạnh dấu ✓ là ngày gần nhất trang đó còn mở được; ô có nhiều link ghi ngày cũ nhất trong nhóm.

## Kiểm tra mỗi ngày

- `infra/scripts/scheduled.sh pages` chạy `scripts/official-links-check.mts` một lần mỗi ngày, sau lượt prerender. Script mở
  từng link và ghi `official-links-status.json` vào thư mục site; trang đọc file đó để đổi ngày và báo link hỏng. Chưa có
  file (máy dev, trước lượt đầu tiên) thì trang dùng ngày ghi trong danh sách.
- Link bị coi là hỏng ngay khi: tên miền mất, chứng chỉ sai hoặc hết hạn, trả 404/410, hoặc dẫn sang tên miền không phải
  của Garena. Máy chủ không trả lời hoặc trả 5xx thì sau ba ngày liền mới coi là hỏng.
- Máy chủ từ chối chương trình (403, 429…) không nói gì về trang, nên ngày cũ được giữ nguyên. Trong 57 link của
  lượt 24/12/2026 đã qua hai lần kiểm tra thì chỉ có Instagram làm vậy: ngày của các tài khoản Instagram là ngày có người
  mở bằng trình duyệt, sửa trong danh sách.
- Ngày ở đầu mục Mạng xã hội là lượt kiểm tra mới nhất; tài khoản không mở được trong lượt đó ghi ngày riêng trên ô.
- Link hỏng không còn bấm được, vì tên miền có thể đã thuộc về người khác; trang ghi "Không mở được từ …". Chủ dự án nhận
  email khi danh sách link hỏng thay đổi và khi tất cả mở lại được (`infra/README.md`, Cảnh báo qua email).
- Không link nào mở được trong một lượt thì lỗi ở mạng của máy chủ: không ghi gì, lượt sau thử lại.
- Xem thử kết quả mà không ghi file: `node --experimental-strip-types scripts/official-links-check.mts`.
