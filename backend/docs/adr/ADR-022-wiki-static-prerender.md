# ADR-022 — Prerender tĩnh cho Wiki công khai

**Trạng thái:** Chấp nhận ngày 07/11/2026, trước khi Wiki lên môi trường thật.

## Bối cảnh

Wiki (`frontend/apps/aov-wiki`) là ứng dụng Vite + `react-router` chạy hoàn toàn ở trình duyệt. Công cụ không chạy
JavaScript nhận về trang rỗng; không có sitemap, robots, Open Graph hay mô tả riêng từng trang. Wiki sống chủ yếu nhờ
tìm kiếm, nên phải giải quyết việc này trước khi ra mắt. Chưa có tên miền thật, nên địa chỉ công khai phải là cấu
hình lúc build.

Dữ liệu đo trên môi trường dev (07/11/2026): 130 tướng, chỉ 33 tướng đã xuất bản; toàn bộ nội dung đã xuất bản là
tiếng Việt kể cả khi gọi `locale=en-US` (`actualLocale` đều là `vi-VN`); chỉ thị trường VN đang mở; khoảng 240 mục
kho trang bị, 326 trang phục, 17 thuật ngữ. Các trang đọc `localStorage`, `window` và ngôn ngữ đã lưu ngay khi render.

## Các phương án

| Phương án | Ưu | Nhược | Kết luận |
|---|---|---|---|
| **A. Bước prerender nhận dữ liệu từ API công khai**, ghi HTML tĩnh sau `vite build` | Không thêm service chạy thường trực; không đụng cách app render; API hỏng thì trang cũ vẫn phục vụ | Nội dung trễ đến lần chạy kế; body tĩnh là bản rút gọn, không phải giao diện đầy đủ | **Chọn** |
| B. Service nhỏ chèn meta theo từng request | Luôn mới, trả được 404 thật, đọc được query string | Thêm tiến trình phải vận hành, giám sát và có thể làm sập mọi trang; gọi API theo từng request của crawler | Giữ làm hướng mở rộng |
| C. React Router framework mode (SSR hoặc prerender) | HTML đầy đủ, chuẩn của thư viện | Phải viết lại route thành route module và loader, đưa React Query qua hydrate; mọi chỗ đọc trình duyệt khi render phải an toàn với server; ngôn ngữ trong `localStorage` gây lệch hydrate. Rủi ro lớn cho hành vi hiện có | Không chọn |
| D. Headless browser chụp HTML lúc build | Không sửa app, HTML đầy đủ | Cần Chromium ở nơi chạy; vài trăm trang rất chậm và dễ hỏng; HTML nặng, người dùng vẫn phải render lại | Không chọn |
| E. Dịch vụ prerender bên ngoài | Không phải tự làm | Trả phí, phụ thuộc bên thứ ba; dynamic rendering chỉ còn là giải pháp tình thế theo khuyến nghị của Google | Không chọn |

## Quyết định

Chọn **A**. Không thêm service chạy thường trực.

- **Hai bước tách biệt.** `pnpm build` không cần mạng hay API, tạo `dist/`, `200.html` và `robots.txt`.
  `pnpm prerender` đọc API công khai rồi ghi `dist/<đường dẫn>/index.html`, `sitemap.xml`, `robots.txt`. Bước này chạy
  lại được bất cứ lúc nào, không cần build lại, vì mẫu lấy từ `200.html` và không bị ghi đè.
- **Chỉ dữ liệu đã xuất bản.** Script chỉ gọi API công khai, không kèm thông tin đăng nhập, nên bản nháp không thể lọt
  vào; mục kho trang bị còn được lọc thêm theo `revision.state`. Mỗi lần chạy xóa các thư mục do script sở hữu rồi ghi
  lại, nên nội dung bị gỡ xuất bản mất trang ở lần chạy kế.
- **Lỗi không làm hỏng trang đang có.** Toàn bộ dữ liệu được đọc và dựng trong bộ nhớ trước khi chạm vào đĩa. API lỗi
  hoặc trả về không có tướng nào thì script báo lỗi và giữ nguyên trang cũ.
- **Địa chỉ công khai là cấu hình build:** dùng lại `VITE_WIKI_URL`, biến mà Stream và Admin đã dùng để trỏ tới Wiki,
  nên không phải khai báo thêm. Chỉ nhận origin http(s), không có đường dẫn. Thiếu biến này thì `robots.txt` chặn toàn bộ
  và mọi trang có `noindex`, để bản dev hay staging không vào chỉ mục với canonical sai. `pnpm prerender` từ chối chạy
  khi thiếu.
- **Một bộ dựng meta dùng chung.** `src/lib/seo` dựng tiêu đề, mô tả, canonical và Open Graph cho cả trang tĩnh lẫn
  trình duyệt. Trang tĩnh do React thay thế khi app khởi động; `createRoot` không hydrate nên không có rủi ro lệch.
- **Người dùng có JavaScript không thấy body tĩnh.** Style mặc định ẩn `[data-prerendered]`, chỉ `<noscript>` mới hiện.
  Crawler không chạy JS vẫn đọc được HTML; trải nghiệm tải trang của người dùng không đổi.

### Địa chỉ kho trang bị chuyển từ query sang path

File tĩnh không thể khác nhau theo query string, nên `/warehouse?tab=items&item=<id>` không thể có xem trước riêng.
Chuyển sang `/warehouse/<tab>` và `/warehouse/<tab>/<code>`. Đây là thay đổi duy nhất người dùng nhìn thấy, và chỉ
nhìn thấy ở thanh địa chỉ:

- Liên kết cũ vẫn hoạt động: `/warehouse?tab=…&item=…` chuyển hướng phía client và giữ nguyên các tham số còn lại.
- Liên kết theo UUID (rich text, ghi chú cập nhật) có trang tĩnh riêng với canonical trỏ về `code`, và trình duyệt tự
  đổi địa chỉ sang `code`.
- Chọn mục, lọc, đổi phiên bản, nút Back và vị trí cuộn giữ nguyên hành vi cũ.

### Ngôn ngữ và thị trường

*Từ 28/11/2026, phần này được sửa bởi ADR-039: mỗi ngôn ngữ có đường dẫn riêng (`/vi/...`, `/en/...`).*

Trang tĩnh, canonical và sitemap chỉ dành cho VN + `vi-VN`. `?locale=`, `?region=`, `?season=`, `?patch=` chỉ đổi cách
xem cùng một trang, nên canonical luôn bỏ query. Người dùng vẫn chọn ngôn ngữ như cũ; ngôn ngữ đã lưu vẫn được áp dụng.
Không dùng `hreflang`, vì nội dung tiếng Anh hiện chỉ là bản dự phòng tiếng Việt, đánh chỉ mục sẽ thành trùng lặp.
Xem xét lại khi có nội dung tiếng Anh thật; khi đó cần URL riêng cho từng ngôn ngữ.

### Yêu cầu với nơi phục vụ tĩnh

Tra theo thứ tự: file đúng đường dẫn, `<đường dẫn>/index.html`, rồi `/200.html`. Reverse proxy là Caddy (đặc tả 01 mục
3.4):

```caddyfile
root * /srv/wiki
try_files {path} {path}/index.html /200.html
file_server
```

**Bắt buộc phải theo thứ tự này.** Cách phục vụ SPA thông thường (viết lại mọi địa chỉ về `index.html`) sẽ trả về tiêu đề
và canonical của trang chủ cho mọi trang, tức là mất toàn bộ tác dụng của prerender mà không có lỗi nào báo ra. Không có
chuyển hướng thêm dấu `/`, nên địa chỉ phục vụ trùng với canonical.

`200.html` là khung app có `noindex`, dùng cho địa chỉ chưa có trang tĩnh; app vẫn chạy bình thường và tự gỡ `noindex` khi
nội dung tồn tại.

Wiki nằm ở gốc origin nên `robots.txt` của Wiki áp dụng cho cả origin: chặn `/admin/`, `/idp/`, `/auth/`; để mở `/stream/`.
Không chặn `/api/`, vì Google cần gọi API để render trang.

## Vận hành

- Triển khai: `pnpm build`, sau đó `pnpm prerender` với `VITE_WIKI_URL` và `WIKI_API_TARGET` trỏ tới API thật. Image
  proxy được build khi chưa có API, nên `prerender` phải chạy lúc triển khai chứ không phải lúc build image, và ghi vào
  thư mục mà proxy phục vụ.
- Làm mới: chạy `pnpm prerender` như một **job một lần** theo lịch hoặc sau khi xuất bản, ghi vào thư mục mà máy chủ tĩnh
  đang phục vụ. Đây không phải service thường trực. Tần suất do người vận hành quyết định; nội dung mới trễ tối đa bằng
  một chu kỳ, trong thời gian đó người dùng vẫn đọc được qua app. *Trên VPS, từ 19/11/2026: 15 phút một lần, xem ADR-021,
  bổ sung 19/11/2026.*
- Trong Docker Compose, việc này do service một lần `wiki-prerender` làm (`scripts/prerender-job.mts`), chạy mỗi lần `up` sau khi
  `wiki-service` healthy và chạy tay bằng `docker compose run --rm wiki-prerender`. Xem `infra/README.md`.
- Dùng chung thư mục qua named volume: Docker chỉ chép nội dung image vào volume khi tạo volume lần đầu, nên sau khi build
  lại, proxy vẫn phục vụ bundle cũ. Mỗi lần chạy, job phải chạy `prerender` trên `dist` của chính image trước, thành công
  mới thay **toàn bộ** nội dung volume bằng `dist` đó. Làm theo thứ tự này thì API lỗi không chạm vào volume, site tiếp tục
  chạy bản cũ cho tới khi job thành công. Chỉ chép đè thì trang vừa gỡ xuất bản vẫn còn trong volume. *Từ 19/11/2026, quy tắc
  này chỉ áp cho bản đang chạy; một bản mới vẫn được đưa ra khi prerender lỗi, chỉ không có trang riêng: xem bổ sung 19/11/2026.*
- File mới được chép trước, file cũ xóa sau, và mỗi file thay bằng thao tác đổi tên, nên trong lúc thay, trang nào người đọc nhận được
  cũng còn đủ bundle nó trỏ tới. *Từ 18/11/2026, bundle của bản đang chạy được giữ thêm một lần phát hành cho tab đang mở, và Stream,
  Admin cũng được đưa ra theo cách này: xem ADR-021, bổ sung 18/11/2026. Từ 09/12/2026, bundle cũ được giữ 7 ngày và trang
  HTML được chép sau cùng: xem ADR-021, bổ sung 09/12/2026.*
- Hệ thống mới chưa xuất bản tướng nào, hoặc chưa có patch nên API trả `PATCH_CONTEXT_UNAVAILABLE`: job vẫn đưa bundle hiện tại ra và
  thoát thành công để `up --wait` qua. Site đã có trang tướng mà API trả về như vậy thì bị coi là lỗi, trang cũ được giữ.

## Hệ quả và giới hạn

- Giữa hai lần chạy, trang mới xuất bản có `noindex` và không nằm trong sitemap; trang vừa gỡ vẫn còn HTML cũ.
- Địa chỉ không tồn tại trả HTTP 200 kèm `noindex` thay vì 404 thật; phía ứng dụng vẫn hiện thông báo không tìm thấy.
- Icon trang bị phần lớn chỉ 100×100, nhỏ hơn mức tối thiểu 200×200 của Facebook, nên có thể không hiện ảnh trên đó.
  Ảnh vẫn lấy đúng từ artwork của mục theo yêu cầu; tạo ảnh xem trước riêng là việc tách biệt.
- Body tĩnh của ghi chú cập nhật chỉ có tiêu đề và tóm tắt, chưa có danh sách thay đổi. Crawler có chạy JS vẫn thấy đầy đủ.
  *Từ 18/12/2026, 30 bản mới nhất có đủ danh sách thay đổi: xem bổ sung 18/12/2026.*

## Khi nào xem xét lại

Chuyển sang phương án B nếu độ trễ của job trở thành vấn đề thật, nếu cần 404 thật, hoặc số trang làm thời gian chạy
vượt chu kỳ làm mới. Bộ dựng meta trong `src/lib/seo` dùng lại được nguyên vẹn cho service đó.

## Kiểm chứng

`tests/seo-meta.test.ts` và `tests/seo-prerender.test.ts` kiểm tra meta, escape, sitemap, robots và chạy script thật với
API giả (kể cả API lỗi, API rỗng, chưa có patch, gỡ xuất bản), cùng job thay nội dung volume. Trên dữ liệu dev: tải trang không chạy JS trả đúng tiêu đề, mô tả, ảnh;
sitemap có đúng 33 tướng đã xuất bản và không có tướng nào trong 97 tướng chỉ có nháp, đối chiếu trực tiếp với database.

Đã thử quy tắc `try_files` ở trên bằng Caddy thật với thư mục `dist` thật, kể cả khối Wiki của nhánh triển khai (thêm
`/index.html` ở cuối, không ảnh hưởng vì build luôn tạo `200.html`). Các test của prerender cũng chạy đạt trên Node 22,
phiên bản của image proxy; riêng điểm vào của script (đọc biến môi trường qua Vite) mới chạy trên Node 26.

Đã chạy job trong chồng Docker Compose đầy đủ (07/11/2026). Hệ thống trống: `up --wait` thành công và site chạy không có trang riêng.
Trỏ job sang API dev: 586 trang, sitemap 307 địa chỉ, trang tướng trả đúng tiêu đề qua proxy, địa chỉ không tồn tại có `noindex`. API
không kết nối được: job thoát mã lỗi, trang cũ vẫn phục vụ. Khởi động lại proxy không mất trang.

Chưa kiểm chứng được khi chưa có tên miền thật: công cụ debug của Facebook, Zalo, X; Google Search Console; canonical và
sitemap trên địa chỉ thật; HTTPS.

## Bổ sung 19/11/2026: bản mới luôn được đưa ra

### Bối cảnh

- Từ 18/11/2026, `infra/scripts/deploy.sh` đổi backend sang bản mới trước, rồi mới chạy `web-publish` và `wiki-prerender`
  (ADR-021, bổ sung 18/11/2026). Theo mục "Vận hành" ở trên, job prerender lỗi thì site giữ trang cũ, và giữ luôn bundle cũ.
- Lần deploy ngày 19/11/2026, job lỗi ngay khi nạp module: image của job thiếu `@aov/ui`. Backend mới trả `GET /heroes` dạng
  `{context, page}`, bundle cũ của Wiki không đọc được, nên thư viện Tướng báo "Chưa thể tải thư viện Tướng" tới khi bản sửa image
  được deploy.
- Giữ trang cũ chỉ an toàn khi bundle đang phục vụ là bundle của chính bản đó. Khi backend đã lên bản mới, bundle cũ có thể không
  còn đọc được API.

### Quyết định

1. Job so bundle đang phục vụ (danh sách `.published-bundle.json`, hoặc các file trong `assets/` với site chưa có danh sách) với
   bundle trong `dist` của image. Tên file bundle sinh theo nội dung, nên cùng danh sách nghĩa là cùng bản.
2. Cùng bản (chạy lại sau khi xuất bản, hoặc lần deploy chỉ đổi `wiki-service`): prerender lỗi thì site giữ nguyên như trước.
3. Bản mới: prerender lỗi thì `dist` của bản mới vẫn được đưa ra (kèm `robots.txt` có sẵn từ lúc build), nhưng không có trang
   riêng và `sitemap.xml`. Trang riêng cũ bị xóa vì chúng nạp bundle cũ. Bundle cũ vẫn được giữ thêm một lần cho tab đang mở.
   Job vẫn thoát mã lỗi, in lý do kèm câu "The new bundle went out without prerendered pages"; `up --wait` vẫn báo lỗi,
   `deploy.sh` ghi log rồi chạy tiếp.
4. Mã dựng trang (`scripts/prerender.mts`) được nạp trong phần xử lý lỗi của job. Chỉ cần `prerender-job.mts`, `publish-site.mts`
   và `src/lib/seo/site-url.ts` nạp được là quy tắc 3 chạy, kể cả khi lỗi là thiếu module như ngày 19/11/2026. Ba file này không
   import package nào ngoài module của Node; luật "the prerender job loads no package before its renderer" trong
   `lint/source-rules.ts` (chạy bằng `pnpm lint`) giữ điều đó.
5. Workflow `images.yml` nạp cả `prerender-job.mts` lẫn `prerender.mts` trong image `web` vừa build. Thiếu module thì CI đỏ, và
   timer không deploy commit đó.

Trường hợp hệ thống mới chưa xuất bản tướng nào giữ nguyên như mục "Vận hành".

### Phương án đã cân nhắc

- Coi prerender lỗi là deploy hỏng và đưa backend về bản cũ: không làm an toàn được khi migration đã chạy, và container backend cũ
  đã dừng khi container mới healthy.
- Chạy prerender trước khi đổi backend: job cần API của bản mới, mà API đó chỉ nhận traffic sau khi đổi. Muốn vậy phải gọi thẳng
  container mới trong lúc hai bản cùng chạy, phức tạp hơn nhiều so với lợi ích.
- Giữ trang riêng cũ nhưng sửa thẻ script sang bundle mới: trang cũ dựng từ dữ liệu và template cũ, sửa tại chỗ dễ sai hơn để
  trang rơi về `200.html`.
- Timer tự chạy lại job tới khi thành công: lỗi do mã hay dữ liệu thì chạy lại vẫn lỗi. Việc lên lịch prerender vẫn để mở như mục
  "Vận hành".

### Hệ quả

- Sau một lần lỗi như vậy, mọi địa chỉ sâu rơi về `200.html` có `noindex` và không có `sitemap.xml`, tới lần chạy thành công kế
  tiếp: `docker compose run --rm wiki-prerender`, hoặc lần deploy sau có đổi frontend hay `wiki-service`. Người đọc vẫn dùng được
  đầy đủ qua app.
- Một lần chạy lại thành công trên cùng bản đưa trang riêng trở lại mà không đổi bundle.

### Kiểm chứng (19/11/2026)

- `tests/seo-prerender.test.ts`: bản mới gặp API lỗi vẫn ra `200.html` và bundle mới, trang riêng cũ bị xóa, bundle cũ còn
  một lần; mã dựng trang không nạp được thì bản mới vẫn ra và không gọi API; API lỗi trên bản đang chạy giữ nguyên trang.
- Image `web` build từ nhánh, chạy trên Node 22 với một volume tạm, đọc API thật của `athahub.com`:
  - Lần đầu: 786 trang.
  - Cùng bản, API không kết nối được: thoát mã lỗi, vẫn đủ 263 trang tướng và `sitemap.xml`.
  - Site đang ở bundle cũ, API không kết nối được: `200.html` và bundle của image được đưa ra, trang riêng và `sitemap.xml` không
    còn, `robots.txt` còn.
  - Site đang ở bundle cũ, xóa liên kết `node_modules/@aov/ui` trong container (lỗi của ngày 19/11/2026): job báo thiếu `@aov/ui`
    rồi vẫn đưa bản mới ra như trên. Lần diễn tập trước khi tách `site-url.ts` cho thấy chính job cũng không nạp được, nên luật lint
    ở quyết định 4 là cần thiết.

## Bổ sung 18/12/2026: ghi chú cập nhật đầy đủ, ngày ra mắt và trang máy chủ thử nghiệm

### Bối cảnh

Google chưa lập chỉ mục trang nào của Wiki. Body tĩnh của một bản cập nhật chỉ có tiêu đề và tóm tắt (khoảng 180 ký tự),
tiêu đề không có ngày, còn `/updates/test-server` không có trang tĩnh nên rơi về `200.html` có `noindex`.

### Quyết định

1. Trang tĩnh của bản cập nhật liệt kê mọi thay đổi theo đúng nhóm của app: Tướng, Trang bị, Phù hiệu, Bảng ngọc, Phụ trợ,
   rồi "Sửa lỗi và tối ưu". Mỗi mục ghi tên (có liên kết khi mục đã xuất bản) và loại thay đổi theo nhãn của app, ví dụ
   "Tăng sức mạnh (Buff)". Mỗi dòng được đọc bằng chính các hàm của app (`wiki-change-format.ts`, `change-values.ts`,
   `item-change-lines.ts`, `patch-fixes.ts`); mã dựng nằm ở `src/lib/seo/patch-notes.ts`.
2. Số request có giới hạn, vì job chạy sau mỗi lần deploy, 15 phút một lần, cho từng ngôn ngữ:
   - Chỉ 30 bản mới nhất (theo ngày ra mắt ở VN) có danh sách thay đổi; bản cũ hơn giữ tiêu đề, tóm tắt và ngày.
   - Mỗi bản chỉ đọc những mảng có thay đổi theo `GET /patches/changed-variants` (5 request mỗi lần chạy, dùng chung cho các
     ngôn ngữ). API chưa có endpoint này (404) thì đọc đủ 5 mảng.
   - Mỗi ngôn ngữ chỉ đọc những bản mà trang của nó được lập chỉ mục. Trang tiếng Anh của ghi chú tiếng Việt có `noindex`
     (ADR-039) nên không đọc.
   - Tối đa 30 × 5 request mỗi ngôn ngữ, cùng lúc không quá `DETAIL_CONCURRENCY` (4), chạy sau các danh sách khác.
   - 404 khi đọc thay đổi (bản bị gỡ giữa chừng) chỉ bỏ danh sách của bản đó; mọi lỗi khác của API vẫn làm job lỗi và giữ trang
     cũ như mục "Vận hành".
3. Ngày của bản cập nhật là ngày ra mắt ở thị trường VN, theo lịch `Asia/Ho_Chi_Minh`: `markets[].effectiveOn`, nếu không có
   thì `markets[].effectiveAt` đổi sang ngày VN, cuối cùng là `effectiveAt` của patch. Tiêu đề chưa có ngày thì thêm ngày, ví dụ
   "Điều chỉnh giữa mùa lần 5 (10/12/2026) — Liên Quân Mobile" (tiếng Anh "December 10, 2026"); mô tả mở đầu bằng "Cập nhật
   Liên Quân Mobile ngày …". `patchMeta` dùng chung cho head của app và trang tĩnh nên hai bên luôn giống nhau. Trang "Ghi chú
   cập nhật" xếp bản mới nhất trước, mỗi liên kết kèm ngày. `lastmod` là ngày VN và bỏ ngày còn ở tương lai.
4. Máy chủ thử nghiệm có trang tĩnh được lập chỉ mục (`/vi/cap-nhat/may-chu-thu-nghiem`, `/en/updates/test-server`) và nằm
   trong sitemap. Mỗi bản có tiêu đề, ngày mở, ngày dự kiến ra mắt và thay đổi; tối đa 3 bản được đọc thay đổi, mỗi bản 5
   request mỗi ngôn ngữ, cộng 1 request danh sách. Khi trống, trang vẫn được lập chỉ mục với câu "Hiện chưa có bản thử nghiệm."
   và liên kết tới bản cập nhật mới nhất: đây là địa chỉ cố định người chơi hay tìm, và nội dung không trùng trang khác.
   `lastmod` là ngày mở mới nhất, hoặc ngày của bản mới nhất khi trống.
5. JSON-LD `Article` của bản cập nhật ghi đầy đủ `publisher` và `author` là Organization tên "AOV WiKi" (kèm `url`, `logo`),
   không chỉ tham chiếu `@id`; `datePublished` là thời điểm (hoặc ngày) ra mắt ở VN. Không có `dateModified` vì API không lưu
   thời điểm sửa ghi chú. Giữ `Article`, không dùng `NewsArticle`: Wiki không phải trang tin.

### Hệ quả

- Mỗi lần chạy thêm tối đa 5 + 150 request cho mỗi ngôn ngữ có ghi chú riêng + 2 × (1 + 15) cho máy chủ thử nghiệm; thường
  khoảng 5 + 30 × 2–3 + 2 × 6.
- Trang máy chủ thử nghiệm không có trang phục: dữ liệu thay đổi của API không có mảng trang phục.
- Tên kỹ năng trong ghi chú tĩnh lấy theo dữ liệu tướng hiện tại, còn app đọc tướng theo đúng bản đó.

### Kiểm chứng (18/12/2026)

`tests/seo-meta.test.ts` và `tests/seo-prerender.test.ts` kiểm tra tiêu đề và mô tả có ngày, JSON-LD, head của app trùng trang
tĩnh, danh sách thay đổi, thứ tự trang "Ghi chú cập nhật", trang máy chủ thử nghiệm (có bản và trống), sitemap, và chạy script
thật với API giả để đếm request: 5 request đánh dấu, chỉ 30 bản mới nhất, chỉ mảng có thay đổi, không đọc ghi chú cho trang
tiếng Anh không được lập chỉ mục. Chưa chạy với API thật của `athahub.com`.

## Bổ sung 18/12/2026: vỏ app có thẻ xem trước

Địa chỉ chưa có trang tĩnh (Video, Sổ sứ mệnh, Bản đồ, trang mới xuất bản giữa hai lần chạy, địa chỉ không tồn tại) nhận
`200.html`, trước đây chỉ có mô tả: chia sẻ liên kết ra thẻ không có tiêu đề riêng và không có ảnh. Từ nay `seo-shell.mts` ghi vào
`200.html` lúc build tiêu đề, mô tả và ảnh `/images/og-default.jpg` của Wiki bằng chính `headTags` (`shellMeta` trong
`page-meta.ts`). `200.html` vẫn `noindex` và không có canonical hay `og:url`: nó đứng thay cho nhiều địa chỉ, nên ứng dụng chia
sẻ giữ địa chỉ đã được chia sẻ. `index.html` nhận cùng các thẻ, không `noindex` khi có địa chỉ công khai; trang chủ do prerender
ghi vẫn thay nó như trước. Stream làm tương tự (ADR-062, bổ sung cùng ngày).

Cùng ngày, các trang trước đây rơi về `200.html` có trang tĩnh riêng, và thẻ xem trước của trang tĩnh rõ hơn:

1. Video (`/vi/video`) và Sổ sứ mệnh (`/vi/so-su-menh`) có trang tĩnh với tên, mô tả và ảnh mặc định của mục, được lập chỉ mục.
   Nội dung của hai trang đọc từ kênh chính thức lúc chạy nên trang tĩnh chỉ ghi mô tả. Link mở một video (`?watch=`) và trang
   của một mùa (`/so-su-menh/95`) vẫn dùng thẻ của mục.
2. Bản đồ của mỗi chế độ có bản đồ đã xuất bản (`hasMap` trong `GET /game-modes`) có trang tĩnh, đọc thêm
   `GET /game-modes/{code}/map` (không theo vùng hay ngôn ngữ, một request mỗi bản đồ mỗi ngôn ngữ). Ảnh xem trước là ảnh nền
   của bản đồ, mô tả là phần tóm tắt nếu có. `/map` dẫn tới bản đồ đầu tiên như app.
3. Trang Build của từng tướng (`/vi/kho/build/airi`, mỗi dạng một trang với tướng có nhiều dạng) có trang tĩnh với tiêu đề
   "Build Airi", build đề cử và liên kết về trang tướng. Trang này vẫn `noindex` và không vào sitemap như `buildMeta` đã quyết
   định; trang tĩnh chỉ để link chia sẻ có thẻ đúng.
4. Bản cập nhật có ghi chú thay đổi dùng ảnh nền (splash) của tướng thay đổi mạnh nhất làm ảnh xem trước; app
   (`patch-detail-page.tsx`) ghi cùng ảnh đó vào head sau khi đọc xong tướng, dù đầu trang không còn vẽ ảnh nền. Bản cũ không
   đọc ghi chú vẫn dùng ảnh mặc định.
5. Trang tiếng Anh dùng `/images/og-default-en.jpg`: cùng thẻ mặc định nhưng dòng chữ là "Arena of Valor handbook". Cả hai
   ảnh vẽ lúc build (ADR-067).
6. Trang danh sách có tiêu đề thẻ kèm tên game ("Tướng Liên Quân Mobile", "Arena of Valor heroes") thay vì một chữ "Tướng":
   ứng dụng chia sẻ chỉ hiện `og:title`, không có tên site đi kèm. Tiêu đề trang (`<title>`) không đổi.

Chưa làm: mỗi video một địa chỉ riêng, trang riêng cho từng trang phục, và ảnh 1200×630 sinh riêng cho trang bị, phù hiệu, ngọc,
phụ trợ (icon 100×100 dưới mức 200×200 của Facebook nên Messenger bỏ ảnh).

## Bổ sung 25/12/2026: trang riêng cho từng Sổ sứ mệnh

Link tới một sổ (`/vi/so-su-menh/95`) trước đây chỉ có thẻ mô tả chung của mục, nên người nhận link không biết là sổ nào.

- Mỗi sổ có trang riêng, dựng từ cùng dữ liệu với trang trong app (`readBattlePasses`): danh sách sổ và phần thưởng ở
  `battle-pass-seasons.ts`, trang phục ở wiki-service, tên sổ trong tiêu đề video ở community-service.
- Job vì vậy đọc thêm một service (`COMMUNITY_API_TARGET`). Tên sổ là phần duy nhất lấy từ đó, nên community-service không trả lời
  thì job ghi cảnh báo và gọi sổ theo số thay vì dừng: quy tắc "API lỗi thì giữ trang cũ" chỉ áp dụng cho wiki-service. Job cũng
  không chờ community-service healthy.
- Đã cân nhắc ghi tên sổ vào `battle-pass-seasons.ts` để khỏi đọc thêm service: tên khi đó nằm ở hai nơi và sổ mới phải chờ một bản
  phát hành mới có tên, trong khi video của kênh có trước ngày sổ mở vài ngày.
