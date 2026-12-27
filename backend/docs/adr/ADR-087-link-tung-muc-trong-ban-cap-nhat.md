# ADR-087 — Link và ảnh xem trước cho từng mục của một bản cập nhật

**Trạng thái:** Đề xuất  
**Ngày:** 2026-12-25

## Bối cảnh

Chủ dự án muốn chia sẻ được từng chỗ trong trang một bản cập nhật như tài liệu Next.js: rê chuột vào một mục thì hiện
link, gửi đi thì ảnh xem trước đúng mục đó. Cần cho cả nhóm (tướng thay đổi, phù hiệu thay đổi) và cho cả bản, và link
"không bao giờ bị dạng tới mục không tìm thấy" (25/12/2026). Lúc đó:

- Nhảy tới một mục ghi `#patch-hero-dyadia` vào địa chỉ. Phần sau dấu `#` không được gửi lên máy chủ, nên mọi link có
  cùng một ảnh xem trước: tranh của tướng đổi nhiều nhất.
- Id đó là id của phần tử trên trang. Mục đổi mã, chuyển sang phần "Sửa lỗi" hay bị lọc mất thì link mở đầu trang mà
  không nói gì. Mã bản lạ thì mở trang "Không tìm thấy bản cập nhật".
- Bản ở máy chủ thử nghiệm dùng chung một địa chỉ. Khi bản ra mắt, link đã gửi mở trang trống hoặc bản kế tiếp.

## Quyết định

- **Địa chỉ của một chỗ là trang của bản kèm một tên trong query** (`src/lib/patch-address.ts`): `?part=item` cho cả
  phần, `?hero=<mã>`, `?item=<mã>`, `?enchantment=`, `?arcana=`, `?spell=` cho một mục, `?fix=<mã>` cho một lỗi đã sửa.
  Trang của bản luôn có, nên tên sai vẫn mở đúng bản. Query tới được máy chủ, nên máy chủ biết link nói về mục nào.
  Bản thử nghiệm mang mã của nó: `/updates/test-server?patch=2027-s1&hero=…`.
- **Tên được tìm theo một thang, không bao giờ dừng ở "không có"** (`src/lib/patch-places.ts`), dùng chung cho trang và
  cho ảnh xem trước:
  1. đúng tên hiện tại của mục trong bản, không phân biệt hoa thường, bỏ dấu câu dính theo khi chép;
  2. tên cũ, tên khác hoặc id của mục (Batman thành Kaine), lấy từ bảng tên của Wiki;
  3. cùng mục ở phần khác của bản, ví dụ tướng nay chỉ còn trong "Sửa lỗi";
  4. phần chứa nó, với dòng "Bản này không có mục mà link nhắc tới." và liên kết tới trang riêng của mục nếu có;
  5. đầu trang của bản, cùng dòng đó, khi bản không có cả phần.

  Mã bản lạ mở danh sách bản cập nhật, kèm bản gần ngày đó nhất. Link máy chủ thử nghiệm của bản đã ra mắt chuyển sang
  trang của bản đó, giữ nguyên mục. Link cũ dạng `#…` đọc được và được viết lại thành query. Địa chỉ trên thanh trình
  duyệt được thay bằng tên hiện tại, nên chép lại từ đó thì ra link đúng.
- **Ảnh xem trước vẽ riêng ở ba mức**, bởi `share-cards` (ADR-066): `/share/patch/<vi|en>/<mã bản>.jpg?hero=…&v=…`,
  1200×630. Trang tĩnh của bản trỏ `og:image` tới ảnh của cả bản; dữ liệu có cấu trúc giữ tranh của tướng.
- **Mỗi phần có một cách bày riêng** (`scripts/share/patch-scenes.mts`), để nhìn ảnh là biết link nói về gì. Chủ dự án
  không muốn ảnh nào cũng xếp thẳng hàng, thẳng cột (25/12/2026). Cả bản: các tướng đổi nhiều nhất xòe như bộ bài. Tướng:
  các dải nghiêng cao hết ảnh, chia theo tăng, giảm, làm lại, kèm số. Trang bị và sửa lỗi: icon rải nghiêng, to nhỏ khác
  nhau. Phù hiệu: quay quanh mục đứng đầu. Ngọc: ghép như tổ ong. Phụ trợ: đi lên theo dốc. Một mục: chân dung cắt chéo
  hoặc icon lớn, loại thay đổi và các dòng "cũ → mới" đầu tiên.
- **Mô tả viết thành câu** (`told-changes.ts`), ví dụ "Preyta được làm lại. D'Arcy, Roxie, Amily và 6 tướng nữa mạnh
  lên.", thay cho danh sách loại thay đổi. Trang của bản không có tóm tắt riêng cũng dùng câu này.
- **Thẻ của link có query** đi đường của link build: Caddy `@shared_patch` chỉ đưa yêu cầu không phải từ trình duyệt
  sang `share-cards`; service dừng thì trả file tĩnh của bản. Tấm chia sẻ trong trang viết cùng những chữ đó
  (`features/updates/shared-patch.ts`). Link có query mang `noindex`, máy tìm kiếm chỉ giữ trang của bản.
- **`v` là mã băm của những gì được vẽ.** Địa chỉ đúng mã được giữ một ngày. Không có mã (tấm chia sẻ trong trang) thì
  giữ năm phút. Mã cũ vẫn nhận ảnh hiện tại nhưng không được giữ. Ghi chú sửa lại thì link gửi sau đó có ảnh mới.
- **Trên trang**: dấu mắt xích cạnh tên phần và tên mục, hiện khi rê chuột hay đưa focus tới, luôn hiện trên màn hình
  cảm ứng, mở tấm chia sẻ chung (ADR-067). Thanh của bản có thêm nút ghi mục đang đọc, mở danh sách mọi mục có ô tìm.

## Bổ sung 25/12/2026: mỗi phần là một tab

Sau khi xem, chủ dự án muốn trang một bản chia thành tab: Tổng quan đứng đầu, rồi Video, Tướng, từng phần kho, Sửa lỗi.
Địa chỉ không đổi nghĩa, chỉ đổi cách trang mở nó:

- `?part=<phần>` mở tab của phần đó. Địa chỉ của bản, không kèm tên, mở Tổng quan.
- Tên một mục (`?hero=…`, `?item=…`) mở tab chứa mục đó rồi cuộn tới nó. Thang tìm tên giữ nguyên; bậc 4 mở tab chứa nó,
  bậc 5 mở Tổng quan, cùng dòng "Bản này không có mục mà link nhắc tới.".
- Đổi tab thay mục hiện có trong lịch sử, nên nút Quay lại rời trang của bản như trước. Đã đổi ngày 27/12/2026, xem
  phần dưới.
- Mọi tab nằm sẵn trong trang và chỉ được ẩn đi, nên link đã gửi, kể cả dạng `#…`, tìm được mục mà không phải tải thêm.

## Bổ sung 27/12/2026: mỗi tab là một bước trong lịch sử

Chủ dự án thấy nút Quay lại của trình duyệt không hoạt động khi đổi tab, dù mỗi tab đã là một link riêng.

- Sang một tab khác thêm một bước vào lịch sử trình duyệt; nút Quay lại về tab trước, đúng chỗ đang đọc. Vào một mục từ
  Tổng quan hay từ danh sách tìm cũng vậy.
- Đi trong cùng một tab thì thay bước hiện có. Danh sách tướng có thể được bấm hàng chục lần trong một lượt đọc, nên mỗi
  lần một bước sẽ giữ người đọc lại trong trang. Bấm lại tab đang mở không thêm gì.
- Quy tắc chung của Wiki nằm trong `frontend/docs/RESPONSIVE.md`: phần có link riêng là một bước, còn lọc, sắp xếp và
  chọn một mục trong danh sách thì không.

## Phương án khác

- **Giữ `#` và thêm nút chép**: rẻ nhất, nhưng không thể có ảnh riêng vì máy chủ không thấy phần sau `#`.
- **Mỗi mục một trang tĩnh** (`/vi/cap-nhat/2026-11-17/tuong/dyadia`): máy tìm kiếm lập chỉ mục được, nhưng thêm hàng
  nghìn file trùng nội dung với trang của bản, và mục bị gỡ thành trang 404, đúng điều cần tránh.
- **Mã rút gọn lưu trong database**: link ngắn và sửa đích được, nhưng thêm bảng, thêm API, và mất database là mất link.
  Tên trong địa chỉ tự nói nó là gì và không cần lưu.

## Hệ quả

- Ảnh xem trước của mọi bản phụ thuộc `share-cards`; service dừng thì thẻ còn tiêu đề và mô tả, không có ảnh.
- `share-cards` đọc ghi chú của bản được hỏi và giữ năm phút, nên ghi chú vừa sửa có thể chậm chừng đó.
- Chữ trên ảnh chỉ có tiếng Việt và tiếng Anh; ngôn ngữ khác dùng ảnh tiếng Anh, thẻ vẫn viết bằng ngôn ngữ đó.
- Ảnh đã gửi được ứng dụng chat giữ theo cách của nó; ảnh mới chỉ hiện ở lần gửi sau.
- Đổi mã một mục thì phải giữ mã cũ trong tên khác của mục, như đang làm cho địa chỉ trang tướng và kho.

## Kiểm chứng

- `tests/patch-places.test.ts`: địa chỉ viết ra rồi đọc lại, link cũ dạng `#`, từng bậc của thang tìm tên, mã bản lạ, chữ
  và nội dung ảnh. `tests/share-patches.test.ts`: thẻ của link, địa chỉ và thời gian giữ ảnh, ngôn ngữ không có ảnh
  riêng, bản thử nghiệm đã ra mắt, tên không có trong bản.
- Thử trên trang dựng từ dữ liệu thật của bốn bản (chụp API ngày 25/12/2026): mười bốn link cũ, sai hoặc đã đổi chỗ đều
  mở ra nội dung. Caddyfile kiểm bằng Caddy 2.11.9.
- Chưa thử với Messenger, Zalo, Discord thật: athahub.com đang chỉ mở cho địa chỉ IP của chủ dự án.
