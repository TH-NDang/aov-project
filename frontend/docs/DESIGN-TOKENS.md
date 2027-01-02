# Thiết kế dùng chung cho 3 app

Wiki, Stream và Admin là một họ sản phẩm nên dùng chung màu, phông chữ, bo góc và cách dựng bề mặt. Nguồn duy nhất là
`packages/ui/src/styles/tokens.css`; `globals.css` ánh xạ các token này sang biến của shadcn, còn `wiki.css` và
`stream.css` chỉ đặt tên lại, không khai báo giá trị màu riêng. Hai ngoại lệ: phần phủ lên ảnh (xem bên dưới) và màu
trắng của thẻ, menu Stream ở giao diện sáng, vì bộ màu chung chưa có màu trắng riêng cho Stream.

## Màu

- Mỗi màu dùng `light-dark()`, nên tự theo `color-scheme` mà từng app đang đặt: Wiki luôn tối, Stream và Admin theo lựa
  chọn của người xem hoặc hệ thống. Không viết lại bảng màu cho chế độ tối.
- Tiện ích hoặc trình duyệt tự làm tối trang tô lại nền sáng theo cách riêng, làm mất đường kẻ, nền nút và màu logo.
  Khi giao diện sáng mà chữ của trang bị đổi thành sáng, Stream và Admin tự chuyển sang giao diện tối của mình
  (`@aov/ui/lib/forced-dark`), không cần biết tiện ích nào, rồi đặt thẻ `darkreader-lock` để Dark Reader đứng ngoài;
  sau đó nút đổi giao diện của trang quyết định. Wiki luôn tối nên có sẵn thẻ này trong `index.html`. Không chỉnh từng
  màu cho hợp một tiện ích.
- Màu nhấn là `--aov-accent`: vàng trên Wiki và Admin; Stream dùng oải hương dịu của lông cú (xanh tím đậm ở giao diện
  sáng); vàng mắt cú chỉ còn trong logo. Mỗi màn hình chỉ nên có một nút chính dùng màu này; trên Stream nút chính là
  màu mực (`--hub-action`), xem bên dưới.
- Stream đơn sắc (chủ dự án, 20/12/2026: "không quá tím, dùng đơn sắc, chỗ cần nhất thì nhấn ở chữ, icon hoặc màu
  nhẹ"): nền, thẻ, đường kẻ và chữ là xám trung tính không ánh màu (`--aov-stream-night`, `-dusk`, `-graphite`,
  `-grey`, `-mist`, `-ink`, `-snow`). Màu nhấn chỉ mang nghĩa "đang chọn" (chip, bộ lọc, mục đang ở) và vài dấu
  cần nhất (ghim, đang cấm chọn, mốc giờ bấm được, theo dõi), dưới dạng màu chữ, icon, vạch mảnh, viền nhạt
  `--hub-accent-border` hoặc nền nhạt `--hub-accent-soft`; không tô đặc khối màu nhấn. Nút chính duy nhất (gửi, theo dõi,
  đăng, xem) tô đặc `--hub-action`: đen ở giao diện sáng, trắng ở giao diện tối, chữ `--hub-on-action`; thành phần dùng
  chung của `@aov/ui` nhận nó qua `--public-action`. Liên kết và nút chữ là `--hub-text`; rê chuột thì chữ sáng hẳn và
  gạch chân, nền rê chuột là `--hub-hover`, không đổi sang màu nhấn. Nhãn nhỏ là `--hub-text-soft`, icon nhỏ
  `--hub-muted` (cả icon của `MetaFacts`). Màu trạng thái, màu hai phe, vàng của nhà vô địch và màu của dữ liệu game
  vẫn giữ màu riêng; màu phép thuật của trang bị và chỉ số là `--aov-game-magic`, không lấy màu nhấn của Stream.
  Sân khấu (`Stage`: đầu trang của giải, trận, đội, tuyển thủ) theo giao diện, không tối cố định: nền `--stage-ground`,
  chữ trên đó là màu chữ của giao diện, dải và ô chìm `--stage-well`, kính trên ảnh `--stage-glass`. Chỉ thứ đứng trên
  video (`.tn-night`: phòng xem, trình phát nhỏ, máy nghe nhạc) mới giữ nền tối ở cả hai giao diện.
- Màu trạng thái (`--aov-success`, `--aov-danger`, `--aov-warning`, `--aov-info`, `--aov-live`) chỉ mang ý nghĩa trạng
  thái, không dùng để trang trí: xanh lá là tăng sức mạnh hoặc thắng, đỏ là giảm sức mạnh hoặc thua, xanh dương là điều
  chỉnh, cam là làm lại, `--aov-live` là đang phát trực tiếp.
- Giá bằng vàng trong game và đồng vàng đứng cạnh giá dùng `--aov-game-gold`, màu hổ phách của đồng vàng trong game,
  không dùng màu nhấn.
- Các cặp chữ/nền chính đạt tỉ lệ tương phản AA (từ 4.5:1) ở cả hai chế độ, kể cả chữ mờ (`--aov-muted`). Chữ mờ chỉ
  đặt trên nền trang hoặc nền thẻ, không đặt trên nền đã tô màu. Khi đổi màu phải kiểm tra lại.
- Màu cố định chỉ còn ở phần phủ lên ảnh: lớp tối dưới chữ và nút nằm trên ảnh tướng, chữ trên ảnh bìa. Ảnh là nội dung
  nên giữ tông riêng. Màu mạnh trên trang chỉ đến từ ảnh và icon của game.
- Wiki và Stream mỗi app có bộ màu riêng trong `tokens.css`: `--aov-wiki-*` và `--aov-stream-*` (màu logo cú). `wiki.css`
  và `stream.css` gán bộ màu này vào các token chung, nên các thành phần dùng chung tự theo. Admin giữ bảng màu gốc.
  `--aov-stream-blue`, `--aov-stream-red`, `--aov-stream-green`, `--aov-stream-rose` chỉ dùng trên sân khấu của Stream:
  giá trị tối của `--aov-info`, `--aov-live`, `--aov-success` và `--aov-danger`, cho bên xanh, bên đỏ, thắng và thua.
- Ba hạng đầu của một bảng dùng `RankBadge` (`@aov/ui/components/rank-badge`) với `--aov-medal-gold`,
  `--aov-medal-silver`, `--aov-medal-bronze` và số `--aov-on-medal`, cùng màu kim loại ở cả hai giao diện. Dòng của ba hạng
  đầu nằm trên dải màu huy chương nhạt dần; đội đứng đầu có dòng cao, logo và tên lớn hơn. Hạng chung như "3–4" và bảng
  chưa đấu trận nào không có huy chương. Trên Stream hạng dừng bước cũng không có; ở tab Lịch thi đấu các hàng cao
  bằng nhau để đường của cuộc đua chạy vào giữa hàng, không có dải màu, huy chương chỉ có khi giai đoạn đã xong, và khi
  ấy đường của hạng nhất cũng màu `--aov-medal-gold`, dày 3px (pha với màu mực ở giao diện sáng).
- Hạng giải dùng `TierEmblem` (`@aov/ui/components/tier-emblem`) ở Stream và Admin: mỗi hạng một hình dáng (S đội vương
  miện, A có cánh, B khiên, C khiên ngắn, D vòng rỗng) và một màu `--aov-tier-s` đến `--aov-tier-d`, nên vẫn phân biệt được
  khi không thấy màu. Tên hạng viết "Hạng S", không viết "S-Tier".
- Vòng càng gần chức vô địch càng nổi: bán kết viền đậm hơn, chung kết nhánh dùng màu nhấn, chung kết tổng viền và chữ
  `--aov-medal-gold` kèm cúp (`RoundLabel`, `roundWeight`). Chữ vàng chỉ là `--aov-medal-gold` trên nền tối; ở giao diện
  sáng nó là `--aov-game-gold` pha 65% với màu chữ, để đọc được 4.5:1 (tên vòng, đội thắng chung kết tổng, "Vô địch"
  của hành trình, bảng vàng của hệ thống giải). Theo một đội trên nhánh đấu: đường liền là thắng đi tiếp, đường đứt màu
  đỏ là rơi xuống nhánh thua, đường vàng là hành trình của nhà vô địch; các trận không có đội đó lùi lại bằng chữ mờ
  (`--hub-muted`), chỉ logo và viền nhạt đi, nên chữ vẫn đọc được. Ở tab Lịch thi đấu, đội được theo còn
  có đường màu nhấn 4px trong cuộc đua với mỗi trận một chấm (thắng đặc, thua rỗng), các đường khác mờ đi; hàng của đội
  trong bảng, hàng và cột của đội trong Đối đầu có nền nhấn nhạt.
- Trong thống kê của giải trên Stream, ván thắng là `--stat-won` (xanh lá của `--aov-success`) và ván thua là
  `--stat-lost` (đỏ của `--aov-danger`), như màu trạng thái ở mọi nơi (chủ dự án chọn ngày 2026-12-06). Người khó phân
  biệt đỏ và lục vẫn đọc được vì màu không đứng một mình: vạch từng ván thắng đứng trên đường kẻ, thua treo dưới; thanh
  hai khúc luôn đặt thắng trước và ghi số cạnh thanh. Số đặt trên hai màu này dùng `--stat-on`: chữ kem ở giao diện
  sáng, chữ đêm ở giao diện tối (từ 4.5:1 trở lên). Lượt cấm có màu riêng `--draft-ban`: đồng của `--aov-medal-bronze`,
  pha với màu mực ở giao diện sáng và màu đêm ở giao diện tối, tô đặc ở mọi thanh, cột, viền và chú thích, để không bị
  đọc thành chỗ trống. Cấm mà đội khác dành cho một đội là `--draft-ban-soft`, đồng nhạt hơn; số đặt trên màu đồng dùng
  chữ tối `--aov-stream-dusk` (đạt 4.5:1 ở cả hai giao diện). Đỏ của ván thua gần đỏ của bên đỏ, nên nơi nói về bên
  của bản đồ luôn có chữ, vị trí hoặc ô màu trước tên bên. Mặt tướng bị cấm vẫn là hình xám có huy hiệu đỏ
  (`BAN_FACE`, xem `RESPONSIVE.md`).
- Bộ màu Wiki "Đêm dịu": nền than chì gần như trung tính (không ánh xanh), thẻ sáng hơn nền một bậc, dấu nhấn vàng
  champagne dịu, luôn tối; màu mạnh để dành cho ảnh tướng và icon. `wiki.css` gán: nền trang `--aov-bg`, thẻ `--aov-surface`, rê chuột và điều khiển `--aov-raised`, ô chìm
  `--aov-sunken`, đường kẻ `--aov-line` và `--aov-line-strong`, chữ `--aov-text`, `--aov-text-soft`, `--aov-muted`, nhấn
  `--aov-accent` và `--aov-accent-strong`. Bảng nổi (popover, menu) lấy `--aov-raised` làm nền, nên mục được đánh dấu
  bên trong lên thêm một bậc (`--aov-wiki-panel-high`). Bảng trượt (drawer, bảng mục lục, bảng tùy chọn) lấy bậc của thẻ
  `--aov-surface`, để trên điện thoại nó đứng cùng thanh trên đặc và nền trang chứ không thành một mảng xám; ô chọn bên
  trong lên một bậc `--aov-raised` (chủ dự án chọn ngày 20/12/2026).
- Stream đặt tên lại các token chung thành `--hub-*` ở đầu `stream.css` và chạy được ở cả giao diện sáng lẫn tối. Thanh
  trên và chân trang theo giao diện; thanh ngay dưới thanh trên dùng `--hub-subbar` (trắng ngả xám ở giao diện sáng). Logo đội và giải nằm trên ô `--hub-plate`, đổi theo giao diện: nhạt ở giao diện
  sáng, than chì ở giao diện tối. `ThemedLogo` chọn bản logo vẽ cho nền đó.
- Chữ AOV WiKi và AOV Stream trong menu chuyển ứng dụng giữ màu riêng của từng sản phẩm ở mọi app: `--aov-brand-wiki-*`,
  `--aov-brand-stream-*` trong `tokens.css`. Các thành phần dùng chung trong `packages/ui` chỉ đọc token, không gõ màu.
- Biểu đồ một chuỗi số liệu dùng `--chart-1` (lấy từ `--aov-chart`); các chuỗi tiếp theo lấy `--aov-chart-2` đến `--aov-chart-5`. Ở bảng màu gốc, màu này tối hơn màu nhấn vì màu
  nhấn quá sáng cho mảng đặc trên nền tối; Wiki dùng chính màu vàng của mình.

## Chữ

- Phông Be Vietnam Pro (`@fontsource/be-vietnam-pro`), được thiết kế cho dấu tiếng Việt. Giữ đủ bốn trọng số 400, 500,
  600, 700 (27/11/2026): bỏ 500 chỉ bớt khoảng 34 KB ở lần mở đầu mà đổi nét chữ ở hơn 80 chỗ.
- Mỗi trọng số gồm ba tệp theo bộ chữ (latin, latin-ext, vietnamese); trình duyệt chỉ tải tệp có chữ đang hiện, nên
  đang đọc tiếng Việt mà đổi sang tiếng Anh thì không tải thêm phông. Wiki và Stream tải trước bản 400 latin và vietnamese
  (`tooling/font-preload.mts`).
- Trong lúc phông đang tải, chữ hiện bằng Arial (Windows, macOS, iOS) hoặc Roboto (Android) đã chỉnh cỡ theo Be Vietnam
  Pro (`packages/ui/src/styles/font-fallback.css`), để dòng xuống hàng như cũ và chữ không nhảy khi phông về. Đổi phông
  chính thì đo lại các số trong tệp đó.
- Chữ ngoài bộ Latin đi theo phông của máy, đứng sau trong `--aov-font-sans`. Khi có bản tiếng Thái, thêm Noto Sans Thai
  ngay sau Be Vietnam Pro; tiếng Trung, Nhật, Hàn dùng phông của máy, không tải phông. Không dùng tệp phông nặng hàng
  MB; phông tiêu đề riêng, nếu có, phải có giấy phép dùng tự do và chỉ giữ các chữ cần dùng. `lang` của trang đổi theo
  ngôn ngữ đang chọn, để máy vẽ đúng nét chữ Trung, Nhật, Hàn.
- Wiki dùng các vai trò trong `apps/aov-wiki/src/styles/typography.css` thay vì tự chọn cỡ: `--wiki-type-page` (28/36
  đậm, 22/28 trên compact), `--wiki-type-section` (18/24), `--wiki-type-entry` (15/22 đậm vừa), `--wiki-type-category`
  (14/20 đậm vừa), `--wiki-type-body` (15/24), `--wiki-type-prose` (16px, dòng 1.7, cho phần đọc dài),
  `--wiki-type-meta` (13/18). Trên compact tiêu đề mục và tên mục nhỏ đi một chút. Tiêu đề mục là chữ sáng trơn
  (`--aov-text`), cùng cỡ và độ đậm `--wiki-type-section`, không tô vàng, như tiêu đề của HoYoLAB Wiki (chủ dự án,
  29/11/2026). Đường kẻ dưới tiêu đề mục là `--wiki-section-rule`: một đường mảnh trơn, không chấm (từ 19/12/2026). Màu vàng `--aov-wiki-gold` và màu cam cảnh báo `--aov-wiki-warning` được làm dịu ngày 29/11/2026 (bớt bão hòa, giữ độ sáng) vì chủ dự án thấy chói mắt.
- Stream: 28/36 cho tiêu đề trang (22/28 trên compact), 22/28 cho tiêu đề mục (18/24 trên compact), 17/24 cho tiêu đề
  thẻ ở cột phụ, 14/20 cho nội dung, 15/20 cho tên trong hàng, 13/18 cho chữ phụ, 12/16 cho nhãn. Bài đăng: chữ 15/25,
  tiêu đề 20/27, tin tức 26/33, lời nhắn ngắn 22/31, số ngày 44/46 (18/25, 21/28, 19/27 và 20/26 trên compact). Trên sân
  khấu: tên trang 42/48, tên giải 34/42, tên đội 28/34, tỷ số 76/80 (25/30, 22/28, 15/20 và 48/56 trên compact).
- Không có chữ nào nhỏ hơn 12px. Số cần thẳng hàng dùng `font-variant-numeric: tabular-nums`.
- Admin giữ thang 12/14/16/24 và các lớp `type-*` theo `AGENTS.md`.

## Hình khối và bề mặt

- Bo góc: 6px cho điều khiển (`--aov-radius-control`), 10px cho thẻ (`--aov-radius-card`), 14px cho ảnh lớn
  (`--aov-radius-media`), 4px cho dấu nhỏ (`--aov-radius-mark`), 8px cho menu (`--aov-radius-menu`), 18px cho ngăn kéo
  (`--aov-radius-sheet`); chip và công tắc bo tròn hẳn (`--aov-radius-pill`). Cái gì vốn là hình tròn thì viết `50%`.
- **Stream và Wiki: vùng thì vuông góc, thứ bấm được thì bo nhẹ** (chủ dự án, 2/1/2027, theo phần đội hình của phòng xem;
  cùng ngày nói thêm: chỗ nào cũng vuông thì khó chịu). Vuông góc: thẻ, khung, bảng, menu, ngăn kéo, ảnh tướng, trang bị,
  logo, ảnh bài viết. Bo nhẹ một kiểu duy nhất (`--aov-radius-control`): nút, chip, ô tìm, ô nhập, công tắc, tab. Tròn: ảnh
  đại diện của người và kênh, thứ game vẽ tròn (phép, ngọc, phù hiệu, mục tiêu lớn), chấm, nút phát, núm kéo.
- Cách đặt: `apps/aov-stream/src/stream.css` và `apps/aov-wiki/src/wiki.css` đặt các token `menu`, `card`, `media`, `sheet`
  về `0px` và cho `pill` bằng `control`, nên một chỗ đổi là cả app đổi, kể cả phần mượn từ `@aov/ui`. Stylesheet không tự
  ghi số px cho góc: dùng token hoặc `50%` (`packages/ui/lint/corners.ts` bắt lỗi này), và ảnh nhỏ vẫn dùng token thẻ.
  Ổ biểu tượng lục giác, dải tên nghiêng của bản cập nhật và những hình khác vẽ theo game vẫn giữ.
- Tiêu đề và icon đứng một mình thì không có khung (chủ dự án, 2/1/2027): tên tướng bấm được để đổi tướng, tên giải bấm được
  để đổi giải, nút icon trên đầu trang. Rê chuột hay bấm vào mới hiện nền. Icon nằm trên ảnh bìa thì có nền tròn mờ.
- Khung của Stream: nền nhạt `--hub-surface`, viền mảnh 1px `--hub-border`, rê chuột thì nền `--hub-hover`; không bóng, không
  vạch màu. Một danh sách để trần thì vào một khung như vậy, các hàng ngăn nhau bằng đường 1px (`.tn-fact-list` cho các hàng
  số liệu của giải). Khung chạy sát hai mép màn hình điện thoại thì bỏ viền hai bên.
- Không lồng khung trong khung, và không dùng một khung cho mọi chỗ. Cách trình bày từng loại nội dung nằm trong `RESPONSIVE.md`.
- Một mục gồm tiêu đề và nội dung nằm thẳng trên nền trang; chỉ thứ bấm được hoặc nhóm cần
  tách biệt mới là thẻ. Bên trong một thẻ, các phần ngăn nhau bằng khoảng trống hoặc đường kẻ mảnh, không bằng thẻ khác.
- Trên Wiki và Admin, thẻ dùng màu nền `--aov-surface`, không thêm viền và bóng (Stream: xem trên). Trạng thái rê chuột dùng `--aov-raised`. Trên Wiki, thứ được rê chuột qua không nhích lên hay nảy lên (chủ dự án, 29/11/2026): chỉ đổi màu nền hoặc viền; ảnh bên trong cũng không phóng to (chủ dự án, 29/11/2026). Thẻ đang chọn có
  viền 1px màu nhấn (Wiki: xám sáng) và nền nhấn rất nhạt. Trên Stream, một trận trong lưới (`.tn-match`) là một khung như
  mọi khung khác; trận đang trực tiếp có viền đỏ.
- Các hàng của một danh sách ngăn nhau bằng đường 1px `--aov-line`.
- Trang Giải đấu và Hệ thống giải của Stream không dùng đường kẻ để phân mục (chủ dự án, 24/12/2026): mỗi nhóm (một ngày
  đấu, một nhóm giải) là một khung nền `--panel` có dải tên nền `--panel-head`; bên trong chỉ ngăn bằng khoảng trống. Trên
  điện thoại khung chạy sát hai mép.
- Trên Wiki mọi đường viền chỉ một màu xám (chủ dự án, 29/11/2026): viền, vòng chọn, vành khung game, đường kẻ và
  vòng focus lấy một trong ba mức khai báo ở `apps/aov-wiki/src/wiki.css`: `--wiki-edge` (cùng độ sáng
  với màu vàng, nên viền giữ độ nặng), `--wiki-edge-bright` (mục đang chọn, focus bằng bàn phím) và `--wiki-edge-dark`
  (mặt tối của khung). Màu vẫn nằm ở chữ, dấu, nền nhạt và ảnh: thẻ đang chọn có viền xám sáng trên nền vàng rất nhạt,
  hệ phù hiệu hay loại thay đổi tô màu ở chữ và nền chứ không ở viền. Không có quầng sáng màu quanh viền. Ngoại lệ là
  dữ liệu game vẽ thành viền: màu hai phe và đường đi trên bản đồ, màu giá tướng trong Cờ Liên Quân, màu đá. Phần dùng
  chung của `@aov/ui` nhận màu viền qua `--warehouse-edge` (kho đồ) và `--public-edge`, `--public-edge-bright`
  (menu tài khoản, nút lọc và tab compact, vòng focus); Admin và Stream không đặt các biến này nên giữ màu nhấn.
- Màu vàng trên Wiki chỉ mang một trong ba nghĩa (chủ dự án, 19/12/2026): thứ đang chọn (trang, chip, bộ lọc,
  mục đang mở: chữ hoặc dấu vàng trên nền vàng rất nhạt), nút chính duy nhất của một biểu mẫu hay hộp thoại, và giá
  bằng vàng trong game. Mọi thứ khác là xám: liên kết và nút chữ dùng chữ sáng (`--aov-text`, gạch chân khi rê chuột),
  biểu tượng nhỏ `--aov-muted`, nhãn `--aov-text-soft`, số liệu `--aov-text`, vòng focus `--wiki-edge-bright`. Không có
  quầng sáng, vệt sáng mờ hay nền loang vàng; tia lửa bay trên ảnh tướng đã bỏ. Màu là dữ liệu game vẫn giữ màu riêng
  (loại thay đổi, phe, màu đá, nền bản đồ); loại "mới" của bản cập nhật nay là chữ sáng chứ không vàng. Icon của
  đặc tính không có màu riêng (chủ dự án, 22/12/2026).
- Ngoại lệ của Wiki (quyết định của chủ dự án, 26/11/2026, làm đơn giản ngày 19/12/2026): Wiki dùng khung kiểu
  game (`apps/aov-wiki/src/styles/game-frame.css`, component `GameFrame`), nhưng từ 19/12/2026 khung chỉ còn một đường viền
  xám mảnh 1px và nền phẳng, từ 2/1/2027 thì vuông góc thay cho vát góc: không còn đường viền trong thứ hai, viên đá giữa cạnh, vành chuyển màu hay
  ánh sáng phía trong. Ổ biểu tượng hình lục giác là nền phẳng một bậc sáng hơn, biểu tượng vàng khi đang chọn; thanh
  tiêu đề là nền phẳng. Chữ trên khung vẫn đạt tương phản AA. Thanh mục bên trái của Wiki và bảng mục lục trên điện thoại không dùng
  khung vàng (chủ dự án, 29/11/2026): ô vuông nền nhạt có viền mảnh, ổ lục giác xám, tên nhóm màu chữ mờ; chỉ ô đang mở có
  viền 1px xám sáng, nền vàng rất nhạt và biểu tượng vàng. Thẻ mục ở trang chủ cũng không có khung vàng: thẻ ảnh vuông góc, viền
  trong xám mảnh, ổ lục giác xám, tên mục chữ sáng trơn cỡ `--wiki-type-section`. Chỉ mục bản đang áp dụng có thay đổi
  mới mang nhãn chữ "Mới" màu xanh dương (`--aov-info`) trên nền xanh sẫm ở góc ô, không nhấp nháy; khi thanh bên chỉ
  còn biểu tượng, nhãn thu thành một chấm xanh dương và chú thích nói rõ thay đổi. Câu dưới đây vẫn áp dụng cho Stream và Admin.
- Không dùng góc vàng, khung trang trí, vạch vàng trên đầu, họa tiết hay dải màu phía sau chữ và dữ liệu. Trên Stream,
  vàng dành cho nhà vô địch và chung kết tổng: viền huy hiệu đội (`Crest`), cờ của đương kim vô địch, cúp trên kệ
  (`TitleShelf`; năm bậc vàng của `Trophy` pha từ `--aov-medal-gold`, thủy tinh và men pha từ xám và đêm), số lần vô địch ở đầu trang và vạch của trận chung kết tổng.
  Ngoài ra chỉ có hạng nhất của một bảng: huy chương và đường của cuộc đua.
- Thanh trên và trang nằm trong cùng một cột: rộng tối đa `--aov-page-max` (1280px), lề `--aov-gutter` mỗi bên, nên logo
  và nội dung bắt đầu trên cùng một đường. Thanh trên cao `--aov-topbar` (56px), 48px trên compact. Đoạn văn dài có thể
  hẹp hơn, tối đa 72ch.

## Đầu trang và điều khiển

- Mỗi trang danh sách mở bằng tiêu đề, tối đa một dòng chữ mờ bên dưới và tối đa một nút bên phải; không có banner, linh
  vật hay ảnh phía sau tiêu đề. Wiki dùng `CatalogHeading` (`apps/aov-wiki/src/layout/catalog-heading.tsx`), Stream dùng
  `.tn-page-head`.
- Trên Stream, một giải, một trận, một nhà vô địch, đầu trang hồ sơ, bài tin tức, kệ cúp và, trong thống kê của giải, các
  tướng dẫn đầu, năm đường, một tướng, một đội đứng trên sân khấu (`Stage`, `components/stage.tsx`). Đầu trang là sân
  khấu tràn hai mép cửa sổ (`bleeds`). Sân khấu nền đêm ở cả hai giao diện, được chiếu sáng bằng chính logo hay ảnh tướng
  của ai đứng trên đó, làm nhòe thành màu. Không có logo thì ánh sáng lấy màu sinh từ tên. Sân khấu chỉ dành cho thứ người xem tìm đến; hàng, bảng và thẻ nhỏ đứng trên nền thẻ
  thường. Logo chỉ có bản cho nền kia thì mang theo nền của bản đó (ô nhạt ở giao diện tối và trên sân khấu), như Admin.
  `.hub-art` (màu sinh từ tên) còn dùng cho ô chữ cái của giải chưa có logo và ảnh bìa của trang hồ sơ.
- Bản dựng đổi `light-dark()` thành giá trị cố định ở gốc trang, nên `.tn-stage` và `.tn-night` (`components/stage.css`)
  đặt lại bằng giá trị tối các `--hub-*` mà sân khấu dùng: màu nhấn, chữ, `--hub-blue`, `--hub-red`, `--hub-success`,
  `--hub-danger`, đường kẻ (trắng mờ), ô đặt logo và `--hub-sunken` (đêm). Thành phần trên sân khấu cần thêm một biến đổi
  theo giao diện thì thêm vào đó.
- Phòng xem của một trận đứng trên `--aov-stream-night`, video thu nhỏ ở góc trên `--aov-stream-dusk`, ở cả hai giao diện
  (`.tn-night`).
- Chip cao 32px, bo tròn (Stream và Wiki: bo nhẹ như nút); chip của Stream cao 40px trên compact, vừa một ngón tay. Chip đang chọn: Wiki viền xám sáng
  trên nền nhấn nhạt, Stream tô đặc màu nhấn (`.hub-pills`). Bộ lọc chỉ có icon thì ghi thêm tên ở những chỗ đủ rộng.
- Trên Stream, thanh đổi phần hay cách xem (`ChoiceTrack`) là một khung bo nhẹ, nền `--hub-text` 7%, mục đang xem nền `--hub-raised` có
  viền.
- Tab của trang: tab đang mở liền với nội dung của nó (chủ dự án, 02/01/2027, chọn trong bốn kiểu, thay cho gạch chân).
  Chỉ dùng khi cả phần bên dưới hoàn toàn thuộc về tab, và một trang chỉ có một hàng như vậy (trang giải, hồ sơ, Cài đặt
  game, sáu nhóm trang bị, bài hướng dẫn, ghi chú bản). Một đường mảnh chạy dọc chân hàng tab, đi vòng lên quanh tab đang mở rồi xuống, nên giữa tab và nội dung không có vạch. Chữ của tab
  đang mở chỉ sáng hơn, không đổi màu. Wiki và Stream dùng chung `.open-tabs` trong
  `packages/ui/src/styles/open-tabs.css` (màu đường là `--open-tabs-line`; hàng đứng trên nền khác nền nội dung thì đặt
  `--open-tabs-ground`); hàng có khung trượt từ tab này sang tab kia dùng `.open-tabs-mark`. Trong tab cách mép 14px.
  Hàng tab không có đường chân riêng, không đặt gạch chân. Admin còn dùng gạch chân (`tab-line`). Trên compact hàng tab
  cuộn ngang, không xuống dòng, tab đầu thẳng mép với các thẻ bên dưới.
- Mọi hàng chọn khác (chiêu của tướng, nhóm video, phần của bảng build, mục trên đầu trang) để mục đang chọn trên một ô
  nền nhạt, không viền, không gạch chân: `.plate-tabs` trên hàng, `.plate-tabs-mark` cho ô nền trượt từ mục này sang mục
  kia (`packages/ui/src/styles/plate-tabs.css`).
- Vùng bấm cao tối thiểu 36px, nên 40px trên compact. Ô nhập trên điện thoại dùng chữ 16px. Mọi thứ bấm được giữ viền
  focus nhìn thấy được khi dùng bàn phím; trên Stream thứ nhận tiêu điểm dừng dưới các thanh đang ghim (`--hub-stack`,
  trên compact gồm cả hàng tab ghim của giải và hồ sơ).

## Minh họa

Mục điều hướng của Wiki, Admin và Stream, các danh mục trong bảng thuật ngữ Admin và loại trang hồ sơ dùng icon khối đơn
sắc của Game Icons (game-icons.net, giấy phép CC BY 3.0), qua `GameIcon` và `gameIcon(name)` trong
`packages/ui/src/components/game-icons.tsx`. File đó chỉ chép đúng các hình đang dùng, không cài cả bộ; thêm hình thì
chép đường vẽ của nó từ cùng bộ theo tên trên game-icons.net. Riêng `shield-breaker` (kiếm chém vỡ khiên, mục Tương quan
tướng của Wiki) do AthaHub tự vẽ trên cùng lưới 512, có ghi chú cạnh đường vẽ. Các mục của Wiki (`SECTION_ICONS` trong `wiki-icon.tsx`) như Trang chủ `family-house`, Tướng
`samurai-helmet`, Trang phục `robe`, Trang bị `battle-gear`, Phù hiệu `winged-emblem`, Bảng ngọc `gem-pendant`, Phụ trợ
`magic-swirl`, Chế độ chơi `gamepad`, Ghi chú cập nhật `tied-scroll`, Thuật ngữ `spell-book`, Link chính thức `wax-seal`; chúng hiện ở sidebar, mục
lục của điện thoại, bảng tìm kiếm và ô mục trên trang chủ qua `WikiIcon`. Admin (`NAV_ICONS` trong
`apps/admin-aov/src/app/aov-nav-icon.tsx`) dùng cùng hình cho các mục trùng với Wiki, các mục riêng của Admin có hình
riêng trong cùng bộ. Hai mục chính của Stream (`main-places.tsx`): Khám phá là
la bàn tự vẽ, vì la bàn của bộ này có tia và hai kim dính vào nhau ở cỡ 18px; Giải đấu `trophy-cup`. Loại trang
hồ sơ, ở Đội và tuyển thủ của Admin: Hệ thống giải `laurels`, Tổ chức `castle`, Đội `meeple-group`,
Tuyển thủ `swordman`, Ban huấn luyện `teacher`. Hình lấy màu chữ (`currentColor`). Chân trang Wiki, chân trang Stream và
menu tài khoản của Admin (trên điện thoại là tấm Hệ thống) ghi công Game Icons theo giấy phép; giữ các dòng đó khi còn
dùng bộ này.

Mỗi hệ thống giải có dấu riêng, vẽ lại thành vector từ logo của chính giải đã tải lên Admin, bỏ phần chữ: `CircuitMark`
trong `packages/ui/src/components/circuit-mark.tsx`, đường vẽ ở `packages/ui/src/assets/circuit-marks/paths.ts`, tìm
theo mã trang bằng `circuitMarkOf(code)` trong `lib/circuit-marks.ts`. Có mười dấu cho hệ thống giải: Đấu Trường Danh
Vọng `aog`, AIC `aic`, APL `apl`, GCS `gcs`, RoV Pro League `rpl`, RoV Thailand Esports Premier League `tepl`, AoV
Champions League `acl`, Queens of Glory `qog`, Miss RoV `miss`, AoV Goddess Tournament `goddess`; và bốn dấu cho giải đứng
ngoài mọi hệ thống: KWS `kws`, KWC `kwc`, KIC `kic`, SEA Games `sea`. Tám dấu sau và bản vẽ lại của `aog` theo các logo
phẳng trong ảnh lộ trình 2027 của Garena. Logo của AoV Goddess Tournament chỉ có chữ Hán, nên dấu là chữ 女 trong logo
ấy; dấu của Miss RoV là chính chữ của logo. Giải ngoài hệ thống tìm dấu bằng mã của giải bỏ số ở cuối
(`eventMarkOf(circuitCode, eventCode)`): `kwc-2027` thành `kwc`, `kws-4` thành `kws`, nên mùa sau đặt mã theo cùng cách là
có dấu ngay. Dấu lấy màu chữ xung quanh (`currentColor`), nên đổi màu chỉ cần đặt `color`. GCS và TEPL có hai phần: phần thứ hai lấy
`--circuit-mark-secondary` nếu có đặt, `--circuit-mark-primary` đổi màu cả dấu. `brand` vẽ đúng màu của logo. Toạ độ là
điểm ảnh của logo gốc. Giải mới thì vẽ thêm dấu theo cùng cách, đừng dùng ảnh logo ở chỗ cần đổi màu.
Chỗ nào hiện một hệ thống giải đã có dấu thì hiện dấu thay logo: Stream dùng `StreamCircuitMark` (màu chữ, phần thứ hai
màu nhấn `--hub-accent`), Admin dùng `CircuitMarkTile` và `PageAvatarContent` (màu chữ, phần thứ hai màu `--primary`).
Mỗi mùa giải của hệ thống đó cũng hiện dấu ấy thay logo của mùa. Stream tìm dấu của một giải bằng `competitionMarkOf`
(`src/lib/event-mark.ts`): `CompetitionArt` cho hình đứng cạnh tên, `CompetitionLogo` cho hình trên nền riêng, thẻ rê
chuột tìm qua danh sách tên (`circuitPathOf`). Admin tìm qua `useCircuitMarks()` (bản tóm tắt mọi mùa giải cùng trang hệ
thống giải) với `tournamentMark` cho giải ngoài hệ thống; `RegistryLogo` nhận `mark`, danh sách mùa dùng `SeasonTile`.
Giải chưa có dấu vẫn hiện logo. Trình sửa trang và ô tải ảnh vẫn hiện logo đã tải lên, vì đó là thứ đang sửa; ánh màu
mờ sau đầu trang và nền mờ của thẻ tìm kiếm vẫn lấy từ logo.

Vị trí, vai trò và độ khó của tướng dùng chung một bộ dấu trong `packages/ui/src/components/hero-marks.tsx` (`HeroMark`,
`HeroLaneIcon`, `HeroRoleIcon`), khung 48×48, lấy màu chữ. Wiki, Admin và Stream đều vẽ bằng bộ này.

Chỉ số và thuật ngữ trong game nằm trong sprite `packages/ui/src/assets/gameplay-art.svg`, dùng qua `gameplayIcons`.
Mười lăm hình là Game Icons (khung 512×512), chọn theo từng thuật ngữ: sát thương và công vật lý `broadsword`, sát
thương và công phép `fireball`, sát thương chuẩn `shield-impact`, giáp `shoulder-armor`, giáp phép `magic-shield`, hồi
máu `healing`, lá chắn `energy-shield`, tốc chạy `wingfoot`, tốc đánh `spinning-blades`, chí mạng `explosion-rays`, làm
chậm `sticky-boot`, choáng `stoned-skull`, giảm hồi chiêu `extra-time`, nội tại `spark-spirit`, thông số theo cấp chiêu
`upgrade`. Các hình còn lại (`heart`, `crit-damage`, `flame`, `coin`, `mana`, `vamp`) do dự án tự vẽ trên khung 64×64.
Tên symbol giữ nguyên, nên chỉ số của tướng, đánh giá tướng và hình đã chọn của thuật ngữ đổi theo. Hình đơn sắc lấy màu chữ xung quanh (`currentColor`), nên muốn đổi màu chỉ cần đặt `color` ở nơi dùng;
đừng vẽ thêm bản có màu. `termIcon(term)` chọn hình cho một thuật ngữ: hình đã chọn lưu dạng `glyph:<tên>` trong trường
`icon`, không chọn thì theo mặc định của thuật ngữ đó.

Đặc tính của tướng (Lướt, Hồi máu, Khống chế cứng…) mỗi cái một hình riêng trong `heroTraitIcons`
(`packages/ui/src/components/hero-trait-icons.tsx`), dùng ở Wiki và Admin. Đặc tính trùng với một thuật ngữ hay chỉ số thì
lấy đúng hình của nó (sát thương chuẩn, hồi máu, hút máu, lá chắn, choáng, kháng hiệu ứng); không đặc tính nào mượn hình
của một chỉ số nghĩa khác, như giáp cho hồi máu hay tốc chạy cho lướt (chủ dự án, 22/12/2026). Các hình còn lại nằm trong
sprite `packages/ui/src/assets/trait-art.svg`, chép từ Game Icons theo tên; bốn hình ghép từ bộ đó (`over-wall`,
`team-heal`, `team-shield`, `team-boost`) và `no-mana` tự vẽ. `heroTraitGroupIcons` chỉ còn cho tiêu đề nhóm ở Admin.

Loại thay đổi của một phiên bản dùng chung `changeKindIcons` (`packages/ui/src/components/change-kind-icons.tsx`) ở Wiki
và Admin: icon nét của Lucide, riêng "mới" là ngôi sao rơi `falling-star` của Game Icons. Tăng sức mạnh `TrendingUp`,
giảm `TrendingDown`, điều chỉnh `SlidersVertical`, cân bằng `Scale`, làm lại `Hammer`, sửa lỗi `BugOff`, gỡ bỏ `Minus`;
Admin thêm `PencilLine` cho chỉnh sửa và `Database` cho lần nhập dữ liệu. Wiki đặt dấu trong một vòng tròn nền nhạt cùng
màu (`ChangeKindMark` trong `apps/aov-wiki/src/components/change-tag.tsx`): đỏ cho tăng, xanh lá cho giảm, cam cho làm
lại, vàng cho mới (Wiki từ 19/12/2026: chữ sáng, vì vàng chỉ dành cho thứ đang chọn), xanh dương cho điều chỉnh, đỏ cho gỡ bỏ. Icon lấy cỡ tròn số điểm ảnh để nét không nhòe. `ChangeTag`
đặt dấu đó trước một chữ ngắn theo ngôn ngữ người đọc (từ 22/12/2026), không lẫn hai thứ tiếng trên một trang: tiếng Việt
là tên loại theo bảng thuật ngữ (Mới, Làm lại, Cân bằng, Điều chỉnh, Sửa lỗi, Đã gỡ), riêng tăng và giảm sức mạnh rút
thành Tăng, Giảm; tiếng Anh là chữ người chơi dùng (New, Rework, Buff, Nerf, Balance, Tweak, Fix, Removed). Chữ và
lời giải thích nằm ở `apps/aov-wiki/src/lib/change-short-word.ts`. Rê chuột lên nhãn hiện tên đầy đủ và một câu nói
nghĩa. `ChangeTally` ghi nhiều loại kèm số lượng; ở tiêu đề dải thay đổi (trên điện thoại là dòng ngay trên dải) nó là
một nút có dấu (i), bấm vào hiện nghĩa của mọi nhãn trong đó. Màu theo `patchChangeTone` trong `lib/change-kinds.ts`.

Ảnh của trang bị, phù hiệu, ngọc và phụ trợ luôn nằm trong ổ của loại đó, `GearFrame`
(`@aov/ui/components/gear-frame`, `GearReferenceIcon` cho một tham chiếu), ở cả Wiki, Stream và Admin: trang bị là ô
vuông (góc theo `--aov-gear-corner`: Stream và Wiki là 0), phù hiệu và phụ trợ là ô tròn, cùng một viền kim loại vàng mỏng (1–3px) lấy từ `--aov-wiki-gold-bright`,
`--aov-wiki-gold` và `--aov-wiki-bronze`. Ứng dụng có thể thay viền và lòng ổ qua `--aov-gear-rim`, `--aov-gear-well`,
`--aov-gear-rim-lit` và `--aov-gear-lit-filter`: Wiki (từ 19/12/2026) dùng một đường xám mảnh, lòng ổ phẳng, chỉ ổ đang
chọn viền vàng và không có quầng sáng; Stream và Admin giữ viền kim loại vàng. Phù hiệu lấy viền theo màu hệ của nó như trong game (`tone`, màu từ
`enchantmentBranchColor`); ngọc đã có viền vàng riêng trong ảnh nên không thêm viền. Ổ cắt ảnh theo hình
của loại, nên ảnh lưu kèm nền (phụ trợ trên nền trắng hay khung vuông tối) không lộ góc. Ô trống là ổ viền xám (`empty`),
ô đang chọn sáng viền (`lit`). Nơi dùng chỉ đặt cỡ; đừng vẽ thêm viền, nền hay bo góc quanh ảnh.

Nhóm trang bị trong cửa hàng, khi nhóm chưa có ảnh tải lên, dùng icon nét của Lucide tô theo màu riêng của nhóm (token trạng thái), qua `ItemCategoryArtwork`. Admin vẽ icon này theo màu chữ bên cạnh (`plain`), không dùng màu nhóm (chủ dự án, 23/12/2026).

Chỉ số trên trang Trang bị của Wiki dùng dấu của game (`gameplayIcons`), xám như ở trang Build, vì con số mới là thứ để so. Bộ lọc Bảng ngọc và sơ đồ trang bị của Admin dùng một bộ icon nét Lucide riêng, `ItemStatIcon` trong `components/warehouse/item-stat-icons.tsx`, theo nhóm chỉ số của `ITEM_STAT_FILTERS`; màu của mỗi nhóm do trang đặt qua `data-stat`.

Còn trống hình thì thêm symbol vào sprite rồi khai báo trong file `*-icons.tsx` tương ứng, không nhúng SVG rời vào từng trang. Chỉ số trang bị lấy icon từ `ITEM_STATS` trong `lib/item-description.ts`.

Trạng thái trống và không tìm thấy dùng linh vật kèm một câu nói rõ chuyện gì xảy ra và bước tiếp theo: Wiki gắn class
`wiki-mascot-state`, Stream dùng `.hub-state`.

## Admin

Điều hướng nằm trong `src/app/layout/nav/`, trang và thẻ khai báo ở `NAV_GROUPS` trong `src/app/nav.ts`. Menu bên trái,
thanh đáy và tấm trượt trên điện thoại theo theme (`--sidebar*`, `--aov-accent*`): trang đang đọc có nền nhấn nhạt và
biểu tượng màu nhấn, không viền. Dấu AOV vẽ cho nền đêm nên mang theo ô màu đêm ở cả hai theme. Kiểu dáng của menu ở
`side-menu.css` (class `sdm-`), của thanh đáy và tấm trượt ở `admin-nav.css` (class `adm-`), của hàng thẻ trong trang ở
`components/page-tabs.css` (class `ptb-`).

## Trang đăng nhập

Hai theme Keycloak `aov-public` và `aov-admin` chạy ngoài ứng dụng React nên mỗi theme mang một bản chép của token:
khối `:root` ở đầu `aov-public/login/resources/css/aov-login.css` và `aov-admin/login/resources/css/aov-admin.css`
trong `backend/wiki-service/infra/local/keycloak-themes`, nằm giữa hai dòng chú thích đánh dấu. `pnpm lint` báo lỗi khi bản chép khác `tokens.css`; sau khi đổi token, chạy
`node --experimental-strip-types lint/login-theme-tokens.ts --write` trong `packages/ui`. Trang đăng nhập luôn tối nên
nhận giá trị tối của token. Vài màu riêng của trang (chữ sáng của tiêu đề, nền ô nhập, màu báo lỗi và thành công) vẫn
viết tay vì bộ màu chung chưa có màu tương ứng.

## Phiên đăng nhập của Wiki và Stream

Token vẫn chỉ nằm trong bộ nhớ theo ADR-008. Khi tải lại trang hoặc mở tab mới, ứng dụng hỏi lại Keycloak bằng `prompt=none` trong một iframe ẩn và nhận mã qua `/auth/callback`. Người chưa từng đăng nhập không phát sinh yêu cầu này, nhờ một dấu trong `localStorage` không chứa thông tin xác thực.
