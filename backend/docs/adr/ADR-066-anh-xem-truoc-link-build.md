# ADR-066 — Ảnh xem trước của link build

**Trạng thái:** Đề xuất  
**Ngày:** 2026-12-22

## Bối cảnh

Trang Build giữ cả build trong địa chỉ (`/vi/kho/build/violet?items=…&set=…&slots=…&spell=…`), nên gửi link là gửi
build. Nhưng ứng dụng chat đọc link để hiện xem trước thì chỉ thấy tiêu đề và ảnh chung của Wiki, giống nhau cho mọi
build. Chủ dự án muốn xem trước cho thấy rõ build có những gì (22/12/2026).

Trang của Wiki là file tĩnh ghi sẵn (ADR-022). File tĩnh không biết phần query của địa chỉ, và số build là vô hạn, nên
không ghi sẵn được. Ứng dụng chat không chạy JavaScript của trang, nên app cũng không tự sửa được thẻ xem trước.

## Quyết định

- **Một service nhỏ, `share-cards`**, chạy từ image `aov/web` có sẵn (`frontend/apps/aov-wiki/scripts/share-server.mts`).
  Nó trả lời hai địa chỉ:
  - Trang Build có build trong địa chỉ: đúng file HTML mà Caddy sẽ gửi, chỉ thay phần thẻ mô tả. Tiêu đề là
    "Build Violet", mô tả kể tên từng món, `og:url` giữ cả build vì Facebook đọc lại xem trước từ địa chỉ đó.
  - `/share/build/<ngôn ngữ>/<tướng>.jpg` cùng query: ảnh 1200×630 vẽ từ build, gồm tướng, 6 trang bị, phù hiệu,
    ngọc kèm số viên và phụ trợ. Ảnh không ghi tên món, vì ứng dụng chat hiện ảnh rộng khoảng 300 điểm ảnh. Tổng vàng
    không có trong ảnh lẫn phần chữ: đó là chi phí dự tính khi mua, không phải một phần của build.
- **Người đọc không đi qua service này.** Trình duyệt mở trang gửi `Sec-Fetch-Mode: navigate`, và Caddy trả file tĩnh như
  trước. Chỉ yêu cầu không có header đó (ứng dụng chat, máy tìm kiếm, trình duyệt cũ) hoặc tự xưng là bot mới tới
  `share-cards`. Cách này không cần danh sách tên các ứng dụng chat, nên ứng dụng lạ cũng có xem trước đúng.
- **Service dừng thì Caddy trả file tĩnh**: trang vẫn mở, xem trước trở về ảnh chung.
- **Dùng lại luật của trang Build**: `shared-build.ts` đọc query bằng `build-model.ts` và `arcana-page-model.ts`, nên món
  không có trong kho, đôi giày thứ hai hay viên ngọc thứ 11 bị bỏ như trên trang. Địa chỉ ảnh viết lại từ build đã đọc,
  nên một build có một ảnh dù query viết theo thứ tự nào.
- **Vẽ bằng `@napi-rs/canvas`** (Skia, có sẵn bản biên dịch), font Be Vietnam Pro của Wiki.
- **Giới hạn**: chỉ tải ảnh từ `MEDIA_PUBLIC_BASE_URL`; vẽ tối đa 12 ảnh một lúc, quá thì trả 503; query dài quá 4.000 ký tự
  bị từ chối; Caddy giới hạn `/share/*` ở 120 lượt một phút cho mỗi địa chỉ IP. Service giữ 200 ảnh đã vẽ và 250 ảnh kho
  trong RAM, không ghi gì ra đĩa, không có quyền vào database.

## Phương án khác

- **Vẽ ở wiki-service (Java)**: không thêm container, nhưng đưa chữ giao diện và màu của Wiki vào backend, trái với
  quy tắc của `backend/AGENTS.md`, và tiêu đề trang phải viết lần thứ hai bằng Java.
- **Mở trang bằng Chromium rồi chụp**: ảnh giống hệt trang, nhưng tốn 200–300 MB và vài giây cho mỗi link, lâu hơn thời
  gian các ứng dụng chat chờ.
- **Tải ảnh lên lúc bấm nút chép link**: link chép từ thanh địa chỉ không có ảnh, và phải mở quyền tải tệp cho người chưa
  đăng nhập.

## Hệ quả

- Stack có thêm một container chạy thường trực, giới hạn 384 MB RAM (`SHARE_CARDS_MEM_LIMIT`).
- Ảnh xem trước được ứng dụng chat giữ lại; đổi icon hay giá của món thì link đã gửi vẫn hiện ảnh cũ.
- Trang phục, tên build, phần hiện trên ảnh và ảnh dọc thêm ở ADR-092.
- Link khác (tướng, trang phục, bản cập nhật) không đổi. Loại link nào cần ảnh vẽ riêng về sau có thể thêm vào service này.

## Kiểm chứng

- `tests/share-server.test.ts`: luật đọc build, thẻ của trang ở hai ngôn ngữ, địa chỉ lạ, API hỏng, cỡ ảnh, nguồn ảnh.
- Caddyfile chạy thử với Caddy 2.10.2: bot, ứng dụng lạ, trình duyệt, Messages của Apple, và lúc service dừng.
- 400 build khác nhau, 6 lượt cùng lúc trên máy thử: trung bình 36 ms một ảnh, RAM cao nhất 253 MB.
- Chưa thử với Messenger, Zalo, Discord thật: athahub.com đang chỉ mở cho địa chỉ IP của chủ dự án.
