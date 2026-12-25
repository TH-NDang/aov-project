# Header wiki

- Phạm vi: thanh đầu trang dùng chung cho mọi trang của Wiki (`WikiHeader` trong `src/components/wiki-header.tsx`, style
  trong `wiki-header.css`), ô tìm kiếm chung (`src/components/search/wiki-search.tsx`), chuyển ứng dụng, thị trường dữ liệu và
  tài khoản. Wiki luôn dùng theme tối.
- Hai bố cục chọn bằng `usePageLayout`: thanh rộng từ 900px, một hàng compact dưới 900px. Nguyên tắc chung nằm ở
  `frontend/docs/RESPONSIVE.md`.
- Thanh đầu trang không chứa các mục của Wiki. Trên wide, các mục nằm ở trang chủ (các ô mục) và ở sidebar bên trái
  của mọi trang danh sách và tham khảo (xem `layout.md`); trên compact nằm trong tấm mục lục mở từ header. Không có
  thanh điều hướng cố định ở đáy màn hình.
- Logo hiện tại: `public/images/mole-logo-v4.png`, tạo bằng công cụ imagegen tích hợp. Header, chân trang, favicon và
  trạng thái trống dùng bản 160px `public/images/mole-logo-v4-160.png`. Các phiên bản trước và prompt được lưu lại bên
  dưới để tham khảo.

## Thanh rộng (từ 900px)

- Cao 56px (`--wiki-header-height`), dính ở đầu trang, nền màu thanh gần đặc (`--header-bg`) có blur, vạch xám mờ ở
  dưới (`--header-line`). Nội dung thanh nằm trong cùng cột với trang: rộng tối đa `--aov-page-max`, lề `--wiki-gutter`,
  nên logo thẳng hàng với mép nội dung.
- Trái: logo chuột chũi 32px dẫn về trang chủ; chữ AthaHub Wiki kèm mũi tên mảnh (không có ô nền riêng) là nút mở menu
  chuyển ứng dụng. Menu (`SECTIONS` trong `wiki-header.tsx`, kiểu chung `public-app-brand.css` của `@aov/ui`, Stream
  dùng cùng kiểu) có tiêu đề nhỏ "Chọn ứng dụng" rồi mỗi ứng dụng một hàng cao 56px: logo 36px, tên "AthaHub Wiki" hoặc
  "AthaHub Live" dạng chữ thường, một dòng mô tả cắt bằng dấu ba chấm. Ứng dụng đang dùng có nền vàng nhạt và dấu tích;
  ứng dụng kia có mũi tên, sáng lên khi rê chuột. Chọn Stream mở frontend Stream trong cùng tab.
- Giữa: ô tìm kiếm chung, cao 36px, rộng tối đa 420px, nằm giữa phần logo và phần tiện ích, hiện ở mọi bề rộng.
- Phải: một nút tài khoản và cài đặt (`WikiUserMenu`, `src/components/wiki-user-menu.tsx`). Nút "Chia sẻ" không nằm
  trên header (chủ dự án, 23/12/2026): nó đứng cạnh tên của thứ được chia sẻ, xem cuối mục điện thoại bên dưới. Chủ dự án gộp nút thị
  trường, ngôn ngữ với nút tài khoản ngày 29/11/2026: nút tròn có ảnh, chữ cái đầu của tên hoặc hình người khi chưa đăng
  nhập, cờ thị trường dữ liệu nhỏ ở góc dưới phải. Bảng rộng 340px, canh mép phải với nút, là một danh sách hàng theo
  kiểu thiết lập trong game (hai ảnh mẫu của chủ dự án): các nhóm có tiêu đề đậm 16px, ngăn bằng đường mảnh; mỗi hàng cao
  44px có dấu mờ, tên, giá trị đang chọn chữ mờ và mũi tên. Đã đăng nhập thì nhóm đầu là "Tài khoản của tôi" (ảnh và tên,
  hàng "Cài đặt tài khoản"). Nhóm "Thiết lập" có Ngôn ngữ, Thị trường dữ liệu (cờ làm dấu), Múi giờ, Định dạng ngày, Tiền
  tệ. Ngôn ngữ và Thị trường mở danh sách lựa chọn ngay trong bảng (nút quay lại kèm tên, mỗi lựa chọn một hàng, dấu ✓ ở
  lựa chọn đang dùng, thị trường chưa hỗ trợ mờ đi với chữ "Chưa hỗ trợ"); chọn xong bảng về danh sách chính. Ba thiết
  lập hiển thị giữ danh sách riêng của chúng, giá trị trong hàng là nút mở danh sách. Nhóm cuối là hàng "Đăng nhập" hoặc
  "Đăng xuất". Thị trường Global của API không được đưa ra; đường dẫn hay lựa chọn cũ `region=GLOBAL` đọc thành Việt
  Nam. Tab đi qua từng hàng, Escape đóng.
- Rê chuột lên nút 0,12 giây thì bảng mở (chủ dự án muốn mở khi rê chuột); rời cả nút và bảng 0,26 giây thì bảng đóng,
  trừ khi một danh sách mở từ bảng (múi giờ, định dạng ngày, tiền tệ) còn đang mở. Bấm nút hoặc bấm bất cứ đâu trong
  bảng thì bảng ghim lại, chỉ đóng khi bấm ra ngoài, Escape hoặc sang trang khác; bàn phím và màn hình cảm ứng mở bảng bằng bấm. Mở bằng rê chuột thì tiêu
  điểm bàn phím ở yên chỗ cũ; mở bằng bấm thì tiêu điểm vào bảng và về lại nút khi đóng. Bảng cách nút 10px.
- Ô tìm kiếm và nút tài khoản cùng một kiểu: không viền, bo tròn, nền mờ `--aov-text` 6% (9% khi rê
  chuột). Ô tìm kiếm có viền xám sáng khi đang gõ.
- Trang tướng (`variant="hero"`): thanh nằm trên ảnh tướng, trong suốt ở đầu trang; trong 100px cuộn đầu tiên nền, vạch
  dưới và độ blur tăng dần. `useScrollProgressVar` ghi `--header-solid` thẳng lên thẻ header, không cập nhật state hay
  render lại React theo mỗi lần cuộn. Trong lúc thanh còn trong, ô tìm kiếm và các nút có nền riêng để đọc được trên ảnh.

## Tìm kiếm chung

Chủ dự án (12/12/2026): các ô tìm riêng trong từng trang là thừa; Wiki chỉ còn một ô tìm chung, làm tốt hơn để thay chúng.

- `WikiSearch` (`src/components/search/wiki-search.tsx`) là ô tìm duy nhất của Wiki: trên thanh đầu trang
  (`size="bar"`), ô lớn ở trang không tìm thấy (`size="hero"`), và màn tìm kiếm của header compact (`size="sheet"`).
  Các trang danh sách (Tướng, Trang phục, Trang bị, Bảng ngọc, Phụ trợ, Chế độ, Thuật ngữ) không còn ô tìm riêng, chỉ
  còn bộ lọc. Ô chọn tướng trong Build, ô lọc tướng của Video và ô tìm trong cẩm nang Cờ Liên Quân vẫn giữ: đó là công
  cụ chọn trong trang, không phải tìm trên Wiki.
- Tìm được: tướng (mỗi dạng của tướng có nhiều dạng là một kết quả), trang phục, chiêu, trang bị, phù hiệu, bảng ngọc,
  phụ trợ, chế độ chơi, thuật ngữ, ghi chú cập nhật và các mục của Wiki; thêm "Lọc nhanh" cho vai trò, vị trí, bậc trang
  phục và chỉ số trang bị/ngọc (gõ "trợ thủ" ra lối mở Tướng lọc sẵn Trợ thủ). Chiêu tìm được bằng tên của nó, hoặc bằng
  tên tướng kèm vị trí ("airi chiêu 2", "airi nội tại", "airi chiêu cuối" hay "airi chiêu 3"); chọn chiêu thì mở trang tướng ở đúng chiêu đó.
  Dữ liệu chỉ tải khi ô mở (`use-search-entries.ts`): trang phục và chiêu đọc từ chỉ mục gọn `/hero-search-index` (một
  lượt tải nhỏ thay cho cả danh mục `/skins`, lưu trong trình duyệt), các loại khác dùng chung câu trả lời Wiki đã giữ cho
  các trang (danh sách tướng, chế độ, danh mục tham chiếu, bốn phần kho). Cách dựng từng loại nằm ở `search-entries.ts`.
- Xếp hạng (`src/lib/site-search.ts`, có test): trùng hẳn tên, rồi tên bắt đầu bằng chữ đã gõ, rồi đủ các từ theo bất kỳ
  thứ tự, rồi tên chứa chữ đó, rồi tên gần đúng (sai một chữ với từ từ 4 chữ trở lên); tên khác và tên tướng của trang
  phục xếp sau một bậc; cuối cùng là khớp trong nội dung (tóm tắt, mô tả, tên hiệu ứng, tên chỉ số cả tiếng Việt lẫn
  tiếng Anh). Không phân biệt dấu, chữ hoa, khoảng trắng ("lubo" ra Lữ Bố). Cùng bậc thì mục còn trong game trước,
  trang phục bậc cao trước, trang bị cấp cao trước, bản cập nhật mới trước.
- Bảng kết quả: kết quả khớp chắc nhất (trùng tên hoặc tên bắt đầu bằng chữ đã gõ) nằm trên một thẻ lớn: ảnh nền mờ,
  tên to, vai trò và vị trí của tướng hoặc một dòng mô tả, và lối tắt (tướng: Trang phục, Build, Video). Dưới thẻ là các
  nhóm theo loại, loại của trang đang xem lên đầu, mỗi nhóm vài kết quả và "Tất cả N" để mở tab của loại đó. Hàng tab
  trên cùng (Tất cả, Tướng 3, Trang bị 5…) chỉ hiện khi có từ hai loại. Trong một tab, danh sách hiện dần khi cuộn.
  Trang phục là ô ảnh dọc, lọc nhanh là chip, còn lại là hàng có ảnh, tên (phần khớp tô vàng) và một ghi chú ngắn (vị trí
  của tướng, chiêu nào của tướng nào, giá vàng, màu ngọc, ngày của bản cập nhật); khớp trong nội dung thì ghi chú là đoạn chứa chữ đã gõ. Phụ trợ đã
  gỡ có nhãn "Đã gỡ".
- Chọn một trang phục thì Trang phục mở với tướng của nó và mở luôn trang phục đó (`?hero=…&skin=…`); chọn tướng, trang bị, chế độ… thì mở
  trang của mục.
- Chưa gõ thì bảng gợi ý có ảnh mở ngay (`WikiSearchStart`): "Tìm gần đây" (6 từ khóa đã chọn kết quả gần nhất, lưu trong
  trình duyệt bởi `recent-searches.ts`, có nút Xóa), "Xem gần đây" (mặt các tướng mở gần nhất), "Thay đổi ở bản này",
  "Trang bị cấp 3" và "Các mục". Nhóm chưa có dữ liệu thì không hiện.
- Phím: / (ngoài ô nhập) hoặc Ctrl K / ⌘ K ở bất kỳ trang nào đưa vào ô tìm (trên compact mở màn tìm kiếm). ↑ ↓ đi qua
  mọi thứ bảng đang hiện theo thứ tự đọc (cả tab "Tất cả N"), Enter mở mục đang đánh dấu hoặc kết quả đầu tiên, Escape
  xóa từ khóa rồi mới đóng. Trên wide ô có nhãn phím / khi trống và chân bảng ghi các phím; màn cảm ứng không có.
- Trên wide bảng rộng tối đa 680px, đặt giữa dưới ô, cao tối đa 640px và cuộn bên trong.
- Địa chỉ cũ có `?q=` của các trang danh sách (liên kết đã chia sẻ trước đây) vẫn dùng được: ô tìm chung mở sẵn từ khóa
  đó và `q` được bỏ khỏi địa chỉ (`useAddressSearch`). Trang khác dùng `q` cho việc riêng (cẩm nang Cờ Liên Quân) giữ
  nguyên.
- Chưa tải được dữ liệu thì báo rõ và có nút thử lại. Ô nhập trên điện thoại dùng chữ 16px để iPhone không tự phóng to.

## Compact (dưới 900px)

Một hàng cao 48px (`WikiHeaderCompact`):

- Trái: trang chủ để trống (`home`); Liên hệ, Link chính thức, Tài khoản, trang không tìm thấy và các trang danh sách có nút ngôi nhà về
  trang chủ. Một tướng, một chế độ và một bản cập nhật là trang riêng (`backTo`, chủ dự án 29/11/2026): nút quay lại
  thay nút ngôi nhà. Một mục kho (trang bị, phù hiệu, ngọc, phép) vẫn mở trong tấm trượt trên danh mục, header giữ như
  trang danh sách (chủ dự án muốn giữ tấm trượt). Nút quay lại về trang trước nếu người đọc đến từ
  trong Wiki (giữ bộ lọc và chỗ đang cuộn), nếu không thì về trang danh sách của mục.
- Giữa: chữ AthaHub Wiki (không có ảnh logo) ở trang chủ, Liên hệ, Link chính thức, Tài khoản và trang không tìm thấy; trang chi tiết tướng
  để trống vì tên tướng đã lớn ngay trên ảnh bên dưới, rồi hiện nút ảnh, tên tướng và dấu đổi tướng khi tên đã cuộn
  khuất (prop `centre`); các trang khác ghi tên trang, bỏ chữ "Thư viện" ở đầu. Đây là `h1` của trang, trừ trang một chế độ và trang một bản cập nhật: hai
  trang này tự có `h1` mang tên riêng, nên header chỉ ghi tên mục (`pageTitleIsHeading`). Kho trang bị ghi chung "Kho
  trang bị", bốn phần là dãy tab dính ngay dưới header.
- Phải: tìm kiếm, mục lục và "⋯" (tài khoản, cài đặt), ở mọi trang. Nút "Chia sẻ" (`WikiShareButton`,
  `src/components/wiki-share-button.tsx`, ADR-067) nằm trong trang, cạnh tên của thứ được chia sẻ (chủ dự án,
  23/12/2026): cuối dòng tên của trang danh sách (`CatalogHeading`, trên máy tính), cạnh tên chế độ, tên bản cập nhật và
  tên bản đồ. Trang tướng: điện thoại đặt nút tròn (chỉ có dấu) cạnh tên tướng trên ảnh; máy tính đặt nút ở đầu cột "Trên
  trang này" bên phải, cạnh nút đổi tướng (chủ dự án không muốn nó sau tên tướng trên máy tính). Trang một món trong kho,
  Build và trang xếp đội hình dùng nút trên thanh công cụ của chúng. Dấu là mũi tên viền kín như nút chia sẻ
  của Facebook. Tấm chia sẻ dùng chung của `@aov/ui` hiện thẻ xem trước đúng như ứng dụng chat sẽ hiện, rồi "Chép liên
  kết", Facebook và "Ứng dụng khác" (khi trình duyệt có bảng chia sẻ); trên điện thoại tấm mở từ đáy màn hình. Bấm tìm kiếm thì cả hàng thành ô nhập bo tròn (kính lúp bên trong, nút × khi đã gõ)
  và nút chữ "Hủy" ("Cancel") cao 40px ở bên phải, và bên dưới header mở một màn tìm kiếm phủ kín trang: chưa gõ thì là
  bảng gợi ý có ảnh như trên wide (năm mặt tướng một hàng, các mục thành ô vuông dấu trên tên, ba ô một hàng); gõ chữ
  thì bảng kết quả chiếm cả màn, trang phục ba ô một hàng. Màn tìm kiếm là một mục riêng trong lịch sử trình duyệt: "Hủy",
  Escape khi ô trống và cử chỉ quay lại của hệ thống đều đóng nó; chọn một gợi ý thì trang mới thay chỗ mục đó, nên
  quay lại từ trang mới về thẳng trang trước khi tìm.
- Mục lục (`LibraryContents` trong `src/components/library-contents.tsx`, cùng danh sách `LibraryNavigation` với sidebar
  của bố cục wide) mở tấm trượt từ phải, rộng tối đa 320px, liệt
  kê mọi mục theo bốn nhóm Sổ tay nhân vật, Kho trang bị, Lối chơi, Tham khảo (`LibraryNavigation` trong
  `src/components/library-navigation.tsx`), cùng kiểu ô với sidebar nhưng ba ô một hàng: ô phẳng vát góc, ổ lục
  giác xám, tên, nhãn "Mới" cho mục bản đang áp dụng có đổi, như sidebar. Mục đang xem có viền xám sáng và dấu vàng như sidebar; chọn một mục
  thì tấm đóng.
- Nền: trên wide các trang danh sách có nền đặc. Trên điện thoại, mọi trang thư viện trừ trang một chế độ (`clear`) để
  thanh trong suốt trên nền trang (ở Sổ sứ mệnh là trên ảnh sân khấu của sổ), rồi đặc dần trong 100px cuộn đầu tiên thành nền tối đặc,
  không còn thấy trang bên dưới (chủ dự án 20/12/2026: lớp kính 58% trông mờ mờ); phần ghim ngay dưới (thanh lọc chung
  của các trang danh sách) cũng đặc cùng màu. Trang chủ, trang tướng, trang một chế độ và các trang không thuộc thư viện bắt
  đầu trong suốt rồi đặc dần trong 100px cuộn đầu tiên; ảnh mở đầu của trang chủ và trang tướng nằm ngay dưới header.
  Ở biến thể `hero` (trang tướng, trang một chế độ) mỗi nút có đĩa nền mờ riêng.
- Ẩn khi cuộn: header trượt lên khỏi màn hình khi người đọc cuộn trang xuống và hiện lại khi kéo lên một chút, khi về
  gần đầu trang hoặc gần cuối trang (`useHeaderTuck` trong `wiki-header.tsx`, dùng `useScrollTuck` của `@aov/ui` với
  `whileTyping: false`, nên gõ chữ trong trang không làm header ẩn). Header và thanh đáy đọc chung một lần cuộn
  (`useScrollTuck` là một kho dùng chung), nên hai thanh ẩn và hiện cùng một khung hình. Header không ẩn khi màn tìm
  kiếm đang mở, khi menu "⋯" hay menu của trang riêng đang mở, và hiện lại khi bàn phím đưa tiêu điểm vào nó
  (`useKeyboardFocus` đọc tiêu điểm lúc nó vào hay rời header, không dùng `:has(:focus-visible)` trong CSS: luật đó
  làm cả trang tính lại kiểu mỗi lần tiêu điểm đổi). Header đặt `data-wiki-header-tucked` lên thẻ gốc; các phần ghim
  dưới header (thanh lọc chung của Tướng, Trang phục, Kho trang bị và Video, hàng chip Video trên wide, ô build, dãy tab chế độ, thanh mục bản cập
  nhật) mang `data-under-header` và dính ở `--wiki-sticky-top`, nên lên sát mép trên khi header ẩn, không hở cũng không chồng. Giá trị lúc ẩn chỉ đặt trên các
  phần mang `data-under-header` (`:root[data-wiki-header-tucked] [data-under-header]`), không đặt trên thẻ gốc: biến
  CSS đổi ở thẻ gốc thì mọi phần tử của trang thừa hưởng, trình duyệt phải tính lại kiểu cả trang ở mỗi lần header ẩn
  hay hiện, làm danh sách tướng khựng trên điện thoại (đo 20/12/2026: khoảng 85-250ms trên laptop mỗi lần). Thanh đáy
  cũng vậy: nó chỉ đánh dấu `data-phone-dock-tucked` lên thẻ gốc, các nút nổi trượt theo bằng luật khớp đúng lớp của
  chúng (`phone-dock.css`). `pnpm lint` (`lint/under-header.ts`) báo mọi phần dính ở `--wiki-sticky-top` mà thiếu
  `data-under-header`: thiếu dấu thì phần đó vẫn chừa chỗ cho header đã ẩn, hở một dải trên đầu (thanh lọc Trang phục
  trên điện thoại, 20/12/2026).
- Chuyển động ẩn/hiện chỉ dùng `transform` (220ms): header trượt bằng `translateY(-100%)`, chỉ có transform khi đang
  ẩn (transform lúc hiện sẽ giữ màn tìm kiếm `position: fixed` bên trong header); `--wiki-sticky-top` của các phần ghim
  đổi ngay, rồi `turnHeader` cho từng phần mà nó dời một hoạt ảnh từ chỗ cũ về chỗ mới (FLIP, Web Animations,
  `composite: "add"`). Không phần nào chuyển động bằng `top`/`bottom`: làm vậy thì trình duyệt phải dàn lại cả trang ở
  mỗi khung hình và vẽ phần ghim chậm một khung so với cuộn, nên thanh rung giật trên điện thoại (chủ dự án báo
  19/12/2026). Người đọc giảm chuyển động thì đổi ngay, không trượt. Wide không ẩn header.
- Tiêu đề mượn: một trang có thể cho header mượn tên danh sách của nó (`useLendHeaderTitle` trong
  `wiki-header-title.ts`). Khi tên danh sách trên trang đã cuộn khuất dưới header (`raiseHeaderTitle`), tên trang ở
  giữa header chìm xuống và tên danh sách kèm số mục nổi lên thay chỗ (chỉ transform và độ mờ); cuộn lên lại thì đổi
  ngược. Hiện dùng ở danh sách Tướng ("Tướng" thành "Tất cả tướng 130" hay "Kết quả 34/130 tướng") và Trang phục trên
  điện thoại ("Tất cả trang phục" hay "Kết quả" kèm số).
- Nút cao 40px, vòng nền hiện khi rê chuột hoặc khi tấm của nút đang mở.

### Menu "⋯"

- Mở drawer dưới (`MoreMenu`) dùng chung `PublicPreferencesDrawer` với Stream: hàng tài khoản ở đầu
  (`PublicAccountSummary`, không mở popup tài khoản lồng nhau), hai ô Wiki/Stream, rồi nhóm cài đặt ngôn ngữ (công tắc
  hai nửa Tiếng Việt | English như trên wide, nút cao 38px), múi giờ, định dạng ngày, tiền tệ và thị trường dữ liệu.
- Logo ứng dụng 32px; hàng cài đặt cao 48px. Nội dung cuộn khi màn hình thấp, giữ khoảng đệm theo vùng an toàn phía dưới.
- Mọi drawer dưới trên điện thoại (`PublicDrawer` trong `@aov/ui`, dùng chung với Stream) cao vừa nội dung, tối đa 85%
  màn hình, nên phía trên luôn còn một dải trang phủ mờ; chạm vào đó, nhấn Escape, hoặc kéo drawer xuống từ bất kỳ đâu
  (khi nội dung đã cuộn lên đầu) đều đóng. Không có nút X hiện ra; một nút đóng ẩn chỉ dành cho trình đọc màn hình.
  Thanh nắm 40×4px ở đầu, tiêu đề 16px căn trái, góc trên bo 18px. Nền phía sau giữ nguyên kích thước; hiệu ứng mở
  240ms và tắt khi người dùng bật giảm chuyển động.

## Cách viết style

Header dùng class riêng trong `wiki-header.css`; mọi màu lấy từ token (`--aov-*`, `--header-bg`, `--header-line`), bo
góc lấy từ `--aov-radius-control` và `--aov-radius-card`. `src/wiki.css` giữ:

- import `@aov/ui/styles.css` và các file trong `src/styles/` (vai trò chữ, chuyển động, ô nhập và nút dùng chung);
- bảng màu Wiki gán vào các token chung (xem `frontend/docs/DESIGN-TOKENS.md`), cùng `--wiki-gutter`,
  `--wiki-header-height` (56px, 48px dưới 900px), `--header-bg` và `--header-line`;
- `@theme inline` cho `--font-sans` và `--container-page`;
- vài style nền trong `@layer base` (`#root`, nền trang, focus ring, giảm chuyển động).

Lưu ý khi sửa: `rounded-md/lg/xl` của Tailwind đi theo token `--radius` của shadcn (10px), không phải thang bo góc của
Wiki, nên chỗ nào dùng class Tailwind thì ghi bo góc bằng token hoặc px.

## Góp ý trang

- `FeedbackDialog` (`src/components/feedback-dialog.tsx`) mở từ nút "Góp ý trang này" ở chân trang của mọi trang. Trang
  tướng (Tổng quan, kỹ năng đang xem) và trình xem trang phục có nút "Đề xuất chỉnh sửa" cho đúng phần đó, kèm nội dung
  đang hiển thị để đối chiếu.
- Góp ý được gửi qua `POST /api/wiki/v1/media/contact-requests` (`src/lib/contact-request.ts`) cùng tên,
  email, đường dẫn trang và mốc dữ liệu đang xem; tối đa 4.000 ký tự. Gửi xong hiện mã tiếp nhận.
- Nút **Lưu nháp** chỉ lưu nội dung chữ, đường dẫn trang và thời gian trên thiết bị qua `localStorage`.
- Ảnh đính kèm (tối đa 3 ảnh PNG/JPG, 5 MB mỗi ảnh) chỉ để đối chiếu trên thiết bị, không được gửi hay lưu cùng bản
  nháp. Thoát trang hoặc tải lại sẽ mất các ảnh này.

## Chuyển giữa Wiki và Stream

- Thanh rộng dùng menu cạnh logo; compact dùng hai ô Wiki/Stream trong menu "⋯". Stream có menu tương ứng cạnh logo cú
  để quay về Wiki.
- Chữ logo và các dòng ứng dụng dùng chung `PublicAppWordmark`/`PublicAppOptionBody` từ `@aov/ui`: AthaHub nét dày nghiêng, gạch nhấn vát, tên sản phẩm chữ hoa giãn nhẹ. Wiki dùng màu kem/hổ phách của chuột chũi; Stream dùng kem/tím chàm và điểm vàng của cú. Menu Wiki dùng nền tối; menu Stream theo giao diện sáng/tối của trang.
- Cấu hình `VITE_STREAM_URL` trong môi trường của `apps/aov-wiki` để đặt địa chỉ Stream. Nếu bỏ trống, dùng cùng giao thức và hostname với Wiki, cổng `5174`, hỗ trợ cả truy cập qua IP trong mạng LAN.
- Khi triển khai, đặt URL công khai đầy đủ trước khi build, ví dụ `VITE_STREAM_URL=https://stream.example.com`; khởi động lại dev server khi thay biến môi trường. Chiều ngược lại dùng `VITE_WIKI_URL` trong `apps/aov-stream`.
- Liên kết sang Stream không mang theo bộ lọc mùa/patch của Wiki. Các liên kết nội bộ Wiki vẫn giữ ngữ cảnh tra cứu.

## Tài khoản

Thanh rộng dùng `WikiUserMenu` (`src/components/wiki-user-menu.tsx`): nút tròn có ảnh, chữ cái đầu của tên trên nền
vàng, hoặc hình người khi chưa đăng nhập, cờ thị trường ở góc. Đã đăng nhập, bảng mở bằng nhóm "Tài khoản của tôi"
(ảnh hoặc chữ cái và tên, hàng "Cài đặt tài khoản") và kết thúc bằng hàng "Đăng xuất"; chưa đăng nhập thì chỉ có hàng
"Đăng nhập" ở cuối. Ngôn ngữ, thị trường và hiển thị nằm giữa, trong nhóm "Thiết lập". Góp ý nằm ở chân
trang và trên từng trang, không đặt trong bảng vì hộp góp ý không mở được từ một bảng đang đóng. Compact dùng
`PublicAccountSummary` ngay trong menu “⋯”, không mở popup tài khoản lồng nhau. Wiki không có thiết lập giao diện. Ngôn ngữ dùng `WikiContext`, giữ thị trường/bộ lọc hiện tại.
Đăng nhập qua trang AOV riêng tại máy chủ xác thực, public client `aov-wiki` với Code + PKCE S256.
Callback `/auth/callback` đọc tên qua `/api/wiki/v1/users/me` rồi trở lại URL trước đăng nhập.
Khi đã đăng nhập, bảng tài khoản (desktop) và hàng tài khoản trong menu “⋯” (compact) có liên kết
**Cài đặt tài khoản** tới `/account`: đổi mật khẩu bằng mã gửi email, xem/đăng xuất thiết bị và bật/tắt xác thực
hai bước (ADR-028). Phần giao diện dùng chung `PublicAccountSecurity` của `@aov/ui`; bật/tắt 2FA chuyển sang trang
Keycloak theme AOV bằng `kc_action` rồi quay lại `/account`. Chưa đăng nhập thì `/account` chỉ là một thẻ giữa cột (hình người,
tiêu đề, một dòng nói đăng nhập để làm gì và nút "Đăng nhập").
Cấu hình `VITE_AUTH_ISSUER`, `VITE_AUTH_CLIENT_ID` trước khi build; xem
[cài đặt theme](../../../../backend/wiki-service/infra/local/keycloak-themes/README.md).

## Logo và prompt tạo logo

Phần này giữ lại prompt của các phiên bản logo để tham khảo khi cần vẽ lại. Logo đang dùng là phiên bản 4.

### Phiên bản 1

```text
Use case: logo-brand. Create a single original compact mascot logo for a Vietnamese game knowledge wiki: a curious mole digging through a little mound of earth and uncovering a small ancient golden fragment, expressing rediscovery of buried knowledge. Friendly clever mole with pointed snout, tiny eyes and large digging paws; strong readable silhouette, refined flat illustration, clean bold contours, minimal details legible at 48px. Warm earth brown, cream and muted gold, suitable on a dark charcoal website header. Centered square composition tightly framing mascot. Transparent background. No text, no letters, no watermark, no surrounding badge. Save the generated asset and return its local file path.
```

### Phiên bản 2

File `public/images/mole-logo-v2.png` (không còn trong repo), tạo bằng imagegen tích hợp. Chỉ giữ đầu chuột chũi trên
nền xanh trầm; khung bo góc và viền làm bằng CSS. Wordmark nghiêng, AOV đậm màu kem, WIKI vàng đất, điểm gạch xanh
ngắn; bỏ tagline.

Prompt:

```text
Create a minimalist original app icon for AOV Wiki. Only one subject: a friendly curious mole HEAD, with a long broad cream snout, tiny dark eyes, rounded brown head and tiny pink nose. No body, paws, dirt, objects, treasure, lettering or decorative sparkles. Bold flat graphic silhouette with very few large color shapes, legible at 40px. Front three-quarter view, head fills 80% of square. Warm cream and cocoa brown mole against solid muted teal background (#346366), no texture or gradients. Square edge-to-edge background; website will apply a rounded square crop and border. Clean distinctive mascot mark, not another brand's character.
```

### Phiên bản 3

Tạo bằng imagegen tích hợp; file `public/images/mole-logo-v3.png` (không còn trong repo). Nền hổ phách, viền vàng ấm,
biểu cảm tò mò và nét đậm giúp nhận diện ở kích thước nhỏ.

Prompt:

```text
Design one polished original mascot app icon for AOV Wiki. A charming curious MOLE HEAD only, three-quarter view, distinctive pointed cream muzzle and small rosy nose, two tiny lively dark eyes looking upward, subtle asymmetric smile, three sculpted tufts on the top of its cocoa brown head. Strong bold dark cocoa outlines, clean graphic shapes, sophisticated playful game-wiki branding, not generic clipart. Head fills 85 percent of square, readable at 42 pixels. Warm ochre amber background, softly lighter in center, NO teal or blue. Warm cream face, rich dark brown head, restrained golden rim highlight. Give the mole a memorable inquisitive expression without adding props. No body, no paws, no soil, no treasure, no objects, no text, no sparkles. Edge-to-edge square background, rounded border will be applied in CSS. Crisp professional 2D mascot icon.
```

### Phiên bản 4 (đang dùng)

Chỉnh bằng imagegen tích hợp từ phiên bản 3. File `public/images/mole-logo-v4.png`, bản 160px
`public/images/mole-logo-v4-160.png`. Chuột chũi ló từ góc dưới trái, nhìn trực diện người dùng; giữ nền hổ phách. Trên
thanh đầu trang logo có viền xám mảnh và bo 6px bằng CSS.

Prompt:

```text
Edit this mole mascot app icon. Preserve the original brown/cream mole identity, charming polished 2D illustration, warm amber background and warm lighting. Change pose and composition: mole peeks into the square from the BOTTOM LEFT CORNER, its neck and lower head cropped by bottom and left edges, head slightly tilted, face turned FRONT toward the viewer, BOTH eyes making direct eye contact with the user, pink nose aimed toward camera, curious friendly subtle smile. Head occupies lower-left two thirds of image, leave clear amber negative space above and at upper right. It should feel like the mole is peeking out from below the app icon to greet the viewer. Keep large legible facial features for a 46px icon. No paws, soil, artifacts, text, extra objects, badges or inset borders. Square edge-to-edge amber background; rounded crop is applied by the website.
```
