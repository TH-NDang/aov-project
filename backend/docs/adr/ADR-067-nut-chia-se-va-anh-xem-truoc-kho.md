# ADR-067 — Nút chia sẻ chung và ảnh xem trước cho kho, đội hình

**Trạng thái:** Đề xuất  
**Ngày:** 2026-12-22

## Bối cảnh

Chủ dự án muốn xem lại phần xem trước link đã có, làm tốt hơn cho các trang khác người ta hay gửi, và làm giao diện
chia sẻ link (22/12/2026). Lúc đó:

- Trang một trang bị, phù hiệu, ngọc hay phụ trợ lấy icon của mục làm ảnh xem trước. Icon nhỏ và vuông, nên ứng dụng
  chat hiện thẻ nhỏ với một ô ảnh tí hon; các món nhìn gần như nhau, không đọc được chỉ số.
- Trang "Xếp đội hình" của Cờ Liên Quân giữ đội hình trong query (`?u=…&e=…`), giống trang Build trước ADR-066: gửi
  link chỉ hiện thẻ chung của chế độ.
- Mỗi chỗ chia sẻ tự làm một kiểu: Wiki có nút "⋯" trên điện thoại với "Chia sẻ" và "Sao chép liên kết", trang Build và
  trang Xếp đội hình có nút chép link riêng, Stream có nút chép ở vài trang. Không chỗ nào cho thấy link sẽ hiện ra sao.

## Quyết định

- **Một tấm chia sẻ dùng chung** trong `@aov/ui` (`ShareLink`, `SharePanel`, `src/components/share-link.tsx`). Tấm hiện
  thẻ xem trước đọc từ phần đầu của trang, đúng các thẻ mà ứng dụng chat đọc (`og:title`, `og:description`,
  `og:image`, `og:site_name`), dòng địa chỉ, rồi ba cách gửi: "Chép liên kết", Facebook và "Ứng dụng khác" (bảng chia sẻ
  của máy, chỉ khi trình duyệt có). Trên máy tính là bảng nổi cạnh nút, trên điện thoại là tấm mở từ đáy màn hình.
  - Wiki (`WikiShareButton`): nút tròn trong header ở mọi trang trên máy tính, và ở trang riêng trên điện thoại (thay
    "⋯"); nút "Chia sẻ" của trang Build và nút tròn của trang Xếp đội hình thay nút chép link. Hai trang này chia sẻ
    địa chỉ không có bộ lọc của danh sách.
  - Stream (`StreamShareButton`): đầu trang giải đấu, trận, ván, đội, tuyển thủ, nhân sự (cạnh "Theo dõi"), hàng nút
    của mỗi bài viết (chia sẻ trang riêng của bài), và hàng tiện ích của video kênh (link YouTube, thẻ của YouTube).
    Nút "Sao chép liên kết" trong phòng xem trận giữ nguyên: link đó phát từ đúng giây đang xem.
- **Ảnh vẽ riêng cho từng mục kho**: `share-cards` (ADR-066) trả thêm `/share/entry/<phần>/<vi|en>/<mã>.jpg?v=…`, ảnh
  1200×630 gồm icon lớn bên trái, tên phần, tên mục, tối đa bốn dòng chỉ số (trang bị, ngọc) hoặc mô tả (phù hiệu, phụ
  trợ; trang bị chỉ có hiệu ứng thì hiện mô tả). Trang tĩnh ghi sẵn trỏ `og:image` tới ảnh này (`PageMeta.card`); dữ
  liệu có cấu trúc và nội dung trang vẫn dùng icon. `v` là mã băm của những gì được vẽ (`cardStamp`), nên mục đổi chỉ
  số thì có địa chỉ ảnh mới và ứng dụng chat đọc lại. Trang ghi với dữ liệu khác service thì vẫn nhận ảnh đúng hiện
  tại, nhưng không được lưu lại.
- **Ảnh và thẻ cho đội hình Cờ Liên Quân**: trang Xếp đội hình có `u=` đi qua `share-cards` như trang Build (Caddy
  `@shared_lineup`, cùng luật `Sec-Fetch-Mode`, service dừng thì trả file tĩnh). Tiêu đề "Đội hình <chế độ>", mô tả kể
  quân cờ (ghi chủ lực) và các phe, nghề đã đạt; ảnh `/share/lineup/<vi|en>/<chế độ>.jpg?u=…` vẽ chân dung quân cờ viền
  theo màu giá, sao vàng trên chủ lực, và hàng phe, nghề kèm số quân ở chân ảnh. Đội hình đọc bằng luật của trang
  (`shared-lineup.ts` dùng lại mã hóa của trang), nên quân lạ bị bỏ, và trang trong app tự ghi cùng phần đầu đó.

## Phương án khác

- **Giữ icon làm ảnh xem trước**: không tốn gì, nhưng thẻ nhỏ không nói được món đó là gì.
- **Vẽ ảnh kho lúc ghi trang tĩnh rồi lưu thành file**: không cần service lúc gửi link, nhưng mỗi lần triển khai phải
  vẽ và ghi vài trăm ảnh, và job ghi trang phải có `@napi-rs/canvas`. Service đã vẽ ảnh build nên dùng lại nó.
- **Chỉ dùng bảng chia sẻ của máy** (`navigator.share`): trình duyệt máy tính phần lớn không có, và không cho xem trước.

## Hệ quả

- Ảnh xem trước của trang kho phụ thuộc `share-cards`: service dừng thì thẻ vẫn có tiêu đề và mô tả nhưng không có
  ảnh, không quay về icon.
- Ảnh đã gửi được ứng dụng chat giữ lại; chỉ khi mục đổi những gì được vẽ thì link mới có ảnh mới.
- Stream chưa ghi trang tĩnh trên main: ứng dụng chat vẫn hiện thẻ chung của Stream cho đến khi trang tĩnh của Stream
  (ADR-062) được gộp. Tấm chia sẻ hiện điều mà phần đầu trang nói.
- Video của Wiki chưa có xem trước riêng. Trang phục cũng vậy cho đến bổ sung 25/12/2026.

## Kiểm chứng

- `tests/share-server.test.ts`: dòng chữ và địa chỉ của ảnh kho, header lưu ảnh, mục và chế độ lạ, đọc đội hình, phần
  đầu của trang Xếp đội hình. `tests/seo-meta.test.ts`: trang kho trỏ ảnh vẽ, dữ liệu có cấu trúc giữ icon.
- Ảnh mẫu vẽ từ dữ liệu thật của kho (bản chụp API ngày 22/12/2026); Caddyfile kiểm bằng Caddy 2.10.2.
- Chưa thử với Messenger, Zalo, Discord thật: athahub.com đang chỉ mở cho địa chỉ IP của chủ dự án.

## Bổ sung 25/12/2026: link một trang phục

Chủ dự án muốn trình xem trang phục có nút chia sẻ. Trang phục không có trang riêng: nó mở trên thư viện, nên trước đó
không có gì để gửi.

- **Địa chỉ là `?skin=<mã trang phục>` trên trang Trang phục**, không phải trang mới. Trình xem mở từ thẻ nào cũng ghi mã
  vào địa chỉ, và nút chia sẻ chép địa chỉ chỉ có mã. Trình xem ở trang tướng và Sổ sứ mệnh cho cùng địa chỉ đó.
- **Xem trước** đi đường của trang Build: Caddy `@shared_skin` (cùng luật `Sec-Fetch-Mode`, service dừng thì trả file
  tĩnh) hỏi `share-cards`, service viết lại phần đầu trang: tên trang phục và tướng, bậc, ngày ra mắt, ảnh là tranh của
  chính trang phục, không vẽ ảnh mới. Trong app, tiêu đề và tấm chia sẻ dùng cùng phần đầu đó (`shared-skin.ts`).
- Danh sách trang phục của mỗi ngôn ngữ (hơn 1.100 mục) đọc riêng và chỉ khi có link trang phục đầu tiên, nên link Build
  và trang kho không phải chờ nó. Mã lạ thì trang giữ thẻ chung của thư viện.
- Địa chỉ có `skin` không cho máy tìm kiếm lập chỉ mục (`noindex`), như trang Build.

Phương án khác: một trang tĩnh cho mỗi trang phục (`/vi/trang-phuc/<tên>`). Máy tìm kiếm lập chỉ mục được, nhưng phải có
tên trong địa chỉ cho từng ngôn ngữ và thêm hơn 2.200 file mỗi lần ghi trang, trong khi việc cần lúc này là gửi link. Làm
sau được mà link cũ vẫn dùng được.
