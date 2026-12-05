# ADR-050 — Khung logo theo màu đội

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-05

## Bối cảnh

Chủ dự án gửi (05/12/2026) ảnh lịch thi đấu AIC 2026 của ban tổ chức và muốn logo đội trên site được dựng theo cách đó,
không cần giống hệt. Trong ảnh, mỗi đội đứng trên một khung mang màu chính của logo: logo không nền được vẽ một màu
(trắng trên nền đậm, đen trên nền sáng), hoặc phần cùng màu với nền bị khoét đi để phần còn lại nổi lên; khung có mũi
nhọn chỉ về đội đối diện. Nhờ vậy hai đội đọc được ngay ở cỡ nhỏ và trên mọi nền.

Site chỉ giữ ảnh logo (`logoUrl`, `logoDarkUrl`), không có màu đội. Ảnh nằm trên `img.athahub.com` (R2 qua Cloudflare),
không trả header CORS, nên trình duyệt không đọc được điểm ảnh để tự lấy màu. Ảnh lại là ảnh không nền, nên CSS có thể
vẽ chúng một màu hay khoét một màu mà không cần ảnh mới.

## Quyết định

- **Màu đội nằm trong hồ sơ đội**, hai trường không bắt buộc, không cần migration (nội dung là JSON):
  `brandColor` dạng `#rrggbb` (chữ thường) và `brandLogo` là cách vẽ logo trên khung: `SOLID` (một màu), `CUTOUT` (khoét
  màu nền) hay `ORIGINAL` (giữ màu gốc). `brandLogo` cần có `brandColor`. Công bố hồ sơ đội từ danh mục giữ hai trường
  đã có. Snapshot của giải chép hồ sơ đội, nên Stream thấy màu sau khi giải được công bố lại.
- **Máy chủ đọc màu từ logo** khi Admin hỏi: `POST /admin/team-colors` {logoUrl?, logoDarkUrl?} (quyền
  `tournament:write`) trả các màu tìm thấy kèm tỷ lệ và một gợi ý {color, logo}. `community-service` tải ảnh chỉ từ máy
  chủ ảnh của site (`community.team-colors.image-hosts`, mặc định `img.athahub.com`), không theo chuyển hướng, tối đa
  8 MB, rồi thu nhỏ còn 128 điểm ảnh mỗi cạnh. Không lưu gì: Admin giữ kết quả trong phiên.
- **Cách gợi ý, không AI:** điểm ảnh có màu xếp theo sắc độ, nhóm đông nhất là màu đội; màu quá tối hay quá nhạt được
  kéo về cho khung vẫn đọc ra là màu. Logo không có màu (đen trắng) nhận nền trung tính của độ sáng ngược lại và giữ màu
  gốc. Logo phủ kín khung của nó, phần lớn cùng màu đội và có nét của độ sáng ngược lại thì khoét nền (huy hiệu vuông).
  Logo phủ kín mà phần lớn là màu khác (linh vật tối trong viền màu) thì giữ màu gốc, vì một màu sẽ thành một vệt. Còn
  lại vẽ một màu. Mực đen khi độ sáng tương đối (WCAG) của nền trên 0,36, trắng khi thấp hơn; Java và TypeScript dùng cùng
  ngưỡng.
- **Vẽ bằng CSS trong `@aov/ui`** (`TeamPlate`, `plateLook`): khung là `clip-path` (mũi nhọn về đối thủ, hoặc ô cắt hai góc
  khi đứng một mình), nền chuyển màu từ màu đội, viền pha màu đội với màu chữ nên hợp cả giao diện sáng và tối. `SOLID` là
  `filter: brightness(0)` (+ `invert(1)` cho mực trắng); `CUTOUT` là bộ lọc SVG `feColorMatrix` đặt độ trong theo khoảng
  cách của điểm ảnh từ màu nền tới màu mực rồi tô màu mực; `ORIGINAL` chọn bản logo hợp độ sáng của khung. Ảnh lỗi thì
  sang bản còn lại, hết ảnh thì hiện chữ viết tắt.
- **Stream** dùng khung ở lịch thi đấu (theo vòng và theo ngày), "Hôm nay" của trang tổng quan và đầu trang trận. Đội chưa
  có màu hiện logo như cũ, nên giải cũ không đổi gì cho tới khi có người đặt màu.
- **Admin:** bảng sửa đội có ô "Màu đội": hai khung đối nhau như Stream vẽ, nút "Gợi ý" đặt cả màu và cách vẽ, các màu
  đọc được, ô chọn màu, ô mã màu, ba cách vẽ và "Bỏ màu".

## Không chọn

- Đọc màu trong trình duyệt: cần CORS trên R2 hoặc proxy ảnh qua site, cho mọi người xem chứ không chỉ biên tập viên.
- Tính màu lúc dựng trang Stream hay lưu sẵn cho mọi đội: màu tự động sai ở vài logo (BOOM Esports, logo đen trắng) và
  biên tập viên cần quyết; chỉ khi người lưu thì Stream mới đổi.
- Ảnh khung dựng sẵn cho từng đội: phải dựng lại khi đổi logo, màu hay giao diện, và tốn kho ảnh.

## Hệ quả

- Màu đội chỉ hiện trên Stream sau khi giải được công bố lại (snapshot chép hồ sơ đội lúc công bố).
- Gợi ý là phỏng đoán: biên tập viên xem hai khung xem trước rồi lưu. Thử trên 16 logo AIC 2026 và 9 logo ĐTDV Mùa Đông
  2026 (05/12/2026): chỉ BOOM Esports cần quy tắc "giữ màu gốc" cho huy hiệu.
- Nơi khác vẽ logo đội (bảng đấu, bảng xếp hạng, so sánh hai đội) vẫn dùng logo thường; đổi sang `TeamMark` khi cần.
