# ADR-104 — Link tới build của một tuyển thủ, tới một giao tranh, và ảnh xem trước của trận

**Trạng thái:** Đề xuất  
**Ngày:** 2027-01-02

## Bối cảnh

Chủ dự án muốn phần xem video của một trận phù hợp hơn, chia sẻ được build của một tuyển thủ ở đúng ván đó và từng khoảnh
khắc giao tranh, và "có link thì preview phải đủ thông tin để hiểu khi nhìn vào preview đó" (02/01/2027). Lúc đó:

- Phòng xem chỉ có nút chép link tới giây đang xem. Muốn chỉ cho bạn bè build của một người hay một pha thì phải nói thêm
  bằng lời.
- Giao tranh chỉ là vùng màu trên thanh của ván: muốn biết ván có những pha nào phải rê chuột qua từng vùng, điện thoại thì
  khó chạm trúng.
- Ảnh xem trước của mọi link vào trận là ảnh bìa của giải, hoặc logo giải. Nhìn vào không biết hai đội nào, tỷ số bao
  nhiêu, và link tới ván 3 giống hệt link tới ván 1.
- Trang tĩnh của trận (ADR-062) không thấy query, nên không thể tự mô tả khác nhau cho từng ván, từng người.

## Quyết định

- **Một dạng địa chỉ cho mọi chỗ trong trận** (`src/lib/watch-routes.ts`): `/matches/<series>?game=<số ván>`, thêm
  `player=<id>` cho build của một người, `fight=<giây>` cho một giao tranh, hoặc `at=<giây>` cho một giây của ván. Ván là
  số ván trong trận, nên ghi lại hay sửa một ván thì link cũ vẫn đúng.
  - Người chưa được ghi tên thì gọi theo ghế: `player=blue-mid`. Khi tên được ghi thêm, link theo ghế vẫn tìm ra người đó.
  - Giao tranh gọi theo giây bắt đầu trong ván, không theo số thứ tự: thêm một pha vào giữa thì số đổi, giây thì không. Giây
    bắt đầu được chỉnh lại trong khoảng 45 giây thì link vẫn tìm ra (`src/lib/shared-moment.ts`). Pha do máy tìm ra
    (ADR-102) và pha người ghi dùng chung cách gọi này.
  - Tên không có trong ván thì link mở ván đó. Ván không có video, hoặc giao tranh không biết ở giây nào của video, thì trang
    trận chuyển sang trang của ván và mở đúng chỗ ở đó.
- **Phòng xem có hai phần để chọn: Đội hình và Giao tranh.** Giao tranh là danh sách các pha của ván theo thứ tự, mỗi pha đọc
  như một câu: giờ, logo đội hơn, "BME thắng 2–1", dưới đó là nơi đánh và mục tiêu đã lấy. Bấm thì video chạy từ ngay trước pha đó, pha đang chiếu được
  đánh dấu. Danh sách chỉ mở khi người xem chọn, mặc định vẫn là Đội hình: thanh của ván vẫn là nơi đi tới từng mốc, như chủ dự
  án đã chốt ngày 06/12/2026. Vẫn không nói ai hạ ai.
- **Không dùng thanh để nói hơn kém hay thời gian** (chủ dự án chọn kiểu ngày 02/01/2027). Thanh hai màu của giao tranh thành câu
  chữ; đội mất ít mạng hơn thì "thắng", không hơn mạng mà vẫn được ghi là hơn thì "có lợi", không ai hơn thì "Hòa". Thẻ của
  tuyển thủ bỏ các thanh theo phút: trước hết là các món giữ tới cuối ván, mỗi món có tên, giờ mua và món nó thay, rồi thứ tự
  mua theo ba chặng (đến 8 phút, 8 đến 16 phút, sau 16 phút), món đã bán hoặc đã ghép có màu xám. Tổng chỉ số ngọc nằm sau huy
  hiệu cấp của bảng ngọc.
- **Tướng và trang bị trong đội hình là ô vuông không bo góc**, hàng món đã bán hoặc đã ghép lớn bằng ba phần tư hàng trên. Phòng
  xem và trang của ván dùng chung phần vẽ này (`seat-parts.tsx`): luôn sáu chỗ cho trang bị, nên hai bên đối xứng dù ai chưa đủ món.
- **Ô của tuyển thủ báo là bấm được**: trỏ vào ô, kể cả chỗ trống giữa các món, thì cả ô có khung vuông và góc ô hiện dấu
  phóng to; bấm chỗ nào trong ô cũng mở. Màn hình chạm không có trỏ nên khung và dấu luôn hiện.
- **Build của tuyển thủ chia sẻ bằng cùng một bảng với build của Wiki** (ADR-092; chủ dự án yêu cầu ngày 02/01/2027). Phần chung ở
  `@aov/ui/components/picture-share`: ảnh đúng như `share-cards` vẽ, đổi ngay theo lựa chọn, khổ Ngang hoặc Dọc, dải trang phục,
  Hiện trên ảnh, Kèm tên, rồi Sao chép link, Chép ảnh, Tải ảnh, các mạng. Mở từ thẻ của tuyển thủ trên điện thoại thì bảng là một trang của
  chính bảng trượt đó.
  - Lựa chọn nằm trong link (`src/lib/player-look.ts`): `skin=`, `show=` (phụ trợ, phù hiệu, bảng ngọc, thứ tự mua; `items` là chỉ
    trang bị), `names=`. Chỉ ghi những gì khác mặc định, nên link thường vẫn ngắn. Mở link ra vẫn là thẻ của người đó, lựa chọn chỉ đổi
    ảnh.
  - Ảnh Ngang 1200×630 là ảnh của link. Ảnh Dọc 1080×1350 (`tall=1`) chỉ để lưu hay chép, mặc định có đủ mọi phần, lựa chọn riêng với ảnh
    Ngang. Không nút hay nhãn nào nằm trên tranh tướng.
  - Không có ô đặt tên và ghi chú như Wiki: đây là build có thật của một người có thật, không đặt thêm lời cạnh tên họ. Ảnh cũng không ghi
    tên trang phục, vì không ai ghi lại tuyển thủ dùng trang phục nào.
- **Nút chia sẻ đặt ở đúng thứ được chia sẻ**: trên thẻ chi tiết của từng tuyển thủ và trên từng giao tranh, ở cả phòng xem lẫn
  trang của ván. Nút của phòng xem thay nút chép link cũ: bảng chia sẻ (ADR-067) cho chọn Cả trận, Ván đang xem, Giao tranh
  đang chiếu hay Từ giây này, và mở sẵn ở giây đang xem khi video đã chạy. Nút này đứng ngay cạnh video, không phải cuộn mới thấy.
- **Dòng "Cả trận còn … phút" và chuông nhắc ở chân phòng xem thành một nút Cách xem** (chủ dự án không hiểu chúng để làm gì,
  02/01/2027). Nút đứng cạnh Chia sẻ, mở một bảng nói rõ từng lựa chọn: xem phần nào của trận, mỗi cách bỏ gì và dài bao nhiêu; có
  nhắc khi rồng hay Caesar xuất hiện không. Bảng mở trên phần theo dõi, vì không gì của Stream đứng trên video.
- **Link mở ra đúng thứ đã chia sẻ**: link build mở thẻ của người đó, link giao tranh mở danh sách Giao tranh và video đứng ngay
  trước pha.
- **`share-cards` vẽ ảnh và viết thẻ mô tả cho Stream** (ADR-066), cùng tiến trình với Wiki để không tốn thêm RAM. Hai app
  chung một kho ảnh đã vẽ và chung giới hạn 12 ảnh vẽ cùng lúc (`scripts/share/card-store.mts`). Bốn loại ảnh 1200×630, mỗi
  loại một cách bày:
  - build: logo đội, tên tuyển thủ, tướng, đường; sáu món, phụ trợ, phù hiệu chính (thêm bớt được ở bảng chia sẻ); thắng hay thua đội nào, KDA khi có; tranh
    của tướng giữ trọn nửa bên phải, không chữ hay hình nào đè lên;
  - giao tranh: một câu lớn cạnh logo đội hơn ("BME thắng 2–1"), dưới là phút, ván, đội kia và mục tiêu đã lấy; mười tướng, đội
    hơn đứng trước, đội kia mờ đi;
  - ván: cùng cách bày, "BME thắng ván 3", số mạng và MVP ván;
  - trận: hai đội, tỷ số (chưa đấu thì giờ đấu kèm múi giờ), vòng, giải, đội thắng từng ván, FMVP hoặc POTM.
- **Chữ của bảng chia sẻ và của thẻ xem trước là một** (`src/lib/seo/moment-meta.ts`, `match-card.ts`), nên người gửi thấy
  trước đúng thứ người nhận sẽ thấy. Không ghi tổng vàng của build.
- **Ảnh của trận thay ảnh bìa giải làm `og:image`** của trang trận. Trận chưa biết đội nào thì giữ ảnh bìa giải.
- **`v` là mã băm của những gì được vẽ**, như ADR-087: trận có tỷ số hay ván được xuất bản lại thì địa chỉ ảnh đổi, ứng dụng
  chat lấy ảnh mới. Đúng mã thì giữ một ngày, không có mã thì năm phút, mã cũ hoặc ảnh còn thiếu hình thì không giữ.
- **Caddy `@stream_link`** chỉ đưa sang `share-cards` các yêu cầu không phải người mở trang bằng trình duyệt, và chỉ khi link có
  `game=` hoặc là trang của ván. Service dừng thì trả file tĩnh. `canonical` luôn là trang của trận; `og:url` là link đã gửi.

## Phương án khác

- **Mỗi ván một trang tĩnh**: máy tìm kiếm lập chỉ mục được, nhưng mỗi ván thêm mười build và từng giao tranh, số file tăng nhiều lần, và
  phải dựng lại mỗi lần ghi một ván.
- **Thêm một service riêng cho Stream**: tách bạch hơn nhưng thêm một tiến trình Node luôn chạy, trong khi phông chữ, cách vẽ và kho ảnh giống
  hệt.
- **Cắt đoạn video của pha đó để gửi**: hay hơn một link, nhưng video là của kênh phát giải, dự án không được phát lại.

## Hệ quả

- `share-cards` nay cần thêm `COMMUNITY_API_TARGET`, `VITE_STREAM_URL`, `STREAM_SITE_DIR` và volume `web-apps`. Thiếu biến thì
  service không khởi động.
- Ảnh trong thẻ của trang trận phụ thuộc `share-cards`; service dừng thì thẻ còn tiêu đề và mô tả, không có ảnh.
- Dữ liệu trận được giữ 30 giây, nên ván vừa xuất bản có thể chậm chừng đó.
- Thẻ viết tiếng Việt, vì Stream có một địa chỉ cho mọi ngôn ngữ. Ảnh có bản tiếng Anh, bảng chia sẻ dùng bản theo ngôn ngữ của
  người xem.
- Trên máy lập trình, chạy `pnpm share-cards` trong `frontend/apps/aov-wiki` để bảng chia sẻ của hai app có ảnh. Không chạy thì bảng
  chỉ có chữ.

## Kiểm chứng

- `apps/aov-stream/tests`: `watch-routes`, `shared-moment`, `moment-meta`, `match-card`, `stream-links` (trang và ảnh qua HTTP, ván
  lạ, API hỏng, địa chỉ không phải của mình), `watch-place` (pha đang chiếu, phòng xem có mở được link hay không). `aov-wiki/tests/share-server.test.ts`:
  kho ảnh chung, phần của Stream.
- `player-look`: link đọc lại đúng lựa chọn đã ghi, lựa chọn lạ bị bỏ qua, trang phục của tướng khác không được dùng.
- Ảnh build của Wiki trước và sau khi tách phần vẽ tranh tướng, rồi phần vẽ các hàng (`scripts/share/rows.mts`), giống nhau từng byte ở
  48 tổ hợp mỗi lần. Bảng chia sẻ của Wiki sau khi tách đã mở lại ở 1440px và 390px.
- Thử trên dữ liệu thật của chung kết AOG Mùa Đông 2026 (FPL 4–2 BME). Caddyfile thử bằng Caddy 2.10.2: trình duyệt nhận file
  tĩnh, ứng dụng đọc link nhận thẻ riêng, service dừng thì mọi link vẫn mở được.
- Chưa thử với Messenger, Zalo, Discord thật: trang đang không có máy chủ công khai.
