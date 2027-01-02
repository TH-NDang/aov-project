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
    Nút "Sao chép liên kết" trong phòng xem trận giữ nguyên: link đó phát từ đúng giây đang xem. Từ
    ADR-104 nút này là bảng chia sẻ chung, cho chọn cả trận, ván, giao tranh hay giây đang xem.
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

## Bổ sung 25/12/2026: tên, logo trên ảnh và mạng xã hội trong tấm chia sẻ

Chủ dự án thấy ảnh chia sẻ dùng khiên vàng cũ (`aov-mark.svg`) và chữ khác header, và muốn đổi tên hay logo sau này
thì phần chia sẻ vẫn đúng. Chủ dự án cũng muốn tấm chia sẻ có một mẫu chung với các mạng xã hội.

- **Một nguồn cho tên và logo**: tên ở `packages/ui/src/lib/product-names.ts` (cùng dạng với PR đổi tên AthaHub), logo
  Wiki ở `apps/aov-wiki/src/lib/wiki-logo.ts`. Header, footer, dữ liệu có cấu trúc và mọi ảnh vẽ đọc từ đó. Ảnh vẽ chữ
  như `PublicAppWordmark` (thương hiệu màu ink, tên sản phẩm màu accent ánh nhẹ) cạnh logo trong ô bo góc
  (`scripts/share/brand.mts`). `index.html` và `wiki.css` không import được nên `pnpm lint` kiểm chúng ghi đúng file logo,
  và kiểm màu của `brand.mts` khớp `--aov-brand-wiki-*` trong `tokens.css`.
- **Ảnh mặc định vẽ lúc build**: `og-default.jpg` không còn là ảnh vẽ tay trong repo. `pnpm build` vẽ vào `dist/` sau
  Vite (`scripts/site-cards.mts`), mỗi ngôn ngữ một ảnh (`og-default.jpg`, `og-default-en.jpg`) vì chữ nằm trong ảnh.
  Đây không phải việc của job ghi trang tĩnh nên không đụng luật "job không tải package trước renderer".
  Stream vẽ thẻ của mình cùng cách (PR #346): `seo-shell.mts` chạy `apps/aov-stream/scripts/site-cards.mts` sau Vite,
  với tên Stream, logo cú và màu theme tối của Stream (`STREAM_*` trong `brand.mts`, `pnpm lint` của Wiki kiểm chúng
  khớp `tokens.css`).
- **Mã băm ảnh kho có tên và logo**: `v=` của ảnh kho tính cả tên và đường dẫn logo, nên đổi tên hay logo thì ứng dụng
  chat lấy ảnh mới. Ảnh build và đội hình giữ địa chỉ theo nội dung (chỉ có thương hiệu khi không có tướng).
- **Mẫu chung của tấm chia sẻ** (Wiki và Stream dùng chung `SharePanel`): xem trước, ô địa chỉ với nút Chép (hành động
  chính), rồi lưới 4 cột: Facebook, X, Threads, Telegram, WhatsApp, Reddit, Email và "Khác" (bảng chia sẻ của máy). Địa
  chỉ từng mạng ở `packages/ui/src/lib/share-targets.ts`, đều là dạng mạng đó công bố. Zalo, Messenger, Discord không
  có địa chỉ chia sẻ không cần khóa ứng dụng (Zalo cần mã Official Account, Messenger cần `app_id` và không chạy trên
  điện thoại), nên đi qua "Khác" trên điện thoại hoặc Chép. Biểu tượng một màu theo chữ của tấm, lấy từ Simple Icons
  (CC0). Tấm cao hơn chỗ trống quanh nút thì cuộn bên trong cửa sổ.

## Bổ sung 25/12/2026: ảnh xem trước của các trang mục

Chủ dự án muốn link của một trang mục (Ngọc, Phụ trợ, …) có ảnh xem trước của chính trang đó, không chỉ ảnh logo của
site.

- **Trang nào có**: mọi trang mục trong `SECTIONS` (`isCardSection`), trừ Ghi chú cập nhật vì mỗi bản cập nhật đã có
  ảnh riêng. Trang danh sách trong ứng dụng và trang tĩnh cùng lấy từ `sectionMeta`, nên `og:image` là ảnh của mục;
  dữ liệu có cấu trúc vẫn giữ ảnh của site. Trang con dựng trên đầu trang của mục (một trang phục, một build) bỏ ảnh của
  mục để giữ ảnh riêng.
- **Ảnh vẽ ở dịch vụ share-cards**: `/share/section/<mục>/<vi|en>.jpg?v=<mã>`, 1200×630. Bên trái tên game, tên mục,
  một câu ngắn của riêng ảnh và thương hiệu; bên phải một cảnh riêng cho từng mục, không xếp hàng xếp cột (chủ dự án góp
  ý cùng ngày: câu chữ khô, mọi mục cùng một kiểu lưới):
  - Trang bị: tường icon nghiêng như ảnh trưng bày cũ của trang Trang bị (xoay -32°, ngả ra sau, mờ dần ra mép).
  - Phù hiệu: bốn băng rôn nghiêng theo màu từng hệ, mỗi băng có icon và tên hệ (đọc `/enchantment-branches`).
  - Ngọc: ba đĩa màu đúng như `ArcanaMark` vẽ, không cần ảnh: Đỏ ở trên, Xanh bên trái, Tím bên phải.
  - Phụ trợ: Tốc biến lớn ở giữa, Trừng trị và Gầm thét hai bên, mỗi phép kèm việc nó dùng để làm; phép đã bỏ khỏi game
    thì không vẽ.
  - Trang phục: quạt bốn chân dung trang phục mới ra nhất, bộ mới nhất nằm trên, góc mỗi thẻ có mặt tròn của tướng
    (`heroHead`) để biết trang phục của ai.
  - Tướng: bốn lát chân dung cắt chéo như màn chọn tướng, bốn tướng ra mắt gần nhất trước (đọc `/hero-releases` của
    khu vực trang tĩnh; tướng có dạng tính theo dạng đầu tiên), thiếu ngày thì lần lượt từng vai trò. Chân dung
    (278×436) vẽ gần đúng cỡ gốc từ trên xuống, phần dưới chìm vào nền, để không bị phóng to mà mờ.
  - Build: khung sáu ô, vài trang bị đã vào ô và một món đang bay vào ô kế tiếp.
  - Mục khác (Chế độ chơi, Bản đồ, Thuật ngữ, Video, …) và mục mà danh mục trống: biểu tượng của mục trong menu Wiki vẽ
    lớn, nghiêng, tràn mép dưới. Hình Game Icons nằm ở `packages/ui/src/lib/game-icon-paths.ts` (không có React) để dịch
    vụ vẽ được.
- **Câu chữ nằm trong `scripts/share/section-card.mts`**, khác dòng mô tả của trang (mô tả cho Google, câu của ảnh viết
  như người chơi nói). Dù ảnh chỉ vẽ `vi` và `en`, lint sổ cụm từ vẫn đòi các câu này có trong sổ tiếng Trung, Thái,
  Indonesia, nên chúng có ở đó.
- **Mã `v=` theo tên mục, không theo danh mục**: mã tính từ mục, tên mục theo ngôn ngữ của ảnh, phiên bản cách vẽ
  (`SECTION_CARD_LOOK`, gồm cả câu chữ của ảnh) và thương hiệu. Trang biết địa chỉ ảnh mà không phải đọc danh mục. Danh
  mục đổi thì dịch vụ vẽ lại ảnh ở cùng địa chỉ (ảnh giữ trong dịch vụ theo mã của chính thẻ), còn ứng dụng chat cập
  nhật khi nó tự lấy lại ảnh. Đổi cách vẽ hay câu chữ thì tăng `SECTION_CARD_LOOK`.
- Như ảnh kho, tiếng Trung, Thái, Indonesia dùng ảnh tiếng Anh vì phông của ảnh không có chữ của các tiếng đó; dịch vụ
  chỉ vẽ `vi` và `en`, địa chỉ khác trả 404.
