# ADR-056 — Ảnh nhiều trạng thái trên thẻ danh sách

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-12

## Bối cảnh

Mỗi dạng của Flowborn có hai bản, nam và nữ; icon nhỏ trong game ghép hai ảnh theo đường chéo. Chủ dự án muốn (12/12/2026)
Wiki hiện hai bản như một ảnh đổi theo thời gian, có hiệu ứng chuyển phù hợp, và dùng được cho trang phục có nhiều trạng
thái. Sau khi xem bản thử, chủ dự án chốt: chỉ đổi trên thẻ ở danh sách, không đổi ở ảnh bìa trang tướng; bản chuyển
nhanh (0,7 giây) khó xem, bản giữ 4,3 giây và chuyển 1,4 giây với một mép chéo vàng thì được.

Tướng và trang phục chỉ có một chỗ cho mỗi loại ảnh (chân dung, ảnh trang phục) trong bản của tướng. Thêm chỗ cho từng
trạng thái vào bản sẽ bắt mỗi lần thêm ảnh phải xuất bản lại tướng, trong khi trạng thái chỉ là ảnh để trưng bày.

## Quyết định

- **Trạng thái là ảnh trong thư viện ảnh của tướng** ([ADR-027](ADR-027-thu-vien-anh-tuong.md)) với loại mới `STATE`
  (V114 nới ràng buộc `kind`). `caption` là tên trạng thái, bắt buộc, tối đa 40 ký tự ("Nam", "Nữ"); `part_key` trống là
  vẻ ngoài của chính tướng, có mã trang phục là trạng thái của trang phục đó. Thứ tự là thứ tự trong thư viện. Ảnh nhận
  chân dung, ảnh trang phục hoặc ảnh nền. Gắn, sửa, bỏ có hiệu lực ngay như mọi ảnh trong thư viện, không cần xuất bản.
  Tướng nhiều dạng gắn trạng thái vào từng dạng.
- **Một lần đọc công khai** `GET /hero-art-states` trả mọi vẻ ngoài có từ hai trạng thái trở lên của các tướng đã xuất
  bản: `{items: [{heroId, skinKey, states: [{label, image}]}]}`. Bỏ trạng thái có "dùng trước patch", ảnh không dùng được,
  và vẻ ngoài chỉ còn một trạng thái.
- **Wiki** (`components/art-states.tsx`): thẻ tướng trong thư viện tướng và thẻ trang phục hiện lần lượt các trạng thái.
  Mỗi trạng thái giữ 4,3 giây trong lúc vạch nhỏ ở góc trên bên trái đầy dần, cạnh tên trạng thái; rồi ảnh sau được lau
  vào theo đường chéo trong 1,4 giây (cosine), sau một mép vàng có quầng xanh nhạt; ảnh mới thu từ 1,08 về 1 và sáng dần,
  ảnh cũ tối xuống 70%. Đi tiếp thì lau từ trên phải xuống dưới trái, quay về trạng thái đầu thì lau ngược lại. Hai thẻ cạnh
  nhau lệch nửa vòng. Thời gian giữ dừng khi trỏ chuột hoặc focus vào thẻ, khi thẻ ra khỏi màn hình, khi tab bị ẩn. Người
  đọc chọn giảm chuyển động thì hai ảnh chỉ mờ chồng. Ảnh trạng thái lỗi thì thẻ quay về ảnh thường. Trang tướng (ảnh bìa,
  chọn nhanh) không đổi.

## Đánh đổi

- Mỗi thẻ có trạng thái tải đủ các ảnh của nó ngay (lazy theo màn hình), để lúc chuyển không phải chờ. Hiện chỉ hai dạng
  Flowborn có, mỗi dạng hai ảnh.
- Mép vàng và mặt nạ đọc chung một biến CSS (`@property`). Trình duyệt chưa có `@property` thì ảnh đổi một lần ở giữa lúc
  chuyển thay vì lau dần.
- Chưa có nút kéo đổi thứ tự trong thư viện; muốn đổi thứ tự trạng thái thì bỏ ra rồi gắn lại.

## Kiểm chứng

- `DomainCoreIntegrationTest.artStatesListTheLooksOfPublishedHeroesThatHaveTwoStatesOrMore`: tên bắt buộc và tối đa 40
  ký tự, loại ảnh đúng, tướng chưa xuất bản không hiện, trang phục chỉ một trạng thái không hiện, thứ tự giữ nguyên, tham
  số lạ trả 400.
- `apps/aov-wiki/tests/art-states.test.ts`: tìm vẻ ngoài theo tướng và trang phục, bỏ vẻ ngoài một trạng thái, hai thẻ
  lệch nửa vòng, hướng lau đi và về.
