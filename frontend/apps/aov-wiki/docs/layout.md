# Bố cục thân trang

## Khung trang

- Mọi trang có thanh đầu trang `WikiHeader` (xem `header.md`) và chân trang `WikiFooter`. Các trang danh sách và tham
  khảo (`/hero`, `/skins`, `/warehouse/*`, `/modes/*`, `/updates/*`, `/terms/*`, `/official-links`) dùng
  `WikiLibraryLayout` trong `src/layout/wiki-library-layout.tsx`; chi tiết tướng dùng `HeroDetailLayout` trong cùng file.
  Trang chủ, Liên hệ, Tài khoản và trang không tìm thấy tự đặt header của mình.
- Trang nằm trong cột `--aov-page-max` (1280px), lề `--wiki-gutter` mỗi bên, cùng cột với thanh đầu trang nên logo và
  nội dung bắt đầu trên cùng một đường.
- Trên wide, `WikiLibraryLayout` đặt sidebar các mục (`LibraryNavigation layout="sidebar"` trong
  `src/components/library-navigation.tsx`) bên trái trang: Trang chủ, rồi các mục theo nhóm Sổ tay nhân vật, Kho trang
  bị, Lối chơi, Tham khảo. Sidebar không có khung vàng (chủ dự án, 29/11/2026): tên nhóm là chữ hoa nhỏ màu chữ mờ, mỗi
  mục là một ô phẳng vát góc trên nền tối, hai ô một hàng, dấu mục màu xám trong ổ lục giác xám phía trên tên (tên dài
  xuống hai dòng); Trang chủ là một ô rộng, ổ bên cạnh tên. Không có số mục. Rê chuột thì ô và ổ sáng lên một bậc; chỉ mục
  đang ở nổi lên: viền 1px xám sáng, nền vàng rất nhạt và dấu vàng (`aria-current="page"`), không phát sáng, không nhích
  lên; ở chế độ tương phản cao của Windows mục đang ở có viền màu chữ của hệ thống; focus bằng bàn phím có viền trắng. Chỉ mục
  mà bản đang áp dụng (bản mới nhất khi mùa chưa có bản đang áp dụng) có thay đổi mới có nhãn ở góc trên phải, không nhấp
  nháy (chủ dự án, 29/11/2026); bản cũ hơn trong mùa không gắn nhãn. Nhãn luôn là chữ "Mới" màu xanh cập nhật (`--aov-info`) trên nền xanh sẫm (chủ dự án chọn lại cùng ngày: không ghi loại
  thay đổi trên nhãn); chú thích khi rê chuột mới ghi chi tiết. Dữ liệu từ `useSeasonMarks` (`src/lib/season-updates.ts`):
  mỗi phần (Tướng, Trang bị, Phù hiệu, Bảng ngọc, Phụ trợ) một truy vấn `GET /patches/{id}/changes?domain=…&size=50` của
  bản đó, đọc tổng và loại của từng dòng, giữ 5 phút; đang tải hoặc lỗi thì không có nhãn. Rê chuột hoặc focus vào mục có nhãn (và mọi mục khi chỉ còn ổ) hiện chú thích sau 150ms: một thẻ
  tối nhỏ viền xám bên cạnh mục, tên mục đậm và một dòng ngắn: bản đang áp dụng kèm số mục theo loại có dấu màu
  ("Bản 17/11: 1 làm lại · 5 tăng · 1 giảm · 2 sửa lỗi"), hoặc "Đổi ở bản 17/11" khi dòng không ghi loại; với Ghi chú
  cập nhật là số bản của mùa. Sidebar rộng 200px, thẳng hàng với logo, dính dưới thanh đầu trang
  và tự cuộn nếu cửa sổ thấp, không hiện thanh cuộn: mép trên hoặc dưới còn nội dung thì mờ dần (xem "Thanh cuộn" dưới).
  Mở một trang mà ô của mục đang ở nằm ngoài khung thì sidebar tự cuộn tới ô đó; dưới 1180px chỉ còn các ổ 36px, các nhóm ngăn nhau bằng một vạch xám ngắn, nhãn thu thành
  chấm cùng màu ở góc, tên và chi tiết nằm trong chú thích. Trang chủ không có sidebar vì đã có các ô mục. Chi tiết tướng (`HeroDetailLayout`) cũng có sidebar trên
  wide: ảnh tướng nằm trong cột trang bên phải sidebar, vẫn bắt đầu dưới thanh đầu trang trong suốt. Phía trên tên tướng
  là liên kết lên “‹ Tướng” (`WikiWayUp` trong `src/components/wiki-way-up.tsx`), không phải breadcrumb: logo và
  sidebar đã dẫn về trang chủ và các mục, tên trang đã ở tiêu đề. Người đọc đi xuống từ danh sách tướng trong lượt xem
  này thì liên kết quay lại đúng bước đó của lịch sử, danh sách đứng như lúc rời (bộ lọc, vị trí cuộn); không thì mở
  danh sách mới (`src/lib/use-way-up.ts`, bộ nhớ chung `@aov/ui/lib/page-trail` như Stream). Trên compact các mục nằm
  trong tấm mục lục mở từ header.
- Mỗi trang danh sách mở bằng `CatalogHeading` (`src/layout/catalog-heading.tsx`), một dòng rồi vào ngay nội dung: tiêu
  đề (`title`) kèm số mục mờ (`count`), vài lựa chọn ngay sau tên (`tools`, như màu ngọc) và ở cuối dòng là một nút,
  chip lọc hoặc phiên bản dữ liệu (`action`). Trang con thêm liên kết lên mục cha (`up`) phía trên, cùng kiểu với trang
  tướng, chế độ và bản cập nhật; cần thì có tối đa một dòng mờ bên dưới (`lead`). Không còn banner minh họa trên đầu
  các trang danh sách (chủ dự án, 22/12/2026): nó chiếm một phần ba màn hình để nhắc lại thứ nằm ngay bên dưới. Trang
  nào có hình đáng đứng đầu thì hình đó là một phần của nội dung: bảng tướng đổi ở Tướng, trang phục mới nhất ở Trang
  phục, ảnh phần thưởng cấp cao nhất ở Sổ sứ mệnh, thẻ Cờ Liên Quân ở Chế độ chơi, thẻ bản đang áp dụng ở Ghi chú cập nhật.
- Trang Bản đồ là một mục của sidebar nên không có liên kết lên; tên chế độ cạnh tiêu đề dẫn tới chế độ. Trên
  compact `CatalogHeading` không hiện vì header đã ghi tên trang; trang mà header không ghi tên (Liên hệ, Tài khoản)
  truyền `compact` để giữ lại. Trang có phiên bản dữ liệu (Tướng, bốn phần kho) khi đó mở bằng dòng phiên bản
  (`VersionHead` trong `src/components/version-head.tsx`): ngày của bản là tiêu đề, bấm để chọn bản khác ("Bản 10/12"),
  ngay dưới là bản đó ra đã bao lâu ("12 ngày trước", có chấm xanh khi đang áp dụng), cuối dòng là "Ghi chú" và nút
  "Hiện tại" khi đang xem bản cũ. Thay đổi của bản đứng ngay dưới, không có tiêu đề riêng nhắc lại ngày.
- Ngày tương đối (`patchAgo`) chỉ đi kèm ngày của bản, không thay cho ngày: người chơi gọi bản theo ngày, và hai bản cùng
  tháng sẽ đọc giống hệt nhau. Dưới 14 ngày đếm theo ngày, dưới hai tháng theo tuần, rồi tháng, rồi năm, tính theo lịch
  của thị trường. Bảng chọn bản cũng ghi như vậy cạnh ngày của mỗi bản.
- Thứ tự trong trang đi từ thứ quyết định tới thứ bị quyết định (chủ dự án, 22/12/2026), giống nhau trên wide và compact:
  chỗ chọn bản, rồi thay đổi của bản đó, rồi bộ lọc, rồi danh sách thường. Không đặt chỗ chọn bản dưới phần thay đổi mà
  nó điều khiển, cũng không đặt bộ lọc của danh sách trên phần thay đổi mà nó không lọc. Trang chọn theo mùa hay theo sổ
  cũng vậy: các mùa đứng trên dòng thời gian, nút sang sổ khác đứng trên sổ đang xem.
- Tranh trang phục chỉ dùng làm hình, ở đúng tỷ lệ và đủ rõ để nhận ra nhân vật, không phóng to rồi làm mờ thành nền dưới
  chữ và thẻ (chủ dự án, 22/12/2026). Ở Sổ sứ mệnh (`PassStageHead`), tranh của phần thưởng cấp cao nhất nằm riêng ở đầu
  trang cùng số sổ, tên và ngày; mọi thứ bên dưới đứng trên nền trơn. Sổ không có tranh thì bỏ phần hình.
- Trang phục là phần chính của một sổ, nên chỗ nào có ảnh của sổ thì ưu tiên trang phục giá trị nhất (chủ dự án,
  25/12/2026). `passShowcase` trong `src/lib/battle-pass.ts` xếp thứ tự đó: phần thưởng từ cấp cao xuống, rồi trang phục
  khác của sổ. Thẻ ở "Các mùa" và ô xem nhanh khi rê chuột vào nút sang sổ khác cùng dùng `PassCover`: tối đa ba lát, lát
  đầu là trang phục cấp cao nhất, chân mỗi lát có mặt và tên tướng. Tên luôn hiện và nằm một dòng, nên các mặt trong
  một thẻ thẳng hàng và cách đều nhau (chủ dự án, 25/12/2026). Lát không hẹp hơn tên của nó; chỉ màn hình dưới 360px mới
  cắt tên dài bằng dấu ba chấm. Tranh đầu trang có thẻ nhỏ ghi trang phục và tướng, bấm vào mở ảnh lớn.
- Cấp cao hơn luôn đứng trước, kể cả khi cấp cao nhất tặng tướng (chủ dự án, 25/12/2026): sổ 2 tặng Richter ở cấp 60 và
  một trang phục ở cấp 1, nên tranh đầu trang, thẻ và link chia sẻ đều mở bằng Richter (`passLeadHero`), thẻ nhỏ trên
  tranh dẫn tới trang tướng. Tướng tặng ở cấp thấp hơn không vào ảnh của sổ. Danh sách tướng không có tranh ngang nên
  `useLeadHero` đọc thêm chi tiết của riêng tướng đó.
- Sổ Hồi Ức (74 và 86) không có trang phục riêng: mỗi cấp thưởng cho chọn lại một trang phục của các sổ trước. Dòng của sổ
  trong `battle-pass-seasons.ts` ghi các sổ đó ở `again`, trang lấy ảnh từ chúng và liệt kê theo cấp (`PassAgainRewards`).
- Sau đầu trang là bộ lọc; tìm theo tên là việc của ô tìm chung trên header (`docs/header.md`), trang danh sách không
  có ô tìm riêng (chủ dự án, 12/12/2026). Trên compact bộ lọc là thanh lọc ghim dưới header (`WikiFilterBar` trong
  `src/components/wiki-filter-bar.tsx`, chủ dự án 20/12/2026): một hàng ô có khung, mỗi ô một nhóm và bấm thì mở bảng
  trượt từ dưới lên của riêng nhóm đó, ô ✕ vuông ở cuối khi đang lọc; dùng ở Tướng, Trang phục, Trang bị, Bảng ngọc và
  Video. Trang ít lựa chọn (Phù hiệu: bốn hệ) giữ một hàng chip. Rồi đến nội dung, dùng hết cột trang; đoạn văn dài hẹp hơn, tối đa 72ch.
- Các route ngoài trang chủ được tải riêng khi truy cập (`lazy` trong `App.tsx`), không đưa vào lần tải trang chủ.
- Thanh cuộn (chủ dự án, 11/12/2026): thanh cuộn của trang bắt đầu dưới thanh đầu trang, không chạy dọc cả cửa sổ sau
  header. Cửa sổ vẫn cuộn như cũ (bánh xe, phím, chạm, giữ chỗ khi quay lại); thanh của trình duyệt được ẩn và
  `WikiPageScrollbar` (`src/components/wiki-page-scrollbar.tsx`) vẽ một thanh xám mảnh ở mép phải, từ đáy header tới đáy
  màn hình: rê chuột thì to và sáng hơn, kéo được, bấm vào rãnh thì cuộn một màn hình. Trên màn hình cảm ứng thanh mảnh
  hơn, chỉ hiện khi trang đang cuộn rồi mờ đi, không nhận chạm. iPhone/iPad (Safari không cho ẩn thanh của cửa sổ) và
  chế độ màu hệ thống giữ thanh của trình duyệt. Khi hộp thoại giữ trang thì thanh ẩn đi như thanh của trình duyệt.
  Hộp cuộn riêng bên cạnh trang (sidebar, mục lục, cột "Trên trang này" của tướng, chi tiết kho, danh sách phát video,
  chi tiết tộc hệ) không có thanh cuộn: lớp `wiki-scroll-fade` và `scrollFade` (`src/components/scroll-fade.ts`) làm mép
  còn nội dung phía trên hoặc dưới mờ dần 40px.
- Nền trang là màu nền Wiki với một quầng sáng rất nhạt ở đầu màn hình, đứng yên khi cuộn (`--aov-wiki-backdrop`, vẽ bằng
  `body::before` trong `wiki.css`).
- Cả trang dùng phông Be Vietnam Pro; cỡ chữ theo các vai trò trong `src/styles/typography.css` (xem
  `frontend/docs/DESIGN-TOKENS.md`). Ô nhập và nút thường dùng chung `src/styles/controls.css`: `.wiki-field`,
  `.wiki-input`, `.wiki-select`, `.wiki-button`, nút chính có `data-primary`.
- Bộ lọc trên một hàng cao 40px cho thẳng hàng.
- Trạng thái trống, lỗi và không tìm thấy dùng linh vật chuột chũi (`wiki-mascot-state`), một câu nói rõ chuyện gì xảy ra
  và bước tiếp theo.

## Hai bố cục

Dưới 900px trang dùng bố cục compact, từ 900px dùng bố cục wide. Hai bố cục là các component riêng, chọn bằng `usePageLayout`; nguyên tắc nằm ở `frontend/docs/RESPONSIVE.md`. Trên compact, đầu trang là một hàng gồm nút về trang chủ hoặc quay lại, tên trang, tìm kiếm, mục lục và nút "⋯". Các nút này dùng icon nét đậm (`weight="bold"`: ngôi nhà, kính lúp, lưới bốn ô, ba chấm đặc) vì thường nằm trên ảnh; khi thanh còn trong suốt, mỗi nút có nền tròn mờ phía sau. Không có thanh điều hướng ở đáy màn hình.

## Trang chủ

- Thứ tự giống nhau ở hai bố cục (`src/features/home/wiki-home.tsx`): mở đầu → bản đang áp dụng (kèm các bản của mùa) →
  khám phá. Chữ trên trang ngắn: tiêu đề vài chữ, không có câu giải thích. Tiêu đề các phần màu chữ thường; vàng dành
  cho số liệu nổi bật, mục đang áp dụng và liên kết. Compact có cách trình bày riêng cho từng khối (xem từng mục dưới),
  không chỉ là bố cục wide co lại.
- Mở đầu (`HomeIntro`): chỉ có tiêu đề "Cẩm nang Liên Quân Mobile" ("Liên Quân Mobile" màu vàng sáng, không ngắt dòng);
  ô tìm kiếm nằm trên thanh đầu trang như mọi trang. Phía sau là một sân khấu tràn hết bề ngang cửa sổ, luôn tối ở cả hai
  giao diện: ảnh trang phục của ngày (`home-banners.ts`, mỗi ngày một trong ba ảnh chọn sẵn, tên tướng ghi ở góc) đặt lớn
  bên phải, phía sau là bản làm mờ và tăng màu của chính ảnh đó trải hết bề ngang nên bên trái cũng đầy màu, thêm một
  lớp tối nhẹ sau tiêu đề và viền tối đều hai mép. Sân khấu chỉ mờ vào trang ở mép dưới. Lớp mờ trôi rất chậm, đứng yên
  khi người đọc chọn giảm chuyển động. Compact: ảnh phủ kín sân khấu, cắt vào mặt tướng, header trong suốt đè lên; tiêu
  đề 28px ngay dưới, không chừa khoảng trống thừa.
- Bản đang áp dụng (`HomePatch`, `home-patch.tsx`) là một bề mặt gọn: dòng đầu có chấm xanh "Đang áp dụng", "Bản <ngày>",
  tên bản, số tướng theo từng loại thay đổi (`ChangeTally`) và liên kết "Ghi chú đầy đủ" ở cuối dòng. Bên dưới, mỗi tướng
  thay đổi là một thẻ chân dung nhỏ 4:5 (rộng 92px) trên một hàng cuộn ngang, dừng đúng từng thẻ, kéo được bằng chuột
  (`useDragScroll`): chữ loại thay đổi (Buff, Nerf, Rework, Fix…) trên nền tối ở góc, tên trên lớp tối ở chân ảnh, vạch
  màu của loại ở đáy ảnh; câu tóm tắt của ghi chú là tooltip của thẻ. Thứ tự: mới, làm lại, tăng sức mạnh, giảm sức
  mạnh, rồi các loại khác; cùng loại theo tên. Tướng đã có hồ sơ công khai thì mở trang tướng (đúng dạng khi thay đổi ghi
  theo dạng, ADR-024); tướng chưa có hồ sơ vẫn được liệt kê nhưng không có liên kết. Dữ liệu: `useChangedHeroes`
  (`src/lib/use-changed-heroes.ts`, dùng chung với ô tìm kiếm) ghép thay đổi đã công bố của bản
  (`GET /patches/{id}/changes?domain=HERO`) với danh sách tướng. Compact: bề mặt tràn hai mép màn hình; phần đầu thành ba
  dòng ngắn (trạng thái và "Ghi chú đầy đủ" cùng dòng, rồi "Bản <ngày>" 20px và tên bản, rồi số tướng theo loại); hàng
  thẻ vuốt ngang từ mép tới mép, thẻ rộng 108px để thẻ kế tiếp ló ra ở mép phải, không hiện thanh cuộn.
- Cuối bề mặt đó, sau một đường mảnh, là các bản của mùa (`SeasonUpdates`): "Mùa <tên mùa>" và liên kết "Tất cả" tới
  `/updates`, rồi một dòng thời gian ngang, mới nhất bên trái: mỗi bản một mốc trên một đường kẻ, ngày dưới mốc và tên
  dưới ngày; bản đang áp dụng có mốc vàng sáng và nhãn "Đang áp dụng". Không đủ chỗ thì dòng thời gian cuộn ngang, dừng
  đúng từng mốc, kéo được bằng chuột và mở sẵn ở bản đang áp dụng. Compact: tên mùa và "Tất cả" trên một dòng, dòng thời
  gian vuốt từ mép tới mép, mỗi mốc rộng 150px. Dữ liệu lấy từ API public
  `GET /api/wiki/v1/seasons/current/updates?region=VN&locale=vi-VN&limit=4`, dùng TanStack Query: dữ liệu mới trong 60
  giây, tự kiểm tra lại mỗi 5 phút khi tab đang mở. Chỉ hiện patch đã công bố và có hiệu lực trong mùa áp dụng cho thị
  trường đang chọn; không suy đoán mùa nếu backend chưa xác nhận. Ngày patch giữ đúng độ chính xác backend. Lỗi kết nối
  có nút thử lại.
- Khám phá (`HomeExplore`, `home-explore.tsx`): mỗi mục của Wiki là một thẻ kiểu thẻ tướng: ảnh thật của mục phủ kín
  thẻ, chân thẻ tối dần, viền là một đường xám mảnh bên trong (rê chuột thì viền sáng hơn, thẻ đứng yên); ở chân thẻ là ổ
  lục giác xám chứa dấu mục, tên mục chữ sáng trơn cùng cỡ và độ đậm với tiêu đề các phần (`--wiki-type-section`), số mục
  thành chip bên phải. Cả thẻ là một liên kết (bấm vào bất cứ đâu trên thẻ, một điểm dừng Tab). Mục bản đang áp dụng có
  thay đổi có nhãn "Mới" ở góc trên phải như sidebar. Wide bốn cột: Tướng và
  Trang phục mỗi thẻ hai cột ở hàng đầu, bốn phần kho mỗi thẻ một cột ở hàng hai, Cập nhật và Meta tướng mỗi thẻ hai cột ở
  hàng ba, hàng bốn là Thuật ngữ hai cột rồi Tương quan tướng và Video mỗi thẻ một cột; các mục còn lại nối tiếp phía dưới, và khi đã có Chế độ chơi cùng
  Bản đồ thì Cài đặt game và Link chính thức chia đôi hàng cuối. Dưới 900px thẻ Tướng và Trang phục
  cùng một chiều cao (150–200px theo bề ngang, chủ dự án 29/11/2026): ảnh trang phục vốn cao không còn làm thẻ của nó cao
  gấp đôi thẻ Tướng. Mục không có ảnh (Chế độ chơi, Tương quan tướng) hiện dấu
  mục lớn trong dải.
  Dải ảnh (`useHomeSections`, `use-home-sections.ts`, chọn theo ngày bằng `dailySpread`): Tướng tám chân dung; Trang
  phục ba ảnh trang phục từ một trang nhỏ của `GET /skins`; Trang bị bốn món cấp 3 (đồ hoàn chỉnh) từ danh mục trang bị;
  Phù hiệu biểu tượng của mọi hệ (`GET /enchantment-branches`); Bảng ngọc ba viên cấp 3, mỗi màu đỏ, tím, xanh một viên;
  Phụ trợ bốn biểu tượng; Cập nhật mặt các tướng đổi ở bản đang áp dụng, mỗi mặt có dấu loại thay đổi ở góc, và ở dòng
  tên là các dấu kèm số tướng thay vì số mục; Meta tướng mặt tám tướng mạnh nhất theo tier; Thuật ngữ vài thuật ngữ thành chip chữ nghiêng. Trang chủ không có hàng
  "Theo vai trò" (chủ dự án bỏ ngày 29/11/2026); lọc theo vai trò nằm ở thư viện Tướng. Số mục đọc từ tổng của một trang một dòng ở từng
  API danh mục (`sectionCountsQuery`). Thẻ Chế độ chơi chỉ hiện khi `GET /game-modes` đã có chế độ nào. Rê chuột thì viền
  thẻ sáng hơn, thẻ đứng yên, tên giữ màu. Compact hai cột: Tướng, Trang phục, Cập nhật, Meta tướng, Thuật ngữ chiếm cả
  hàng, các mục khác hai thẻ một hàng với dải ảnh thấp hơn (Tương quan tướng đứng cạnh Video).

## Thư viện Tướng

- `/hero` mở bằng dòng tiêu đề chung (`CatalogHeading`) với phiên bản dữ liệu ở cuối dòng. Trên compact dòng đầu
  trang là phiên bản (`VersionHead`), đứng trên bảng thay đổi. Tên danh sách và số tướng ("Tất cả tướng 130", khi lọc là
  "Kết quả 40/130 tướng") nằm sau bảng, ngay trên thanh lọc.
- Ngay sau tiêu đề là bảng thay đổi ở bản đang xem (`HeroPatchBoard`): một khung nền tối nhạt chia thành các nhóm theo loại
  thay đổi, ngăn bằng một đường mảnh. Mỗi nhóm ghi tên loại và số tướng, kèm dấu theo màu của loại: hai mũi tên lên
  (tăng, đỏ), hai mũi tên xuống (giảm, xanh lá), mũi tên vòng (làm lại, cam), dấu lấp lánh (mới, vàng), thanh chỉnh (điều
  chỉnh, xanh dương). Mỗi tướng là một thẻ chân dung có tên ở chân và một vạch mảnh xám dưới thẻ. Góc thẻ có
  một nhãn chữ ngắn mà người chơi hay dùng: Buff, Nerf, Rework, New, Tweak; chữ đậm, nghiêng, màu của
  loại, có quầng sáng nhẹ, trên nền tối. Màu chỉ nằm ở các chi tiết này để khối không chói. Ở mọi chỗ trong Wiki (hàng thay đổi ở trang chủ, trang kho, trang tướng), tăng sức mạnh là màu đỏ và giảm sức mạnh là màu xanh lá. Các nhóm nằm cạnh nhau và
  cuộn ngang khi không đủ chỗ. Liên kết "Xem ghi chú đầy đủ" nằm bên phải tiêu đề. Tướng chưa có hồ sơ vẫn được liệt kê
  nhưng không có liên kết. Trên compact bảng nằm ngay dưới dòng phiên bản và luôn hiện sẵn, không phải bấm để mở (chủ dự án, 22/12/2026; trước đó gập thành một
  dòng): không có tiêu đề (dòng phiên bản ngay trên đã ghi ngày, tiêu đề chỉ còn cho trình đọc màn hình), chỉ một hàng thẻ duy nhất vuốt ngang sát hai mép
  màn hình, các nhóm nối nhau, tên nhóm bám mép trái cho tới khi nhóm trôi qua. Nhờ đó mọi loại thay đổi nằm trong một
  hàng cao khoảng 160px và danh sách tướng vẫn lộ ra ở màn đầu. Lúc đang tải là các thẻ chờ cùng cỡ. Các trang kho vẫn dùng hàng chip `PatchChangesRow`.
- Bảng thay đổi luôn hiện đủ mọi tướng đổi ở bản đó, không theo bộ lọc: đó là tin của bản, đọc trước khi tra cứu. Bộ
  lọc nằm sau, ngay trên lưới tướng mà chúng thu hẹp. Thư viện không có ô tìm riêng: tìm một tướng theo tên là việc của
  ô tìm chung trên header, nơi tướng đứng đầu khi đang ở trang này. Trên wide bộ lọc gom vào một khung tra cứu
  (`wiki-hero-finder`): dòng đầu là tên danh sách ("Tất cả tướng" hoặc "Kết quả"), số tướng, nút Xóa bộ lọc khi đang lọc
  và thanh "Xếp theo" bày sẵn mọi cách xếp, mỗi cách một icon và tên, bấm một lần là đổi (`HeroSortBar`, phím mũi tên đi
  giữa các cách); dưới một đường mảnh là các nhóm chip Vị trí, Vai trò, Độ khó, Phiên bản, mỗi chip có icon, tên và số
  tướng nó sẽ cho thấy khi giữ nguyên các nhóm lọc còn lại; lựa chọn cho 0 tướng bị làm mờ nhưng vẫn bấm được. Khi khung
  tra cứu đã cuộn khuất, một thanh kính gọn trượt xuống dưới header (`HeroFinderPin`): số tướng (ẩn dưới 1180px), mọi
  chip chỉ còn icon, icon đang chọn sáng vàng, rê chuột thì tooltip ghi tên và số tướng; nút ✕ xóa bộ lọc và nút tròn
  "Xếp theo" mở menu có icon. Lọc hay đổi cách xếp được ngay giữa danh sách, không phải cuộn lên.
- Trên compact mọi bộ lọc và cách xếp nằm ở thanh lọc ghim dưới header (`HeroFilterBar`, chủ dự án 19/12/2026; trước
  đó là thanh ghim đáy màn hình theo kiểu B ngày 14/12/2026): bốn nút Vị trí, Vai trò, Lọc thêm (Độ khó và Phiên bản),
  Xếp theo, và ô ✕ vuông ở cuối khi đang lọc. Mỗi nút là một ô viền (chủ dự án chọn kiểu này thay vì dải tab hay chip
  cắt góc; từ 20/12/2026 là thanh lọc chung `WikiFilterBar` của các trang danh sách), rộng theo chữ, cả hàng luôn vừa một dòng; ô có lựa chọn tô màu nhấn, hiện icon của
  lựa chọn đầu tiên và tên ngắn của nó, chọn nhiều thì là tên nhóm kèm số ("Vai trò 2"); chưa chọn thì hiện icon và tên
  nhóm. Bấm nút mở bảng trượt từ dưới lên, chỉ có nhóm của nút
  đó: ô to cắt góc, icon, tên đầy đủ và số tướng, bấm là áp dụng; cuối bảng là Bỏ chọn (chỉ nhóm đó) và "Xem N tướng".
  Bảng Xếp theo là danh sách các cách xếp có icon, chọn xong thì đóng. Phía trên thanh, trên trang, là tên danh sách
  ("Tất cả tướng" hoặc "Kết quả") và số tướng; khi thanh đã ghim thì tên đó đã khuất dưới header, nên header thay tên
  "Tướng" bằng tên danh sách kèm số tướng (xem tiêu đề mượn trong `header.md`). Thanh ghim có nền đặc cùng màu header, hai
  thanh liền thành một dải; header ẩn thì thanh lên sát mép trên. Thanh nằm trên dãy chữ cái (z-index 31) để dãy chữ
  không che và không cướp chạm của nút cuối khi thanh đi ngang qua nó.
- Danh sách đã lọc, bảng thay đổi và lưới được giữ nguyên khi không đổi, nên một lần lọc không vẽ lại cả trang.
- Khi đang lọc, tướng không khớp không bị ẩn: tướng khớp lên đầu theo thứ tự thư viện; sau một đường đứt là dòng
  "Không khớp · N" có nút Thu gọn/Hiện, rồi các tướng còn lại mờ và xám, rê chuột thì rõ lại. Ô chữ cái chỉ hiện khi xem
  toàn bộ. Không có tướng nào khớp thì một dòng phía trên lưới nói vậy, kèm nút Xóa bộ lọc. Mọi thẻ nằm trong một lưới
  duy nhất và chỉ đổi thứ tự bằng CSS `order`, nên lọc không dựng lại thẻ hay tải lại ảnh.
- Rồi đến lưới tướng, tiêu đề "Tất cả tướng" hoặc "Kết quả" kèm số tướng; khi đang lọc có nút Xóa bộ lọc. Thẻ tướng là
  ảnh chân dung phủ kín thẻ (3:4), tên, vai trò và dấu vị trí nằm trên lớp tối ở chân ảnh như thẻ trang phục; rê chuột thì
  viền chuyển xám sáng và tên chuyển vàng.
  Mỗi nhóm tướng mở bằng một ô mục lục cùng cỡ thẻ: chữ lớn viền xám trên nền chấm và số tướng của nhóm.
- Cách xếp ở trên URL (`sort`). Mỗi cách có icon riêng (`HeroSortMark`): chữ A trên Z cạnh mũi tên cho tên, vạch độ khó
  của bộ lọc, bục có ngôi sao cho bậc, cúp cho tỉ lệ thắng, đồng vàng và thẻ quân huy của game cho giá, tờ lịch cho ngày
  ra mắt. Thanh, nút tròn và bảng chỉ hiện những cách xếp có dữ liệu: Tên A–Z (mặc định), Độ khó (nhóm
  Dễ/Trung bình/Khó theo `difficulty` của danh sách, thang 10), Bậc và Tỉ lệ thắng (từ `GET /hero-rankings`, chỉ khi có
  bảng xếp hạng đã xác nhận; tướng có hình thái lấy dòng của hình thái mặc định), Giá vàng và Giá quân huy (từ
  `GET /hero-prices`, giá hôm nay của thị trường). Tướng chưa có dữ liệu xếp cuối, trong ô "Chưa có".
- Xếp theo giá (`sort=gold`, `sort=voucher`): rẻ trước, mỗi mức giá mở bằng một ô mục lục có hình đồng vàng hay thẻ quân
  huy của game (`GameCurrencyIcon`) trên số tiền; cùng mức thì xếp theo tiền còn lại rồi theo tên. Sau đó là ô "Chưa mở
  bán", "Sắp ra mắt", "Chưa ra mắt" và cuối cùng "Chưa có giá". Trong lúc xếp theo giá, dòng vai trò của thẻ tướng thành dòng giá
  (tiền đang xếp đứng trước), vì điện thoại không có khung xem nhanh; thẻ hẹp chỉ còn tên và giá, hai số tự xuống dòng
  khi thẻ quá hẹp. Tên xếp và nhóm theo tên đang hiển thị, không theo mã: bỏ dấu, Đ tính như D, so sánh theo ngôn ngữ đang
  chọn, nên Triệu Vân nằm ở T.
- Trên compact, khi xếp theo tên và không lọc, một cột chữ cái nằm ở mép phải lúc lưới đang trên màn hình: chạm hoặc
  vuốt dọc cột để nhảy tới chữ đó, chữ đang chọn hiện lớn bên cạnh ngón tay.
- Trên desktop có chuột, rê lên thẻ khoảng 0,35 giây mở khung xem nhanh bên phải thẻ: vai trò, vị trí, độ khó, giá
  (hình đồng vàng + số, hình quân huy + số; "Chưa mở bán"/"Sắp ra mắt" khi cửa hàng chưa bán; không có dòng khi chưa có
  giá) và, khi có bảng xếp hạng, bậc cùng tỉ lệ thắng, chọn, cấm.
- Danh sách lấy các tướng đã xuất bản từ API public `GET /api/wiki/v1/heroes?region=VN&locale=vi-VN&size=100&page=0`. Nếu có nhiều trang, chương trình đọc tiếp trước khi lọc; số lượng kết quả được tính từ dữ liệu thực tế, không cố định theo một bộ mẫu. Mỗi mục có thể kèm trường `portrait` để dùng ảnh `PORTRAIT` ngay từ API danh sách, không cần tải chi tiết từng tướng chỉ để lấy ảnh.
- TanStack Query giữ dữ liệu danh sách và chi tiết ở trạng thái mới trong 60 giây, dùng chung danh sách khi chuyển giữa thư viện và chi tiết. Khi lỗi có nút thử lại; khi chưa có dữ liệu hoặc không khớp bộ lọc có trạng thái riêng, không thay bằng tướng mẫu.
- Danh sách gọi trang 1 và trang 2 cùng lúc (`ahead` của `wikiGetPages`), vì số tướng vượt một trang 100.
- Câu trả lời gần nhất của các danh mục được giữ trong IndexedDB của trình duyệt (`@aov/ui/lib/stored-answers`, nối
  một lần trong `main.tsx`): danh sách tướng, bốn kho và nhóm của kho, trang phục, danh sách phiên bản và tin cập nhật
  ở trang chủ. Mỗi truy vấn tự bật bằng `meta: { storedAnswer: "wiki-…@1" }`; số sau @ tăng khi đổi cấu trúc dữ liệu.
  Mỗi loại giữ một bản (đổi thị trường, ngôn ngữ hay phiên bản thì thay bản cũ), tổng tối đa khoảng 25MB, đầy thì bỏ
  bản cũ nhất. Lần mở sau, bản đã lưu hiện ngay trong lúc danh sách được đọc lại từ API. Dữ liệu của người đã đăng
  nhập không bao giờ được lưu. Trình duyệt không có hoặc từ chối IndexedDB thì chỉ mất phần hiện sẵn này.
- Hai nhóm bộ lọc phân biệt rõ: **Vị trí** gồm Đường Caesar, Đi rừng, Đường giữa, Đường Rồng, Hỗ trợ; **Vai trò** gồm Đỡ
  đòn, Đấu sĩ, Sát thủ, Pháp sư, Xạ thủ, Trợ thủ (`hero-classifications.ts`). Mỗi lựa chọn có icon và tên. Vai trò và vị
  trí lấy từ dữ liệu tướng đã xuất bản (`roles`, `positions`), không suy luận vị trí từ vai trò. Thêm **Độ khó**
  (Dễ, Trung bình, Khó; icon cột tăng dần) khi danh sách có độ khó, và **Phiên bản** với một lựa chọn "Đổi ở bản này"
  giữ các tướng (hoặc hình thái) được đổi ở phiên bản đang chọn. Trên compact, hai nhóm này chỉ nằm trong tấm lọc.
- Trạng thái lọc lưu trên URL: `role`, `position`, `difficulty` (`EASY`, `MEDIUM`, `HARD`) và `changed` (`CHANGED`) là các giá trị phân cách bằng dấu phẩy, ví dụ `/hero?role=WARRIOR&position=TOP,JUNGLE`. Trong cùng nhóm chỉ cần khớp một lựa chọn; giữa các nhóm phải đồng thời khớp. Địa chỉ cũ có `q` mở ô tìm chung với từ khóa đó.
- Thẻ tướng (`hero-card.tsx`) ưu tiên ảnh `PORTRAIT` thật, dùng `HEAD` nếu thiếu hoặc lỗi chân dung, rồi mới dùng chỗ giữ
  chỗ. Ảnh dọc tỉ lệ 4:5 trên nền thẻ, không viền; tên, vai trò và vị trí nằm dưới ảnh: vai trò ghi chữ khi thẻ đủ rộng,
  chỉ còn icon khi hẹp; vị trí luôn là icon. Tên không bao giờ ngắt giữa chữ và nằm trên một dòng: icon vị trí đứng cạnh
  tên khi đủ chỗ, không đủ thì xuống cuối dòng vai trò (Superman, The Flash); tên dài hơn cả thẻ (Wonder Woman, hai dạng
  Flowborn) thu nhỏ theo số chữ cái, không dưới 12px, chỉ thẻ rất hẹp trên điện thoại mới xuống dòng giữa hai từ. Khi
  dòng dưới là giá hay ngày ra mắt thì icon vị trí không đủ chỗ sẽ ẩn. Lưới 7 cột, 6 cột dưới 1100px, 5 cột trên
  compact, 4 cột dưới 720px, 3 cột dưới 480px. Toàn bộ thẻ mở chi tiết và giữ đường dẫn bộ lọc để quay về; nguồn ảnh mở
  từ nút nhỏ trên thẻ.
- Tướng có vẻ ngoài nhiều trạng thái (hai bản nam, nữ của mỗi dạng Flowborn) hiện lần lượt các trạng thái trên thẻ, cả thẻ
  trang phục có trạng thái (`components/art-states.tsx`, ADR-056): giữ 4,3 giây với vạch đầy dần và tên trạng thái ở góc
  trên bên trái, rồi lau chéo 1,4 giây sau một mép vàng. Dừng khi trỏ chuột hay focus, khi thẻ ra khỏi màn hình, khi tab
  ẩn; giảm chuyển động thì mờ chồng. Ảnh trạng thái nên cùng khung 3:4 với thẻ, mặt nhân vật cùng chỗ. Trang tướng không
  đổi ảnh.
- 11 icon vị trí/vai trò và 4 icon lọc (`easy`, `medium`, `hard`: ba cột tăng dần tô 1, 2, 3 cột; `changed`: mũi tên lên cạnh mũi tên xuống) nằm trong `packages/ui/src/components/hero-marks.tsx`, dùng chung với Admin và Stream (`HeroMark`, `HeroLaneIcon`, `HeroRoleIcon`). `HeroGlyph` vẽ chúng bằng SVG `currentColor`, nên có thể đổi màu bằng CSS mà không tạo thêm bản ảnh. PNG nguồn không còn trong kho mã.
  Sáu icon vai trò dò viền từ icon trong game. Bốn icon đường Caesar, Rừng, Giữa, Rồng vẽ lại bằng đường thẳng và hình
  tròn theo huy hiệu trên sóng giải đấu: bản đồ cắt thành các khối riêng (chữ L trên, dải chéo giữa, chữ L dưới) cách
  nhau một khe; khối được chọn tô đặc, các khối còn lại chỉ vẽ viền mảnh. Ở Caesar và Rồng, hai chữ L gặp nhau ở đường
  chéo và ô vuông giữa trống, có chấm tròn (Caesar thêm một chấm nhỏ bị che một phần phía sau); ở Giữa, dải chéo chạy từ
  góc tới góc và hai chữ L lùi lại nhường chỗ. Rừng là hai tam giác trong khung mảnh. Đường Hỗ trợ dùng chung hình đôi
  cánh của vai trò Trợ thủ. Nét mảnh dày 2,4/48.

## Trạng thái chờ của thư viện

- Trong lúc tải mã trang hoặc dữ liệu, header, đầu trang, thanh công cụ và khung nội dung vẫn có bố cục tương ứng. Skeleton danh sách dùng cùng khung ảnh, thân thẻ và lưới responsive với thẻ thật; trang chi tiết giữ vùng ảnh lớn, ảnh đại diện và dòng tên trước khi dữ liệu sẵn sàng.
- `WikiImage` dùng chung cho ảnh thẻ, bảng đổi tướng, ảnh đại diện và ảnh lớn. Kích thước được giữ bởi khung trước khi ảnh tải; chỉ hiện ảnh sau khi tải và giải mã xong, chuyển nhẹ trong 180ms. Các ảnh thẻ vẫn tải lười theo vùng nhìn thấy, không chờ toàn bộ danh sách mới hiện nội dung.
- Ảnh Media lưu bản gốc (thẻ tướng khoảng 200KB) và wiki-service làm sẵn bản thu nhỏ WebP rộng 128/256/384/768/1536
  cạnh bản gốc (`/assets/{a}/{v}/w{width}.webp`, không bao giờ rộng hơn ảnh gốc, ADR-055). Khi build có
  `VITE_IMAGE_RESIZE=copies`, `@aov/ui/lib/sized-image` chọn bản làm sẵn đúng cỡ khung vẽ: `WikiImage` nhận `frameWidth`
  (hoặc lấy `width`), tạo `srcset` 1x/2x từ năm bề rộng đó; bản thu nhỏ lỗi thì tự quay về ảnh gốc một lần.
  Bản build của CI dùng `copies` từ 12/12/2026. `VITE_IMAGE_RESIZE=cloudflare` là cách cũ (Cloudflare Image
  Transformations, bề rộng 64…1536, hạn mức 5.000 lượt mỗi tháng), chỉ còn để quay lại nếu cần. Ảnh nền mờ dùng
  384–512px, ảnh đầu trang chủ 1536px, ảnh tải trước trong khung xem trang phục cùng cỡ với ảnh sẽ vẽ. Để trống biến
  thì mọi ảnh giữ địa chỉ gốc.
- Ảnh đã cache vẫn được nhận diện khi gắn vào trang. Đổi nguồn ảnh tạo trạng thái chờ riêng; kết quả tải/giải mã cũ không làm hiện nhầm ảnh mới. Lỗi chân dung thử ảnh head, lỗi ảnh lớn thử portrait; hết nguồn thì dùng chỗ giữ chỗ hoặc thông báo thiếu ảnh, không hiện biểu tượng ảnh hỏng của trình duyệt.
- Dữ liệu đã có trong cache vẫn hiển thị nếu lần cập nhật nền bị lỗi. Hiệu ứng chờ và chuyển ảnh tắt khi thiết bị bật giảm chuyển động.

## Thư viện Trang phục

- `/skins` mở bằng dòng tiêu đề chung với tổng số trang phục và "Xem theo tháng" ở cuối dòng, rồi hàng trang phục mới ra
  mắt (`SkinReleases` trong `src/features/skins/skin-releases.tsx`): trang phục mới nhất là thẻ ngang rộng bằng ảnh `art`
  (380px trên wide, 236px trên compact), các trang phục tiếp theo là thẻ `portrait` cùng chiều cao, tháng ra mắt ở góc
  ảnh. Trên wide thẻ đầu ghi "Mới ra mắt" cạnh tháng; trên compact hàng có tiêu đề "Mới ra mắt" riêng vì header chỉ ghi
  tên trang. Không có viên chọn phiên bản: thư viện luôn đọc danh mục hiện tại và xếp theo ngày ra mắt thay vì theo
  patch (chủ dự án 09/12/2026, ADR-053). Chưa có trang phục nào có ngày thì không có hàng này. Dưới thanh công cụ trên
  wide không có dòng đếm (chủ dự án bỏ dòng "1.101 trang phục của 123 tướng" ngày 29/11/2026, vì tiêu đề đã ghi tổng
  số); số kết quả chỉ đọc cho trình đọc màn hình. Trên compact số kết quả đi cùng các chip bộ lọc và chỉ hiện khi đã
  lọc. Trang dùng hết cột trang.
- Dữ liệu lấy từ API public `GET /api/wiki/v1/skins?region=VN&locale=vi-VN&page=0&size=60`; chương trình đọc hết các
  trang (ba trang một lượt) rồi lọc, sắp xếp ở client. API chọn bản tướng đã xuất bản theo gameplay context hiện hành, trả
  trang phục, tên tướng, ảnh và nhãn bậc đã bản địa hóa. Không gọi API admin hay tải detail riêng của từng tướng để dựng
  danh sách.
- Ảnh gốc của tướng được lưu dưới trang phục “Mặc định” không xuất hiện trong danh mục này. Backend loại trước khi tính số kết quả, bộ lọc và phân trang; các ảnh đó vẫn dùng trong trang Tướng.
- Trang không có ô tìm riêng: một trang phục tìm bằng ô tìm chung trên header, chọn kết quả thì trang này mở với tướng
  của nó và mở luôn trình xem trang phục đó (`?hero=…&skin=…`).
- Khu vực (ADR-072): trang phục thị trường đang đọc chưa từng có vẫn nằm trong thư viện. Thẻ ghi "Chưa có ở VN" dưới tên và
  mang cờ các nơi đã có ở góc trên phải; trang tướng ghi cờ và "Chưa có ở Việt Nam" dưới tên trang phục; trình xem có hai
  dòng "Có ở" và "Chưa có ở" với cờ và tên. "Chỉ có ở Việt Nam" chỉ hiện khi mọi nơi khác đã xác nhận là chưa có
  (`src/lib/skin-markets.ts`). Nơi chưa ai kiểm tra không được nhắc tới. Bộ lọc Khu vực chỉ hiện khi có trang phục mang nhãn.
- Wide: tướng, bậc, cách sở hữu, khu vực và sắp xếp nằm trên một thanh công cụ dính dưới header, chỉ có nền khi nội dung cuộn
  dưới nó; lựa chọn dài được rút gọn, nên không có gì xuống dòng. Nút Tướng mang icon mũ của mục Tướng ở thanh
  bên (`hero`), nút Bậc mang icon cấp hiệu của mục "Bậc trang phục" trong Admin (`skinTier`, Game Icons `rank-3`), để cùng
  một nghĩa chỉ có một hình. Bộ lọc đang chọn hiện ảnh và tên với viền
  nhấn, kèm nút × để bỏ; từ hai điều kiện trở lên có thêm "Xóa lọc". Danh sách bậc xếp SSS+ xuống A trước, rồi các nhãn
  khác theo tên (`orderTierOptions` trong `skin-groups.ts`).
- Compact: thanh lọc chung ghim dưới header (`WikiFilterBar`) với bốn ô Tướng, Bậc, Sở hữu, Xếp theo và ô ✕ khi đang
  lọc. Ô Tướng mở danh sách chọn tướng; Bậc, Sở hữu, Xếp theo mở bảng trượt của riêng nhóm đó, chọn là áp dụng và
  đóng. Khu vực là nhóm thứ hai trong bảng Sở hữu, vì hàng không đủ chỗ cho ô thứ năm. Ô có lựa chọn tô màu nhấn và hiện hình, tên của lựa chọn. Kiểu xếp có mục thì dải chữ cái hoặc dải bậc nằm
  ngay dưới, ghim cùng thanh. Khi thanh ghim, header thay "Trang phục" bằng "Tất cả trang phục" hay "Kết quả" kèm số.
- Danh sách chọn tướng của bộ lọc (`HeroFilter` trong `skin-filters.tsx`, dùng chung `HeroQuickSwitch`) liệt kê mọi
  tướng, kể cả tướng chưa có trang phục (số 0 nhạt ở chân ảnh). Hàng "Xếp theo: Tên A–Z / Nhiều trang phục" ở đầu danh
  sách đổi cách xếp; "Nhiều trang phục" chia hai nhóm "Có trang phục" (nhiều trước, bằng nhau theo tên) và "Chưa có trang
  phục" (theo tên), vẫn theo ô tìm, vị trí và vai trò; lựa chọn lưu trong trình duyệt (`hero-list-order.ts`). Chọn một
  tướng chưa có trang phục thì trang báo "<tướng> chưa có trang phục" kèm nút "Xem mọi trang phục". Tướng có nhiều dạng
  (Flowborn) hiện thành từng dạng một ô như thư viện tướng, vì trang phục thuộc về từng dạng; liên kết ghi mã tướng gốc
  vẫn hiện trang phục của mọi dạng (`formHolders` trong `hero-list-order.ts`).
- Mỗi tướng là một hàng thẻ. Trên wide hàng chỉ gồm thẻ trọn vẹn (8, 7 hoặc 6 thẻ theo độ rộng, `skin-columns.ts`), cuối
  hàng là ô "+N trang phục khác" mở hết hàng tại chỗ; "Thu gọn" ở tiêu đề hàng gấp lại. Trên compact mỗi hàng vuốt ngang,
  kích thước chọn sao cho thẻ cuối bị mép màn hình cắt (khoảng 2,5 thẻ trên điện thoại) để báo còn nữa. Khi chỉ có một
  tướng (lọc theo tướng, hoặc kết quả thuộc một tướng) trang thành một lưới kèm liên kết "Xem tướng"; lọc bậc hoặc cách
  sở hữu ra nhiều tướng thì thành một lưới chung, tên tướng ghi trên từng thẻ.
- Hàng hiện dần khi cuộn: mỗi lượt 8 tướng, hoặc 6 hàng thẻ khi là lưới chung (`useRevealedCount` và `InfiniteScroll`).
  Không có nút phân trang.
- Thẻ: nền thẻ, bo 10px, không viền và bóng; nhãn bậc thật ở góc trên trái, tên trang phục trên lớp tối ở chân ảnh. Ảnh
  đang tải là một ô yên tĩnh có tên; trang phục không có ảnh hiện mặt tướng mờ (hoặc chữ cái đầu); thiếu portrait thì
  hiện một phần ảnh ngang thay vì phóng to ảnh head. Trang phục không có nhãn hoặc thiếu icon không được tự gán bậc minh
  họa. Skeleton dùng cùng lưới hoặc hàng, thanh công cụ và đầu trang như trang đã tải.
- Lọc tướng, bậc, cách sở hữu, khu vực và cách xếp lưu trong query `hero`, `tier`, `obtain`, `market` (`not-here`,
  `only-here`) và `sort`; địa chỉ cũ có `rarity`,
  `heroSort`, `skinSort` được đổi sang cách mới, địa chỉ cũ có `q` mở ô tìm chung với từ khóa đó. TanStack Query giữ cache mới 60 giây và hủy request không còn dùng.
- Trên danh sách có hàng **Mới ra mắt** (`skin-releases.tsx`, `recentSkins`): trang phục của các tháng gần nhất có
  trang phục mới, mới trước, ít nhất 6 và nhiều nhất 16; mỗi trang phục là ảnh với chip tháng ("11/2026") ở chân ảnh,
  tên và tướng, bấm mở trình xem. Nút "Xem theo tháng" ở đầu hàng chuyển danh sách sang cách xếp Ngày ra mắt. Hàng ẩn khi
  chưa trang phục nào có ngày.
- Cách xếp **Ngày ra mắt** (`?sort=release`, `skinsByRelease`): mọi trang phục chia mục theo tháng ra mắt ở thị trường
  đang đọc, tháng mới trước; đầu mục là một tờ lịch (năm trên dải vàng, số tháng lớn), tên tháng và số trang phục. Trang
  phục chỉ biết năm nằm sau các tháng của năm đó; trang phục chưa có ngày ở mục "Chưa rõ ngày ra mắt" cuối danh sách.
  Thanh nhảy dưới thanh công cụ là các năm kèm số trang phục, bấm tới tháng đầu tiên của năm đó.
- Chọn thẻ mở trình xem bằng Dialog (drawer dưới trên điện thoại), không điều hướng sang trang mới chỉ để xem ảnh.
  `components/skin-preview.tsx` chỉ xếp các phần: đầu khung (`skin-preview-head`), khung ảnh (`skin-preview-stage`), dải
  ảnh (`skin-preview-rail`), thông tin (`skin-preview-facts`), rồi danh sách video.
- **Đầu khung** ghi tên trang phục kèm vị trí trong danh sách ("10/16"), tướng có liên kết, rồi các nút: chia sẻ, góp ý (bút
  chì, không phải nút sửa) và đóng. Đầu khung đứng yên khi nội dung cuộn, trên mọi cỡ màn hình (chủ dự án, 25/12/2026).
  Từ 1100px phần ảnh và phần chữ chia hai cột, đầu khung ở đầu cột chữ: tướng và các nút một hàng, tên hàng dưới; chỉ
  phần dưới tên cuộn, nên ảnh cũng đứng yên. Hẹp hơn thì đầu khung nằm trên cùng, trên ảnh, và cả trình xem cuộn dưới nó.
- **Khung ảnh** theo tỉ lệ 13:8 của ảnh splash trong game và giữ nguyên khi đổi ảnh; cửa sổ thấp thì cả trình xem hẹp lại
  để ảnh vẫn kín khung. Trang phục có video thì góc dưới bên
  phải ảnh có thẻ **Video trang phục** (`SkinVideoCard`, dùng chung với trang tướng; trên điện thoại thẻ nhỏ ghi "5 video").
  Bấm thì video phát ngay trong khung, khung không đổi cỡ; trên video là một thanh bắt đầu bằng nút **‹ Về ảnh** rồi tên
  video (`videos/art-video-player.tsx`), không đặt gì đè lên player. Chủ dự án (25/12/2026): bấm lại ảnh nhỏ chỉ là một
  cách, nên phím Esc và nút hoặc cử chỉ quay lại cũng về ảnh trước rồi lần sau mới đóng trình xem (`usePlayingEntry`), và
  video cuối chạy hết thì ảnh hiện lại. Sang trang phục khác thì video dừng, quay lại trang phục cũ vẫn thấy ảnh.
- Trên wide cả trình xem là một khung vát góc viền thép xám; nút trước/sau là ổ lục giác; ảnh đang xem trong dải có viền
  sáng; dải kéo được bằng chuột, không hiện thanh cuộn, mờ dần ở hai mép. Trên drawer điện thoại ảnh trải hết bề ngang
  (cao tối đa 42% màn hình, ảnh splash phủ kín), không có nút đóng hiện ra (chạm vùng trang tối phía trên hoặc kéo drawer
  xuống, kể cả kéo từ ảnh; nút đóng ẩn vẫn có cho trình đọc màn hình), không có nút trước/sau (vuốt ảnh hoặc chạm dải ảnh);
  kéo dải ảnh sang ngang không kéo drawer.
- **Mỗi trang phục có địa chỉ**: `?skin=<mã trang phục>` trên trang này (`lib/skin-address.ts`). Mở trình xem thì mã vào địa
  chỉ, xem sang trang phục khác thì mã đổi theo, đóng thì mã rời địa chỉ; tiêu đề trang theo trang phục đang xem. Nút chia
  sẻ chép địa chỉ chỉ có mã, không kèm bộ lọc. Mở bằng liên kết mà bộ lọc không có trang phục đó thì trình xem đi trong
  các trang phục của tướng; mã lạ thì trang mở bình thường. Trình xem ở trang tướng và Sổ sứ mệnh không đổi địa chỉ của
  trang, nút chia sẻ ở đó vẫn cho địa chỉ này. Ứng dụng chat đọc địa chỉ thì `share-cards` trả tên, bậc, ngày ra mắt và
  ảnh của trang phục (ADR-067).
- Trình xem là một mục riêng trong lịch sử trình duyệt (`components/use-viewer-entry.ts`): nút hoặc cử chỉ quay lại đóng
  trình xem thay vì rời trang; đóng bằng nút thì mục đó được gỡ; bấm sang trang tướng rồi quay lại thì về thư viện.
- Trong trình xem có thể xem liên tiếp mà không cần đóng: nút trước/sau, phím ← →, vuốt ngang và dải ảnh. Thứ tự đi trong
  các trang phục của cùng tướng; trong lưới chung nhiều tướng thì đi theo danh sách kết quả. Ảnh kế tiếp được tải trước
  để chuyển không bị nháy. Đóng bằng nút đóng hoặc Escape, focus về thẻ của trang phục xem sau cùng, không phải thẻ đã
  mở lúc đầu; hàng đang gấp tự mở nếu trang phục đó bị ẩn.

## Meta tướng

`/ranked` (`/vi/meta-tuong`), thư mục `src/features/ranked/`. Trang đọc các lần chụp Bảng Phân Bậc Tướng trong game, lọc từ
Tinh Anh trở lên (ADR-068), và trả lời một câu hỏi trước hết: bản cập nhật vừa rồi làm tướng nào mạnh lên hay yếu đi.

- **Đầu trang**: tên trang, ô chọn khu vực và "Tất cả" (chỉ hiện khi có từ hai khu vực có số liệu, tham số `board`), ô chọn mốc so
  sánh ở cuối dòng (`ComparePicker`, tham số `vs`). Dưới đó là thứ hạng, ngày số liệu, ngày được so và số ngày sau bản cập
  nhật. Compact: khu vực là một thanh chuyển, mốc so sánh là dòng lớn "Sau bản 10/12" như dòng phiên bản của trang Tướng.
- **Mốc so sánh** (`rankingComparisons`): mỗi bản cập nhật có lần chụp ở cả hai phía là một mốc: lần chụp cuối trước ngày
  bản ra **ở chính khu vực đó**, so với lần mới nhất trước bản kế tiếp. Mốc mặc định là bản mới nhất; cuối danh sách là "So
  với lần trước". Chỉ có một lần chụp thì trang không có ô chọn, không có phần tăng giảm, bảng vẫn đủ. Bảng của game cộng
  7 ngày gần nhất, nên tuần đầu sau một bản cập nhật còn lẫn trận của bản trước: đầu trang ghi mới có mấy ngày trong 7
  ngày là của bản này (`mixesVersions`). Một khu vực có thể có bản mới trước thị trường của Wiki; bản đó lấy từ danh sách
  máy chủ thử nghiệm (`useMarketReleases`), kể cả dấu tướng được chỉnh, nên số liệu của nó không bị tính cho bản trước.
- **Tướng được chỉnh**: thẻ từng tướng mà bản đó đổi, loại thay đổi và ba tỷ lệ kèm mức tăng giảm. Wide tám thẻ rồi "Xem cả
  N tướng", compact một hàng vuốt ngang.
- **Tăng giảm mạnh nhất** (`rankingMovers`, `RankedMovers`): ba cột thắng, chọn, cấm; mỗi cột năm tướng tăng rồi năm tướng
  giảm, compact mỗi bên ba tướng và một thanh chuyển. Mỗi tướng ghi tỷ lệ trước, sau và mức đổi có dấu cộng hoặc trừ. Không
  dùng thanh hay đường màu để tả mức đổi, vì khó đọc và chỉ lặp lại con số. Tỷ lệ thắng chỉ xét tướng có tỷ lệ chọn từ 1% ở cả hai lần, vì số trận quá ít thì tỷ lệ nhảy.
  Khu vực ít trận (`boardMatches`, hiện là Indonesia) chỉ kể tướng lệch hơn mức may rủi, và đầu trang ghi "Ít trận nên tỷ
  lệ thắng dễ dao động".
- **Tất cả tướng**: bộ lọc vai trò và "Đổi ở bản này", rồi các cách xem (`view`): Tỷ lệ (tier, ba tỷ lệ, đường xu hướng),
  Mỗi trận (năm chỉ số), Biểu đồ (`MetaMap`: tỷ lệ thắng theo chọn + cấm, trục ngang theo thang log). Cột sắp xếp nằm trong `sort`, `by=change` là xếp theo mức tăng giảm.
- Bấm một tướng ở bất cứ đâu mở `RankedHeroPanel` (hộp thoại trên wide, tấm trượt trên compact): đường của một tỷ lệ qua mọi
  lần chụp với các bản cập nhật kẻ dọc (bản nào đổi tướng này thì mang dấu loại thay đổi), mọi chỉ số trước và sau, các khu
  vực khác.
- **Tất cả khu vực** (`board=ALL`, `lib/ranking-blend.ts`): một bảng gộp từ lần chụp cuối của mỗi khu vực ở phiên bản mới
  nhất mà ít nhất hai khu vực cùng có; khu vực chưa có số liệu của bản đó được ghi tên ở đầu trang và không tính vào. Lần
  chụp còn lẫn hai bản không đưa vào bảng gộp. Game
  không ghi số trận nên mỗi khu vực tính như có số trận bằng nhau: chọn và cấm là trung bình cộng, thắng và chỉ số mỗi trận
  nặng hơn ở nơi tướng được chọn nhiều hơn, tier tính lại từ ba tỷ lệ gộp. Không có mốc so sánh và tăng giảm, vì mỗi nơi nhận
  bản cập nhật một ngày khác nhau. Thay vào đó: "Mạnh ở mọi khu vực" (T0 hoặc T1 ở mọi nơi), "Mỗi nơi một khác" (T0 hoặc T1
  ở một nơi, thấp hơn từ hai bậc ở nơi khác), tier của từng khu vực và khoảng thấp nhất đến cao nhất cạnh mỗi tỷ lệ, thêm
  cách xem Khu vực (một tỷ lệ ở mọi khu vực, xếp theo mức chênh). Bấm một tướng thấy mọi chỉ số, mỗi khu vực một cột.
- **Dấu tăng giảm** (`WayMark`): đúng dấu Tăng (đường đi lên, đỏ) và Giảm (đường đi xuống, xanh lá) của trang tướng và ghi
  chú cập nhật; màu chỉ nằm ở dấu, con số giữ màu chữ. Tỷ lệ so bằng điểm phần trăm, chỉ số mỗi trận so bằng phần trăm; dưới 0,1 điểm hoặc 0,5% là "=".
- **Tier** là của `@aov/ui/lib/hero-tier` (ADR-069), ở mọi nơi của Wiki và Admin. Bậc mà game tự ghi không hiện ở đâu. Tier đổi so với mốc thì có dấu tăng giảm và tier cũ.

## Tương quan tướng

`/matchups` và `/matchups/:heroCode` (`/vi/tuong-quan-tuong`), thư mục `src/features/matchups/`. Trang nói tướng nào khắc chế
tướng nào và vì sao, cùng một thứ hạng chung của giải đấu, đấu hạng và tuyển thủ. Nó đứng riêng với Meta tướng, không dùng
chung màn hình nào. Số liệu là tệp `matchups.json` đi kèm trang và chỉ tải khi mở trang (ADR-099); tên, ảnh, vai trò và chỉ
số trang bị đọc từ danh mục như mọi trang khác.

- **Hai tab, mỗi tab một địa chỉ**: "Thứ hạng" (`/matchups`) rồi "Khắc chế" (`/matchups/:heroCode`). Quay lại tab Khắc chế là
  về tướng đọc gần nhất. "Cách tính" ở cuối dòng tab nói mỗi con số từ đâu ra. Dưới tab là thanh nguồn (`SourceBar`, tham số
  `source`): Tổng hợp, Đấu hạng, Giải đấu, Tuyển thủ, và hai dòng: số liệu của nguồn ấy đến ngày nào, đã tính bản cập nhật nào;
  rồi nguồn ấy đọc gì. Khi thị trường đã có bản mới hơn số liệu, dòng đầu nói thẳng "chưa có bản …" (`figureDays`; chủ dự án
  muốn người đọc thấy ngày để yên tâm, 28/12/2026).
- **Thứ hạng** (`TierRanking`): mỗi bậc một dòng, từ T0+ tới T4−, bỏ bậc không có tướng. Wide: năm đường là năm cột. Compact:
  một đường mỗi lần (tham số `lane`). Mũi tên ở góc mặt tướng là tướng đã được dời khỏi danh sách tuyển thủ do các
  bản sau đó. Rê chuột lên một tướng mở thẻ tổng quan; bấm thì sang tab Khắc chế của tướng ấy. Màn cảm ứng: chạm mở thẻ dạng
  tấm trượt, nút "Xem khắc chế" ở trong.
- **Khắc chế** từ 1180px là hai phần: bên trái bảng mọi tướng (`HeroBoard`: tìm theo tên, xếp theo thứ hạng hoặc tên A–Z, lọc
  đường; tham số `order`, `lane`), bên phải một tướng (`HeroStage`). Dưới 1180px bảng là một hàng kéo ngang, nút đầu hàng mở bảng đủ thành tấm trượt.
  Chọn trên bảng thì thay địa chỉ, "Xem khắc chế" trong thẻ là một bước để Quay lại.
- **Một tướng**: tướng khắc chế ở trên, tướng đang xem ở giữa cùng bậc của nó **theo từng đường**, tướng bị khắc chế ở dưới.
  Khiên vỡ là bị khắc chế, kiếm là khắc chế, cả hai màu xám. Số vạch (1 đến 3) là mức chắc; mặt có viền đứt là dự đoán; hàng
  "Theo bộ chiêu" là các cặp chỉ suy từ bộ chiêu nên không có vạch. Bấm mặt tướng ở đây chỉ mở thẻ, không đổi tướng đang xem.
- **Bốn phần bên dưới** (tham số `part`): Đồ khắc chế, Bộ chiêu, Thứ hạng, Lối chơi. Phần đang mở giữ nguyên
  khi đổi tướng.
- **Đồ khắc chế** (`ItemAnswers`): trước là món các đội lên nhiều hơn hẳn khi gặp tướng này, có phần trăm; sau là gợi ý theo
  từng việc tướng làm, xếp theo mức tuyển thủ hay lên. "Gợi ý khi bạn chơi" (tham số `me`) chỉ giữ món mà tướng được chọn thật
  sự hay lên. Dưới mỗi món là vai trò hợp với nó, hoặc dấu bảo hộ nếu món ấy được mua để đỡ đòn lúc giao tranh; tướng hay lên
  nằm trong thẻ của món. Máy tính xuống dòng, không kéo ngang; điện thoại mỗi nhóm một hàng kéo ngang.
- **Bộ chiêu** (`AbilityAnswers`): các cặp suy từ chiêu, gom theo lý do. **Thứ hạng** (`HeroSteps`): bậc theo đường và theo nguồn,
  các bản đã chỉnh tướng. **Lối chơi** (`HeroPlay`): đường hợp, mạnh lúc nào bằng chữ, tướng hay đi cùng.
- **Thẻ** (`MatchupCard`, `ItemCard`) mở bằng `PiecePeek` như trang Build: máy tính có mũi tên chỉ vào mục, điện thoại là tấm
  trượt. Thẻ mở do rê chuột đi theo con trỏ, thẻ mở do bấm thì ở lại. Mặt tướng trong thẻ lật thẻ sang tướng đó, có nút trở lại.
  Thẻ tướng dẫn tới "Xem khắc chế" và "Trang tướng", thẻ trang bị dẫn tới trang của nó trong kho.
- Trang chung được index; trang của từng tướng thì chưa (`noindex`), như trang Build.

## Giới hạn chỉ số

`/stat-limits` (`/vi/gioi-han-chi-so`), thư mục `src/features/stat-limits/`, nội dung ở `src/lib/stat-limits/` (ADR-112).
Trang trả lời ba câu: mỗi chỉ số lên được tới đâu, phần vượt có còn tác dụng không, nhiều nguồn cộng với nhau thế nào.

- **Dòng dưới tên trang** ghi ngày thử và bản lúc thử; có bản mới hơn thì nói thẳng là chưa thử lại.
- **Bảng mức tối đa** (`LimitBoard`): mỗi chỉ số một dòng, con số lớn ở giữa, câu giải thích bên phải. Không dùng màu hay
  thanh để tả mức. Mỗi dòng có neo (`#attack-speed`), thuật ngữ cùng tên ở trang Thuật ngữ dẫn thẳng tới.
- **Cộng dồn thế nào**, **Nội tại trùng tên** (đọc từ cửa hàng hôm nay), **Tướng có luật riêng**: cùng kiểu dòng ngắn.
- **Dấu sau câu** là chữ nhỏ trong ngoặc, chỉ có ở câu chưa chắc: "mới thử một lần", "theo chữ trong
  game", "theo nguồn khác", "suy luận".
- Tên trang bị và tướng trong câu sáng hơn chữ quanh nó, không dùng vàng; bấm mở thẻ.

## Kho trang bị

- `/warehouse/items|enchantments|arcana|spells` dùng chung bố cục thư viện. Thanh đầu trang có menu Kho trang bị gồm bốn
  phần; trang chủ có ô riêng cho từng phần. Tab và mục đang xem nằm trong đường dẫn (`/warehouse/<tab>/<code>`) để mỗi
  mục có trang và xem trước riêng; bộ lọc nhóm (`group`) lưu trong query. Tất cả đều chia sẻ hoặc mở lại được; liên
  kết cũ dạng `?tab=&item=` tự chuyển sang địa chỉ mới. Các phần không có ô tìm riêng: ô tìm chung trên header tìm không
  dấu cả theo tên, tóm tắt, mô tả, tên hiệu ứng và tên chỉ số, và đưa loại của phần đang xem lên đầu.
- Mỗi phần mở bằng dòng tiêu đề chung (`WarehouseHeading` dùng `CatalogHeading`): tên phần, số mục, phiên bản dữ liệu ở
  cuối dòng; Bảng ngọc thêm bốn chip màu ngay sau tên và nút "Chỉ số" trước phiên bản. Bên dưới là thay đổi của bản
  đang xem (`PatchChangesRow`, không hiện khi bản không đổi phần này), rồi hàng bộ lọc của phần đó (Phụ trợ không có bộ
  lọc), rồi tới danh mục. Trên compact dòng này được thay bằng dòng phiên bản (`VersionHead`). Cũng trên compact,
  đầu trang ghi Kho trang bị và bốn phần Trang bị, Phù hiệu, Bảng ngọc, Phụ trợ là dãy tab dính bên dưới; bộ lọc là
  thanh lọc chung ghim dưới header (`warehouse-filter-bar.tsx`): Trang bị có sáu tab nhóm (hình trên tên), phần Lọc theo chỉ số đứng trên thanh và cuộn đi cùng trang; Bảng ngọc có ô Màu và Chỉ số, mỗi ô mở bảng trượt của riêng nó, và ô ✕ ở cuối để bỏ mọi lựa chọn. Phù
  hiệu giữ hàng chip bốn hệ.
- Chỉ đọc dữ liệu công khai từ bốn API `/items`, `/enchantments`, `/arcana`, `/spells`; phụ trợ cũ đọc thêm `/spells/archived`. Mục game đã bỏ đọc từ `/{kho}/removed` (có bản đã bỏ), riêng trang bị bỏ trước bản cũ nhất của Wiki đọc thêm `/items/archived` (có câu nói bỏ năm nào), rồi cùng nằm trong nhóm gập "Trang bị cũ". Không gọi API admin, không đưa bản nháp vào danh mục. Mục chưa xuất bản có trạng thái trống rõ ràng.
- Trang bị/phụ trợ chưa biết patch gốc có thể được xuất bản như dữ liệu nền chưa rõ patch khi nội dung đã đủ. Chi tiết hiển thị rõ trạng thái này, không ghi nhận thành thay đổi mới của mùa hiện tại. Bản cập nhật gắn patch thật được ưu tiên hơn dữ liệu nền; mục còn thiếu nội dung vẫn giữ nháp.
- TanStack Query giữ cache danh mục 60 giây, metadata nhóm 5 phút, hủy request khi không còn dùng. Danh mục hiện nhỏ nên tải tiếp các trang 100 mục rồi lọc ở client. Dữ liệu đã tải vẫn giữ nếu cập nhật nền lỗi; có nút thử lại. Metadata ảnh có ngay trong map `media` của từng mục; ảnh byte tiếp tục tải lười qua URL phiên bản CDN.
- Trang bị chỉ có sơ đồ cửa hàng như trong game, trên mọi màn hình (`item-board.tsx`); kiểu xem danh sách đã bỏ
  (22/12/2026), tham số `layout` và `sort` của link cũ không còn tác dụng. Mỗi lúc sơ đồ hiện một nhóm (`group`): nhóm trong
  địa chỉ, không có thì nhóm của món đang mở, không có nữa thì nhóm đầu. Sơ đồ cần danh sách nhóm nên chờ cả hai; một
  trong hai lỗi thì hiện ô thử lại.
- Mỗi món trong sơ đồ là một khung vuông góc, không bo, không nền (chủ dự án, 26/12/2026); chỉ món đang chọn có nền, các
  món trên đường ghép của nó có viền sáng hơn. Mỗi thứ trên thẻ có một chỗ cố định (`items/item-face.tsx`): giá dưới ảnh,
  tên rồi công dụng bên cạnh, chỉ số trên một dải ở chân thẻ. Phần tên và công dụng luôn cao bằng hai dòng tên cộng hai
  dòng công dụng, nên dải chỉ số của mọi thẻ bắt đầu ở cùng một độ cao. Dấu thay đổi của bản đang xem ở góc ảnh. Ở điện
  thoại thẻ chỉ có ảnh, giá và tên.
- Biểu tượng nhóm, chỉ số và giá đều một màu chữ; màu đến từ ảnh món, vàng chỉ còn ở giá trong chi tiết. Món có nhiều bản
  theo vai trò vẫn là một thẻ (`item-role-folder.tsx`), hai bản thì hai ảnh xếp chéo nhau, chân thẻ ghi số bản.
- Đổi nhóm có chuyển động: vạch của tab đang chọn (`GlideMark`) trượt sang tab mới, ba cột
  của sơ đồ mới chạy vào từ phía tab mới còn sơ đồ cũ chạy ra phía ngược lại, cột trước cột sau (`item-board-turn.ts`).
  Chỉ các cột chuyển động, dòng hướng dẫn đứng yên. Đường ghép vẽ dần từ nguyên liệu tới món khi chọn, sau khi các cột
  đã đứng yên; vị trí thẻ đo theo bố cục (`placeOnBoard`) nên không lệch khi cột đang chạy. Người đọc chọn giảm chuyển
  động thì sơ đồ đổi ngay.
- Trên compact vuốt ngang để sang nhóm bên cạnh (chủ dự án, 26/12/2026): sơ đồ chạy theo ngón tay, sơ đồ nhóm bên đi
  liền mép (`use-board-turn.ts`). Buông tay khi đã quá một phần ba bề ngang, hoặc hất nhanh, thì sang nhóm; không thì
  về chỗ cũ; ở nhóm đầu và cuối sơ đồ chỉ nhích một chút. Đang ở sâu trong một nhóm dài thì nhóm bên hiện từ hàng đầu.
  Sơ đồ của hai nhóm bên được vẽ sẵn lúc trang rảnh (`useKeptBoards`), nên kéo là có ngay.
- Trên wide, chi tiết đứng cạnh sơ đồ ngay từ đầu, cách bằng một vạch, và mở sẵn món hoàn chỉnh đầu tiên (đang lọc thì
  món khớp đầu tiên), nên chọn món không làm sơ đồ xê dịch; phím ← → đi theo thứ tự các cột. Trên compact, chi tiết là
  tấm trượt (từ dưới lên ở điện thoại), có nút sang món trước và món sau.
- Trong sơ đồ, vị trí cột/hàng lấy từ dữ liệu shop, độc lập cấp trang bị; không tự đưa món cấp III sang cột III. Các vùng món hoàn chỉnh và nguyên liệu thuộc nhóm khác giữ đúng cột, có tên nhóm nguồn. Bấm một món là đọc được ngay, không cần thêm bước mở: đường ghép hiện trên sơ đồ (nguyên liệu trực tiếp nét liền đậm, quan hệ gián tiếp và món có thể tạo thành nét đứt mảnh và nhạt hơn, có mũi tên, nhịp nét đứt căn theo vị trí trên sơ đồ nên các đường chồng nhau vẫn liền mạch; các đường đi ra từ một thẻ chung một trục rồi mới tách nhánh, mỗi thẻ một làn riêng) đồng thời chi tiết hiện ra. Trên compact, bấm lại món đó, vùng trống hoặc Escape hủy chọn; trên wide luôn có một món đang mở. Đây là giao diện chỉ đọc, không có chốt nối hoặc kéo sửa công thức như admin.
- Chi tiết món (`item-head.tsx`, `item-reading.tsx`) theo thứ tự: ảnh, tên, giá và công dụng; các chỉ số, con số đứng trước;
  nội tại và kích hoạt, hồi chiêu ở cuối dòng tên; Ghép từ vẽ thành cây tới món rẻ nhất, kèm phí ghép
  (`item-recipe-tree.tsx`); Nâng cấp thành; thay đổi theo phiên bản; video; nguyên văn trong game thì gập lại. Món game đã
  vẽ lại hình có hình cũ ở góc phần đầu, bấm để đổi chỗ với hình mới (đọc một lần từ `/items/old-icons`).
- Dữ liệu trang bị đang để chỉ số ở dạng chữ trong mô tả (`+60 Công vật lý`, `Hơi thở rồng: ...`), nên `packages/ui/src/lib/item-description.ts` tách mô tả thành chỉ số, nội tại và lời dẫn khi hiển thị, không đổi dữ liệu đã lưu. Chỉ số có cấu trúc (`content.stats`) được ưu tiên nếu có; dòng không nhận dạng được vẫn hiện nguyên văn thành hiệu ứng. Từ ADR-033, món có dữ liệu có cấu trúc chia hai phần: `content.stats` là các dòng "+N" của mô tả, `content.effects[].grants` là chỉ số mà hiệu ứng cho thêm. Hiệu ứng thứ n ghép với hiệu ứng thứ n của mô tả; bản dịch viết số hiệu ứng khác thì ghép theo mã tên. Chi tiết của Wiki không liệt kê lại chỉ số từ hiệu ứng, vì lời của hiệu ứng ngay bên dưới đã nói; chỉ số luôn có (như "+60 Tốc chạy" của giày) thì nằm cùng các chỉ số chính.
- Phần "Lọc theo chỉ số" (`items/item-stat-filter.tsx`, `stats`, ví dụ `stats=physical,crit`) mở sẵn trên hàng tab nhóm,
  ở cả hai bố cục, vì nó lọc cả cửa hàng: đủ mười hai chỉ số, mỗi chỉ số một nút gồm dấu và tên (trên wide sáu một hàng,
  bốn khi hẹp; trên compact một hàng vuốt ngang, cuối hàng là nút mở tấm trượt có đủ mười hai chỉ số kèm số món còn
  lại, nơi có nút bỏ chọn hết), chọn nhiều nghĩa là món phải có đủ; chỉ số không còn món nào thì mờ và không bấm được.
  Các nút không đổi theo nhóm và nút bỏ lọc có chỗ riêng, nên bật tắt không đẩy gì bên dưới. Sơ đồ làm mờ món không
  khớp nhưng giữ bố cục, trên thẻ chỉ số đang lọc sáng lên còn các chỉ số khác mờ đi (`items/item-given.tsx`); số món trên mỗi tab nhóm là
  số còn khớp, nhóm không còn món nào thì mờ đi.
- Phù hiệu có màu/icon từng hệ, đường nối liên tục từ biểu tượng hệ qua I–III. Bảng ngọc lọc như Trang bị: nút "Chỉ số" (trên compact là ô Chỉ số
  của thanh lọc) dùng chung các nhóm chỉ số của Trang bị (`stats=`), chọn được nhiều nhóm, mỗi nhóm có số ngọc sẽ còn lại, và trên
  wide các nhóm đã chọn hiện thành chip dưới dòng tiêu đề, nơi có các chip màu (trên compact là ô Màu). Không có bộ lọc bậc. Mỗi bậc chia cột theo
  màu (hoặc theo nhóm chỉ số khi đã chọn một màu). Mỗi hàng ngọc là các chỉ số của nó, mỗi chỉ số một dòng, tên chỉ số
  lấy từ danh sách chỉ số chung, con số canh phải; tên ngọc chỉ hiện ở chi tiết. Đầu bậc cao nhất có nút "1 viên / 10
  viên" (10 viên là lắp kín một màu). Như sơ đồ Trang bị, lọc chỉ số không ẩn ngọc mà làm mờ những viên không
  khớp (độ đậm 35%, rê chuột vào thì rõ lại), nên các cột giữ nguyên chỗ; chỉ bộ lọc màu mới bỏ ngọc khỏi trang. Chỉ số
  thuộc những nhóm đã chọn sáng hơn. Khi lọc, phần bậc thấp vẫn thu gọn và dòng của nó ghi số viên khớp. Bậc cao nhất
  mở sẵn; các bậc dưới gộp thành một dòng "Ngọc bậc I và II" thu gọn, mở ra có một câu giải thích. Cột hẹp (cạnh khung
  chi tiết) bỏ hình ngọc để giữ chỗ cho chỉ số.
- Phụ trợ dùng ảnh tròn, xếp lớp ảnh khi có nhiều trạng thái; mục cũ thu gọn. Hồi chiêu ghi theo giây như game; từ 60
  giây trở lên có thêm số phút gần bằng ("90 giây ≈ 1.5 phút"), ở thẻ và khung chi tiết. Phép tích trữ
  (như Trừng trị) ghi hồi chiêu là "giữa hai lần dùng" và có một hạt vàng cho mỗi lần tích trữ, kèm "Tích trữ N lần ·
  mỗi lần hồi N giây"; khung chi tiết tách thành "Giữa hai lần dùng", "Tích trữ" (có các hạt) và "Mỗi lần tích hồi sau",
  Mô tả hiện đầy đủ (không cắt dòng).
  Cấp mở khóa vẫn nằm trong dữ liệu nhưng không hiện ở trang công khai (thẻ, khung chi tiết).
- Trang Build (`/warehouse/builds/<tướng>`, thư mục `features/warehouse/build`): đầu trang (`BuildHead`) là dòng tiêu đề chung với
  nút chọn tướng ngay sau tên, các nút của build và phiên bản ở cuối dòng; trên compact là dòng phiên bản
  (`VersionHead`) rồi một dòng gồm nút chọn tướng và các nút của build. Không có tranh tướng, không vẽ lại đồ đang lắp. Bảng build (`build-board.tsx`) là chỗ duy nhất hiện đồ: bấm một ô để chọn, nút × ở góc ô bỏ đúng món
  đó (ô đang chọn luôn hiện nút, ô khác hiện khi rê chuột; bàn phím dùng Delete), bỏ xong cửa hàng mở sẵn cho ô vừa trống.
  Đầu bảng có tổng vàng và nút Tổng quan (đọc cả build nên không nằm chung với các phần lắp); dưới sáu ô đồ là Phù
  hiệu, Bảng ngọc, Phụ trợ trên một hàng, trên điện thoại Phù hiệu một dòng, Bảng ngọc và Phụ trợ chung hàng dưới.
  Bảng ngọc hiện ảnh từng loại ngọc đang lắp, số viên nhỏ bên dưới như trong game; nhiều loại thì xuống dòng thứ hai.
  Cột "Chỉ số sau lắp" (`build-stats.tsx`) ở cạnh suốt lúc lắp: tính ở cấp 15, dấu i cạnh tên
  (`build-stat-hint.tsx`) mở mô tả ngắn và giới hạn của chỉ số, mỗi dòng bấm mở ra thấy từng nguồn cộng vào; rê chuột vào một món trong cửa hàng thì dòng nào đổi hiện mức tăng (xanh) hoặc giảm (đỏ). Phần Tổng quan
  (`part=overview`, `build-overview.tsx`) để đọc cả build: chỉ số và hiệu ứng của từng món, phù hiệu, thẻ bảng ngọc, phụ
  trợ, mỗi phần có nút Sửa; phù hiệu chia Nhánh chính (ba phù hiệu) và Nhánh phụ (hai phù hiệu) bên dưới. Mục "Trang bị
  kích hoạt" (`build-actives.tsx`) nằm ngay dưới bảng build ở mọi phần, chỉ hiện khi build có món phải bấm: tên, hồi
  chiêu, hiệu ứng; trên điện thoại hiệu ứng nằm sau từng dòng. Cách cộng chỉ số ở `frontend/docs/LUAT-BUILD.md`.

- Bảng ngọc có nút chuyển "Danh sách / Lắp ngọc" (`view=page`). Lắp ngọc giống màn bảng ngọc trong game: ba hàng
  Đỏ, Tím, Xanh, mỗi hàng 10 ô, chỉ dùng ngọc bậc cao nhất. Bảng ô là một "sân khấu" tối có ánh vàng ở góc; mỗi hàng
  được thắp bằng chính ảnh viên ngọc của màu đó (phóng to, làm nhòe thành quầng sáng bên trái, mờ và nghiêng ở mép
  phải), nên màu lấy từ ảnh của game chứ không thêm màu mới; hàng đang chọn sáng hơn. Bấm một viên trong danh sách bên dưới để lắp vào ô trống của
  màu đang chọn; mỗi viên có nút bớt, thêm và "Lắp kín" (lắp vào mọi ô còn trống). Mỗi hàng gom các viên giống nhau
  thành một nhóm rộng theo số viên, ghi hình, tên (ghép từ tên chỉ số chung) và "×số", vạch ngắn ở mép dưới chia từng
  ô; nhóm hẹp bỏ tên trước rồi bỏ hình, số "×N" thì luôn còn. Rê chuột vào nhóm hiện tooltip có tên, số viên và chỉ số
  các viên đó cộng vào bảng (tooltip không mở khi chạm, kể cả khi DevTools giả lập điện thoại). Trên màn hẹp mỗi nhóm
  một dòng để luôn đọc được tên. Bấm một nhóm thì danh sách chuyển sang màu đó, cuộn tới viên đó và làm nó sáng lên một
  lúc để chỉnh số viên. Bấm phần "còn N ô" thì chọn màu đó. Màu vừa đủ 10 viên thì danh sách tự chuyển sang màu còn
  chỗ. Khung "Tổng chỉ số" cộng chỉ số của cả bảng theo thứ tự chỉ số chung và liệt kê các viên đã lắp theo thứ tự Đỏ,
  Tím, Xanh, bấm một viên ở đó cũng mở nó trong danh sách; trên wide khung này đứng bên phải và dính khi cuộn, trên màn
  hẹp nằm ngay dưới bảng ô. Bảng ngọc nằm trong địa chỉ (`slots=mã*số,...`), nên nút Sao chép chia sẻ được đúng bảng
  đó, nút Dán mở bảng từ một liên kết (hoặc phần `slots`) đã chép; liên kết bị sửa tay không làm một màu quá 10 viên
  và bỏ mã không có.
- Trên wide, danh mục rộng hết cột trang cho tới khi mở một mục; khi đó chi tiết đứng thành cột bên phải (320–380px) cho
  cả bốn phần, để đọc món này sang món khác không phải mở rồi đóng. Trên compact, chọn mục mở tấm chi tiết từ bên phải,
  hoặc từ dưới lên khi màn hình từ 640px trở xuống, không rời danh mục. Chi tiết có nút và phím ← → sang mục trước/sau
  theo đúng thứ tự đang hiển thị; chuyển mục không tạo thêm lịch sử trình duyệt.
- Chi tiết là một luồng đọc liền, không chia tab. Mỗi phần mở bằng tiêu đề chữ sáng trơn cỡ tiêu đề mục trên một đường kẻ mảnh trải hết bề ngang, như trang mục của HoYoLAB Wiki (chủ dự án, 29/11/2026); các phần cách nhau bằng khoảng trống. Đầu trang có nhóm, cấp và giá; trang bị có tóm tắt, chỉ số, hiệu ứng (đánh dấu nội tại duy nhất), cây ghép nhiều tầng kèm tổng giá nguyên liệu và phí ghép, món nâng cấp thành và món cùng kiểu. Phù hiệu có thêm các lựa chọn cùng cấp trong hệ; phụ trợ nhiều trạng thái cho chọn từng trạng thái. Mô tả dùng parser `EntityRichText` dùng chung, không chèn HTML thô. Danh mục tham chiếu chỉ tải khi mở chi tiết và dùng API công khai; liên kết tham chiếu vào đúng tab của kho.
- Món cùng kiểu là gợi ý tự tính, không phải do biên tập chọn. Chỉ xét món cùng cấp, bỏ qua nguyên liệu và món nâng cấp vì đã có mục riêng. Điểm cao nhất là chung tên nội tại (trong game cùng tên là cùng cơ chế) hoặc cùng dòng công dụng, sau đó là nội tại có cùng hiệu ứng dù khác tên (giảm hồi máu, lá chắn, làm chậm, sát thương theo % máu…), rồi cùng nhóm shop và từng chỉ số chung. Nội tại xuất hiện ở quá nhiều món không được tính là dấu hiệu riêng. Món khác loại sát thương (vật lý và phép) hoặc món vai trò (phụ trợ, đi rừng) so với món thường bị trừ điểm, nên chỉ hiện khi có lý do mạnh. Mỗi món ghi rõ điểm chung để người đọc tự đánh giá.
- Phần lớn mục kho chưa từng có ghi chú thay đổi, nên khối Thay đổi theo phiên bản chỉ hiện khi có nội dung. Trạng thái dữ liệu nền chưa rõ patch là một dòng nhỏ ở cuối chi tiết.
- Admin dùng chung phần đọc này (chỉ số, hiệu ứng, cây ghép) trong trình sửa, kèm bút sửa từng phần. Sơ đồ admin có cùng chip lọc chỉ số, nút Mở chi tiết khi đang chọn một món và nhấp đúp để mở. Món chưa có chỉ số có cấu trúc được đánh dấu là đang đọc từ mô tả; phần sửa chỉ số có nút điền các chỉ số đọc được và gợi ý sẵn mã chỉ số. Phần "Hiệu ứng và chỉ số từ hiệu ứng" đặt mỗi hiệu ứng cạnh dòng mô tả của nó, có nút điền từ mô tả và cảnh báo khi số hiệu ứng lệch với mô tả.
- Kích thước ảnh, dòng tên và skeleton giữ chỗ trong lúc tải; skeleton đo theo thẻ thật của từng phần và hiện đúng kiểu
  xem sắp tới. Hàng chip cuộn ngang nếu thiếu chỗ. Hiệu ứng tắt khi người dùng bật giảm chuyển động.

## Ghi chú cập nhật

- `/updates` mở bằng dòng tiêu đề chung với tổng số bản cập nhật, rồi vào thẳng danh sách; hàng chip mùa đã bỏ (chủ dự
  án, 25/12/2026). Cuộn tới gần cuối thì các bản cũ hơn tự hiện thêm (`InfiniteScroll`); quay lại trang thì danh sách
  còn dài như lúc rời đi (`useKeptRows`).
- Danh sách là dòng thời gian theo mùa (chủ dự án yêu cầu làm lại trang 10/12/2026, hướng A): mỗi mùa một tấm biển
  góc vát ghi tên mùa, ngày bản đầu và bản cuối, số bản cập nhật và các tướng mới mùa đó. Mỗi bản (`PatchRow`, `patch-row.tsx`) có ngày lớn (dd/mm) và năm bên trái, một
  mốc hình thoi trên đường dọc (sáng cho bản đang áp dụng, nét đứt cho máy chủ thử nghiệm), rồi một thẻ: tên bản, nhãn
  Đang áp dụng, tóm tắt của bản (bỏ dòng "Nguồn đối chiếu"), các chữ kèm biểu tượng đếm số tướng và số mục mỗi phần
  kho đã đổi ("81 trang bị", "2 phù hiệu"; đọc từ `GET /patches/changed-variants` nên chỉ bản có thay đổi mới tải ghi
  chú phần đó), và các cụm tướng theo loại (dấu loại rồi ảnh, mỗi cụm có nền nhạt màu loại, chia chỗ theo số tướng, "+N"
  khi nhiều). Bản đang áp dụng (bản mới nhất khi chưa bản nào được đánh dấu)
  là thẻ lớn hơn, nền sáng một bậc: tên bản cỡ lớn, số tướng, mỗi loại thay đổi một dấu kèm số (`KindTally`), và các
  tướng đổi mạnh nhất đứng thành thẻ ảnh dọc có dấu loại ở chân (`PatchCast` trong `patch-cast.tsx`: sáu ở bên phải trên
  wide, năm dưới phần chữ trên compact); thẻ này thay phần tâm điểm trên banner chọn ngày 10/12/2026. Bản đầu mùa là thẻ ảnh "Mở mùa" với ảnh nền của tướng ra mắt (không có thì tướng đầu tiên); bản đổi tối
  đa hai thứ và không có tóm tắt thu thành một dòng nét đứt. Hàng hiện dần khi cuộn.
- `/updates/:code` hiển thị thay đổi của một bản (`PatchContent`, dữ liệu gom trong `use-patch-notes.ts`). Nguồn lấy từ
  `GET /patches` và `GET /patches/{id}/changes?domain=&patchVariantId=`. Đầu trang (`PatchHead`) đặt thẳng trên nền:
  liên kết lên “‹ Ghi chú cập nhật” (chỉ wide), tên bản với nhãn trạng thái, nút chia sẻ ở mép phải, rồi một dòng Mùa,
  Áp dụng, Khu vực. Tên bỏ phần mùa trong ngoặc vì mùa đã ghi ngay bên dưới (`patchTitle`); tiêu đề trình duyệt và link
  chia sẻ giữ tên đủ. Khu vực là một nút mang cờ các thị trường (`PatchMarkets`): rê chuột thì mở ngày, giờ, "sớm/muộn N
  ngày" và liên kết nguồn của từng thị trường, bấm thì giữ mở; trên compact bấm để mở tấm từ đáy màn hình.
- Trang một bản chia thành tab thật (chủ dự án, 25/12/2026; `PatchTabs`): Tổng quan, Video, Tướng, từng phần kho, Sửa
  lỗi, chỉ hiện tab có nội dung, kèm số. Tab đang mở nằm trên một tấm vát trượt theo lựa chọn; hàng tab dính dưới header.
  Trên compact mỗi tab là biểu tượng trên tên, hàng trượt ngang (`SlideRow`). Cuối hàng là link của tab đang mở (wide) và
  nút tìm mọi mục của bản (`PatchIndex`), nút này mang ảnh của mục đang đọc khi hàng tab đã dính. Đổi tab giữ nguyên chỗ
  cuộn, hoặc về đầu tab khi đã cuộn quá đó.
- Tab Tổng quan (`PatchOverview`) cho thấy mọi thứ có thay đổi bằng biểu tượng. Tướng ra mắt, dạng mới hay làm lại có ô
  tranh; tướng còn lại là ảnh mặt góc vuông đứng thẳng hàng, mỗi loại thay đổi một vùng nền riêng (`KindZone`). Mỗi phần
  kho một khay với hình riêng: trang bị là ô nghiêng, phù hiệu là quả cầu có vành, ngọc là lục giác; lỗi đã sửa là mặt
  tròn, video là một chồng ảnh. Phần kho có tới bốn mục nằm chung một khay, nhiều hơn thì chia theo loại, trên mười mục
  thì giấu tên. Các khay đứng cuối, sau những phần có nhiều mục, để chung hàng với nhau. Mọi loại, kể cả Mới, Tăng và
  Giảm, chia tiếp theo nhóm: tướng theo vai trò, trang bị theo Công, Phép, Thủ… Tên nhóm đứng trên, sau tên là đường kẻ
  xám chạy hết các mục của nhóm rồi mờ dần (`GroupRail`), như đường kẻ bậc ở trang Trang phục. Trong nhóm, mỗi
  cấp có số La Mã ở lề (`TierMark`), cấp cao nhất đứng đầu và to nhất, mỗi cấp dưới nhỏ hơn một chút; phần chỉ có một
  cấp thì không ghi. Loại có từ hai mươi mục kho trở lên, khi khối rộng từ 860px, là một bảng: mỗi nhóm một cột, mỗi cấp
  một hàng ngang có tên "Cấp III" ở đầu hàng (chủ dự án chọn, 25/12/2026). Hẹp hơn thì các nhóm xếp chồng và giữ số ở
  lề. Rê chuột vào biểu tượng thì có thẻ xem nhanh nói loại và nội dung, bấm thì mở tab và tới đúng mục.
- Xem nhanh trước khi sang trang khác (chủ dự án, 27/12/2026; `LookLink` trong `src/components/look-link.tsx`): dừng chuột
  ở tên hay ảnh của một mục thì thẻ nổi mở ra bên cạnh, bấm thì sang trang luôn. Màn hình cảm ứng không rê được nên bấm
  mở phần xem nhanh trước: ngăn kéo từ đáy trên compact, thẻ nổi trên máy tính bảng; nút trong đó mới sang trang. Thẻ của
  tướng (`useHeroLook`) có tranh với biệt danh, vai trò, vị trí, độ khó, giá, ngày ra mắt, số liệu đấu hạng kèm bậc, hàng
  ảnh chiêu và nút "Trang tướng". Thẻ của kho (`EntryLink`) có ảnh, giá, nhóm, cấp, nội dung khi thẻ trên trang chưa nói,
  và nút "Trang chi tiết". Ở Tổng quan thẻ nói thêm bản này đã đổi gì và có nút "Xem thay đổi"; ở đó bấm chỉ chuyển chỗ
  trong trang nên không mở ngăn kéo. Tên có mũi tên nhỏ để biết bấm được. Trang khác cần xem nhanh thì dùng lại các phần này.
- Rê chuột chỉ sáng viền hoặc nền (chủ dự án, 27/12/2026): không phóng to, nhấc, xoay hay dịch ảnh và chữ.
- Màu trong trang một bản (chủ dự án, 26/12/2026: nhiều màu quá thì khó nhìn): chỉ dấu của loại thay đổi và giá trị mới
  mang màu. Nền vùng, đường kẻ, tên loại, tên nhóm và chữ ngắn cạnh dấu ("Tăng", "Giảm") đều trung tính; các thẻ chữ
  dùng chung với trang tướng nhận màu chữ qua `--change-word` đặt ở `.wiki-patch-panel`. Vàng chỉ ở tab đang mở.
- Thứ tự các mục của một bản (chủ dự án, 25/12/2026; `inPatchOrder` trong `src/lib/patch-order.ts`) giống nhau ở mọi
  bản, mọi tab, danh sách tìm và các cụm tướng ở trang danh sách: trước hết theo loại (ra mắt, dạng mới, mới, làm lại,
  tăng, giảm, điều chỉnh, cân bằng, sửa lỗi, cập nhật, đã gỡ), rồi theo nhóm, rồi cấp cao xuống thấp. Nhóm của tướng là
  vai trò theo thứ tự của thư viện tướng; tướng có hai vai trò đứng ở vai trò trội hơn (`leadRole`). Dữ liệu không ghi vai
  trò nào là chính, nên đường tướng hay đi quyết định: Đấu sĩ kiêm Sát thủ chỉ đi rừng là Sát thủ (Butterfly), đi đường
  Caesar là Đấu sĩ (Airi). Ba tướng mà đường đi nói sai được ghi riêng trong `LEAD_ROLES` (Roxie, Wiro là Đỡ đòn, Gildur
  là Trợ thủ). Nhóm của trang bị là nhóm cửa hàng, của phù hiệu là hệ, của ngọc là màu (`useArmoryGroups`);
  món chưa ra mắt lấy cấp theo cột nó đứng trong cửa hàng. Các mục ngang nhau giữ thứ tự ghi trong Admin.
- Mỗi tab còn lại một kiểu. Video (`PatchVideos`): video nói cả bản đứng lớn, tối đa bốn video bên cạnh, phần còn lại
  thành kệ; ngày ra mắt là một cổng ngang giữa video sau và trước ngày đó; video của tướng mang mặt tướng. Tướng: từ bốn
  tướng trở lên thì wide có danh sách theo loại dính bên trái (`HeroRail`), mỗi tướng kèm dấu vai trò, sáng tướng đang
  đọc, bấm tên loại để lọc; các thẻ tướng cũng chia theo loại, tên loại đứng trên mỗi đợt. Kho: mỗi loại thay đổi một
  vùng, xem `PatchArmory` bên dưới. Sửa lỗi: thẻ hai cột, ảnh có dấu tích.
- Mỗi phần và mỗi mục của một bản có link riêng (ADR-087): rê chuột hay đưa focus vào đầu thẻ thì
  dấu mắt xích hiện cạnh tên, bấm mở tấm chia sẻ với ảnh xem trước của đúng chỗ đó (`PlaceShareLink`); màn hình cảm ứng
  luôn hiện dấu, và cuối mỗi tab trên compact có nút "Chia sẻ mục này". Địa chỉ là trang của bản kèm tên trong query: `?part=item`, `?hero=<mã>`, `?item=<mã>`,
  `?fix=<mã>` (`src/lib/patch-address.ts`). Bấm một tab, một biểu tượng hay một mục trong danh sách thì ghi
  chỗ đó vào địa chỉ. Sang tab khác là một bước trong lịch sử trình duyệt: nút Quay lại về tab trước, đúng chỗ đang đọc
  (chủ dự án, 27/12/2026). Đi trong cùng tab (danh sách tướng bên trái) thì thay bước hiện có, để đọc lần lượt nhiều
  tướng không phải bấm Quay lại từng ấy lần. Link mở ra thì trang mở tab của chỗ được nhắc, cuộn tới nó, mở phần
  đang gấp, bỏ lọc đang giấu nó, và mục đó có viền sáng hơn.
- Link không bao giờ dẫn tới trang trống: `src/lib/patch-places.ts` tìm theo tên hiện tại, tên cũ, id, rồi phần khác của
  bản; không còn mục đó thì mở tab chứa nó với dòng "Bản này không có mục mà link nhắc tới.". Mã bản lạ thì mở danh sách
  kèm bản gần ngày đó nhất. Link máy chủ thử nghiệm mang mã bản (`?patch=`), nên khi bản ra mắt thì link chuyển sang
  trang của bản đó. Link cũ dạng `#patch-hero-…` được viết lại thành query.
- Máy chủ thử nghiệm (ADR-052, 10/12/2026): khi có bản ở máy chủ thử nghiệm (`GET /patches/test-server`), phần trưng
  bày có nút "Thử nghiệm" viền nét đứt màu cảnh báo ở góc (cạnh số bản cập nhật trên điện thoại), và dòng thời gian mở
  đầu bằng thẻ của bản đó (`PatchRow` với `testServer`): nền sọc, viền nét đứt, nhãn Máy chủ thử nghiệm, ngày mở thử
  nghiệm ở cột ngày, đếm cả tướng và kho. Cả hai mở `/updates/test-server` (`TestServerPage`), trang dùng lại thân của
  trang một bản (`PatchContent` với `testServer`): nhãn ở trên tên bản, dưới
  tên là ngày mở và ngày dự kiến, đầu nội dung có lời nhắc "Có thể thay đổi trước khi ra mắt." trên nền sọc, tab Video có
  cổng "Dự kiến" nét đứt ở ngày ra mắt; tướng và kho vẽ theo hiện tại vì bản chưa ra. Nhiều
  bản cùng thử nghiệm thì có hàng chọn bản (`?patch=`); không có bản nào thì trang nói vậy và dẫn về Ghi chú cập nhật.
- Mọi nhãn loại thay đổi (Tăng sức mạnh, Giảm sức mạnh, Làm lại, Sửa lỗi…) đi kèm hình vẽ riêng, trên Wiki và Admin.
- Mỗi tướng là một thẻ trên nền bề mặt, không có viền màu bên cạnh (`patch-hero-notes.tsx`): đầu thẻ có ảnh nền của
  tướng, tối dần về bên trái và xuống dưới, cao 176px trên wide và 148px trên compact (tướng ra mắt hay làm lại 232px và
  208px, tranh hiện rõ hết), trên đó là ảnh mặt, tên, loại thay đổi và số thay đổi (trên wide thêm "Trang tướng →"), bên dưới là tóm tắt
  và các thay đổi trải hết bề ngang. Tóm tắt được bỏ khi lý do của nhà phát triển đã nói đủ mọi chữ trong đó
  (`reasonCovers`). Tiêu đề kỹ năng là liên kết tới mô tả đầy đủ. Trên wide mỗi thay đổi là một dòng: tên thông số, rồi
  "cũ → mới", cuối dòng là nút bảng theo cấp; không đủ chỗ thì giá trị mới xuống dòng cùng mũi tên. Trên compact, bản có trên tám tướng
  có hàng chip lọc theo loại ("Tất cả" rồi mỗi loại có trong bản kèm số tướng, dạng thẻ chữ Buff, Nerf, Tweak, Fix, Rework,
  New) phía trên các thẻ; chọn một chip chỉ giữ các tướng loại đó, chọn lại để bỏ lọc. Hàng chip cuộn ngang tới mép
  màn hình.
- Trang bị, Phù hiệu, Bảng ngọc, Phụ trợ (`PatchArmory`, `patch-armory.tsx`) chia theo loại thay đổi trước (chủ dự án,
  26/12/2026): mỗi loại một vùng nền riêng với tên loại cỡ lớn ở đầu, theo thứ tự Mới, Làm lại, Tăng, Giảm, Cân bằng, Đã
  gỡ. Vùng có tới tám mục đứng hai vùng một hàng, Tăng luôn cạnh Giảm; vùng nhiều hơn, vùng có từ hai nhóm chia theo cấp,
  hoặc vùng Mới của trang bị kèm sơ đồ cửa hàng, lấy cả bề ngang (`zoneRows` trong `src/lib/patch-armory.ts`). Trong vùng, các mục chia theo nhóm (nhóm cửa
  hàng từ `GET /item-categories`, hệ phù hiệu, màu ngọc; không rõ nhóm ở "Khác"), rồi mỗi cấp một đợt với số La Mã ở lề,
  cấp cao trước. Các nhóm đứng cạnh nhau, mỗi nhóm một cột, và cân theo cấp (chủ dự án, 26/12/2026): cấp III, II, I của
  mọi nhóm bắt đầu ở cùng độ cao (`tierRows`, hàng chung bằng `subgrid`), còn đường kẻ cạnh số La Mã vẫn chạy xuống
  trong từng nhóm, qua cả cấp mà nhóm không có. Nhóm bắt đầu dưới cấp cao nhất có nét đứt dẫn từ tên nhóm xuống. Bốn
  nhóm ngắn xếp hai cột. Ba màu ngọc thành ba cột. Trên compact các nhóm xếp chồng; trang bị dưới cấp cao nhất, khi có từ
  hai món, nằm một hàng kéo ngang (`TierStrip`) với nút "Xem dọc" mở bảng trượt liệt kê đúng các món đó theo chiều dọc;
  link tới một món trong hàng thì hàng tự kéo tới món đó. Mục mới hiện luôn nội
  dung (chủ dự án, 26/12/2026) trong thẻ góc vát, mỗi nhóm một cột như cửa hàng trong game: ảnh, tên, giá và chỗ bán,
  chỉ số, nội tại hay hiệu ứng, rồi các món ghép thành (`src/lib/entry-contents.ts`). Mục mới của bản đang thử nghiệm đọc
  từ danh mục kho tại chính bản đó; chưa có nội dung thì thẻ hiện ghi chú của thay đổi. Mục bị gỡ là ô nét đứt gạch tên. Bản chỉ đổi tối đa bốn mục của phần đó thì mỗi
  mục một thẻ lớn có hình theo phần, kèm chỉ số và hiệu ứng khi mục mới hoặc chưa có số liệu thay đổi. Ghi chú của mỗi món được đọc thành dòng
  (`src/lib/item-change-lines.ts`): "Nhãn: a → b" thành chip giá trị cũ gạch và giá trị mới theo màu tác dụng (Giá và
  Hồi chiêu ngược chiều), "Thêm/Bỏ N Nhãn" thành chip "+N"/"−N", nội tại thêm/bỏ/đổi ghi tên, "Công thức" xuống cuối
  thẻ; câu khác giữ nguyên. Máy đọc nhận cách viết của cả năm ngôn ngữ, kể cả câu giá "售價從A變為B", "ราคาเปลี่ยนจาก A เป็น B",
  "Harga berubah dari A menjadi B"; câu viết khác các mẫu đó hiện thành chữ thường. Phần có từ tám mục có hàng chip lọc: Tất cả, từng loại thay đổi, rồi từng nhóm. Ảnh lấy từ danh mục
  kho đúng phiên bản của bản cập nhật (`warehouseCatalogQuery` không lưu vào trình duyệt); mục chưa có ảnh hiện "?".
- Tướng hoặc dạng tướng mới ra mắt hiện luôn bộ kỹ năng trong thẻ của mình (`NewHero`, `new-hero.tsx`; chủ dự án,
  26/12/2026): biệt danh cạnh tên, vai trò, vị trí, bốn điểm đánh giá, lối chơi, rồi từng chiêu đi xuống theo một đường
  kẻ với ảnh, tên, hồi chiêu từ cấp đầu tới cấp cuối và công dụng. Tướng hai dạng có hai cột hai bên đường kẻ, cùng một
  chiêu nằm ngang hàng. Trên compact thẻ chỉ giữ phần cơ bản (`NewHeroGlance`): tóm tắt, vai trò, vị trí, độ khó và hàng
  ảnh chiêu, ảnh của dạng thứ hai nấp sau dạng đầu. Bấm "Xem đầy đủ" hoặc một chiêu thì mở bảng trượt có đủ mọi phần, đứng
  sẵn ở chiêu vừa bấm; nút đổi dạng dính trên đầu bảng và giữ người đọc ở đúng chiêu đang xem, "Trang tướng" nằm ở chân
  bảng. Chữ công dụng bỏ màu của game
  cho đỡ rối, số liệu in đậm. Kỹ năng đọc đúng tại bản đó (`src/lib/new-hero-kit.ts`); ghi chú chỉ kể lại một chiêu thì
  bỏ, vì bộ kỹ năng đã nói đủ, còn ghi chú khác (giá, ngày bán) vẫn hiện.
- Thay đổi của tướng dùng chung `ChangeList` (`src/components/change-list.tsx`) cho trang này và trang tướng. Mỗi
  tướng có đánh giá tổng thể (hoặc nhãn suy ra khi chưa đánh giá), số thay đổi và tóm tắt; các thay đổi gom theo từng kỹ
  năng, có ảnh và tên kỹ năng khi tướng đã có hồ sơ công khai. Mỗi thay đổi mang thẻ loại riêng của nó (dấu và chữ ngắn như Buff, Nerf, Tweak, Fix), kể cả khi trùng loại của cả tướng. Giá trị ngắn hiện thành "cũ → mới" trên một dòng, giá trị dài xếp hai dòng Trước/Sau. Giá trị đổi theo cấp chiêu
  đọc trước thành một dòng; nút "Theo cấp" mở bảng Trước/Sau cho từng cấp, ô đã đổi được đánh dấu. Phần tính giá trị
  theo cấp nằm ở `packages/ui/src/lib/skill-rank-values.ts`, Admin và Wiki cùng dùng.
- Chi tiết thay đổi hiện sẵn bên dưới phần tóm tắt. Bộ thay đổi dài được cắt ở khoảng một kỹ năng, mờ dần ở cuối và có
  nút "Xem tất cả N thay đổi" để mở hết; bộ ngắn hiện đủ, không có nút. Trang ghi chú cập nhật có thêm "Mở rộng tất cả" /
  "Thu gọn tất cả". Mỗi kỹ năng có nút "Xem kỹ năng đầy đủ" ("Xem kỹ năng" trên compact). Trên trang tướng, nút này chọn
  đúng kỹ năng và cuộn tới Bộ kỹ năng; sau đó một nút nổi ở góc dưới (cạnh nút mục lục, dưới 1180px) đưa người đọc quay
  lại phần thay đổi.
- Mỗi thay đổi kỹ năng ghi rõ chiêu, thuộc tính, giá trị cũ và mới. Công thức được đọc thành chữ, ví dụ `21*(rank-1)`
  thành "21 mỗi cấp" và `0.2*physicalAttack` thành "20% Công vật lý"; công thức chưa nhận dạng được giữ nguyên như nguồn.
  Công thức dài chỉ xuống dòng trước một phép tính, không cắt giữa một thành phần.
- Trang chủ, hàng thay đổi phía trên các danh mục và khối Thay đổi theo phiên bản trong chi tiết mục kho đều dẫn tới trang này. Tướng đã có ghi chú nhưng chưa có hồ sơ công khai vẫn được liệt kê, không có liên kết.

## Thuật ngữ

- `/terms` mở bằng dòng tiêu đề chung với tổng số thuật ngữ, rồi ngay danh sách, không có ô tìm riêng
  (thuật ngữ tìm bằng ô tìm chung trên header, theo tên, tên khác và nội dung). Danh sách lấy thuật
  ngữ công khai từ `GET /reference-catalog`, sắp theo tên. Các mục
  xếp lưới 1, 2 hoặc 3 cột theo độ rộng, mục dài trải hết một hàng ở cuối. Mô tả có thể liên kết sang thuật ngữ khác.
- Mọi nhắc tới thuật ngữ trong wiki có đích `/terms/{id}`, trang cuộn tới và đánh dấu mục đó. Liên kết cũ dạng `/?term={id}` tự chuyển sang đây; mã không tồn tại báo rõ và vẫn hiện danh sách.

## Chế độ chơi

- Dữ liệu lấy từ `/api/wiki/v1/game-modes`; đội hình riêng của người đọc đã đăng nhập lấy từ
  `/api/wiki/v1/users/me/game-modes`. Thứ tự từng phần trên hai bố cục nằm ở `frontend/docs/RESPONSIVE.md`.
- Tiêu đề từng phần là chữ sáng trơn cỡ tiêu đề mục (`--wiki-type-section`) trên một đường kẻ xám mờ dần sang phải. Mỗi
  khối có kiểu thẻ riêng, không lặp một khung ở mọi chỗ; mọi viền màu xám, rê chuột chỉ đổi nền hoặc viền, không phóng ảnh.
- `/modes` mở bằng dòng tiêu đề chung với số chế độ, chip lọc (`filter`, địa chỉ cũ `loc`: PVP, Giải trí, Có cẩm nang) ở
  cuối dòng; trên compact chip là hàng đầu tiên của trang. Tìm một chế độ bằng ô tìm chung trên header.
- Rồi đến thẻ của chế độ có cẩm nang (`ModeLead`, `mode-lead.tsx`), hiện là Cờ Liên Quân (chủ dự án yêu cầu giữ chỗ nổi
  bật, 22/12/2026): thẻ rộng hết cột, ảnh bên phải tan vào nền thẻ, tên, thời lượng và số người bên trái, dưới chân là
  tám phần của cẩm nang (Quân cờ, Phe & Nghề, Trang bị…, `GUIDE_TAB_ICONS`) mỗi phần một nút mở thẳng phần đó. Bấm chỗ
  còn lại của thẻ thì mở trang chế độ. Trên compact ảnh ở trên, tên ở chân ảnh, các phần là một hàng vuốt ngang.
- Rồi các nhóm PVP và Chế độ giải trí (tên nhóm chữ hoa nhỏ màu xám kèm số chế độ, không có tiêu đề "Tất cả chế độ")
  dạng tường ghép (`ModesWall`, `modes-wall.tsx`). Chế độ có ảnh là ô rộng hai cột, ảnh tối dần từ chân, tên và thời
  lượng hoặc số người; chế độ chưa có ảnh là ô vuông nhỏ một cột với dấu tròn. Lưới 6 cột (4 dưới 1180px) tự lấp chỗ
  trống bằng ô nhỏ. Trên điện thoại tường là bộ sưu tập hai cột, mọi ô một cột.
- `/modes/:code` trên wide mở bằng liên kết lên “‹ Chế độ chơi”, rồi banner (`ModeBanner`,
  `mode-banner.tsx`): cao 300px, viền mảnh bo góc như banner các trang danh sách, ảnh chế độ làm nền, góc dưới trái là tấm biển nhóm,
  tên lớn chữ sáng và thời lượng · số người · tình trạng; nút nguồn ảnh ở góc dưới phải. Trên điện thoại banner trải sát
  hai mép, ảnh chạy lên sau thanh đầu trang trong suốt (thanh mờ dần khi cuộn), kết thúc bằng đường kẻ xám có viên đá.
  Chế độ chưa có ảnh dùng dấu mục mờ trên nền vàng tối. Ở các tab cẩm nang ngoài Tổng quan, banner thấp lại (148px trên
  wide) để công cụ bắt đầu gần đầu trang. Chế độ có video thì góc trên phải banner (Tổng quan) có thẻ video nổi bật
  (`ModeSpotlight`, `mode-videos.tsx`): video giới thiệu đầu tiên, không có thì video đầu tiên phát được, khung vàng mảnh,
  bấm là mở trình xem; wide rộng 248px kèm dòng `N video` đưa xuống khối Video, điện thoại nhỏ 132px dưới thanh đầu trang.
- Chế độ có cẩm nang có hàng tab dính dưới header (`/modes/:code/:tab`) trên nền thanh tối với đường kẻ vàng; tab đang
  mở sáng vàng từ dưới lên, đứng trên vạch vàng có viên đá (`GuideTabs`, `guide-tabs.tsx`). Trên điện thoại chín tab
  không vừa một hàng: hàng cuộn ngang, mờ dần ở mép phải, tab đang mở được cuộn vào tầm nhìn, và cuối thanh có nút bốn ô
  mở tấm "Mục cẩm nang" từ dưới lên với chín ô lớn ba cột, mỗi ô có dấu và tên phần, ô đang mở sáng vàng; chọn một ô thì
  tấm đóng và chuyển phần.
- Tổng quan gồm giới thiệu, một câu nêu những gì Wiki chưa ghi nhận, nguồn, và khung nhỏ các thông tin còn lại (ngày
  ghi nhận, thời gian mở, phiên bản cẩm nang, ghi chú; nhóm, thời lượng, số người, tình trạng đã có trên banner) trên một tấm nền, hai cột
  trên wide, ô hai cột trên điện thoại. Luật chơi chia nhóm (tên nhóm chữ hoa nhỏ màu chữ mờ trên đường kẻ xám, gấp theo nhóm trên điện
  thoại); với chế độ có cẩm nang, "Luật chơi đầy đủ" là một dòng tiêu đề chữ sáng dưới một đường kẻ xám mờ dần, bấm để mở. Luật có hình minh họa đứng
  thành lưới, hình trên chữ dưới; điện thoại một cột. Rồi vật phẩm riêng và tướng khi có.
- Vật phẩm riêng (`ModeItems`, `mode-items.tsx`) là một khối cho mỗi danh sách của game, ví dụ "Phù hiệu". Từ 12 mục trở
  lên có ô tìm và nút lọc theo cấp. Mỗi mục có biểu tượng trong vòng màu của cấp (xanh lá, xanh dương, vàng như viền thẻ
  trong game), tên kèm cấp, rồi công dụng. Các nhóm (`ModeFold`, `mode-fold.tsx`) mở sẵn trên wide; trên điện thoại chỉ
  nhóm đầu mở, các nhóm khác bấm mới mở, và đang tìm hoặc lọc thì mở hết.
- Tướng của chế độ (`ModeHeroes`, `mode-heroes.tsx`) là lưới khuôn mặt chia theo phe, bấm là sang trang tướng; tướng có
  ghi chú thì đứng thành dòng.
  Khối `Video` (`ModeVideos`) đứng ngay sau giới thiệu và lối vào bản đồ; chế độ có cẩm nang đặt nó sau phần tổng quan
  cẩm nang, trước luật chơi. Khối này xếp video giới thiệu trước rồi đến cách chơi (khác trang tướng), nên thẻ trên banner
  luôn là video đầu tiên khi mở khung xem. Chế độ ít dữ
  liệu có thêm bốn chế độ khác cùng nhóm để đi tiếp. Mọi tab dùng địa chỉ của chế độ làm canonical; chỉ trang chế độ được
  prerender.
- Bản đồ chiến trường (`/map/:code`, `src/features/modes/map/`, bản 3D theo ý chủ dự án 23/12/2026,
  [ADR-071](../../../../backend/docs/adr/ADR-071-ban-do-chien-truong-3d.md)) là một trang với đúng một thanh cuộn. Mọi nội dung đọc
  ngay trên bản đồ, dưới bản đồ không có danh sách nào (24/12/2026). Từ trên xuống:
  - Bảng bật tắt nằm bên trái bàn bản đồ: từng nhóm có nút mắt, từng mục có vòng tick viền mảnh, biểu tượng và số vị trí. Dưới 1200px bảng mở đè lên bản đồ, trên
    điện thoại là ngăn kéo. Bật tắt không làm gì trên trang xê dịch. Đầu bảng là công tắc "Hiện theo giờ trận". Dưới "Đường" có hai ô con
    "Phe xanh" và "Phe đỏ" cho biểu tượng vai của từng phe (`lanesOf`). Mới mở trang thì phe đỏ và "Khu vực" tắt (`AT_FIRST_OFF`, chủ dự án
    yêu cầu 26/12/2026). Mục cha đang tắt mà bấm một ô con thì chỉ phe đó hiện lại.
  - Bàn bản đồ (`map-board.tsx`) rộng hết trang: kéo để xoay, khi đã phóng to thì kéo để di chuyển, giữ Ctrl hoặc chuột phải rồi
    kéo để xoay, lăn chuột kèm Ctrl hoặc chụm hai ngón để tới gần, vặn hai ngón để xoay. Nút đang sáng luôn là việc mà lần kéo kế
    tiếp sẽ làm. Các nút nằm ở góc trên phải, trên điện thoại là một hàng dưới bản đồ
    (`map-controls.tsx`). Công tắc "Mô hình 3D" / "Ảnh trong game" nằm cuối hàng tên trang, trên điện thoại
    nằm trong bàn bản đồ. Trong mô hình, đối tượng đã có hình 3D thì biểu tượng của nó chỉ hiện khi trỏ vào hoặc chọn. Biểu tượng
    của từng nơi là `map-marker.tsx`; boss đi tuần là `map-walker.tsx`, đi theo giờ do `use-patrol.ts` tính.
  - Biểu tượng năm vai (`map-roles.tsx`, `use-roles.ts`) có cho cả hai phe, mang màu của phe (26/12/2026). Hai phe tới cùng một chỗ thì
    hai biểu tượng đứng cạnh nhau; biểu tượng đứng ngay sau quái to thì lệch sang bên để không che nó (`asideOf`); biểu tượng ở sát
    mép trên bàn thì hạ xuống, trên điện thoại hạ dưới hàng nút (`data-kept`). Thẻ của vai ghi phe dưới tên. Phe đỏ đi từ góc trên bên phải
    nên thẻ của nó neo ở góc dưới bên trái, thẻ của phe xanh đứng cạnh biểu tượng.
  - Dưới bàn bản đồ chỉ có diễn biến trận (`map-timeline.tsx`), không có nút hay mục nào khác (25/12/2026). Thanh thời gian cắt
    thành từng chặng ở mỗi mốc. Mỗi chặng dài đúng số phút của nó (`stretchesOf`) và mang biểu tượng của thứ xuất hiện ở mốc mở đầu;
    bấm cả chặng là mở mốc, kéo ngang là tua giờ, phần đã qua tô vàng nhạt tới cây kim. Trước thanh là nút chạy, giờ, và tốc độ với một nút
    chậm lại, một nút nhanh hơn (×1, ×2, ×5, ×10, ×20, không xoay vòng, `map-clock.tsx`). Dưới thanh luôn có một câu (`map-said.tsx`): lời của mốc đang mở, đã phá mấy trụ, đã hạ lính
    phe nào kèm nút "Làm lại". Khi trận chưa chạy, chỗ đó là hàng gợi ý ba thao tác (`map-hints.tsx`): chạy trận, bấm lính, bấm trụ. Câu này luôn giữ
    chỗ nên trang không xê dịch.
  - Thao tác không nhìn thấy được thì phải có lời chỉ (chủ dự án yêu cầu 26/12/2026). Rê vào trụ, lính hoặc nút chạy thì thẻ nhỏ có thêm một dòng ghi bấm
    vào sẽ ra sao (`hint` của `WikiTip`, lời nằm ở `PRESSES`). Đợt lính đầu tiên bắt đầu đi thì chân bàn bản đồ hiện "Bấm lính để hạ, bấm trụ để phá"
    trong 9 giây, mỗi lần mở trang một lần.
  - Lời của mốc đang mở (`map-moment.tsx`): câu dưới thanh thời gian ghi phút và điều cần chú ý, nút "Xem thêm" mở mỗi đối tượng một
    dòng, bấm vào dòng là mở thẻ của nó. Trên máy tính các dòng là dải thấp ở chân bàn bản đồ, và cả bản đồ thu lên phía trên dải
    (`below` của góc nhìn); trên điện thoại chúng nằm ngay dưới câu đó, không phải ngăn kéo, nên các mốc vẫn bấm được. Đóng bằng cách
    bấm lại mốc, bấm ra ngoài hoặc phím Esc (`use-dismiss.ts`).
  - Nút đám mây "Sương mù", nút tướng "Cắm tướng" và nút "?" (`map-views.tsx`, `map-help.tsx`) nằm dưới bộ công cụ của bản đồ, trên
    điện thoại là một hàng ở góc trên bên phải; phím `?` mở và đóng nút "?". Thẻ "Cách dùng bản đồ" mở
    ngay cạnh nút và có hai phần: bấm vào từng thứ trên bản đồ thì được gì (`ON_THE_MAP`), rồi cách di chuyển bản đồ theo tay của người đọc: chuột và phím,
    hoặc ngón tay (`pointer: coarse`). Kéo bản đồ, chụm hai ngón, Esc thì không ghi. Đổi thao tác trong `relief/camera-gestures.ts` hoặc thêm
    một thứ bấm được thì sửa bảng này cùng lúc.
  - Boss ngẫu nhiên: mở mốc 15:00 (hoặc đồng hồ chạy qua đó) là rút một con ở một hang như một trận thật
    (`packages/ui/src/lib/map-draw.ts`); hang kia trống, có vòng nét đứt "Hoặc ở đây". Dòng của con vừa ra có nhãn "Lần này". Nút hình
    xúc xắc ở đầu dải rút lại, không bao giờ trùng lần trước. Mốc 20:00 giữ nguyên con đó. Khi hiện tất cả cùng lúc thì vẫn cho thấy mọi khả năng.
  - Phá trụ nằm trong thẻ của trụ (`map-tower.tsx`): thanh máu tụt theo từng đòn của lính trong lúc trận chạy (`tower-lives.ts`), cạnh đó
    là nút "Phá trụ" với hình trụ vỡ, trụ đã vỡ thì nút là "Dựng lại". Trụ và nhà chính đều ghi máu bằng số đo trong game.
    Nhà chính chỉ có thanh máu, tụt rồi hồi lại khi hết lính đánh. Dưới thanh máu ghi phá trụ này thì sao: trụ phía trước vỡ theo, đường có lính siêu cấp.
    Dòng cuối ghi mức tối đa mỗi đòn của tướng.
  - Hạ lính nằm trong thẻ của lính (`map-soldiers.tsx`): bấm một con lính trên bản đồ thì dưới tên ghi lính phe nào, đường nào, cạnh tên có
    một nút thanh gươm "Hạ" cho nhóm lính phe đó; dưới tiêu đề là một câu ghi nút đó làm gì. Không dùng từ "dọn" (chủ dự án yêu cầu
    25/12/2026). Thẻ của lính đỏ mở về bên trái, vì hạ xong lính xanh đi tiếp sang phải. Ô "Hạ luôn các đợt sau" và nhãn "Beta" đã bỏ (chủ dự án yêu cầu
    26/12/2026). Dấu chỗ lính giao nhau và nhãn trên bản đồ đọc từ lính đang mô phỏng (`use-fights.ts`). Nhãn đó nền trong để vẫn thấy mặt đất, đứng cách chỗ giao
    và có mũi tên trắng mảnh chỉ vào (`arrowOf`).
  - "Vùng trụ bắn" là một mục của bảng bật tắt, mặc định bật: vòng tròn màu phe quanh mọi trụ còn đứng và hai nhà chính
    (`shooters` trong `map-waves.ts`, vẽ ở `relief-light.ts`), đậm hơn hẳn màu khu vực để không lẫn. Mở thẻ một trụ thì chỉ còn vòng của
    trụ đó. Lính trong vòng bị trụ ngắm bằng một tia mảnh màu phe, mỗi phát là một viên đạn chạy dọc tia và lóe lên
    khi trúng (`shots-gl.ts`); bề rộng tính bằng điểm ảnh của trang nên nhìn toàn bản đồ vẫn thấy.
  - Con lính đã trúng đòn có thanh máu màu phe trên đầu (`life-gl.ts`), rộng theo con lính nhưng luôn từ 20 tới 44 điểm ảnh; con còn đủ
    máu thì không có. Trụ và nhà chính bị đánh hoặc đang bắn có thanh rộng gần gấp đôi trên nóc. Phần máu vừa mất nhạt màu rồi tắt.
    Nhãn của trụ đứng cách ra để không che thanh máu (`map-names.ts`).
  - Nút đám mây (`map-fog.tsx`, `use-sight.ts`) làm tối phần bản đồ không nhìn tới. Rê vào thì hiện bảng "Vùng sáng của": phe xanh, phe đỏ hoặc
    cả hai phe; trên điện thoại bấm nút là vừa bật vừa mở bảng. Chỉ có sáng và tối, không nhuộm màu phe; chấm nhỏ trên nút cho biết đang
    xem phe nào. Xem một phe thì tướng và lính phe kia trong chỗ tối không hiện. Lính đi qua chỗ tối thì chỗ đó sáng lên theo. Đường, khu vực và vùng trụ bắn tự ẩn lúc này để vùng sáng tối dễ đọc, tắt sương mù thì hiện lại.
  - Rê chuột vào mặt đất thì có thẻ nhỏ đi theo con trỏ ghi tên vùng (`map-over.tsx`): "Vùng trụ bắn" kèm trụ nào của phe nào, bụi cỏ, đường,
    khu vực. Khi sương mù bật, thẻ ghi ai đang nhìn thấy chỗ đó, là công trình, lính hoặc tướng gần nhất; chỗ tối không có thẻ. Nhà chính nhìn xa
    gần gấp bốn lần trụ, nên mỗi phe có hai mảng rừng sáng dù không có trụ hay lính ở đó.
  - Nút tướng mở dải năm chỗ cho mỗi phe (`map-teams.tsx`): trên máy tính dải trượt lên ở chân bàn bản đồ và bản đồ thu lên phía trên
    nó, trên điện thoại dải nằm giữa bản đồ và thanh thời gian. Dải mở thì bấm lên bản đồ là cắm một tướng cho phe đang chọn (tên phe
    đầu mỗi hàng); ghim nhọn chỉ xuống đất (`map-statues.tsx`), kéo để đổi chỗ, bấm để chọn tướng, không đứng trong vách đá. Chỗ chưa có tướng ghi
    B1 tới B5 và R1 tới R5 ở mọi ngôn ngữ.
  - Ghim ở chỗ địch nhìn thấy có vòng nhấp nháy và chữ "Bị lộ" màu của phe địch; ghim trong bụi cỏ mà địch không thấy thì mờ đi một nửa.
    Dấu này đổi ngay khi kéo ghim, khi lính đi ngang hoặc khi trụ vỡ, dù sương mù bật hay tắt.
  - Sương mù, tướng và ghi chú nằm trong địa chỉ (`?sight=`, `?blue=`, `?red=`, `?note=`), nên chép liên kết là gửi được cả thế đứng. Bán
    kính và luật bụi cỏ nằm ở `packages/ui/src/lib/map-sight.ts`.
  - Bấm một nơi trên bản đồ mở thẻ nổi cạnh nơi đó (`map-card.tsx`), trên điện thoại là ngăn kéo từ dưới lên. Thẻ không che thanh
    thời gian, bản đồ vẫn dùng được, trang không dời chỗ. Boss đi tuần và boss ngẫu nhiên trải khắp bản đồ, nên thẻ của chúng nằm ở
    góc dưới trái và bản đồ lùi về toàn cảnh để thấy trọn đường đi cùng cả hai hang.
  - Kéo thẻ bằng thanh tiêu đề để dời nó đi (`use-card-place.ts`); trên điện thoại kéo thanh đó để ngăn kéo thấp, cao nửa màn hình hoặc gần
    hết màn hình (`use-sheet-size.ts`).
  - Giờ trong thẻ viết như đồng hồ trận ("15:00"); ba tab cạnh nhau rộng bằng nhau, chung một hàng giờ và
    một cỡ chữ vừa với tên dài nhất (nhỏ nhất 12px, quá thì xuống dòng thứ hai rồi cắt). Rê chuột vào giờ nào của trận cũng
    có thẻ nhỏ ghi rõ phút ("Phút 15 của trận", `MatchTime`), vì "15:00" dễ hiểu là giờ trong ngày.
  - Trong thẻ: các ô số liệu, ảnh, rồi nội dung chia thành ý ngắn, phần dài phía sau gập lại (`map-sections.tsx`).
  - Lính đang đi cũng bấm được, thẻ mở đúng loại lính đó và nhớ phe cùng đường của nó.
  - Ảnh minh họa giữ nguyên khung 16:9, không có chữ nằm trên ảnh; trụ và nhà của phe nào hiện ảnh phe đó, vật thể không rõ phe hiện
    hai ảnh cạnh nhau; nguồn ảnh là nút ⓘ cạnh nút chép liên kết (thẻ mở từ một con lính không có nút chép, vì liên kết chỉ dẫn tới loại lính).
  - Nơi đang chọn nằm ở `?at=` (mã vật thể, khu vực, đường, hoặc `mã.key`), mốc đang mở ở `?t=` (giây). Liên kết cũ có
    `?tab=` và `?lane=` được đổi sang hai tham số này.
  - Vàng chỉ dành cho nơi đang chọn. Chú thích của mốc khoanh chính ký hiệu nó nói tới (`placeCallouts`), tên các nơi tránh nhau
    khi bản đồ hẹp (`map-labels.ts`). Không vẽ được WebGL2 thì bàn bản đồ hiện bản vẽ phẳng (`map-ground.tsx`).
  - Lúc đang tải (chủ dự án yêu cầu 26/12/2026): khung trang (`map-skeleton.tsx`) đi cùng gói chính nên hiện ngay, có bảng, bàn bản đồ và thanh thời gian
    đúng chỗ, cỡ của chúng đặt ở `.wiki-map-page`. Có dữ liệu rồi thì bản vẽ phẳng nằm mờ ở đúng chỗ của bản đồ, kèm "Đang tải bản đồ" và một vạch dài
    dần theo phần đã tải (`map-wait.tsx`, `relief/load-progress.ts`). Biểu tượng đợi mặt đất rồi hiện cùng lúc; tải quá 7 giây thì biểu tượng hiện trước trên bản
    vẽ để người đọc dùng được. Mô hình được dựng trong lúc ảnh còn đang tải, và mã vẽ được gọi ngay khi mở trang (`askRelief`).
- Cẩm nang Cờ Liên quân có các tab Tổng quan, Quân cờ, Phe & Nghề, Trang bị, Chúc phúc, Nhiệm vụ, Đội hình, Xếp đội hình,
  Phân tích (`auto-chess-guide.tsx`, mỗi tab một file `guide-*.tsx`). Trong lúc cẩm nang tải, tab giữ khung gồm tiêu đề,
  hàng điều khiển và lưới mục. Trên điện thoại ba bước "Mỗi hiệp" của Tổng quan là một hàng vuốt ngang, dừng từng
  bước, bước sau ló ra ở mép, thay cho ba thẻ xếp dọc.
- Chi tiết quân cờ, Phe/Nghề, trang bị mở trong ngăn kéo: từ bên phải trên wide, mép trái viền vàng, tiêu đề chữ hoa nhỏ
  chữ sáng, nút đóng là ổ lục giác. Trên điện thoại ngăn kéo trồi từ dưới lên dưới một đường kẻ vàng, không có nút đóng
  hiện ra: chạm vùng trang tối phía trên hoặc kéo thanh trên cùng xuống để đóng (nút đóng vẫn còn cho bàn phím và trình
  đọc màn hình).

## Liên hệ, tài khoản và trang không tìm thấy

- `/contact` (`src/features/contact`) và `/account` (`src/features/account`) mở bằng `CatalogHeading` có bật `compact`,
  vì header không ghi tên hai trang này. Biểu mẫu dùng ô nhập và nút chung trong `src/styles/controls.css`.
- `/official-links` (`src/features/official-links`) cũng vậy; xem [official-links.md](official-links.md).
- Địa chỉ không có trên Wiki mở trang không tìm thấy (`src/features/not-found`): linh vật, một câu giải thích, ô tìm lớn và
  chín ô mục của trang chủ.

## Video

Dữ liệu từ `GET /videos`, xem ADR-019. Chỉ hiện khối khi mục có video, nên mục chưa có video không đổi giao diện.

- Chi tiết Tướng: dòng `N video` dưới thẻ Tâm điểm tướng trên ảnh đầu trang đưa xuống khối `Video`, gồm cả video
  cốt truyện, có bộ lọc theo loại khi có từ hai loại trở lên. Thứ tự theo loại rồi theo thứ tự đặt trong admin. Khi chỉ
  một phần video là cốt truyện, Tổng quan có nút `Video cốt truyện` mở thẳng video đầu tiên của cốt truyện. `Video kỹ
năng` nằm trong kỹ năng đang chọn (xem Chi tiết Tướng).
- Trang phục: thẻ video ở góc ảnh của trình xem và danh sách video dưới phần thông tin. Bấm phát thì video thay ảnh ở
  khu vực ảnh, nút "Về ảnh" trên video hoặc chuyển sang trang phục khác thì quay về ảnh (xem Thư viện Trang phục).
- Kho trang bị: khối `Video` ở chi tiết mục, trước phần thay đổi.
- Chế độ chơi: thẻ video nổi bật trên banner và khối `Video` ở Tổng quan (xem Chế độ chơi).
- Trên wide video là thẻ theo lưới, số cột chọn để hàng cuối không còn một thẻ lẻ; trên compact là hàng dọc, ảnh bên
  trái, hiện 3 mục đầu.
- Trang Video: trên wide các chip loại và ô lọc tướng nằm trên một thanh dính dưới header; trên compact là thanh lọc
  chung (`WikiFilterBar`) với ô Tướng (mở danh sách chọn tướng), ô Loại video (bảng trượt các loại) và ô ✕ khi đang
  lọc.
- Bấm một thẻ mở trình xem lớn phủ lên trang, trong khung thép cắt góc như các bảng khác của Wiki (`VideoTheater`). Đầu
  khung: tên khối trên tấm biển hai đầu vát, nút ‹ › với số thứ tự video (`3/10`) và nút đóng. Player nằm trong ổ tối viền
  vàng mảnh; dưới player là loại video, tên, kênh, ngày đăng, thời lượng (`MetaFacts` dạng biểu tượng) và nút `Mở trên
YouTube`. Cột phải là danh sách phát gồm các video đang lọc, gom theo loại (loại gặp trước đứng trước) và đánh số;
  nút ‹ ›, phím ← → và tự phát đều đi theo đúng thứ tự đó. Video đang phát sáng viền vàng, thay số bằng ba vạch nhảy;
  tên dài hiện tối đa ba dòng. Danh sách từ ba video trở xuống chỉ cao bằng các dòng của nó. Đóng trình xem thì con trỏ
  bàn phím về lại thẻ của video vừa xem (hoặc nút đã mở nó); trang chỉ cuộn khi thẻ đó là thẻ khác và nằm ngoài màn
  hình. Trang bên dưới không xê dịch. Trên điện thoại là drawer: đầu khung (tên, nút ‹ ›) và player giữ ở trên cùng,
  danh sách nằm dưới phần thông tin. Tấm biển ở trang chế độ chơi ghi tên chế độ. Khi YouTube hoặc tệp video phát hết
  thì tự sang video kế; công tắc `Tự phát tiếp` ở đầu danh sách phát, được nhớ trên trình duyệt. Trình xem trang phục
  vẫn phát ở khu vực ảnh và sang video kế tương tự.
- Video đang mở nằm trong địa chỉ dạng `?video=<id>`, nên chia sẻ được liên kết và nút Back đóng trình xem.
- Thẻ video chỉ tải ảnh xem trước; player được tạo khi bấm phát. Phát được YouTube,
  Facebook, TikTok, Twitch và tệp video (xem `@aov/ui/lib/video-playback`). Video dọc như TikTok, reel hiển thị theo
  khung dọc. Liên kết không nhúng được mở ở tab mới. Nhiều hơn số dòng mặc định thì có nút `Xem thêm` mở ngay bên dưới.
- Video gắn bản áp dụng hiện chip `Từ bản X` và bị ẩn khi đang xem phiên bản cũ hơn.

## Thị trường, ngôn ngữ và mốc dữ liệu

- `WikiContextProvider` dùng chung cho mọi trang. Thị trường dữ liệu (`region`) độc lập ngôn ngữ giao diện (`locale`);
  lựa chọn lưu trong URL và ghi nhớ trên thiết bị. Trên thanh rộng, thị trường có nút riêng (cờ và mã thị trường), ngôn
  ngữ nằm trong popup tài khoản; trên compact cả hai nằm trong menu "⋯". Các thị trường chưa hỗ trợ vẫn hiện nhưng khóa
  theo trạng thái backend, không tự đổi sang VN hoặc coi Global là dữ liệu tổng hợp.
- UI hỗ trợ `vi-VN` và `en-US`; dữ liệu game chưa có bản dịch dùng nội dung ngôn ngữ gốc. `GET /catalog-context` trả các thị trường, ngôn ngữ, mùa và patch công khai có thể xem, đánh dấu mùa/patch hiện tại. Ngày không có trong lịch thị trường hiện “Chưa rõ ngày”, không suy diễn ngày/giờ từ mã patch.
- Danh mục Tướng, Trang phục và bốn nhóm kho nhận `season` và `patch` trên URL; adapter chuyển thành `seasonId` và `patchVariantId` khi gọi API. Chọn riêng mùa sẽ lấy dữ liệu tại patch công khai cuối cùng đã đủ điều kiện của mùa, không ép chọn patch. Bỏ cả hai trở về dữ liệu đang hiệu lực. Hiện chỉ duyệt trong ruleset hiện hành của thị trường; không cho chọn patch tương lai hoặc patch không thuộc mùa/ruleset đó.
- Khi xem lịch sử, dữ liệu nền chưa xác định patch không tự xuất hiện. Khi một phần của kho không có mục nào ở mốc đang
  xem, trạng thái trống có nút "Xem thêm dữ liệu chưa rõ patch" để bật kèm dữ liệu nền chưa rõ mốc (`unscoped=1`), luôn
  giải thích đây là dữ liệu tham khảo chưa xác nhận tồn tại ở mốc đang xem. Các mục đó có nhãn "Chưa rõ mốc" và không tạo
  sự kiện lịch sử giả.
- Cache TanStack Query tách theo thị trường, locale, mùa, patch và tùy chọn dữ liệu chưa rõ mốc; API tham chiếu cũng nhận cùng phạm vi. Điều hướng giữa các danh mục và mở liên kết tham chiếu giữ phạm vi hiện tại. Trang chủ vẫn hiển thị cập nhật mùa đang hiệu lực, không biến thành bảng tin lịch sử khi duyệt một mùa cũ.
- Phiên bản dữ liệu (`WikiVersionPicker` trong `src/components/wiki-version-picker.tsx`) là một dòng "Dữ liệu bản
  <ngày>" kèm nhãn Đang áp dụng; bản chưa có ngày thì ghi tên bản, xem cả mùa thì ghi tên mùa. Dòng này nằm bên phải tiêu
  đề trên wide và là dòng đầu trang trên compact (`appearance="title"`: thư viện Tướng, Kho trang bị), dưới màn đầu trên trang tướng. Khi
  có bản khác thay đổi trang đang xem, giá trị mở menu chỉ liệt kê các bản đó theo mùa, mới nhất trước, các bản thụt vào một chút so với tên mùa, cùng lựa chọn
  "Cả mùa …" ngang hàng tên mùa, không có câu giải thích ở đầu menu; không có thì chỉ là chữ. Trang có thể ghi thêm cạnh ngày của mỗi bản (`optionDetail`): trang tướng ghi một
  chữ cho việc bản đó làm với tướng (`ChangeTag`: Buff, Nerf, Tweak, Fix…), Kho trang bị đếm số mục đổi theo loại
  (`ChangeTally`, ví dụ "Buff 2 · Nerf 1"). Với chuột, menu mở ngay khi rê lên giá trị (sau khoảng 0,1 giây) và đóng khi
  chuột rời cả giá trị lẫn menu; cảm ứng và bàn phím mở bằng cách bấm. Đang xem bản cũ thì có nút "Về bản hiện tại"
  (trên compact rút còn "Hiện tại").
  Dạng viên kính mờ (`appearance="pill"`, dùng ở thư viện Tướng và Kho trang bị) gom nhãn, ngày và mũi tên vào một viên nền mờ trên
  ảnh; bản đang áp dụng chỉ hiện chấm xanh thở nhẹ, chữ "Đang áp dụng" để lại cho trình đọc màn hình và khi rê chuột;
  đang xem bản cũ thì viên chuyển viền vàng như một bộ lọc đang bật.

## Chi tiết Tướng

- `/hero/:heroCode` (và `/hero/:heroCode/:formKey` cho từng dạng của tướng, ADR-024) dùng `HeroDetailLayout`: header
  biến thể `hero` nằm trên ảnh tướng, trong suốt ở đầu trang. Thứ tự các phần trên hai bố cục nằm ở
  `frontend/docs/RESPONSIVE.md`.
- Mã tướng trên URL được đối chiếu với danh sách đã xuất bản; chi tiết đọc từ `GET /api/wiki/v1/heroes/{id}?region=VN&locale=vi-VN`. URL ảnh dùng phiên bản Media mà backend trả về.
- Màn đầu trên wide cao khoảng 430px: ảnh tướng rõ gần hết bề ngang, chỉ mờ vào nền ở mép trái và mép dưới; chữ dài không
  đặt trên ảnh. Ở chân ảnh bên trái là liên kết về danh sách (giữ bộ lọc), ảnh nhỏ của tướng (cũng là nút đổi tướng nhanh),
  tên tướng với danh hiệu nhỏ ngay dưới, nút chuyển dạng khi tướng có nhiều dạng, một dòng vai trò và vị trí (dấu và chữ,
  không khung, các nhóm ngăn bằng đường mảnh) và giá, rồi bốn điểm đánh giá trên một hàng không có nền. Trên ảnh, ở góc dưới
  bên phải, là thẻ **Tâm điểm tướng** (chủ dự án chọn, 06/12/2026): ảnh của video Tâm điểm tướng mới nhất có dấu phát,
  bấm là phát ngay tại trang; dưới ảnh là tên và dòng `N video` đưa xuống phần Video. Khi khung ảnh hẹp (600–960px) thẻ
  lên góc trên bên phải, để không đè tên tướng; trên compact thẻ nhỏ (136px) đứng bên phải ngay trên tên,
  không có dòng số video. Video Tâm điểm đăng trước lần gần nhất tướng được làm lại, đổi chiêu hoặc đổi tên không lên thẻ
  (ADR-047, 22/12/2026); không còn video Tâm điểm nào thì không có thẻ. Ảnh dọc
  `PORTRAIT` đứng ở mép phải cột trang thay vì bị kéo giãn. Trên compact ảnh nằm trên cùng dưới header trong suốt, cao
  khoảng 60% màn hình (380–520px) để thấy rõ tướng, tên và các chip ở chân ảnh, nút nguồn ảnh lên góc trên.
- Giá (`HeroPriceTag` trong `src/components/hero-shop.tsx`, ADR-072) là giá ở thị trường đang đọc. Khi có giá của thị trường
  khác thì chip ghi cờ và "Giá ở Việt Nam", có mũi tên; rê chuột, bấm hoặc chạm mở thẻ "Giá theo khu vực" gồm bốn dòng cờ,
  tên, vàng, quân huy, thị trường đang đọc đứng đầu và sáng hơn. Nơi chưa có giá ghi "Chưa có giá", không lấy giá nơi khác.
  Chưa có giá nơi nào khác thì chip chỉ là hai con số như trước.
- Hiển thị ảnh nền `SPLASH` độ phân giải cao; chỉ dùng `PORTRAIT` dự phòng nếu thiếu hoặc lỗi ảnh nền. Không có nút chuyển loại ảnh và không phóng `HEAD` thành ảnh lớn. Nếu cả hai ảnh lớn đều không dùng được, giao diện hiển thị trạng thái thiếu ảnh.
- Ảnh nhỏ cạnh tên dùng `HEAD` (64px trên wide, 48px trên compact). Thiếu hoặc lỗi ảnh thì dùng chân dung dự phòng, sau
  đó là chữ cái đầu của tên. Tên dài được xuống dòng, không đẩy nút ra ngoài màn hình.
- Bấm ảnh nhỏ cạnh tên mở bảng **Đổi tướng nhanh** từ bên trái, rộng tối đa 760px. Góc dưới ảnh có huy hiệu tròn viền
  vàng mang hai mũi tên đặc ngược chiều (icon `swap`) để báo ảnh bấm được; rê chuột thì ảnh có vòng vàng (chủ dự án chọn
  bấm vào ảnh tướng thay cho nút tròn cạnh tên, 06/12/2026).
  Bảng dùng chung cache danh sách tướng: tiêu đề và số tướng, ô tìm tên hoặc mã không phân biệt dấu, hàng Vị trí và hàng
  Vai trò (trên compact chỉ còn icon, chạm hiện tên; mỗi hàng cuộn ngang, kéo được bằng chuột mà không bấm nhầm chip).
  Bên dưới, khi chưa lọc, là **Xem gần đây**: tối đa 8 tướng người đọc vừa mở (lưu trong trình duyệt, `recent-heroes.ts`),
  không gồm tướng đang xem; rồi **Đổi ở bản <ngày>**: các tướng bản cập nhật đang xem đã thay đổi, cùng dữ liệu với bộ
  lọc "Đổi ở bản này" của thư viện; cuối cùng là **Tất cả tướng**, xếp theo tên người đọc thấy, mỗi chữ cái mở đầu bằng một ô chữ (chữ viền vàng nghiêng trên
  nền chấm và số tướng) như thẻ chữ của thư viện; khi đang lọc hoặc tìm thì chỉ còn kết quả, không có ô chữ. Tướng có thay đổi ở bản đó mang dấu loại thay đổi
  (tăng sức mạnh đỏ, giảm xanh lá, làm lại cam) ở góc dưới bên trái ảnh, trong mọi nhóm. Mỗi tướng là một ô nhỏ (`hero-switch-tile.tsx`): ảnh vuông và tên, không
  có dấu vai trò, 4 cột trên điện thoại và khoảng 8 cột trên bảng rộng, để một màn thấy nhiều tướng. Tướng đang xem có
  viền vàng và dấu tích. Chọn một tướng thì bảng đóng và chuyển trang; chọn lại tướng đang xem chỉ đóng bảng. Gõ tên rồi
  Enter mở tướng đầu tiên khớp. Ô tìm chỉ nhận focus sẵn khi bảng mở bằng chuột hoặc bàn phím, để bàn phím cảm ứng không
  che danh sách. Đường dẫn bộ lọc của danh sách được giữ để quay về.
- Khi tên tướng đã cuộn khuất dưới header, giữa header compact hiện một nút có ảnh nhỏ, tên tướng và dấu mũi tên xuống; bấm mở
  cùng bảng Đổi tướng nhanh. Trên wide nút này đứng đầu cột "Trên trang này", dính theo khi cuộn.
- `hero-appearance.ts` giữ màu riêng theo ảnh của từng tướng đang xuất bản; hiện chỉ màu điểm nhấn (`--hero-accent`) được
  dùng, cho nút đổi tướng nhanh. Tướng chưa có cấu hình dùng màu trung tính. Đây là lựa chọn biên tập tại frontend,
  không phải màu suy ra từ vai trò hoặc lấy bằng canvas trên trình duyệt: CDN hiện không cung cấp CORS để đọc pixel ảnh.
- Khi thay ảnh gốc cần rà soát và cập nhật bảng màu tương ứng; về sau có thể chuyển các màu này thành metadata do backend cung cấp để đi cùng phiên bản ảnh.
- Tổng quan (`OverviewSection`) đứng sau Bộ kỹ năng và Đặc tính, đặt thẳng trên nền: mẹo chơi sau icon bóng đèn (câu giới
  thiệu của game là lời khuyên cách chơi), chỉ số với thanh chọn cấp trên cùng dòng tiêu đề khi đủ chỗ, liên kết so với
  tướng khác và video cốt truyện chung một dòng, cốt truyện gấp lại. Bốn điểm đánh giá lấy từ `overviewRatings` theo thang
  của dữ liệu: trên wide nằm ở chân ảnh, trên compact nằm trong Tổng quan, hai hàng. Mỗi điểm ghi icon và tên, dưới là các
  vạch nghiêng của game, không ghi số (rê chuột hiện điểm, ví dụ 3/5); Độ khó ghi thêm chữ (Rất dễ, Dễ, Trung bình, Khó,
  Rất khó) vì điểm cao không có nghĩa là tốt hơn. Mẹo chơi dài được rút gọn trên compact.
- Đánh giá (`hero-evaluation.tsx`): thẻ số liệu đấu hạng (`HeroRankingCard`) rồi điểm mạnh, điểm yếu và cách khắc chế. Thẻ
  gồm tier và ba tỷ lệ kèm mức tăng giảm từ trước bản cập nhật gần nhất, đường xu hướng qua các bản (`RankingTrend`, bản
  nào đổi tướng này thì mang dấu loại thay đổi), bảng các khu vực khi có từ hai (`RankingMarketsTable`), năm chỉ số mỗi
  trận kèm thứ hạng, và liên kết sang trang Meta tướng. Mới có một lần chụp thì không có tăng giảm và đường xu hướng.
- Dưới màn đầu là phiên bản dữ liệu. Bản không thay đổi tướng ghi rõ điều đó ngay dưới và dẫn tới lần thay đổi gần nhất.
  Menu của phiên bản dữ liệu liệt kê các bản đã thay đổi tướng, mỗi bản ghi ngày, tên bản cập nhật và một chữ cho loại
  thay đổi (Buff đỏ, Nerf xanh lá, Tweak, Fix, Rework, New) như thẻ trong thư viện Tướng; chọn một bản thì cả trang
  chuyển sang bản đó. Dưới phiên bản dữ liệu chỉ có thay đổi của bản đang xem (`hero-version-notes.tsx`), phía trên Bộ
  kỹ năng: một bề mặt viền xám mảnh quanh, không có vạch bên trái (chủ dự án, 29/11/2026); đầu khối là dấu loại thay đổi
  trong đĩa màu của loại, tiêu đề "Thay đổi ở bản <ngày>" với dòng so với bản nào ngay dưới, chữ loại thay đổi bên phải; tóm tắt, từng thay đổi theo kỹ năng (`ChangeList`, mỗi thay đổi mang chữ loại riêng của nó, kể cả khi trùng loại chung) với tiêu đề kỹ năng bấm được để mở đúng kỹ năng, nguồn công bố và
  ghi chú đầy đủ trên một đường kẻ mảnh ở chân khối. Trên compact bề mặt này gấp thành một dòng, bấm để mở xuống. Bản đang xem không thay đổi tướng thì
  không có bề mặt này, chỉ một dòng "Bản này không thay đổi <tướng>." dưới phiên bản dữ liệu.
- Phần thay đổi chỉ lấy từ ghi chú đã công bố (`GET /heroes/{id}/changes`). Hai bản nội dung của tướng có thể khác nhau cả
  về câu chữ; việc so sánh đó thuộc Admin, trang công khai không hiện. Bản so sánh là bản liền trước cùng ruleset, không
  phải bản được chọn trong phiên bản dữ liệu.
- Bộ kỹ năng là một khối liền và không có gì mở đè lên trang (chủ dự án, 28/12/2026): không thẻ nổi ở chữ có màu, đặc tính
  hay hồi chiêu, ảnh đang chọn không to lên. Chỉ còn bút góp ý. Hàng kỹ năng (`ability-tabs.tsx`) chia đều bề ngang, không
  có ô riêng, không bao giờ rớt dòng; mỗi tab có tối đa ba ảnh của chiêu, vị trí và một dòng nói trước chiêu có mấy bản
  ("2 dạng", "2 lần", "3 trạng thái", "+ Thiên lôi", "Không đổi"). Kỹ năng đang chọn có chữ sáng và một vạch vàng trên
  đường kẻ. Kỹ năng đổi ở bản đang xem có dấu ở góc ảnh. Nút "Đọc cả bộ" thay hàng kỹ năng bằng mọi kỹ năng viết nối nhau.
- Phần đọc (`ability-reading.tsx`): đầu phần là tên, hồi chiêu, tiêu hao trên một dòng, đặc tính ở dòng dưới; những gì mọi
  bản giống nhau chỉ ghi ở đây. Chiêu một bản: chữ rồi bảng cấp. Chiêu nhiều bản (dạng, cường hóa, tái kích hoạt,
  trạng thái, `ability-version.tsx`): hai bản đứng cạnh nhau khi khung từ 680px (cột đọc trên máy tính thường là 708px); từ
  ba bản thì mỗi bản một hàng, lý do đổi bên trái, tác dụng bên phải; khung hẹp hơn thì xếp dưới nhau. Mỗi bản
  sau bản đầu có ảnh cũ → ảnh mới, "Khi nào đổi: …", rồi chữ riêng, chữ khác bản đầu được tô (`<mark>`). Dưới cùng là một
  bảng cấp chung, tách "như nhau" và "khác nhau", dòng khác ghi tên bản của nó.
- Cách chia chữ và số nằm trong `model/`: `ability-versions.ts` (các bản và chữ của mỗi bản), `ability-states.ts` (câu nào
  của mô tả thuộc trạng thái nào), `ability-numbers.ts` (hồi chiêu, tiêu hao, bảng cấp), `ability-brief.ts` (chữ dài). Mô
  tả trên 600 ký tự chỉ giữ lại sau "Xem thêm N ý" các điều kiện phụ; dòng chính, sát thương, khống chế và chữ khác nhau
  không bao giờ bị giấu. "Đọc cả bộ" hiện hết.
- Đổi chiêu không làm nội dung quanh nó nhảy (chủ dự án, 29/12/2026). Trên wide mọi chiêu nằm chồng trong một ô
  (`.wiki-kit-place`), chỉ chiêu đang chọn nhìn thấy, nên khung luôn cao bằng chiêu dài nhất và phần dưới đứng yên; chiêu
  cao hơn màn hình chỉ giữ chỗ bằng một màn hình. Đầu phần đọc của mọi
  chiêu chung một hàng lưới (`subgrid`), nên chữ của mọi chiêu bắt đầu cùng một chỗ.
- Trên compact các kỹ năng đứng cạnh nhau thành một hàng vuốt ngang (`components/swipe-panes.tsx`), mỗi kỹ năng một màn
  hình: vuốt ở bất cứ đâu trên phần chi tiết là sang chiêu kế, vạch vàng đi theo ngón tay, thả ra thì địa chỉ (`?skill=`)
  đổi theo; ngón tay cũng chạy được dọc hàng tab. Chiều cao đi theo ngón tay giữa hai chiêu nên chiêu ngắn không để lại
  khoảng trống. Đang đọc giữa một chiêu dài thì chiêu kế vào từ đầu của nó, ngay dưới header (`fromTop`), và trang nhận
  lại đúng vị trí đó khi vuốt xong, nên không có cú nhảy sau khi thả tay. Các chiêu ngoài màn hình là `inert`.
- Giảm hồi chiêu (`cooldown-cut.tsx`) là một dòng ở chân bộ kỹ năng, 0/10/20/30/40%, đổi hồi chiêu của mọi chiêu cùng lúc.
- Bảng thông số theo cấp (`ability-ranks.tsx`) không có tiêu đề riêng, hàng đầu ghi "Cấp" rồi các số; sáu cấp vừa bề ngang
  điện thoại, tên thông số dài thì xuống dòng.
- Đặc tính trên từng chiêu (`ability-facts.tsx`) là chữ sau icon xám của đặc tính đó, không bấm được; tướng có chung đặc
  tính xem ở mục Đặc tính ngay dưới.
- Mục Đặc tính dưới bộ kỹ năng (`hero-trait-board.tsx`) là một bảng: mỗi đặc tính một hàng, mỗi kỹ năng một cột, ô có dấu
  khi chiêu đó tạo ra đặc tính; đặc tính của cả bộ ghi "Cả bộ". Bấm tên đặc tính thì mở các tướng có chung nó, bấm một
  dấu thì chiêu đó được chọn trong Bộ kỹ năng và trang cuộn tới đó. Ghi chú được tách theo dấu chấm phẩy, mỗi phần bắt đầu
  bằng tên kỹ năng (`traitSkillNotes` trong `packages/ui/src/lib/hero-traits.ts`).
- Cuối trang là **Tướng cùng vị trí** (`hero-related.tsx`, `model/hero-related.ts`): tối đa 8 tướng đi cùng đường với
  tướng đang xem, tướng có chung vai trò đứng trước, rồi theo tên. Dạng của tướng dùng đường và vai trò của dạng đó và
  không liệt kê chính tướng giữ dạng. Tướng chưa có vị trí thì lấy các tướng chung vai trò. Dữ liệu là danh sách tướng
  của thư viện, không gọi thêm API. Mỗi tướng là ô nhỏ giống bảng Đổi tướng nhanh (ảnh vuông và tên). Trên wide là một hàng 8 ô; trên compact là một hàng cuộn ngang, ô kế tiếp ló ra ở mép màn hình. "Xem tất cả" mở thư viện lọc theo đường đó.
- Build đề cử (`hero-builds.tsx`, ADR-026) đọc từ `GET /api/wiki/v1/builds?hero=<mã>&region=<thị trường>` và chỉ hiện khi
  đã có build được ghi nhận cho tướng. Dòng nguồn chỉ ghi nguồn, thị trường, ngày chụp và bản (ví dụ "Đề cử Pro · Việt
  Nam · 11/11/2026 · bản 30/10/2026"); chỉ khi có từ hai bộ mới ghi "Bộ 1", "Bộ 2". Rê chuột lên một trang bị, phù hiệu
  hoặc phép thì thẻ của nó mở ra như một tên nhắc tới trong bài.
- Trang tướng chỉ giữ phần cần đọc (chủ dự án, 29/11/2026): chỉ số công bằng 0 (Công phép của tướng vật lý) không hiện.
  Các nút và dấu chỉ có hình
  (đổi tướng, bút góp ý, dấu "Đổi ở bản đang xem" trên hàng kỹ năng, ảnh nhỏ của trang phục) có thẻ tooltip của Wiki
  (`WikiTip`, `src/components/wiki-tip.tsx`) thay cho tooltip mặc định của trình duyệt; App bọc mọi trang trong một
  `TooltipProvider` chờ 0,12 giây.
- Mục Trang phục nằm dưới bộ kỹ năng, lấy từ `GET /api/wiki/v1/skins?hero=<mã tướng>` theo đúng mốc dữ liệu đang xem, kèm
  liên kết sang thư viện Trang phục. Ảnh lớn giữ tỉ lệ ảnh trang phục trong game, bên dưới ghi tên, bậc và cách nhận.
- Trang phục xếp xịn trước (chủ dự án chọn, 06/12/2026): theo bậc nhãn ghi từ SSS+ xuống A. Nhãn chủ đề không ghi bậc
  thì xếp vào bậc ước lượng của nhóm chủ đề (`skinPlace` trong `src/lib/skin-groups.ts`): Hợp tác ngang SS; Giải đấu,
  Sổ sứ mệnh, AOV Day, Tân xuân, Sinh nhật, Series ngang S+; Lễ hội ngang S; Thưởng hạng ngang A. Trong một bậc, trang
  phục có bậc thật đứng trước, rồi theo thứ tự các nhóm vừa kể; nhãn thuộc nhóm chưa có trong bảng hoặc không thuộc
  nhóm nào đứng cuối, dưới đầu "Chưa rõ bậc". Thư viện Trang phục sắp theo bậc (`skinSort=tier`) cũng theo thứ tự này.
- Dải trang phục chia thành từng đoạn một bậc, đầu đoạn là tấm bậc (SS, S+, A…) để người đọc thấy ngay thứ tự. Hẹp thì
  là một hàng cuộn ngang dưới ảnh, các đoạn ngăn bằng vạch đứng; khi khung mục rộng từ 760px thì lưới đứng cạnh ảnh, mỗi
  đoạn bắt đầu hàng mới với tấm bậc và một vạch kéo tới mép, số cột chọn để lưới kết thúc cùng ảnh, có tính cả đầu đoạn
  (`skinRailColumns` trong `@aov/ui/lib/skin-rail`). Trang phục xếp theo bậc ước lượng mang huy hiệu nhóm chủ đề ở góc
  ảnh nhỏ, rê chuột ghi "Hợp tác · ước lượng ngang SS"; dưới tên ảnh lớn, sau nhãn là dấu "≈" và tấm bậc ước lượng.
- Trang phục có video thì trên ảnh lớn, góc dưới bên phải cạnh nút nguồn ảnh, có thẻ **Video trang phục** giống thẻ Tâm
  điểm tướng (component chung `ArtVideoCard` trong `src/components/videos/art-video-card.tsx`): ảnh video có dấu phát,
  bấm là video phát ngay trong khung ảnh, nút "Về ảnh" trên thanh ở đầu video hoặc phím Esc đưa về ảnh; nhiều video thì cạnh nhãn có "Cả 5 ›" mở trình xem đầy đủ. Trên
  compact thẻ nhỏ (104px), nhãn ghi "Video", hay "5 video" khi có nhiều. Đổi trang phục khác thì video dừng.
- Đổi ảnh bằng nút trái/phải, vuốt, phím mũi tên hoặc chọn trong dải. Bấm ảnh lớn mở trình xem dùng chung với thư viện
  Trang phục, không có liên kết Xem tướng vì người đọc đang ở chính trang đó. Tướng chưa có trang phục thì mục này và
  dòng tương ứng trong mục lục đều ẩn. Dạng của một tướng hiện trang phục chung của tướng và trang phục riêng của dạng
  đó (ADR-024).
- Trên compact, ngay dưới ảnh và tên tướng là một hàng chip (`HeroJumps`, `hero-jumps.tsx`) đến các phần chính: Kỹ năng,
  Build, Trang phục, Video, theo thứ tự trên trang và chỉ những phần trang thực sự có (phần tải sau thì chip hiện thêm).
  Mỗi chip cao 40px, khung vát góc như khung game, dấu mục màu vàng; các chip chia đều bề ngang khi vừa, không vừa thì
  hàng cuộn ngang từ mép tới mép và mờ ở đầu còn chip. Hàng không dính, cuộn đi cùng trang. Bấm chip thì trang cuộn tới
  phần đó, dưới header, giống một dòng của mục lục (cùng id và cùng `goToSection`).
- Mục lục trang tướng ("Trên trang này") liệt kê các phần thực sự có: Tổng quan, Chỉ số, Cốt truyện, Thay đổi,
  Bộ kỹ năng, Đánh giá, Build đề cử, Trang phục, Video, Tướng cùng vị trí. Các dòng không có icon; bên trái là đường đọc
  với một chấm cho mỗi phần, các phần đã qua có chấm và đường xám sáng hơn, phần đang đọc có chấm trắng với quầng nhạt và chữ trắng đậm, không dùng màu vàng, như mục lục bên phải của HoYoLAB Wiki (chủ dự án, 29/11/2026). Từ
  1180px trở lên là cột bên phải, dính theo khi cuộn, dòng nhỏ và không có nền. Dưới 1180px là nút tròn nổi ở góc dưới
  bên phải; trong lúc cuộn nút thu vào mép phải, chỉ còn một mẩu nhỏ, và trở ra khi trang dừng khoảng 0,6 giây. Bấm nút
  mở drawer từ dưới lên, các dòng theo thứ tự trên trang, cao hơn để dễ chạm, phần đang đọc thêm nền sáng nhạt. Chọn một
  dòng thì drawer đóng rồi trang mới cuộn tới phần đó.
- Nút quay về phần thay đổi chỉ hiện khi vừa bấm "Xem kỹ năng đầy đủ" từ một thay đổi, nằm cạnh nút mục lục và tự mất khi đã quay lại. Từ 1180px trở lên không có nút này vì mục lục đã là đường quay về.
- Video kỹ năng hiện ngay trong phần kỹ năng đang đọc, dưới dòng thời gian hồi chiêu và trên phần mô tả; thẻ kỹ năng có video mang dấu tam giác nhỏ. Bấm một video là phát tại chỗ. Trong lúc đang xem, chọn kỹ năng khác sẽ phát video của kỹ năng đó ở đúng chỗ ấy, nên so sánh các kỹ năng chỉ tốn một lần bấm cho mỗi kỹ năng. Nút Xem lớn mở trình xem có danh sách phát; link chia sẻ tới một video kỹ năng sẽ tự chuyển sang đúng kỹ năng đó.
- Tổng quan và kỹ năng đang xem có nút "Đề xuất chỉnh sửa" (xem `header.md`, mục Góp ý trang).

## Chân trang

- `WikiFooter` (`src/components/wiki-footer.tsx`) dùng chung cho mọi trang, nằm trong cùng cột với trang trên nền màu
  thanh: bên trái logo, tên AOV Wiki và một câu giới thiệu; bên phải bốn liên kết hỗ trợ: Góp ý trang này (mở
  `FeedbackDialog`), Link chính thức (`/official-links`), Liên hệ & nguồn ảnh (`/contact`), AOV Stream. Chân trang không lặp lại các mục của Wiki.
- Dòng cuối ghi thuộc về Garena / Liên Quân Mobile và nguồn biểu tượng các mục (Game Icons, CC BY 3.0); chân trang không
  ghi mốc dữ liệu hay thị trường.
- Trên compact bốn liên kết thành danh sách dưới phần giới thiệu, mỗi liên kết là một vùng bấm cao 40px. Trang có nút mục
  lục nổi (trang tướng dưới 1180px) chừa thêm khoảng trống cuối chân trang để nút không che liên kết.
