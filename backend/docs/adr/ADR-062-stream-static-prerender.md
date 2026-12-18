# ADR-062 — Prerender tĩnh cho Stream công khai

**Trạng thái:** Chấp nhận ngày 18/12/2026.

## Bối cảnh

Stream (`frontend/apps/aov-stream`, phục vụ ở `/stream/`) là ứng dụng Vite + `react-router` chạy ở trình duyệt, như
Wiki trước ADR-022. Caddy viết lại mọi địa chỉ `/stream/*` về cùng một `index.html`, nên công cụ không chạy JavaScript
nhận cùng tiêu đề, mô tả và không có canonical cho mọi giải đấu, đội, tuyển thủ. `sitemap.xml` của Wiki không có địa
chỉ nào của Stream. Tiêu đề và mô tả từng trang chỉ có sau khi app chạy (`StreamHead`).

Stream chỉ có tiếng Việt và tiếng Anh do người đọc chọn, lưu trong trình duyệt; không có địa chỉ riêng cho từng ngôn ngữ.

## Các phương án

| Phương án | Ưu | Nhược | Kết luận |
|---|---|---|---|
| **A. Làm như Wiki (ADR-022):** job đọc API công khai, ghi HTML tĩnh sau `vite build` | Dùng lại cách đã chạy thật: `publishSite`, bản mới luôn được đưa ra, timer 15 phút; không thêm service thường trực | Nội dung trễ tới lần chạy kế; body tĩnh là bản rút gọn | **Chọn** |
| B. Service chèn meta theo từng request | Luôn mới, trả được 404 thật | Thêm tiến trình phải vận hành; gọi API theo từng request của crawler | Không chọn, lý do như ADR-022 |
| C. Giữ một trang vỏ, chỉ sửa tiêu đề chung | Không tốn gì | Mọi địa chỉ vẫn trùng tiêu đề và canonical; Google gộp hoặc bỏ | Không chọn |

Với sitemap: **`/stream/sitemap.xml` riêng, `robots.txt` của Wiki có thêm dòng `Sitemap:` trỏ tới nó**, thay vì một
sitemap index gộp hai site. Hai job chạy độc lập, mỗi job ghi sitemap của mình; một sitemap index bắt job của Wiki phụ
thuộc vào kết quả của job Stream. `robots.txt` cho phép nhiều dòng `Sitemap:`, nên chỉ cần sửa một dòng ở
`renderRobots`.

## Quyết định

- **Một hàm head cho cả app và file tĩnh.** `streamHeadTags` (`src/lib/stream-head.ts`) dựng tiêu đề, mô tả, canonical,
  Open Graph, Twitter card và JSON-LD. Mỗi trang lấy dữ liệu meta từ `src/lib/seo/page-meta.ts`; `StreamHead` và job
  prerender đều gọi cùng các hàm đó, nên app và file tĩnh không lệch nhau.
- **Trang được tạo:** trang chủ, `/competitions`, `/teams`, `/players`, `/people`, `/credits`; mỗi giải đã công bố
  (`SportsEvent`); mỗi đội, tuyển thủ, người làm giải mà các giải đó nêu và chưa có trang cộng đồng riêng (`SportsTeam`,
  `Person`); mỗi trang cộng đồng đã xuất bản (`/pages/{code}`; đội, tuyển thủ, hệ thống giải, tổ chức, người). Trang
  nhiều tầng có `BreadcrumbList`. Trận và ván chưa có trang riêng: số lượng lớn và nội dung đổi theo giờ.
- **Chỉ dữ liệu người đọc ẩn danh thấy.** Job đọc hai endpoint công khai, không đăng nhập:
  `GET /api/community/v1/competitions` (25 giải mỗi lượt) và `GET /api/community/v1/pages` (100 trang mỗi lượt). Mỗi
  lần chạy khoảng ⌈C/25⌉ + ⌈P/100⌉ request (C giải, P trang), tuần tự, thử lại tối đa 3 lần với 429 và 5xx. Danh sách
  đổi trong lúc đọc thì đọc lại từ đầu, tối đa 3 lần.
- **Ngôn ngữ.** Trang tĩnh là tiếng Việt (`og:locale` `vi_VN`), như lựa chọn mặc định của app. Không có `hreflang` vì
  không có địa chỉ theo ngôn ngữ.
- **Vỏ cho địa chỉ khác.** `vite build` tạo thêm `200.html` có `noindex`; Caddy trả nó cho địa chỉ không có trang. Body
  tĩnh nằm trong `<div data-prerendered>`, bị ẩn bằng CSS và bị React thay khi app chạy.
- **Phục vụ.** Caddy tìm `{path}`, rồi `{path}/index.html`, rồi `/stream/200.html`, như khối của Wiki; bundle có hash vẫn
  `immutable`, file khác `no-cache`; `/stream` vẫn chuyển sang `/stream/`. Admin không đổi.
- **Job.** Service một lần `stream-prerender` dùng image `aov/web`, làm như `wiki-prerender` (bổ sung 19/11/2026 của
  ADR-022): tạo trang trong `dist` của container, thành công mới `publishSite` vào `web-apps/stream`; API lỗi thì giữ
  trang cũ; bản mới vẫn được đưa ra khi không tạo được trang. Job này thay `web-publish` trong việc đưa bản build Stream
  ra. `deploy.sh` chạy nó sau `wiki-prerender` khi frontend hoặc `community-service` đổi; `scheduled.sh pages` chạy cả
  hai job.

## Hệ quả và giới hạn

- Nội dung mới có trang riêng sau lần chạy kế (tối đa khoảng 15 phút), hoặc chạy tay `docker compose run --rm
  stream-prerender`.
- Image `web` có thêm mã nguồn `src/lib` của Stream, `@aov/community-contracts` và React (module `time-zone` của
  `@aov/ui` nhập React cho hook của nó).
- Địa chỉ của sitemap Stream trong `robots.txt` cố định ở `/stream/sitemap.xml`; `VITE_STREAM_URL` phải là origin của
  Wiki cộng `/stream` (Compose lấy cả hai từ `PUBLIC_ORIGIN`).
- Lần cập nhật đầu tiên: job đưa trang ra trước khi Caddy nạp Caddyfile mới, nên vài giây Caddy cũ vẫn trả `index.html`
  (lúc này là trang chủ đã prerender) cho mọi địa chỉ. App vẫn chạy đúng; chỉ crawler ghé đúng lúc đó thấy meta trang chủ.
- Địa chỉ không có trang vẫn trả 200 với `noindex`, chưa phải 404 thật.

## Khi nào xem xét lại

- Trận hoặc ván cần được tìm thấy trên Google: thêm trang riêng có giới hạn (ví dụ trận đã xong của giải đang chạy).
- Stream có địa chỉ theo ngôn ngữ: thêm `hreflang` và trang tiếng Anh.
- Sitemap gần 50.000 địa chỉ: chia thành sitemap index.

## Kiểm chứng

- Test trong `frontend/apps/aov-stream/tests`: `stream-head.test.ts`, `stream-seo.test.ts` (danh sách trang, meta của
  app và file tĩnh giống nhau, escape, sitemap) và `stream-prerender.test.ts` (API giả: ghi trang và sitemap, bỏ trang
  đã gỡ, API lỗi giữ trang cũ, bản mới ra không có trang, hệ thống mới chưa có giải).
- Chạy job trên bố cục thư mục của image `web` với API giả (2 giải, 6 trang cộng đồng): 17 trang và sitemap 17 địa chỉ;
  API tắt thì job báo lỗi và giữ trang cũ.
- Caddy 2.10.2 có `caddy-ratelimit` như `infra/proxy/Dockerfile`: `caddy validate` báo Caddyfile hợp lệ; phục vụ thư mục
  vừa tạo thì `/stream/teams/a` trả đúng tiêu đề và canonical của đội, `/stream/matches/123` trả `200.html` có
  `noindex`, bundle có hash `immutable`, file thiếu có đuôi trả 404.
- Chưa kiểm chứng trên athahub.com: môi trường làm việc không truy cập được máy chủ.
