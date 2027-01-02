# SEO và xem trước liên kết

Lý do chọn cách làm này nằm ở [ADR-022](../../../../backend/docs/adr/ADR-022-wiki-static-prerender.md).

## Tạo trang tĩnh

Chạy trong `frontend/apps/aov-wiki`:

```sh
# 1. Build, không cần API
VITE_WIKI_URL=https://wiki.example.com pnpm build

# 2. Ghi trang tĩnh, sitemap.xml và robots.txt vào dist/ từ API công khai
VITE_WIKI_URL=https://wiki.example.com WIKI_API_TARGET=https://api-noi-bo pnpm prerender
```

- `VITE_WIKI_URL`: origin công khai, không có đường dẫn. Hai bước phải dùng cùng một giá trị. Thiếu biến này thì bản
  build chặn crawler và gắn `noindex`, còn `pnpm prerender` từ chối chạy.
- `WIKI_API_TARGET`: gốc của wiki-service, mặc định `http://localhost:8080`.
- `COMMUNITY_API_TARGET`: gốc của community-service, để đọc tên từng Sổ sứ mệnh từ tiêu đề video chính thức. Thiếu biến này
  hoặc service không trả lời thì trang của sổ gọi theo số ("Sổ sứ mệnh 95"), các trang khác không đổi.
- Bước 2 chạy lại được mà không cần build lại. Nội dung mới xuất bản chỉ có trang tĩnh sau lần chạy kế tiếp.
- Bước 2 đọc API lần lượt cho từng ngôn ngữ của Wiki (vi-VN rồi en-US) và đọc bảng slug `/slugs` một lần; bản lên đồ
  không có ngôn ngữ nên chỉ đọc một lần cho mỗi tướng.

Xem thử cục bộ theo đúng cách tra file của môi trường thật:

```sh
pnpm preview
curl http://localhost:5173/vi/tuong/airi
```

## Thêm một trang công khai

1. Thêm hàm dựng meta trong `src/lib/seo/page-meta.ts`.
2. Gọi `usePageHead(...)` trong trang. Truyền `null` khi dữ liệu đang tải; truyền `notFoundMeta(...)` khi không tìm thấy.
   Các trang danh sách trong thư viện đã được `libraryPageMeta` xử lý theo địa chỉ.
3. Thêm trang vào `buildStaticPages` trong `src/lib/seo/static-pages.ts`.
4. Nếu trang có thư mục gốc mới, thêm chữ của mục cho từng ngôn ngữ vào `SECTION_WORDS` trong
   `packages/ui/src/lib/wiki-routes.ts`, và thêm đường dẫn trong của thư mục đó vào `OWNED_DIRECTORIES` trong
   `scripts/prerender.mts`: trang chuyển tiếp của địa chỉ không tiền tố nằm ở đó, nên nội dung bị gỡ xuất bản được dọn
   đi.

Không dùng thẻ `<title>` hoặc `<meta>` trong JSX: chúng sẽ nằm song song với các thẻ do trang tĩnh ghi sẵn.

## Địa chỉ theo ngôn ngữ

Lý do nằm ở [ADR-039](../../../../backend/docs/adr/ADR-039-duong-dan-wiki-theo-ngon-ngu.md).

- Mỗi ngôn ngữ có địa chỉ riêng: tiền tố ngôn ngữ, chữ của mục và slug của mục theo ngôn ngữ đó. Ví dụ
  `/vi/tuong/ngo-khong` và `/en/hero/wukong`, `/vi/kho/phu-tro/cap-cuu` và `/en/armory/spells/heal`. Bản cập nhật giữ
  mã ngày ở mọi ngôn ngữ. Chữ của mục và hàm đổi địa chỉ nằm ở `packages/ui/src/lib/wiki-routes.ts`, dùng chung cho
  Wiki, Stream và Admin.
- Bên trong ứng dụng, route, trang và liên kết vẫn dùng đường dẫn trong không có ngôn ngữ (`/hero/wukong`,
  `/warehouse/spells/cap-cuu`); mã vẫn là định danh. `WikiRouter` (`context/wiki-address.tsx`) đưa cho route đường dẫn
  trong và đổi mọi `Link`, `navigate` sang địa chỉ của ngôn ngữ trang. Thẻ `<a>` viết tay, văn bản có liên kết và nút
  sao chép dùng `link()` của `useWiki()` hoặc `useWikiAddress().address()`; liên kết `destinations.wiki` của API đi qua
  `useWikiReferences`.
- Slug lấy từ `GET /api/wiki/v1/slugs`, câu trả lời được giữ trong trình duyệt. Địa chỉ có mã, slug của ngôn ngữ khác,
  chữ mục của ngôn ngữ khác hoặc slug cũ được thay (`replace`) bằng địa chỉ canonical. Trang tĩnh ghi sẵn đường dẫn
  trong (`data-internal-path`) nên hiện ngay; địa chỉ khác của một mục chờ bảng slug rồi mới hiện. Cách chọn nằm ở
  `src/lib/address-resolution.ts`.
- Đổi ngôn ngữ là mở cùng trang ở địa chỉ của ngôn ngữ kia. Trình duyệt lưu (`aov-wiki:browsing:v1`) ngôn ngữ đọc gần nhất
  (`locale`), để biết `/` và địa chỉ cũ dẫn tới đâu, và ngôn ngữ người đọc tự chọn (`picked`).
- Liên kết mở từ ngoài vào (ứng dụng nhắn tin, trang khác, địa chỉ dán tay) được thay bằng cùng trang ở ngôn ngữ của người
  nhận, kèm một dải có nút về ngôn ngữ cũ
  ([ADR-106](../../../../backend/docs/adr/ADR-106-lien-ket-mo-theo-khu-vuc-nguoi-nhan.md)). Bot, trình duyệt do chương trình
  điều khiển và người đi từ máy tìm kiếm luôn thấy đúng địa chỉ họ mở, nên chỉ mục không đổi. Cách nhận biết nằm ở
  `src/lib/arrival.ts`, cách đoán ngôn ngữ ở `src/lib/reader-home.ts`. Muốn mở đúng địa chỉ khi thử bằng tay thì chọn ngôn ngữ
  đó một lần.
- Trang tướng và kho không ghi `patch` mở ở phiên bản mà thị trường của người đọc đang chơi; `patch`, `season` và `region`
  không có với họ thì được bỏ khỏi địa chỉ (`context/wiki-context.tsx`). Liên kết trong trang không bao giờ ghi phiên bản được
  tự chọn này.
- Địa chỉ không tiền tố (`/`, `/hero/airi`, `/hero/<uuid>`, `/warehouse/items/<id>`, `?locale=en-US`) là trang chuyển
  tiếp: `public/address-redirect.js` chọn ngôn ngữ theo `?locale=`, rồi ngôn ngữ tự chọn, rồi ngôn ngữ đọc gần nhất,
  rồi tiếng Việt, và giữ query còn lại cùng hash. Khi phải dùng tới tiếng Việt, nó để lại một ghi chú trong phiên
  (`aov-wiki:unasked`) để ứng dụng đoán ngôn ngữ như với liên kết mở từ ngoài vào. Không có JavaScript thì `<noscript>` chuyển sang bản tiếng Việt. Canonical của trang chuyển tiếp là
  bản tiếng Việt. Slug cũ (`/vi/kho/trang-bi/ao-choang-cu`) dẫn về slug hiện tại của cùng ngôn ngữ. Trong ứng dụng, địa
  chỉ cũ được chuyển theo cùng thứ tự.
- Người đọc hay gõ `/wiki` vì Stream và Admin nằm trong thư mục, kể cả sau tiền tố ngôn ngữ. Caddy chuyển `/wiki` về
  `/` (trang chủ theo ngôn ngữ đã chọn), `/vi/wiki` về `/vi/`, và `/wiki/<địa chỉ>` hay `/en/wiki/<địa chỉ>` về địa chỉ
  đó khi bỏ `/wiki`, giữ query, bằng 302 (`infra/proxy/Caddyfile`). Ứng dụng đọc các địa chỉ này theo cùng cách, không
  phân biệt hoa thường, cho bản dev và liên kết trong ứng dụng.
- `/auth/*` giữ một địa chỉ cho mọi ngôn ngữ, vì nhà cung cấp đăng nhập trả người đọc về đó.
- Canonical không bao giờ có query string. `region`, `season`, `patch` và các bộ lọc chỉ đổi cách xem.
- Trang mà nội dung chính rơi về ngôn ngữ khác thì `noindex` và không vào sitemap: mục kho chưa có bản dịch, mục chưa có
  slug ở ngôn ngữ đó (backend chỉ cho slug khi có tên thật của ngôn ngữ đó), chế độ chơi, bản cập nhật tiếng Việt. Trang
  có bản riêng ở hai ngôn ngữ ghi `hreflang` cho cả hai và `x-default` là bản tiếng Việt, trong trang tĩnh và trong
  sitemap. Ứng dụng giữ các thẻ này trên trang đầu tiên; điều hướng sau đó không ghi `hreflang`.
- Kho trang bị dùng `/<tiền tố>/<kho|armory>/<tab>` và thêm `/<slug>` cho từng mục. Liên kết cũ dạng `?tab=&item=` được
  chuyển hướng.
- Tướng nhiều dạng (ADR-024, ví dụ Flowborn) dùng `/vi/tuong/flowborn` cho dạng mặc định và `/vi/tuong/flowborn/mid` cho
  dạng khác; dạng không có slug riêng. Mỗi dạng có trang tĩnh và canonical riêng. Mã và UUID cũ của dạng
  (`/hero/flowborn-ad`, `/hero/<uuid dạng>`) là trang chuyển tiếp; trong ứng dụng, chúng được chuyển hướng `replace`. Đổi
  dạng giữ vị trí cuộn và kỹ năng đang mở.
- Liên kết nội bộ không ghi `region` khi trùng giá trị Wiki tự chọn (`implied` trong `context/wiki-context.tsx`), nên
  địa chỉ crawler gặp trùng với canonical.
- Mỗi mục trong kho là một liên kết `<a>` tới trang riêng của mục. Bấm chuột trái mở bảng chi tiết tại chỗ; mở tab mới
  hoặc crawler đi tới trang riêng của mục. Trang mục lấy tên mục làm `h1`.

## Tiêu đề, dữ liệu có cấu trúc và ảnh xem trước

- Tiêu đề nói tên game: "Liên Quân" (tiếng Anh "Arena of Valor"). Trang tướng có bản lên đồ đã công bố thì ghi
  "lên đồ, bảng ngọc, kỹ năng"; trang và `pnpm prerender` cùng đọc `/builds` để biết.
- `headTags` ghi một khối JSON-LD: `WebSite` và `Organization` ở mọi trang, `BreadcrumbList` khi meta có `breadcrumbs`,
  `Article` khi meta có `published` (bản cập nhật). Thêm `breadcrumbs` khi dựng meta cho trang chi tiết mới.
- Trang tĩnh của tướng có mô tả mọi kỹ năng và bản lên đồ đầu tiên của từng nguồn, kèm liên kết tới trang bị.
- Ảnh xem trước mặc định là thẻ của trang, mỗi ngôn ngữ một ảnh (`/images/og-default.jpg`, `/images/og-default-en.jpg`,
  1200×630, `SITE_CARD_FILES` trong `src/lib/share-cards.ts`). Ảnh không nằm trong repo: `pnpm build` vẽ vào `dist/`
  sau Vite (`scripts/site-cards.mts`, bố cục ở `scripts/share/draw-site.mts`). Trang có ảnh riêng thì dùng ảnh đó.
- Tên và logo trên mọi ảnh chia sẻ (thẻ của trang, ảnh trang bị, build, đội hình) lấy cùng nguồn với header: tên ở
  `packages/ui/src/lib/product-names.ts`, logo ở `src/lib/wiki-logo.ts`, màu chữ là `--aov-brand-wiki-*` của
  `tokens.css` (`scripts/share/brand.mts`). Đổi tên hay logo chỉ sửa hai file đó; `pnpm lint` báo nếu `index.html`
  hoặc `wiki.css` còn tên file logo cũ, hay màu trong `brand.mts` lệch `tokens.css`. Địa chỉ ảnh trang bị có tên và
  logo trong mã băm `v=`, nên app chat lấy ảnh mới.
- Mỗi Sổ sứ mệnh có trang riêng `/vi/so-su-menh/<số>` với tên sổ, ngày, các trang phục kèm tướng và ảnh của trang phục giá
  trị nhất, hoặc của tướng khi cấp cao nhất tặng tướng (`battlePassMeta`, dữ liệu qua `passMetaSource` trong `src/lib/battle-pass-meta.ts`). Nút chia sẻ cạnh tên sổ luôn
  đưa địa chỉ này, kể cả khi đang mở `/vi/so-su-menh`.
- Link tới một build có xem trước riêng: service `share-cards` (`scripts/share-server.mts`, ADR-066) thay thẻ mô tả của trang
  Build bằng tên từng món và vẽ ảnh `/share/build/<ngôn ngữ>/<tướng>.jpg`. Chữ và luật đọc build nằm ở
  `features/warehouse/build/shared-build.ts`, bố cục ảnh ở `scripts/share/draw-build.mts`. Chạy trên máy lập trình:
  `pnpm share-cards` (địa chỉ mặc định ở `scripts/share-local.env`, biến đặt sẵn trong terminal được ưu tiên). Dev server của
  Wiki và Stream chuyển `/share/` sang cổng 8097, nên bảng chia sẻ có ảnh ngay; không chạy thì bảng chỉ có chữ.
- Trang một trang bị, phù hiệu, ngọc, phụ trợ dùng ảnh vẽ riêng làm `og:image` (`card` của `PageMeta`, ADR-067):
  `/share/entry/<phần>/<ngôn ngữ>/<mã>.jpg?v=<mã băm>`, chữ trên ảnh ở `src/lib/share-cards.ts`, bố cục ở
  `scripts/share/draw-entry.mts`. JSON-LD và sitemap vẫn dùng icon (`image`). Link tới trang Xếp đội hình có `u=` có
  thẻ và ảnh của đội hình (`features/modes/shared-lineup.ts`, `scripts/share/draw-lineup.mts`) theo cùng đường với link
  build.
- Trang một bản cập nhật dùng ảnh vẽ riêng làm `og:image`, còn JSON-LD giữ tranh của tướng (ADR-087). Link tới một phần
  hay một mục của bản (`?part=`, `?hero=`, …) có thẻ và ảnh của đúng chỗ đó: chữ ở `features/updates/shared-patch.ts`, bố
  cục ở `scripts/share/draw-patch.mts`, ảnh ở `/share/patch/<ngôn ngữ>/<mã bản>.jpg?hero=…`. Máy tìm
  kiếm chỉ lập chỉ mục trang của bản: link có query mang `noindex`.
- Sitemap ghi `image:image` cho ảnh của trang, và `lastmod` của trang danh sách theo mục mới nhất trong đó.

## Stream

Trang tĩnh của Stream do `stream-prerender` viết (ADR-062). Mỗi trang gọi `<StreamHead title description noindex>` (`components/stream-head.tsx`);
trang tài khoản, quản lý, lời mời, đăng nhập và địa chỉ không có trang đều `noindex`. Canonical lấy origin từ
`VITE_WIKI_URL` cộng đường dẫn gốc của bản build (`/stream/`); thiếu biến này thì mọi trang `noindex`.

Link vào một ván (`/matches/<series>?game=…`, thêm `player=`, `fight=` hoặc `at=`) có thẻ và ảnh riêng, trang trận có ảnh vẽ hai đội
và tỷ số (ADR-104). Chữ ở `aov-stream/src/lib/seo/moment-meta.ts` và `match-card.ts`, dùng chung cho bảng chia sẻ, trang tĩnh
và `share-cards`; bố cục ảnh ở `aov-stream/scripts/share/`. `canonical` luôn là trang của trận, `og:url` là link đã gửi
(`sharedPath` của `StreamPageMeta`).
