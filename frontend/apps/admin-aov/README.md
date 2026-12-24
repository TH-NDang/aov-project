# Admin AOV

## Trang và menu

Menu có mười hai trang (`src/app/nav.ts`). Việc cùng loại nằm chung một trang và là các thẻ dưới tên trang:

| Trang            | Thẻ                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------- |
| Hôm nay          | Việc đang chờ của mọi trang, làm tại chỗ                                              |
| Patch            | Không có; bài cập nhật và nguồn theo dõi (`/patch-watch`) mở từ menu ba chấm          |
| Tướng            | Danh sách, Trang phục, Build đề cử, Meta tướng                                        |
| Kho trang bị     | Trang bị, Phù hiệu, Bảng ngọc, Phụ trợ                                                |
| Chế độ chơi      | Không có                                                                              |
| Video            | Chờ duyệt, Đang hiện                                                                  |
| Ảnh và tệp       | Ảnh, Tệp nguồn                                                                        |
| Ngôn ngữ         | Dịch, Thuật ngữ                                                                       |
| Giải đấu         | Không có; Thể thức và Thùng rác mở từ menu ba chấm                                    |
| Đội và tuyển thủ | Đội, Người, Đơn vị                                                                    |
| Cộng đồng        | Chờ trả lời, Bài viết, Chat trực tiếp                                                 |
| Hệ thống         | Không có                                                                              |

- Mỗi thẻ giữ địa chỉ nó vốn có, nên link và dấu trang cũ mở đúng chỗ. Hai trang đã bỏ thì chuyển hướng: `/link-review`
  về hàng Nối tên của Hôm nay, `/streams` về Hôm nay.
- `PageHeader` tự lấy tên trang và hàng thẻ theo địa chỉ, nên trang con không truyền `title`. Trang mở từ một thẻ (hồ sơ
  tướng, một giải) không có hàng thẻ và tự đặt tiêu đề, kèm `back` khi cần lối về.
- Thêm một phần vào trang: khai báo thẻ trong `NAV_GROUPS` và đường dẫn trong `router.tsx`. Menu, hàng thẻ và tìm kiếm
  (Ctrl K) đều đọc từ đó.

## Trang Tướng

`/hero` có danh sách tướng bên trái, tướng đang mở bên phải (`/hero/:heroId`). Trang đủ rộng (từ 960px) thì hiện cả hai và tự mở tướng đầu danh sách; hẹp hơn thì hai bên thay nhau, nút lùi về danh sách.

- **Danh sách** (`components/library/hero-list.tsx`): Tất cả, Patch này (tướng patch đang chạy có đổi), Thử nghiệm (tướng mà bản trên máy chủ thử nghiệm đổi hoặc thêm, xếp theo loại thay đổi), Đang sửa (có bản nháp, hoặc có phần chưa gửi trên thiết bị này). Lọc theo vai trò, đường, còn cảnh báo chưa đối chiếu. Bộ lọc nằm trên địa chỉ và giữ nguyên khi đổi tướng; đổi tướng vẫn ở phần đang xem. `↑` `↓` trong danh sách mở tướng kế bên.
- **Bản thử nghiệm.** Tướng có thay đổi ở patch sau có một dải dưới tên: loại thay đổi, tóm tắt, đường tới patch đó. Có phiên bản riêng cho patch sau thì dải này chuyển qua lại giữa hai bản; mặc định mở bản nháp, không có thì bản đang chơi.
- **Sửa ngay, không cần tạo bản nháp trước.** Bấm vào tên, danh hiệu, vai trò, mẹo chơi hay ô đánh giá là mở đúng ô đó; bút của từng phần mở cả phần. Chữ đang sửa giữ trên thiết bị (xem [docs/ADMIN-STATE-AND-DRAFTS.md](../../docs/ADMIN-STATE-AND-DRAFTS.md)); đổi tướng hay tải lại trang không mất.
- **Một thanh ở cuối trang** cho cả tướng: số phần chưa lưu (bấm để xem thay đổi), Bỏ (hoàn tác được), lý do, ghi chú, Lưu nháp, Xuất bản (`Ctrl Enter`). Lúc gửi mới tạo bản nháp trên máy chủ, rồi lưu từng phần đã đổi (`api/send-hero-draft.ts`). Còn thiếu gì thì nút Xuất bản kể ra và mở đúng phần để sửa.
- Riêng đặc điểm và mẹo (ADR-029) ghi thẳng vào bản nháp nên bút ở đó tạo bản nháp nếu chưa có.
- Tướng nhiều dạng: danh sách chỉ có các dạng, phần chung nằm ở đầu trang của từng dạng.

`/hero/publish-readiness` cho biết với mọi tướng: đã xuất bản chưa, có bản nháp không và bản nháp còn thiếu gì. Lọc theo chưa xuất bản, sẵn sàng xuất bản hoặc còn thiếu. Bấm một mục còn thiếu để mở tướng đúng phần cần sửa; đợi patch thì mở patch đó. Trang dùng chung điều kiện với nút Xuất bản (`publish-rules.ts`) và không xuất bản hàng loạt; máy chủ vẫn kiểm tra lại khi xuất bản.

**Bản dịch** mở từ menu ngôn ngữ của tướng (`view=translations`), đối chiếu nguồn và đích cho hồ sơ, kỹ năng, trang phục. Chỉ đổi chữ của ngôn ngữ đích, giữ nguyên ngôn ngữ khác, ảnh và gameplay; lưu qua cùng thanh cuối trang, lý do mặc định là Bản dịch. Đây là dịch nội dung, không phải dịch giao diện.

Fixture kiểm tra trực quan: `/tests/fixtures/hero-workspace.html` khi Vite dev đang chạy. Trang chỉ dùng dữ liệu tổng hợp và chặn toàn bộ fetch; không gọi hay sửa API thật, không nằm trong entry build production. Kiểm thử: `pnpm --filter @aov/admin-aov test` chạy mọi tệp trong `tests/`. Chạy riêng một tệp với cùng cờ:
`pnpm --filter @aov/admin-aov exec tsx --tsconfig tests/tsconfig.json --import ./tests/fixtures/css-loader.mjs --test tests/<tệp>`.

## Trang Trang phục

`/skins` (`src/features/skins`) là một bảng cho mọi trang phục đã xuất bản, gom theo tướng: ngày ra mắt ở Việt Nam, bậc và tên tiếng Anh, điền ngay trong ô. Bảng đọc `GET /admin/skins`, các ngày đã ghi và danh sách tướng, mỗi thứ một lần. Ngày của chính tướng nằm ở dòng tên tướng; tướng nhiều dạng thì mỗi dạng một dòng.

- **Lọc theo phần còn thiếu** (`show`): Chưa có ngày, Chờ duyệt ngày, Chưa có tên Anh, Chưa có bậc, Tất cả. Tên tiếng Anh giữ nguyên chữ Việt vẫn tính là thiếu. Trên điện thoại mỗi bộ lọc chỉ hiện ô nó nói tới.
- **Ngày gõ như nói**: `8/4/2026`, `4/2026` hoặc `2026`, độ chính xác suy ra từ đó; bỏ dấu gạch cũng được (`08042026`). Có link nguồn thì ngày coi như đã đối chiếu, không có thì chờ duyệt. Bấm một ngày đã ghi để mở form đủ (nhiều nguồn, ghi chú, xóa).
- **Duyệt** từng ngày hoặc cả tướng một lượt, có Hoàn tác. Hàng Ngày ra mắt của Hôm nay là cùng dữ liệu, xem từng ngày cạnh nguồn của nó.
- `Enter` xuống ô kế trong cùng cột. **Lưu một lần cho mọi ô đã gõ** (`Ctrl Enter`): ngày ghi thẳng, không cần bản nháp; tên và bậc của một tướng vào chung một phiên bản và xuất bản luôn. Tướng có người đang sửa dở thì chữ vào bản nháp đó và chờ đăng cùng (`publishing/api/write-hero.ts`, dùng chung với trang Dịch).
- Link cũ `/release-dates` mở bộ lọc Chờ duyệt ngày.

## Trang Build đề cử

`/builds` (`src/features/builds`, ADR-026) là một lần chụp build game đề cử: danh sách tướng bên trái, mọi bộ của tướng đang mở bên phải. Có nhiều lần chụp thì chọn ở đầu trang; giờ chụp, nguồn và ghi chú nằm ở "Về lần chụp này" trong menu ⋯.

- **Bấm món nào đổi món đó**, lưu ngay, có Hoàn tác. Danh sách trang bị xếp theo nhóm của cửa hàng, bỏ món không còn vừa (luật chung ở [docs/LUAT-BUILD.md](../../docs/LUAT-BUILD.md)); chọn món đang ở ô khác thì hai ô đổi chỗ. Phù hiệu và bảng ngọc mở tấm riêng, đóng tấm là lưu.
- **Bộ giống hệt nhau gộp một** ("Bộ 1, 3") như trên Wiki, đổi một lần cho cả nhóm. Bộ chờ duyệt đứng riêng.
- **Duyệt** xong một bộ thì con trỏ sang bộ chờ duyệt kế tiếp, hết bộ của tướng thì mở tướng kế tiếp. Bộ còn thiếu ô nói rõ thiếu gì và chưa duyệt được. `?show=review` chỉ hiện tướng còn bộ chờ duyệt, và mở lần chụp có bộ chờ; Hôm nay dẫn tới đây.
- **Đưa lên Wiki** hiện khi mọi bộ đã duyệt. Lần chụp đang trên Wiki mà có bộ phải duyệt lại thì cả lần chụp rời Wiki, nên trang hỏi trước.
- **Ảnh gốc** mở cạnh bộ, đã cắt sẵn phần build. Lần chụp chỉ ghi ảnh bằng SHA-256; ảnh chưa có trong Tệp nguồn thì "Thêm ảnh gốc" (menu ⋯ của trang hoặc của bộ) nhận cả thư mục một lượt và tự tìm bộ theo nội dung ảnh. Chọn hoặc thả đúng một ảnh lạ vào một bộ thì ảnh đó thay ảnh của bộ.

## Trang Meta tướng

`/ranking` (`src/features/ranking`, ADR-025, ADR-068) là số liệu Bảng Phân Bậc Tướng của game trong một bảng: mỗi tướng một dòng, đủ ba tỷ lệ và năm chỉ số. Đầu trang chọn ngày cập nhật và máy chủ (khi có từ hai); xếp theo tier, tier tính bằng công thức chung (ADR-069).

- **Gõ thẳng vào ô** để sửa một số, `Enter` xuống tướng kế trong cùng cột. Số đã gõ giữ ở trang tới khi lưu; **lưu một lần cho mọi số** (`Ctrl Enter`). Số nào lưu hỏng thì còn nguyên chữ đã gõ. Có ảnh gốc thì phần ảnh chứa số đang gõ hiện ở chân trang, bấm để xem cả ảnh.
- **Số chưa có hoặc chưa chắc** được gọi tên ở một dải trên bảng; "Nhập tay" lọc còn các tướng đó và đặt con trỏ vào ô đầu tiên. Không nhập thì Wiki để trống số đó, không cần thao tác riêng.
- **Đưa lên Wiki** nói rõ bao nhiêu số của ai để trống. Xóa trắng một số của bản đang trên Wiki thì Wiki để trống số đó, các số khác vẫn hiện: lưu xong trang tự xác nhận lại bản chụp với số giá trị để trống mới.
- **Số liệu | Thay đổi** so với lần chụp trước của cùng máy chủ; tướng mới và tướng không còn trên bảng được ghi rõ.
- Nhập bộ đã đọc, về số liệu này (nguồn, giờ chụp, ghi chú) và xóa nằm trong menu ⋯. Hôm nay dẫn tới bản chưa lên Wiki.
- Địa chỉ giữ `snapshot`, `role`, `sort`, `order`, `q`, `view=change`, `compare`, `show=open`. Dưới 760px mỗi tướng là một dòng ngắn, chạm để mở đủ tám số trong tấm trượt.

## Trang Chế độ chơi

`/game-modes/:modeId?` (`src/features/game-modes`, ADR-023) có danh sách chế độ bên trái và chế độ đang mở bên phải; chỗ hẹp thì lần lượt danh sách rồi trang của chế độ.

- **Danh sách** xếp đúng thứ tự người đọc thấy, theo nhóm. Kéo một dòng (hoặc phím cách và mũi tên) để đổi thứ tự: Wiki đổi ngay, không qua bản nháp, có Hoàn tác. Cần quyền `gamemode:publish`. Lọc nhanh các chế độ thiếu ảnh và đang có bản nháp.
- **Trang chế độ** đọc như trên Wiki, bấm vào chữ nào thì sửa chữ đó; luật chơi sửa, chuyển nhóm và đổi tên nhóm tại chỗ. Phần chưa có gì là một nút ở cuối trang. Sửa bản đã xuất bản thì tự mở bản nháp khi lưu; bỏ, lưu nháp, ghi chú và xuất bản nằm trên thanh dưới trang (`useRevisionDraft`, `RevisionBar`). Dòng thêm mà không điền thì không gửi.
- Phiên bản cũ mở từ menu ⋯, chỉ để đọc. Chế độ đang mở hay đóng chỉ ghi trong Admin, Wiki không hiện.
- **Cẩm nang Cờ Liên Quân** (`/game-modes/:modeId/auto-chess`) và **Bản đồ chiến trường** (`/game-modes/:modeId/map`) là trang riêng, mỗi phần một tab (`?part=`), dùng chung khung `RevisionPage`: lưu và xuất bản cả trang một lần, phần còn thiếu bấm vào là tới đúng mục, xem và sửa bằng JSON trong menu ⋯. Đội hình người đọc chia sẻ ẩn được ở tab Cộng đồng, phải ghi lý do.

## Trang Patch

`/game-configuration` (`src/features/patch`) làm trọn một patch trên một trang. Ô chọn patch ở đầu trang liệt kê mọi patch theo mùa, có tìm, Tạo patch và Tạo mùa. Các thẻ Tướng, Trang bị, Phù hiệu, Ngọc, Phụ trợ, Khác luôn hiện kèm số mục. Nút Nguồn giữ link ghi chú chung của patch. Lịch phát hành, video, máy chủ thử nghiệm, kiểm tra dữ liệu, đổi tên và thị trường nằm trong menu ba chấm.

- **Tướng.** Danh sách bên trái gom theo đánh giá đã lưu, ở giữa là một form duy nhất (đánh giá, tóm tắt, các dòng, lý do của nhà phát triển), bên phải là thẻ đúng như Wiki sẽ hiện. Một nút lưu hết rồi mở tướng kế tiếp; `Ctrl Enter` làm y vậy cả khi đang gõ, `↑` `↓` chuyển tướng khi không nhập liệu.
- **Bản đang viết** giữ ở trang (`use-hero-drafts.ts`), nên đổi tướng, đổi thẻ hay đổi patch không mất chữ. Lưu chạy phía sau, lần lượt từng tướng và chỉ gửi phần đã đổi; lưu hỏng thì tướng có chấm đỏ, chữ còn nguyên. Rời trang khi chưa lưu sẽ hỏi lại.
- **Nhãn của một dòng** tự lấy theo số liệu khi chưa chọn; chọn ngược số liệu thì có nhắc dưới dòng.
- **Địa chỉ.** `season`, `patch`, `domain`, `hero` chỉ đúng chỗ đang mở (`hero` có thể là tướng patch chưa có, như link từ trang tướng); `tab=markets` mở bảng thị trường; `open` là tướng đang mở trên điện thoại.
- Trên điện thoại danh sách và tướng thay nhau chiếm màn hình; nút lùi của máy trở về danh sách.

## Trang Ngôn ngữ

**Dịch** (`/translations`, `src/features/translations`) là bảng những chữ đã xuất bản mà một ngôn ngữ còn thiếu, đếm bằng `GET /admin/translation-coverage`. Bên trái chọn ngôn ngữ và phần (trang phục, kỹ năng, trang bị…); mỗi dòng có tiếng Việt và ô gõ bản dịch ngay cạnh, `Enter` sang ô kế tiếp.

- **Lưu một lần cho mọi thứ đã gõ** (`Ctrl Enter`). Chữ của cùng một tướng vào chung một bản, không phải mỗi tên một bản (`save-texts.ts`). Mục không có bản nháp thì bản dịch được xuất bản luôn; mục có người đang sửa dở thì chữ vào bản nháp đó và chờ đăng cùng, vì các thay đổi khác trong bản nháp không thuộc trang này. Một mục lỗi không chặn các mục khác, chữ của nó còn nguyên.
- Kỹ năng cần đủ tên và mô tả; hồ sơ tướng chờ mọi kỹ năng của tướng có bản dịch. Chữ chưa đủ thì thanh cuối trang kể số lượng và giữ lại.
- Giữ nguyên tiếng Việt không tính là đã dịch. Tên viết giống nhau ở mọi ngôn ngữ (Airi, Nakroth) chép được bằng một nút.
- Hiệu ứng (`effects`) gắn với số liệu nên dịch ở trang của mục.

**Thuật ngữ** (`/terminology`, `src/features/terminology`) có danh sách bên trái, mục đang mở bên phải, sửa tại chỗ như Kho trang bị. Danh sách có thuật ngữ và các tướng, trang bị đã chỉnh cách gọi; ô tìm kiếm tìm được mọi tướng, trang bị, phù hiệu, ngọc, phụ trợ để thêm tên gọi khác hoặc cách hiển thị riêng.

- Tất cả nằm trong một tài liệu có phiên bản. Mỗi mục lưu riêng vào bản mới nhất đang có; người khác vừa lưu trước thì trang tải bản mới, giữ chữ đang gõ và chờ đăng lại (`use-glossary.ts`).
- Menu ba chấm: Tạo thuật ngữ, Thử hiển thị (`tab=preview`), Thiết lập nhận diện (`tab=settings`). `entry=term:<id>` hoặc `term=<id>` mở đúng mục, `locale` mở ô của ngôn ngữ đó.

## Trang Video

`src/features/videos` và `src/features/channel-videos`. Bên trái là tường ảnh, bên phải là video đang mở, xem ngay tại chỗ. Hai thẻ dùng chung khung hàng đợi với Hôm nay (`src/components/work-queue`): mũi tên để chọn, `Enter` làm bước chính, `X` làm bước còn lại, `Space` chọn nhiều, `Ctrl Z` hoàn tác.

- **Chờ duyệt** (`/videos`): video tìm được cho Wiki, Đăng hoặc Bỏ. Hàng Video của Hôm nay là chính màn này.
- **Đang hiện** (`/videos/live`): thứ người xem thấy, mỗi lần một nguồn: Của Wiki, Kênh chính thức (`source=channels`), Chưa gắn tướng (thêm `untagged=1`). Trạng thái, dạng, loại, kênh và tướng nằm trong nút lọc và trên địa chỉ. Đổi loại hay gắn tướng lưu ngay và video ở yên tại chỗ.
- **Chưa gắn tướng** gợi ý tướng theo tên trang phục có trong tiêu đề (`skin-heroes.ts`): tên nhiều tướng cùng có và tên một chữ thì không gợi ý. `Enter` gắn, `X` đánh dấu video không nói về tướng nào; cả hai đều rời danh sách. Chọn nhiều rồi "Gắn theo gợi ý" để làm một lượt.
- **Kênh** mở bảng các kênh đang đọc: bật tắt, lấy video mới, đọc lại tiêu đề, thêm kênh.
- Link cũ `/channel-videos` và `/videos?status=…` tự chuyển, giữ bộ lọc.

## Trang Đội và tuyển thủ

`/teams` (Đội), `/players` (Người: tuyển thủ và mọi vai trò khác) và `/organizations` (Đơn vị: tổ chức và hệ thống giải)
dùng chung `ProfilesPage` trong `src/features/community/profiles/`: danh sách bên trái, hồ sơ bên phải.

- `?open=<id trang>` mở một hồ sơ. `?record=<id thi đấu>` mở theo bản ghi đội hoặc tuyển thủ rồi tự đổi sang `open`; bản
  ghi chưa có trang thì có nút tạo. `/pages/:id` chỉ biết mã trang nên đọc loại hồ sơ rồi chuyển tới danh sách của nó,
  giữ `tab=roster|tournaments` và lối về giải đã mở nó.
- Ô "Đủ và thiếu" (`show=logo|links|career`) lọc hồ sơ còn thiếu logo, mạng xã hội hoặc trạng thái thi đấu. Đầu hồ sơ
  cũng ghi còn thiếu gì, bấm vào là tới đúng chỗ để điền.
- Đội và tuyển thủ được lưu ở hai nơi: trang công khai và bản ghi mà các giải đọc. Tên, tên viết tắt, quốc gia và logo chỉ
  hiện một lần và một lần lưu ghi cả hai (`model/profile-draft-model.ts`).
- Bấm vào chữ để sửa. Thanh cuối hồ sơ hiện khi có thay đổi: "Xuất bản" lưu rồi đưa lên Stream, "Lưu nháp" chỉ lưu. Thứ
  chỉ bản ghi có, như vị trí hay tên khác, chỉ cần "Lưu". `Ctrl Enter` bấm nút chính.
- Đội chưa có đội hình riêng thì hiện đội hình ở giải gần nhất, "Dùng làm đội hình" chép lại để sửa tiếp.
- Địa chỉ cũ `/coaches`, `/broadcast`, `/creators` chuyển về `/players?role=…`, `/circuits` về `/organizations?kind=CIRCUIT`.

## Trang Giải đấu

`/tournaments` (`src/features/tournaments/hub/`) là một trang, không có tab. Spec đầy đủ ở
[04-QUAN-LY-THI-DAU-VA-PAGE.md](../../../backend/docs/04-QUAN-LY-THI-DAU-VA-PAGE.md), mục "Trang danh sách giải".

- **Đầu trang là giải đang diễn ra** (`active-events.tsx`): "Ghi ván tiếp theo" mở thẳng ván đầu tiên còn thiếu. Dưới đó là
  giải có trạng thái sai lịch, đổi bằng một lần bấm và có Hoàn tác, rồi giải sắp diễn ra.
- **Một bảng cho mọi mùa giải** (`season-matrix.tsx`): hàng là hệ thống giải, cột là năm, ô là phần trăm đã ghi. Trỏ vào một
  mùa thì hiện các phần còn thiếu, bấm thì mở giải; điện thoại chạm để xem rồi "Mở giải".
- Trang đọc mọi giải chính một lần (`use-tournament-hub.ts`), nên ô tìm và ô "Đang xem" lọc ngay trên máy
  (`model/tournament-search.ts`, `model/tournament-work.ts`). Có tìm hoặc chọn một loại việc thì bảng đổi thành danh sách
  chọn được nhiều giải (`tournament-results.tsx`).

`/tournaments/:id` (`src/features/competition/`) có bốn tab Trận đấu, Ghi ván, Đội, Thiết lập.

- **Dòng "Việc đang chờ"** trên mọi tab (`workspace/waiting-strip.tsx`) và mục "Cần làm" trong tấm Xuất bản đọc chung
  `useWaitingWork`: mỗi việc có một câu và một nút làm ngay hoặc đưa tới đúng chỗ. Thêm một loại việc thì khai báo ở
  `workspaceChecks` hoặc `data-checks.ts`.
- **Lịch đấu và danh sách đội** có một hàng nút (`schedule/schedule-toolbar.tsx`, `ListBar`): giai đoạn, lọc, rồi các bảng
  nhập. Khung dưới 78rem thì nút còn biểu tượng.
- **Nhập tỷ số không cần tạo trận trước**: cặp đủ hai đội có sẵn trong bảng nhập, lúc lưu mới tạo trận
  (`Workspace.openMatches`).

## Trang Cộng đồng

`/community` (`src/features/community/`) có ba phần, cùng khung danh sách bên trái và mục đang mở bên phải
(`QueuePanes`). Cách xử lý từng loại nằm ở
[04-QUAN-LY-THI-DAU-VA-PAGE.md](../../../backend/docs/04-QUAN-LY-THI-DAU-VA-PAGE.md), mục "Cộng đồng trong Admin".

- **Chờ trả lời** (`inbox/`): yêu cầu nhận page, báo cáo và góp ý chung một danh sách, lọc bằng `?kind=`. `use-inbox.ts` đọc
  những loại người đọc có quyền (duyệt nội dung cho hai loại đầu, `media:write` cho góp ý) và cũng là số việc ở Hôm nay.
  Lý do có sẵn khai báo ở `answers.ts`; thêm một lý do là thêm một dòng ở đó.
- **Góp ý** là chữ mà Wiki ghép lại (`feedback-dialog.tsx` của aov-wiki); `feedback-text.ts` đọc ngược thành mục và từng
  chỗ sửa. Đổi cách Wiki ghép chữ thì đổi cả tệp này.
- **Bài viết** (`posts/`): mở ở Chưa gắn, tên có trong bài được chọn sẵn. `Enter` gắn, `X` không gắn, `Ctrl Z` hoàn tác; ở
  Tất cả và Đã ẩn thì thêm hay bỏ một thẻ là lưu ngay.
- **Chat trực tiếp** (`chat/`): phòng đang mở và phòng có tin trong 12 giờ qua, ẩn tin và khóa chat ngay trên dòng.
- Địa chỉ cũ `/page-requests`, `/posts`, `/live-chats`, `/media-contact-requests` chuyển về đây.

## Trang Hệ thống

`/system` (`src/features/system/`) là một trang, không có thẻ: danh sách bên trái có Dung lượng ở đầu rồi tới người dùng,
mục đang mở ở bên phải. Khung hẹp thì danh sách và mục đang mở thay phiên nhau.

- **Dung lượng** (`/system/storage`): còn trong mức miễn phí không, tháng này tốn bao nhiêu, thứ gì chiếm nhiều nhất. Mọi
  con số tính từ `GET /admin/storage/summary` ở `storage-figures.ts` (ADR-030 mục 9). Mở trang từ khung rộng thì phần này tự
  mở.
- **Tệp không còn dùng** mở ngay trên trang: xóa từng tệp hoặc xóa một lượt sau một lần xác nhận. Tệp nào không xóa được
  thì ở lại kèm lý do.
- **Người dùng** (`/system/users/:id`): tên, ảnh, giới thiệu sửa tại chỗ và lưu bằng `Ctrl Enter`. Danh sách cần quyền
  `wiki-service:user:read`, sửa cần `user:write`; thiếu quyền sửa thì chỉ đọc. Ô tìm chỉ hiện khi có hơn 10 người.
- `useProfileDraft` (`src/features/users/`) giữ chữ đang nhập cho cả trang này và trang Tài khoản.
- Địa chỉ cũ `/users`, `/users/:id`, `/storage/usage` chuyển về đây. `/storage` vẫn là trang dữ liệu JSON.

## Đóng thông báo import

Nút × trên tác vụ import đã kết thúc lưu ở backend theo tài khoản và ID tác vụ; cùng tài khoản trên trình duyệt khác nhận trạng thái qua polling khi tab hoạt động hoặc khi mở/focus lại. Lịch sử import vẫn giữ nguyên. Khi lỗi mạng, thông báo còn hiển thị để bấm × thử lại; trạng thái được tải lại nếu backend đã lưu nhưng phản hồi bị mất. Dấu đóng server từ bản localStorage cũ không tự đồng bộ: bấm × lại một lần sau khi nâng cấp. Tác vụ mới và tác vụ đang chạy vẫn hiển thị.

Cần chạy lại wiki-service với cấu hình local hiện có để Flyway áp dụng V016 (không reset database), rồi dùng frontend mới. Không đổi cấu hình secret hay khởi động lại các dịch vụ Docker đang chạy chỉ vì thay đổi này.

## Đăng nhập hiện tại

Form tên người dùng/email và mật khẩu nằm trong modal của admin. Backend chuyển thông tin
đến Keycloak bằng confidential client riêng; frontend không giữ client secret hoặc refresh token.
Google mở cửa sổ riêng, backend xử lý Authorization Code + PKCE rồi đặt cùng loại cookie phiên.
Giao diện không tự chuyển sang trang Keycloak khi mở admin.

Access token chỉ giữ trong bộ nhớ; refresh token nằm trong cookie HttpOnly. POST auth yêu cầu
Origin đúng và header chống CSRF. Quyền/tên người dùng lấy từ API `/api/wiki/v1/admin/me`.
Đăng xuất thu hồi refresh token và xóa cache truy vấn; không xóa dữ liệu mẫu người dùng đã sửa.
Google chỉ bật khi backend báo đã cấu hình. Không tự cấp quyền admin cho tài khoản Google mới.

## Cấu hình Keycloak cho realm đã tồn tại

File realm không tự cập nhật vào dữ liệu Docker đã tạo trước đó. Không xóa volume để áp dụng.
Trong Keycloak Admin Console, chọn realm `wikiaov`:

1. Tạo OpenID Connect client `admin-aov-backend`.
2. Bật **Client authentication**, **Standard flow**, **Direct access grants**.
   Tắt Implicit flow và Service accounts. Client frontend `admin-aov` cũ không cần đổi.
3. Valid redirect URI: `http://localhost:5175/api/wiki/v1/auth/google/callback`.
   Không cần thêm Web Origins vì backend thực hiện trao đổi token.
4. Trong Advanced, đặt PKCE code challenge method **S256**, access token lifespan **5 phút**.
5. Thêm audience mapper cho access token với Included Client Audience = `wiki-service`.
   Giữ client scope `roles` để token có `resource_access.wiki-service.roles`.
6. Lấy secret ở tab Credentials và đặt vào biến môi trường `ADMIN_AUTH_CLIENT_SECRET` của backend.
   Không đưa secret vào frontend, Git hoặc nội dung chat.
7. Bật brute-force protection của realm. Trong Tokens bật Revoke Refresh Token, Max Reuse = 0.

Tài khoản local có sẵn trong realm vẫn dùng được nếu có capability `catalog:read`.
Direct Grant không hỗ trợ required actions/MFA nhiều bước. Xử lý các tài khoản có yêu cầu này
trong Keycloak; không bỏ yêu cầu xác minh để làm cho form hoạt động. Xem ADR-007.

## Google

Trong realm `wikiaov`, tạo Identity Provider **Google**, alias `google`, bật Enabled và hiển thị
trên trang đăng nhập. Tạo OAuth client dạng Web application trong Google Cloud:

- Authorized redirect URI local: `http://localhost:8081/realms/wikiaov/broker/google/endpoint`.
- Điền Google Client ID và Client Secret vào Identity Provider của Keycloak, không điền ở frontend.
- Nếu ứng dụng Google đang ở chế độ testing, thêm tài khoản thử vào danh sách test users.
- Giữ bước xác nhận liên kết tài khoản; không tự liên kết tài khoản chỉ dựa vào email chưa xác minh.
- Gán quyền quản trị phù hợp cho tài khoản Google tại Keycloak trước khi dùng admin.

Sau khi cấu hình xong, đặt `GOOGLE_LOGIN_ENABLED=true` ở backend và khởi động lại backend.
Nếu chưa có Google OAuth credentials thì đăng nhập tài khoản vẫn dùng được; nút Google bị vô hiệu hóa.

## Chạy local

Bạn tự chạy các lệnh sau (agent không tự khởi động dịch vụ):

Trong `backend/wiki-service`, sau khi đã có client/secret:

```powershell
$env:ADMIN_AUTH_CLIENT_SECRET = "SECRET_TU_KEYCLOAK"
docker compose --profile identity up -d
./mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"
```

Với realm hoàn toàn mới, compose truyền biến secret này vào file import. Với realm đã tồn tại,
phải thực hiện các bước cấu hình client trên; import không ghi đè realm.

Trong `frontend`:

```powershell
pnpm --filter @aov/admin-aov dev
```

Mở `http://localhost:5175`. Vite proxy `/api/wiki` về `http://localhost:8080`.
Đặt biến môi trường shell `WIKI_API_TARGET` nếu cần đổi backend target.

Production dùng HTTPS, cookie Secure mặc định bật; đặt `ADMIN_ORIGIN` bằng origin chính xác
(không có dấu / cuối), `ADMIN_BASE_PATH=/admin/` nếu phục vụ app dưới /admin/.
Build Vite với base tương ứng và reverse proxy phục vụ cả các file HTML/JS trong public/auth.
Keycloak redirect URI phải khớp origin production + `/api/wiki/v1/auth/google/callback`.
Không triển khai Vite dev/preview ra public. State Google hiện lưu trong bộ nhớ một backend;
muốn nhiều replica cần cấu hình/thiết kế bổ sung theo ADR-007.

## Phạm vi dữ liệu

Auth và mọi trang dữ liệu nối backend thật qua `backendRequest` (Bearer token). JSON storage (`/storage`) vẫn là
công cụ phát triển cục bộ, không phải API production có phân quyền.

## Ảnh gốc của patch

Nút **Ảnh gốc** ở đầu trang tướng mở khung xem ảnh chụp gốc nằm cạnh dữ liệu đã nhập, tự theo mục đang xem.
Ảnh và danh mục ảnh nằm trong bucket riêng tư `aov-source-private` (ADR-030), ở bộ tệp nguồn loại **Ảnh tướng theo patch**.
Admin đọc `capture-manifest.json` của bộ qua link ký sẵn, rồi xin link cho các ảnh đang mở theo SHA-256. Bytes đi thẳng từ R2
tới trình duyệt, nên bản build triển khai dùng được như Vite dev. Tài khoản không có `catalog:read` không thấy nút.

- Manifest được dựng trên máy có tệp rà soát, từ `resources/extracted/<mùa>/<patch>/`; ảnh lấy từ ZIP lồng trong
  `resources/raw/`. Đẩy ảnh lên trước (`pnpm sources:sync push`, ảnh trong ZIP thành `raw/<ZIP>/<ZIP con>/<tệp>`), rồi chạy
  trong `apps/admin-aov`:

  ```powershell
  pnpm sources:sync publish-captures ../../../resources/extracted/2026-s4/2026-10-30 --collection hero-capture-2026-10-30 --apply
  ```

  Lệnh từ chối khi còn ảnh chưa có trong bộ, hoặc có nhưng khác bytes. Sửa bản rà soát thì chạy lại: manifest chỉ được thay
  khi nội dung đổi. Bỏ `--apply` để xem trước mà không ghi gì.

- Lượt chụp bổ sung cho cùng patch được ghi vào `supplements` của `source-manifest.json` (tên ZIP trong `resources/raw/`,
  SHA-256 và danh sách ZIP con). Ảnh của ZIP con có tên trong danh sách đó nằm dưới thư mục của ZIP bổ sung; hai lượt không
  được trùng tên ZIP con.
- Lượt bổ sung ghi `screen: "IN_MATCH"` là ảnh chụp trong trận (ví dụ bảng Chiêu thức của dạng sóc nhỏ của Aya, chỉ có
  trong trận). Ảnh này có ghi chú riêng, không vẽ vùng bấm hay tự phóng to theo bố cục trang tướng dù cùng tỉ lệ 20:9, và
  giữ đúng định dạng JPEG hoặc PNG đã lưu.
- Một ảnh có thể là nguồn đã rà của nhiều kỹ năng (bảng Chiêu thức trong trận liệt kê mọi kỹ năng): khi nhiều kỹ năng trong
  `manual/import-rows.json` cùng nêu ảnh đó, ảnh nằm ở kỹ năng đầu tiên và các kỹ năng sau trong `alsoSkillKeys`, và hiện ở
  nhóm của từng kỹ năng.
- Mỗi ảnh nối theo bản rà soát (`manual/import-rows.json`, `manual-attribute-sources.json`, `manual/source-gaps.json`),
  chỉ ảnh tổng quan nối theo tên tệp. Ảnh bị loại hoặc chưa rõ mục không bao giờ gắn vào kỹ năng trùng tên.
- `capture-manifest.json` gồm: tỉ lệ nối và danh sách ảnh chưa nối (`coverage`); cho từng tướng, ảnh của từng mục
  (`sources`): ảnh tổng quan, ảnh thuộc tính kèm số đã đọc được (`manual/observed-attributes.json`, giá trị `null` hoặc thiếu
  là không nhìn thấy), từng kỹ năng với ảnh đã rà soát, ảnh mang tên kỹ năng nhưng bị loại, mô tả bị cắt, có thấy bảng cấp
  hay không và lời dặn chụp lại (`recapture-requests.review.json`); và ảnh của từng tướng kèm SHA-256 và đường dẫn trong bộ
  (`heroes`).
- Link ảnh sống 10 phút; khung ảnh xin lại khi link cũ hết hạn. Manifest chỉ tải lại khi SHA-256 của nó đổi.

### Vùng trên ảnh và điều hướng (09/11/2026)

Ảnh chụp màn hình thông tin tướng trong game giữ một bố cục cố định trên ảnh tỉ lệ 20:9. Các vùng đo trên ảnh 2400 × 1080
của patch 2026-10-30 nằm trong `captureRegions` và `captureFocusBox` (`src/features/publishing/model/captures/patch-capture-model.ts`),
tính theo tỉ lệ của ảnh. Ảnh có tỉ lệ khác, ảnh cửa hàng và ảnh chưa nối mục không được đoán vùng.

- **Phóng sẵn vào phần cần đọc:** ảnh tổng quan mở ở cột chi tiết bên trái (sở trường, 4 icon chiêu, vai trò); ảnh chỉ số mở
  ở bảng thuộc tính; ảnh kỹ năng mở ở khung mô tả. Nút **Phóng vào phần cần đọc** quay lại vùng đó, **Vừa khung** xem cả ảnh.
- **Vùng dẫn tới trang:** rê chuột lên ảnh thì các vùng hiện viền, rê vào một vùng thì hiện nhãn "Đi tới …". Bấm (không kéo)
  để mở mục tương ứng ở trang tướng:
  - Sở trường → Đánh giá.
  - Icon nội tại và 3 chiêu → kỹ năng đó; khung ảnh cũng chuyển sang ảnh của kỹ năng.
  - Tên tướng, dòng giới thiệu → thẻ tướng.
  - Bảng thuộc tính → Thuộc tính chiến đấu.
  - Khung mô tả → kỹ năng của ảnh.
    Khi đang phóng to, kéo để di chuyển vẫn dùng được; chỉ một lần bấm không di chuyển mới tính là chọn vùng.
- **Điều hướng hai chiều:** trang tướng đổi mục thì khung ảnh theo, như trước. Ngược lại, chọn nhóm ảnh (Tổng quan, Chỉ số,
  Giá tướng, từng kỹ năng, Trang phục), dùng mũi tên sang nhóm khác hoặc sang trang phục khác thì trang tướng mở đúng tab, đúng
  kỹ năng hoặc trang phục, và cuộn tới phần đó (một viền sáng ngắn chỉ ra phần vừa mở). Ảnh khác của cùng một mục không làm
  trang đổi chỗ.
  - Khi đang sửa một phần, hoặc đang ở Bản dịch, Lịch sử, Theo patch, Phiên bản, trang không bị kéo đi; chỉ khung ảnh đổi.
  - Chỉ số và Giá tướng nằm chung tab Tổng quan với thẻ tướng, nên khung ảnh ghi nhớ nhóm đã chọn cho tới khi đổi tab nội dung.

### Ảnh gốc cần chụp

Trang **Sẵn sàng xuất bản** có thêm cột **Ảnh gốc cần chụp** và bộ lọc **Cần chụp ảnh gốc**: với mỗi tướng, mục nào chưa có
ảnh, ảnh nào không cho thấy điều cần thấy, cần mở màn hình nào trong game và ảnh đó giúp đối chiếu dữ liệu gì. Bản nháp được
đối chiếu với bộ ảnh của patch của nó; patch chưa có bộ ảnh thì dùng bộ mới nhất. Cách tính nằm ở
`src/features/publishing/model/captures/source-image-gaps.ts`:

- **Chỉ số**: không có ảnh thuộc tính, ảnh chỉ chụp trang tướng (mọi số đều không thấy) hoặc bị che một phần. Tướng mà
  màn Thuộc tính không có dòng tài nguyên (như Charlotte) ghi `noResource: true` trong bản đọc, nên không bị tính là che.
- **Trang tướng**: không có cả ảnh tổng quan lẫn ảnh thuộc tính, nên không đối chiếu được đánh giá và sở trường.
- **Kỹ năng**: chưa có ảnh, ảnh mang tên kỹ năng nhưng chụp màn hình khác, mô tả bị cắt, hoặc chưa thấy bảng cấp chiêu.
  Kỹ năng chưa có trong bản nháp nhưng bộ ảnh có nhắc tới (ví dụ nội tại bị loại khi rà soát) cũng được liệt kê.

Mỗi mục có một mức: **Gỡ chặn xuất bản** (điều kiện xuất bản đang thiếu chỉ ảnh này cung cấp được), **Thiếu dữ liệu**,
**Chưa đối chiếu được** và **Nên xem lại**. Bộ lọc xếp tướng mà chụp xong là đủ điều kiện xuất bản lên đầu, rồi tướng chưa
xuất bản, rồi tướng cần ít ảnh hơn. Trang xem lại danh sách bộ ảnh mỗi 30 giây và khi quay lại cửa sổ, nên bộ vừa công bố
bằng `publish-captures` hiện ra mà không cần tải lại trang.

### Ngày ra mắt

Dưới giá tướng ở tab Tổng quan và dưới bậc của từng trang phục ở tab Trang phục có dòng **Ra mắt ở Việt Nam** (ADR-053):
ngày, tháng hoặc năm tướng hay trang phục ra mắt ở thị trường Việt Nam, kèm link nguồn. Bút chì mở một form nhỏ: độ chính
xác (biết ngày, chỉ biết tháng, chỉ biết năm), ngày, nguồn và ghi chú nội bộ. Lưu là có hiệu lực ngay trên Wiki, không cần
bản nháp; Wiki xếp thư viện Trang phục theo tháng và đưa trang phục mới nhất lên ảnh bìa từ dữ liệu này. Nhập hàng loạt dùng
`POST /api/wiki/v1/admin/hero-releases/import?region=VN`.

### Giá và cách nhận theo khu vực

Khung **Giá tướng** ở tab Tổng quan và khung **Cách nhận và giá** của từng trang phục mở bằng một hàng khu vực: VN, TH, TW,
ID (ADR-072). Dấu tích là đã có dữ liệu, dấu × là khu vực đó chưa ra mắt, không có dấu là chưa ghi; rê chuột thấy giá hoặc
cách nhận. Mỗi khu vực giữ giá, mốc ngày và link nguồn của riêng nó. Khu vực đã chọn giữ nguyên khi sang tướng khác, để
nhập một loạt tướng của cùng một nơi. Đổi khu vực thì form giá đóng lại, còn phần đang sửa của trang phục được giữ theo
từng khu vực.

- **Chưa ra mắt** là khu vực đó chưa từng có tướng hay trang phục. Chỉ chọn khi đã kiểm tra; chưa kiểm tra thì để trống.
- Trang phục có ở một khu vực mà chưa rõ cách nhận thì chọn **Có, chưa rõ cách nhận**.
- **Nguồn** nhận link bài chính thức. Không điền giá của khu vực này cho khu vực khác.
- Ảnh cửa hàng để đối chiếu hiện chỉ có của Việt Nam.

### Ảnh cửa hàng

Giá tướng và cách nhận trang phục đọc từ ảnh chụp cửa hàng trong game cũng đối chiếu trong khung **Ảnh gốc**, ở nhóm
**Giá tướng** và **Trang phục**, kể cả khi patch đang xem chưa có bộ ảnh. Nút ảnh cạnh giá và cạnh từng trang phục mở đúng
thẻ đó: phần còn lại của ảnh được làm tối, **Vừa khung** để xem cả màn hình. Ảnh và danh mục nằm trong bộ tệp nguồn loại
**Ảnh cửa hàng**, đọc qua link ký sẵn như ảnh patch; lượt chụp mới nhất đứng trước.

- Ảnh nằm ở `resources/raw/shop/<ngày chụp>/{tuong,trang-phuc}/`, kết quả đọc và bảng nối nằm ở
  `resources/extracted/shop/<ngày chụp>/` (`shop-manifest.json`). Hai thư mục này không commit: đẩy chúng lên bộ
  `shop-<ngày chụp>` rồi chạy `pnpm sources:sync publish-captures ../../../resources/extracted/shop/<ngày chụp>
--collection shop-<ngày chụp> --apply`. Build đề cử và Meta tướng làm y như vậy với `extracted/builds/<ngày>` và
  `extracted/ranking/<ngày>`; mục **Nhập** trong menu ⋯ của hai trang đó liệt kê các bộ đã công bố.
- Sau một lần chụp mới, chạy trong `apps/admin-aov`:

  ```powershell
  pnpm run shop-captures:import <thư mục> --date yyyy-mm-dd --rows <crop-results.csv>
  ```

  `<thư mục>` có `ket-qua/` (`tuong-gia-vang.json`, `trang-phuc-cach-nhan.json`), `tuong/` và `trang-phuc/`. Chỉ ảnh được
  nêu trong kết quả mới được copy. Tệp đã có được so khớp, không ghi đè. `--rows` (cột `File`, `X`, `Y`) cho biết hàng thẻ đầu
  tiên bắt đầu ở đâu trên từng ảnh; ảnh không có thông tin này vẫn xem được nhưng không đánh dấu thẻ.

## Kiểm tra sau thay đổi

Trong `frontend`:

```powershell
pnpm exec prettier --write apps/admin-aov/src/app/auth apps/admin-aov/src/main.tsx apps/admin-aov/src/lib/api/authenticated-client.ts apps/admin-aov/tests/auth.test.ts
pnpm --filter @aov/admin-aov typecheck
pnpm --filter @aov/admin-aov test
pnpm --filter @aov/admin-aov build
```

Trong `backend/wiki-service`:

```powershell
./mvnw.cmd spotless:apply
./mvnw.cmd "-Dtest=AuthControllerTest,AuthGuardsTest,AuthSessionsTest,SecurityConfigurationTest,KeycloakJwtAuthenticationConverterTest,SecurityContextCurrentActorTest" test
./mvnw.cmd verify
```

Kiểm tra thủ công: sai mật khẩu; đúng mật khẩu có/không quyền; reload khôi phục phiên; đăng xuất;
Google thành công/hủy/chặn popup; modal trên mobile; logout ở tab khác.

## Hồ sơ người dùng và avatar

### Thị trường dữ liệu

Header có bộ chọn thị trường: VN hiện dùng; TH, TW, ID và GLOBAL hiển thị nhưng khóa, kèm lý do.
Danh mục lấy từ `GET /api/wiki/v1/regions`; backend cần khởi động lại để áp dụng migration V004.
Khi API chưa sẵn sàng, hiển thị lỗi và nút thử lại, không tạo danh mục giả ở frontend.
Admin hiện chỉ có adapter dữ liệu VN; bật region trong database chưa đủ để mở thị trường khác trên UI.
Global là mục chờ xác định dữ liệu quốc tế, không tự trộn dữ liệu các thị trường.
Chọn thị trường không đổi locale/múi giờ hồ sơ. Chưa triển khai bộ chọn trên Wiki.

### Tài khoản

- Trang **Tài khoản** (`/account`) gộp hồ sơ và cài đặt; mở từ avatar ở chân thanh bên (điện thoại: khu Hệ thống).
  `/profile` và `/settings` cũ chuyển về đây (`/settings` tới thẻ Cài đặt, `#cai-dat`).
- Hồ sơ: avatar và tên hiển thị trên nền cover, dùng biểu tượng bút để sửa. Hướng dẫn định dạng ảnh chỉ hiện trong phần
  sửa avatar. Giới thiệu nằm dưới tên. Bấm **Lưu thay đổi** để áp dụng.
- Thẻ **Cài đặt** (máy tính: cột phải nổi trên mép cover; điện thoại: dưới hồ sơ): ngôn ngữ, múi giờ, định dạng ngày,
  tiền tệ lưu ngay khi chọn, mỗi mục có danh sách tìm kiếm riêng. Giao diện Sáng/Tối/Tự động lưu trong trình duyệt.
- Hồ sơ chưa lưu được gợi ý ngôn ngữ và múi giờ độc lập từ trình duyệt. Hồ sơ đã lưu giữ nguyên lựa chọn;
  Đây là thông tin hồ sơ, chưa tự đổi ngôn ngữ toàn bộ giao diện admin.
  Backend dùng `USER_DEFAULT_LOCALE` (mặc định `vi-VN`) và `USER_DEFAULT_TIME_ZONE`
  (mặc định `Asia/Ho_Chi_Minh`) khi khởi tạo hồ sơ; frontend giữ giá trị dự phòng nếu không đọc được thiết lập trình duyệt.
- Hồ sơ người khác nằm ở trang Hệ thống, cần client role `wiki-service:user:read`; sửa cần thêm `user:write`. Admin API
  vẫn cần `catalog:read`.
- Có thể tự động áp dụng quyền cho admin bằng `./scripts/sync-user-roles.ps1` từ `backend/wiki-service`.
  Script hỏi tài khoản quản trị Keycloak, bổ sung quyền còn thiếu và kiểm tra lại; chạy lại không tạo trùng.
- Với realm đã tồn tại, thêm hai client role `user:read`, `user:write` vào `wiki-service`, thêm chúng vào composite
  `wiki-admin` hoặc gán cho quản trị viên phù hợp, rồi đăng xuất/đăng nhập lại. Không cấp mặc định cho mọi editor.
  Import realm mới đã chứa các role này; khởi động lại Keycloak không tự cập nhật realm đang có.
- Backend mới áp dụng migration V003 khi bạn khởi động lại. Không reset database. Hồ sơ tạo ở lần lưu đầu;
  danh sách này không phải toàn bộ tài khoản Keycloak. Thông tin hồ sơ dùng backend thật ngay cả khi dữ liệu wiki đang là mock.
- Avatar: PNG/JPEG/WebP tối đa 25 MB (backend có thể cấu hình thấp hơn); browser PUT trực tiếp tới URL ký sẵn,
  backend complete xác minh file rồi mới cho gắn asset. Không gửi token hoặc cookie admin tới storage.
- Bucket local tự cấu hình CORS khi `wiki.storage.create-bucket-if-missing=true`, đúng `ADMIN_ORIGIN`
  (mặc định `http://localhost:5175`). Backend không đọc file ảnh từ form multipart.
- Production: provision CORS trên bucket cho origin frontend, methods PUT/GET/HEAD, headers cần ký;
  storage endpoint dùng để ký URL phải truy cập được từ browser, HTTPS nếu frontend là HTTPS.
- Avatar được đọc qua URL ký sẵn 15 phút; query làm mới định kỳ. Chưa crop/resize ảnh.
- Gỡ avatar chỉ gỡ liên kết, không xóa bytes. File đã upload nhưng chưa lưu hồ sơ vẫn nằm trong media,
  có thể kiểm tra qua media usage trước khi áp dụng chính sách dọn file.

Kiểm tra: `pnpm --filter @aov/admin-aov test`. Backend: `./mvnw.cmd verify`
(chạy PostgreSQL/SeaweedFS test riêng bằng Testcontainers, không dùng dữ liệu local của bạn).

## Biên tập Hero với backend

- `/heroes`, `/heroes/:slug`, `/skins` và `/reference/skins`: đường dẫn cũ chuyển về `/hero`. Không còn trang quản lý tướng/trang phục riêng từ tài nguyên; slug tài nguyên không được chuyển thẳng thành UUID backend.
- `/hero`: danh sách tướng; tạo tướng, nhập tướng và Sẵn sàng xuất bản nằm trong menu ba chấm.
- `/hero/:heroId`: sửa từng phần, lưu với optimistic version, fork/publish/discard; trang phục nằm trong tab **Trang phục** của phiên bản tướng.
- `/files` (Ảnh và tệp): ảnh công khai (MediaAsset) với nguồn, nơi dùng và phiên bản; `/files/sources` là tệp nguồn riêng
  tư. Bậc trang phục ở `/skins/badges`, dung lượng R2 ở `/system/storage`. Đường dẫn cũ tự chuyển.

Từ `/hero`, mở **Gameplay context** để tạo ruleset, gán timeline vùng, tạo patch/variant,
publish variant và nhập lịch phát hành có URL nguồn. Các danh mục này đọc lại được sau khi tải trang.
Ngôn ngữ không quyết định ruleset; lịch phát hành dùng ngày giờ máy bạn và được gửi dưới dạng UTC.

Chọn ruleset rồi tạo một Hero, ví dụ `nakroth`. Dữ liệu hàng loạt đi qua **Nhập tướng**: bộ ảnh chụp đã đọc, thư
mục hoặc ZIP. Import chỉ điền thông tin đã có: không suy đoán vai trò, chỉ số, đánh giá hoặc mô tả chiêu còn thiếu.
Điền các trường thiếu và lưu từng phần; backend kiểm tra đầy đủ nội dung trước khi nhận section.
Khi mở phần ảnh, có thể chọn asset đã có hoặc upload file.
HEAD/PORTRAIT/SPLASH là ba asset riêng; icon chiêu và artwork trang phục có semantic type riêng.
Trong tab **Ảnh tướng** của tướng, **Nguồn ảnh** dưới mỗi ảnh hiển thị link và ghi chú từ Media provenance.

**Ảnh và tệp** (`/files`) mở ở những ảnh **Thiếu nguồn**: phiên bản đang dùng chưa có một nguồn đã xác minh kèm tên chủ
sở hữu. Lưới ảnh đứng bên trái, ảnh đang mở ở bên phải với nguồn, nơi dùng và phiên bản. Khi không còn ảnh nào thiếu,
hoặc link đã tìm sẵn một thứ, trang mở ở **Tất cả**.

- Tìm theo tên tướng, trang phục, kỹ năng, trang bị đang dùng ảnh; lọc theo loại ảnh và nơi dùng.
- Ghi nguồn: chọn một nguồn từng ghi cho loại ảnh đó, hoặc **Nguồn khác** để gõ. `Enter` ghi rồi mở ảnh kế tiếp, vẫn
  giữ nguồn vừa chọn.
- Ghi cho nhiều ảnh: tick từng ảnh, giữ `Shift` để lấy cả đoạn, hoặc **Chọn cả** để lấy mọi ảnh của bộ lọc, kể cả
  ảnh chưa cuộn tới. Khi đang chọn, bấm ảnh là chọn chứ không mở.
- Ảnh đã ghi nơi lấy thì giữ nguyên nơi lấy, chỉ thêm chủ sở hữu. Ảnh vừa đổi phiên bản hoặc ngừng hoạt động thì bị bỏ
  qua và vẫn được chọn để xem lại.
- Cần `media:write` để ghi nguồn. Thêm ảnh và danh sách chủ sở hữu nằm trong menu ba chấm.

Chỉ nguồn gắn với toàn bộ asset hoặc phiên bản ảnh hiện tại được hiển thị; nguồn của phiên bản ảnh cũ
không được trộn vào ảnh đang xem. Đây là nguồn của ảnh đã upload, không phải danh sách ảnh từ tài nguyên.
Ảnh LFS pointer phải tải bằng `git lfs pull` trước khi import.

Checklist publish nhắc các phần thiếu, và khóa publish khi còn section chưa lưu. Backend là nơi quyết
định cuối cùng về validation và quyền. Lỗi version conflict giữ nội dung biểu mẫu: ghi lại phần cần
đổi, bấm **Bỏ chỉnh sửa và tải bản mới**, rồi nhập lại. Chuyển tab của admin giữ biểu mẫu theo cơ chế
page tabs hiện có. Đóng tab hoặc tải lại trang không lưu thay đổi chưa gửi lên backend.
Bản published chỉ đọc; tạo draft kế thừa để sửa. `GAME_PATCH` cần variant của cùng ruleset;
sửa lỗi nội dung dùng `CONTENT_CORRECTION` và giữ gameplay applicability cũ.
Sau khi publish bản `GAME_PATCH`, form **Ghi lịch sử thay đổi gameplay** cho phép nhập các mục
STAT/SKILL/ROLE/VISUAL/MECHANIC/OTHER. Chỉ ghi sau khi đối chiếu snapshot nguồn và đích.

### Chạy cùng wiki-service

Khởi động PostgreSQL/SeaweedFS/Keycloak và backend theo README của wiki-service, rồi từ `frontend`:

```bash
pnpm install --frozen-lockfile
pnpm dev:admin
pnpm dev:wiki
```

Admin: http://localhost:5175/hero, wiki: http://localhost:5173.
Đăng nhập tài khoản có `catalog:read`; chỉnh Hero cần `hero:write`, xuất bản cần `hero:publish`,
ảnh cần `media:write`, context cần `region:admin` / `patch:write` / `patch:publish` theo thao tác.
Auth dùng gateway/session hiện có, không lưu access token trong localStorage.

Vite dev/preview chuyển `/api/wiki` tới `http://localhost:8080` và `/media/{asset}/{version}.ext`
tới SeaweedFS filer `http://localhost:8888/buckets/wiki-media/assets/…`.
Chỉ GET/HEAD và đường dẫn asset hợp lệ được cho qua media proxy; `incoming/` và `imports/` không được phục vụ.
Có thể đặt `WIKI_API_TARGET`, `WIKI_MEDIA_FILER_TARGET`, `WIKI_MEDIA_BUCKET` trong shell trước khi chạy Vite.
`VITE_WIKI_URL` đổi địa chỉ nút xem wiki trong admin (mặc định `http://localhost:5173`).
Khi deploy, reverse proxy/CDN phải phục vụ `/media` chỉ từ prefix `assets/`; Vite proxy chỉ dành cho dev/preview.
Upload dùng presigned URL trực tiếp tới S3. CORS bucket phải cho phép đúng origin admin; initializer local đã hỗ trợ.
Không công khai filer hoặc dùng credential storage trên frontend production.

Kiểm tra luồng tích hợp frontend:

```bash
pnpm --filter @aov/admin-aov test
pnpm typecheck
pnpm build
```

GitHub Actions `frontend` chạy kiểm thử adapter/import/media proxy cùng typecheck/build.
`backend` chạy integration test có PostgreSQL + SeaweedFS: upload ảnh thật → sáu section → publish →
public API/ETag → activate ảnh chất lượng mới, giữ HeroRevision và kiểm tra reverse usage.
Dữ liệu tổng hợp trong các test chỉ nằm trong database/container test, không được seed vào dữ liệu thực.

### Chuẩn hóa Hero, import và mùa xếp hạng

- **Tướng** (`/hero`) là nơi tạo/sửa draft, import JSON/CSV, kiểm tra và publish. Chọn bộ quy tắc/ngôn ngữ trước khi mở import.
- Import tối đa 200 tướng/file 5 MB. Chọn cột mã tướng, ánh xạ vào trường backend công bố; không tạo cột tự do. Chọn bổ sung chỗ trống/ghi đè/bỏ qua theo trường, xem trước, rồi chọn các bản ghi cần nhập. Ô trống không xóa dữ liệu. Mảng kỹ năng/trang phục ghi đè cả danh sách; vai trò là mảng mã hợp lệ như `["ASSASSIN"]`.
- Import ghi draft, không publish. Mỗi tướng nguyên tử; tướng lỗi không hủy các tướng đã nhập thành công. Xung đột phiên bản yêu cầu xem trước lại.
- Cột ảnh dùng link HTTPS trực tiếp; sau xác nhận frontend tải và upload qua Media API rồi mới gắn UUID. Có thể upload/chọn ảnh ngay trong từng section. Nguồn chặn CORS hoặc chuyển hướng cần tải file về máy trước. Không có worker tải URL phía server.
- **Patch** (`/game-configuration`) ghi mọi thay đổi của một patch, kèm lịch phát hành, mùa và thị trường (xem mục "Trang Patch"). Mùa có tên linh hoạt (S21, S1 2026) nhưng mã ổn định; có thể gắn mùa khi đặt lịch phát hành, backend kiểm tra vùng và khoảng thời gian.
- **Ảnh và tệp** (`/files`) giữ ảnh công khai và tệp nguồn. Lưu trữ cũ bị gỡ khỏi menu; `/storage` và file dữ liệu vẫn giữ để xuất/chuyển dữ liệu.
- Khởi động lại backend để áp dụng V009. Không reset database. Frontend dùng `pnpm generate:hero-api` từ thư mục `frontend` để cập nhật type từ OpenAPI; CI kiểm tra file sinh.

### Nhập dữ liệu khi chưa có lịch sử

Chọn thị trường → mùa → patch ở đầu trang Tướng. Lần đầu chọn **Dữ liệu ban đầu**: đây là mốc đã biết, không phải tướng mới ra mắt hoặc một sự kiện cập nhật. Khi có dữ liệu patch sau, chọn **Cập nhật theo patch**; hệ thống so sánh mốc trước, không lấy dữ liệu tương lai để điền quá khứ. **Bổ sung / sửa dữ liệu** sửa mốc đúng patch.

Giao diện import có ba bước: chọn mục đích/file, ánh xạ trường, duyệt kết quả. Kết quả phân biệt chưa có trong kho, mốc bổ sung, khác biệt, không đổi và thiếu mốc so sánh; có bộ lọc, chọn nhiều bản ghi và xem từng trường trước/sau. Khác biệt không tự trở thành changelog. Mỗi lần chỉ một draft/tướng/ruleset; cần xử lý draft đang có trước khi chuyển patch hoặc loại nhập.

Khởi động lại backend để áp dụng V010 sau V009. Tạo/import không còn cho bỏ trống patch. Patch phải có lịch release trong một mùa đã khai báo; ngày tương lai vẫn có thể chọn để chuẩn bị draft. Bổ sung patch quá khứ bằng tùy chọn **Chèn patch lịch sử trước** trong cấu hình game.

### Import chạy nền ở backend

Trang Import chuẩn bị dữ liệu/ảnh rồi gửi một tác vụ có UUID chống gửi trùng. Sau khi máy chủ xác nhận, có thể đóng hoặc tải lại trang. Sidebar và lịch sử Import đọc tiến trình từ backend, tự làm mới mỗi 3 giây. Lỗi mạng lúc gửi cho phép gửi lại cùng UUID. Chưa gửi tác vụ thì cần giữ trình duyệt mở. Khởi động lại backend để áp dụng migration V011 trước khi dùng.

### Import từ thư mục và ánh xạ kỹ năng/trang phục

- Chọn thư mục `resources/Lien-Quan-v3`, sau đó chọn `data/heroes.json`. Gốc ảnh mặc định là thư mục đã chọn, phù hợp các đường dẫn `assets/...`; có thể chọn thư mục con làm gốc cho bộ dữ liệu khác. JSON nhiều mảng sẽ yêu cầu chọn mảng tướng. Chưa hỗ trợ giải nén ZIP trực tiếp.
- Kỹ năng và trang phục có ánh xạ trường con do backend công bố. Biến thể kỹ năng có thể tách qua mảng `variants`, với các cột `variant.*`; tùy chọn tạo mã từ slot/index phải có giá trị ổn định. Thiếu trường bắt buộc được báo lỗi, không sinh mô tả/vai trò giả.
- Chỉ ảnh được ánh xạ và cần áp dụng mới upload. Trường bỏ qua hoặc nhóm chỉ bổ sung nhưng đã có danh sách không tải ảnh. Trường con không ánh xạ giữ giá trị cũ theo mã bản ghi, bao gồm ảnh và bản dịch khác. Ghi đè nhóm vẫn thay thế danh sách: các mã không có trong file sẽ không còn trong danh sách mới.
- Xem trước không tải ảnh. Bước xác nhận upload qua Media rồi gửi tác vụ bền vững. Ảnh lặp cùng đường dẫn và loại trong phiên import được dùng lại. File LFS pointer được báo cần tải ảnh thật trước.
- Trang phục được nhập và quản lý trong từng phiên bản tướng tại `/hero/:heroId?tab=skins`. Các trang danh sách riêng `/skins` và `/reference/skins` đã bỏ và chuyển về danh mục tướng. Công cụ portrait/head/cover và bậc trang phục vẫn đọc bộ tài nguyên ảnh; số liệu ở đó không đại diện cho media hoặc trang phục đã nhập vào backend.

### Tổng quan phiên bản và bảng tướng

- `/game-configuration`: trang Patch, mở ở patch đang áp dụng hoặc patch xem lần trước.
- Icon thị trường chỉ là nhãn, không mở popup. Trong bảng tổng quan, hover tên thị trường hiện nút mở lịch mùa/patch (nút luôn hiện trên thiết bị cảm ứng). Cột thị trường ở bảng tướng chỉ đánh dấu nơi bản đã xuất bản đang thực sự áp dụng. Bản dịch đếm nội dung theo các ngôn ngữ được hỗ trợ; bấm để xem tiến độ từng ngôn ngữ và mở đúng bản cần sửa. Chỉ số này chưa phải trạng thái duyệt hay kiểm chứng bản dịch.
- Ngôn ngữ hiển thị nội dung lấy từ locale hồ sơ người dùng; thiếu bản dịch sẽ có nhãn ngôn ngữ dự phòng. Tạo/sửa/import vẫn có ngôn ngữ nhập liệu riêng.
- Các luồng đọc dùng TanStack Query; dữ liệu tổng quan dùng chung cache giữa hai trang, tự kiểm tra lại mỗi 60 giây. Bảng thay đổi chỉ truy vấn khi mở patch. Mutations mùa/patch/changelog làm mất hiệu lực cache liên quan.
- Backend phải được khởi động lại sau khi thêm `/admin/publication-overview`; không có migration mới cho phần tổng quan này.

Lịch phát hành trong patch hiển thị từng thị trường với khoảng từ–đến. Mốc đến suy ra từ bản cập nhật tiếp theo đã lên lịch/xuất bản tại cùng thị trường hoặc kết thúc liên kết ruleset nếu đến trước; chưa có mốc thì hiển thị rõ chưa xác định. Kết thúc mùa không tự kết thúc patch. Không cần migration cho thay đổi giao diện này.

## Truy cập trong cùng Wi-Fi

Xem IPv4 Wi-Fi bằng `ipconfig`, ví dụ `192.168.1.6`. Trong `frontend` chạy:

```powershell
pnpm --filter @aov/admin-aov dev:lan
```

Trong terminal `backend/wiki-service`, giữ các biến secret hiện có và chạy:

```powershell
$env:ADMIN_ORIGIN="http://192.168.1.6:5175"
$env:STORAGE_BIND_ADDRESS="192.168.1.6"
$env:STORAGE_ENDPOINT="http://192.168.1.6:8333"
./mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"
```

Cả điện thoại và máy tính mở `http://192.168.1.6:5175` để khớp origin đăng nhập.
API đi qua `/api/wiki`, ảnh đọc qua `/media`, không cần mở cổng backend.
Upload trực tiếp tới cổng 8333; backend local thiết lập CORS theo `ADMIN_ORIGIN`.
Nếu tự chạy Compose, dùng cùng các biến trên và `docker compose up -d seaweedfs`
để cập nhật địa chỉ bind; giữ nguyên volume dữ liệu. Không đổi hostname URL đã ký.

Nếu bị Firewall chặn, cho phép Node.js trên mạng Private, hoặc chạy trong PowerShell Administrator:

```powershell
New-NetFirewallRule -DisplayName "AOV admin LAN" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 5175,8333 -RemoteAddress LocalSubnet -Profile Private
```

Chỉ dùng HTTP trên mạng nội bộ tin cậy; Wi-Fi khách có thể chặn kết nối giữa thiết bị.
Đăng nhập mật khẩu qua backend không cần đổi issuer Keycloak. Google OAuth cần cấu hình HTTPS,
Keycloak và callback riêng, chưa được hỗ trợ bởi thiết lập LAN này.
Khi IP thay đổi, cập nhật các biến và URL. Quay lại localhost: bỏ ba biến môi trường trên,
chạy lại backend và dùng lệnh frontend `dev`.

## Mùa và patch dùng chung

Tạo mùa không chọn thị trường hay ngày. Chọn vị trí chèn trước mùa đã có hoặc nối cuối.
Tạo patch chọn mùa, ruleset và vị trí trong mùa; backend quản lý thứ tự xuyên suốt ruleset.
Sau khi tạo, form tự đóng. Mở mùa để thêm lịch bắt đầu/kết thúc từng thị trường; mở patch
để xuất bản và thêm lịch phát hành. Thị trường cần được liên kết ruleset đúng thời điểm.
Nhập/tạo tướng chỉ chọn mùa và patch, có thể soạn trên patch nháp chưa lên lịch.
Triển khai backend mới (V012) trước khi dùng các form mới. Migration đổi aov-vn thành
aov-standard giữ nguyên ID, không tạo ruleset thứ hai.

### Import thư mục và ZIP

Chọn thư mục chứa dữ liệu và ảnh hoặc ZIP, sau đó chọn JSON/CSV bên trong. ZIP được đọc tại
trình duyệt, không upload cả gói. ZIP tối đa 256 MB, tổng giải nén tối đa 512 MB, tối đa 20.000
entry; dữ liệu tối đa 5 MB/file, ảnh PNG/JPEG/WebP tối đa 25 MB/file. Bộ lớn hơn nên chọn thư mục.

Đường dẫn ảnh mặc định tính từ thư mục chứa dữ liệu: data/heroes.json dùng ../assets/… .
Với resources dùng assets/…, chọn lại thư mục gốc là gốc bộ tài nguyên (hoặc thư mục bao ngoài
trong ZIP). Hệ thống không tìm ảnh bằng tên gần giống; báo lỗi khi thiếu/trùng/thoát đường dẫn.

Chỉ ảnh ở các trường đã ánh xạ của tướng, kỹ năng và trang phục, cần áp dụng theo chính sách
nhập liệu và thuộc bản ghi được chọn mới upload. Bước xem trước chưa upload. Xác nhận lưu mới
upload qua Media, thay đường dẫn bằng asset ID rồi gửi tác vụ backend. Giữ trang mở trong khi
chuẩn bị/upload; sau khi backend nhận tác vụ mới có thể đóng trang. Git LFS pointer không phải
ảnh thật và sẽ báo lỗi, cần tải tài nguyên thực trước khi import.

### Tiếp tục upload import sau khi đóng trang

Sau khi xác nhận nhập, backend lưu phiên upload và tiến trình từng ảnh. Mở lại `/hero/import`, mục **Upload đang dở** hiển thị các phiên của tài khoản hiện tại. Chọn **Tiếp tục upload**, chọn lại folder/ZIP ban đầu nếu thiếu ảnh rồi bấm **Tiếp tục phiên đã lưu**. Không cần chọn lại mùa/patch hay ánh xạ; chúng đã nằm trong phiên. Ảnh hoàn tất được bỏ qua, file thay thế được kiểm tra SHA-256. Có thể tiếp tục bằng máy khác khi đăng nhập cùng tài khoản và chọn đúng gói nguồn.

Upload dừng khi trình duyệt đóng; tác vụ nhập chỉ chạy tự động trên máy chủ sau khi nhận đủ dữ liệu. Ảnh đang tải dở có thể phải tải lại toàn bộ file đó, không hỗ trợ tiếp tục theo byte. **Bỏ phiên** xóa checkpoint, không xóa ảnh đã lưu. Các lượt upload trước tính năng này không có checkpoint để khôi phục. Backend cần migration V015; không lưu token, presigned URL hay file bytes trong phiên.

## Liên kết tới vị trí đang xem của tướng

- Một tướng: `/hero/<hero-id>?revision=<revision-id>&tab=media`. Link cũ `/hero?hero=<hero-id>&…` tự chuyển sang địa chỉ này.
- Biên dịch: thêm `view=translations&section=SKILLS&target=en-US&source=vi-VN`; `readLocale` lưu riêng ngôn ngữ xem.
- So sánh: thêm `view=history&compare=<revision-id>&diff=split&changes=skills`.

Địa chỉ giữ bộ lọc của danh sách (`list`, `q`, `role`, `position`, `hasWarnings`) và phần đang xem của tướng. Đổi tab hay ngôn ngữ dùng replace để không tạo hàng loạt bước trong lịch sử; mở một tướng tạo một bước, Back về tướng trước. Địa chỉ chỉ lưu vị trí, không chứa nội dung đang sửa. Liên kết `/translations?locale=…` cũ tiếp tục đặt ngôn ngữ đích.

# Thuật ngữ và tham chiếu nội dung

Trang `/terminology` quản lý tên/alias theo locale, mô tả ngắn, icon, màu HEX, gạch dưới và đường dẫn admin/wiki (thao tác trên trang: xem [Trang Ngôn ngữ](#trang-ngôn-ngữ)). Tướng được đọc từ bản dữ liệu mới nhất chưa hủy của backend để biên tập trong admin (chỉ lấy thông tin giới thiệu), trang bị từ adapter bộ tài nguyên hiện có. Đây không phải catalog công khai của Wiki. Alias trùng giữa các thực thể sẽ không tự nhận diện. Bản dịch thiếu dùng locale dự phòng và thẻ thông tin ghi rõ locale thực tế.

Tham chiếu tướng dùng ảnh head đã gắn qua media; trang bị dùng ảnh Media trong backend. Chỉ phân giải ảnh khi tham chiếu hoặc dòng danh mục hiển thị. Trang bị mặc định chèn bằng `@`/`<ref>` để tránh nhận nhầm từ thường trong mô tả như “ném phi tiêu”; có thể bật tự nhận diện riêng từng trang bị. Tướng và thuật ngữ tiếp tục tự nhận diện. Backend tạo bộ thuật ngữ khởi đầu qua V029; các chỉnh sửa được lưu có phân quyền và kiểm tra phiên bản.

Mô tả tướng dùng parser và renderer chung trong `@aov/ui`, giữ nguyên chuỗi nguồn:

```text
<ref=hero:UUID>nhãn tùy chọn</ref>
<ref=item:ID>trang bị</ref>
<ref=term:UUID>thuật ngữ</ref>
<color=#2563eb>nội dung có màu</color>
<noauto>nội dung không tự nhận diện</noauto>
<muted>chữ nhạt ngay trong câu, không xuống dòng</muted>
<b>chữ đậm</b>
<i>chữ nghiêng</i>
```

Mọi ô mô tả của Admin dùng chung một ô `AdminDescriptionField` (xem mục “Ô mô tả dùng chung” bên dưới), bọc editor `EntityRichTextEditor` của `@aov/ui`. Ô tên, locale, nguồn/URL và dữ liệu số giữ control phù hợp riêng. Editor sửa chuỗi nguồn, không phải bộ xử lý HTML. Bôi chọn rồi dùng toolbar đậm/nghiêng/màu/chèn tham chiếu; toolbar luôn hiện cho mobile và keyboard, có Ctrl/⌘ B/I/Z, Shift+Z hoặc Ctrl+Y. Formatting chèn cặp thẻ và giữ vùng chọn bên trong; chèn tham chiếu xong đặt caret sau thẻ. Vùng chọn cắt qua cấu trúc thẻ hoặc ở trong ref được từ chối kèm thông báo để tránh tạo link lồng hoặc phá nguồn.

Gõ `@` ở đầu nội dung/sau khoảng trắng hoặc dấu phân cách sẽ mở gợi ý từ danh mục thật và alias theo locale/dự phòng (tìm kiếm có thể không dấu). Email không kích hoạt; Esc đóng và giữ nguyên text, nội dung không tự biến thành ref nếu chưa chọn. Mũi tên/Enter chọn, click/chạm có cùng hành vi. Tạm dừng gợi ý và phím chọn khi IME đang composition. Bộ chọn toolbar cho phép chèn vào vị trí caret hoặc dùng nhãn văn bản đang bôi chọn. Danh sách tối đa 8 gợi ý cùng số kết quả; không có kết quả thì Enter vẫn là xuống dòng. Undo/redo lưu tối đa 100 trạng thái trong phiên của mỗi ô, gom phiên IME, có nút thao tác và hỗ trợ beforeinput history trên mobile; không lưu lịch sử qua reload. Paste lấy text/plain, giữ nguyên nguồn; không chạy HTML/script. Khi mở lại/switch locale, chuỗi nguồn không bị parse rồi serialize lại. Giới hạn nội dung chung 100.000 ký tự, mô tả glossary 4.000 ký tự; backend vẫn kiểm tra giới hạn trường riêng khi lưu.

Mục mất nguồn được ghi rõ ở `/terminology`, không coi đó là target backend hợp lệ. Mô tả hover hiển thị b/i/color; ref hợp lệ trong mô tả hover được đổi thành nhãn thuần và không tự nhận diện để tránh card lồng/đệ quy. Ref tại phần nội dung chính vẫn tương tác bình thường. Fixture `tests/fixtures/hero-workspace.html?annotations=1` chỉ dùng dữ liệu tổng hợp riêng cùng fetch in-memory, không gọi API tài khoản/storage thật.

Tham chiếu thủ công ưu tiên hơn tự nhận diện; không lồng liên kết. Parser không chạy HTML, kiểm tra URL/màu, giới hạn 100.000 ký tự, độ sâu 8 và 500 tham chiếu mỗi nội dung. Danh mục được cache dùng chung, tải tối đa 4 hồ sơ tướng đồng thời; không gọi API theo từ. `pnpm --filter @aov/admin-aov test` kiểm tra lõi, renderer và lưu thiết lập.

Thiết lập dùng chung lưu trong PostgreSQL qua `/admin/reference-settings`, đọc công khai qua `/reference-settings`
và `/reference-catalog?region&locale`. Bản dịch thuật ngữ tách bảng; quyền `hero:write` cho biên tập,
`catalog:read` cho truy cập admin. `expectedVersion` ngăn ghi đè; bản lưu được dùng ngay bởi admin và wiki.
**Thử hiển thị** là một ô mô tả dùng chung (vừa viết vừa hiện như bản công khai) cho mô tả game hoặc bài trên Stream, có
chọn ngôn ngữ và nút Dùng ví dụ; nội dung thử không lưu vào dữ liệu game.

## Ô mô tả dùng chung

`AdminDescriptionField` trong `src/features/terminology/rich-text-field.tsx` là ô mô tả duy nhất của Admin. Ô vừa viết
vừa hiện như bản công khai: màu, đậm/nghiêng, “Nhạt”, “Bỏ qua tự nhận diện”, loại đoạn (Đoạn thường / Chú thích /
Thông tin / Ví dụ), bảng ví dụ, tham chiếu `@` và icon cạnh tên được nhận diện. Không có ô xem trước riêng; thanh công
cụ mờ đi khi chưa dùng ô. Bôi đen chữ sẽ hiện thanh nổi có đậm, nghiêng, nhạt, màu, `@`, bỏ qua tự nhận diện và xóa
định dạng, nên ô ẩn thanh công cụ vẫn đủ công cụ trong câu. Cải tiến cách viết hoặc nhận diện chỉ cần sửa ở ô này (và
editor trong `@aov/ui`).

Trang cần ít công cụ hơn thì tắt bằng prop, không dùng editor khác:

| Prop              | Mặc định        | Ý nghĩa                                                                          |
| ----------------- | --------------- | -------------------------------------------------------------------------------- |
| `paragraphStyles` | bật             | Chọn loại đoạn                                                                   |
| `exampleTables`   | bật             | Nút chèn bảng ví dụ và sửa bảng ngay trong ô                                     |
| `toolbar`         | bật             | Thanh công cụ phía trên; tắt thì dùng thanh nổi khi bôi đen và gõ `@`            |
| `size`            | `regular`       | `short` giữ ô cao một dòng, cho nhãn hoặc dòng trong danh sách                   |
| `livePreview`     | tắt             | Hiện kết quả công khai bên cạnh, cho nội dung ngắn sửa ở bước riêng              |
| `hideLabel`       | tắt             | Ẩn tiêu đề khi khối bao quanh đã ghi tên ô (nhãn vẫn còn cho trình đọc màn hình) |
| `references`      | danh mục đã lưu | Nhận diện theo danh mục khác, như bản nháp ở trang thuật ngữ                     |

Nơi đang dùng:

- Tướng: mô tả chiêu, nhãn chiêu (`size="short"`, `livePreview`, không loại đoạn/bảng), giới thiệu và cốt truyện, mô tả
  trang phục, các ô dài ở tab Bản dịch. Ô `Field` có `multiline` và `richTextLocale` luôn dùng ô này, kể cả khi khóa.
- Kho: mô tả trang bị, ngọc, phụ trợ, phù hiệu, nhóm trang bị/hệ phù hiệu và mô tả hiệu ứng trang bị.
- Cờ Liên quân: mô tả chiêu quân cờ, mô tả tộc/hệ, hiệu ứng từng mốc, hiệu ứng trang bị và mô tả chúc phúc (không loại
  đoạn/bảng vì thẻ trong hướng dẫn không hiển thị khối; mô tả tộc/hệ và hiệu ứng mốc dùng `size="short"` không thanh
  công cụ).
- Thuật ngữ: định nghĩa thuật ngữ và giới thiệu ngắn của tham chiếu, nhận diện theo bản nháp đang sửa qua `references`.

Các ô sau vẫn là ô văn bản thường vì dữ liệu lưu và Wiki hiển thị dạng chữ thuần (đổi sang rich text sẽ làm lộ thẻ
`<b>`, `<ref>` trên trang công khai): mô tả ngắn và luật của chế độ chơi, giới thiệu Cờ Liên quân, mẹo đội hình, ghi chú
khác của patch, tóm tắt và mô tả dòng thay đổi patch, tóm tắt phiên bản dùng chung, tóm tắt lịch sử thay đổi kho, ghi
chú gỡ phụ trợ, ghi chú biên tập, tên gọi khác (mỗi dòng một tên). Ô văn bản của giải đấu, cộng đồng, video và hồ sơ
người dùng không phải mô tả game nên cũng giữ nguyên. Tab **Thử hiển thị** của trang thuật ngữ và ô sửa nhãn đặc tính
của kỹ năng cũng dùng ô này, không còn khung "Kết quả hiển thị" thứ hai.

Tóm tắt kỹ năng (`SkillSummaryField` trong `src/features/publishing/components/skills/skill-summary-field.tsx`) cũng là ô văn bản thường:
một đoạn, tối đa 300 ký tự, có bộ đếm theo mốc 200 ký tự của quy tắc viết, xuống dòng khi dán được đổi thành khoảng
trắng. Ô nằm ngay trên ô mô tả của chiêu trong trình sửa kỹ năng và trong phần dịch; khi đọc, tóm tắt hiện trên mô tả và
tên trong game vẫn được nhận diện.

## Lưu trữ thuật ngữ dùng chung

- Nguồn chính là schema `terminology` trong PostgreSQL, qua Spring Data JPA. V029 tạo cấu hình và
  16 thuật ngữ tiếng Việt khởi đầu; bản dịch và tên gọi khác lưu riêng từng locale.
- GET admin cần `catalog:read`; PUT cần thêm `hero:write`. Các quyền biên tập hiện có được dùng lại,
  không tự mở rộng realm hoặc cấp quyền tài khoản. API công khai không trả đích admin hoặc nội dung
  tùy chỉnh của tướng/trang bị chưa được công khai trong thị trường đang chọn.
- Mỗi lần lưu gửi `expectedVersion`; backend khóa cấu hình, lưu nguyên tử, tăng version và ghi audit.
  Nếu xung đột hoặc mất kết nối, bản nháp được giữ để kiểm tra/tải lại; không báo lưu thành công giả.
- Backend cấp API công khai để wiki tích hợp cùng renderer `EntityRichText`, chỉ có dữ liệu đã
  xuất bản theo thị trường. Frontend wiki chỉ được dùng kiểm tra kết nối trong đợt này và đã gỡ
  phần thử nghiệm theo yêu cầu; chưa tích hợp cố định vào trang wiki.

Đặc tả chi tiết nằm trong backend/docs 01/02/03 và ADR-011. Kiểm tra renderer/editor/lưu thiết lập:
`pnpm --filter @aov/admin-aov test`; API đọc công khai được kiểm tra bằng kiểm thử tích hợp backend; renderer kiểm tra cả ngữ cảnh admin/wiki. Kiểm tra backend: `ReferenceSettingsTest`, `ReferenceSettingsIntegrationTest`,
`HeroPublicReferencesTest` và `ModuleArchitectureTests`.

## Luồng quản lý tướng, mốc dữ liệu và bản dịch

- Chi tiết tướng mở bên phải trên desktop, từ dưới lên trên điện thoại. Ba mục chính gồm thông tin tướng, bản dịch, lịch sử và so sánh. Các công cụ phiên bản/xuất bản nằm trong menu thao tác. Khi xem mặc định không đưa toàn bộ form biên tập lên màn hình.
- Nội dung sáu phần của một revision được đọc cùng một lần và cache chung với bảng tướng. Chỉ metadata ảnh và thư viện chọn ảnh tải theo nhu cầu. Import hoàn tất làm mới preview, danh sách revision, so sánh và catalog tham chiếu; khi đang sửa, các trường chưa lưu vẫn được bảo vệ.
- `aov-standard` là gameplay dùng chung. Mùa chứa nhiều patch có thứ tự; thị trường có lịch phát hành riêng. Không tạo bản sao nội dung chỉ vì ngày/giờ áp dụng khác nhau. Ngôn ngữ là các hàng bản dịch của cùng nội dung; phần biên dịch hiển thị nguồn và đích cạnh nhau, đếm thiếu theo đúng locale, không tính văn bản dự phòng là bản dịch hoàn tất.
- JSON `aov_heroes_manual_image_extraction` được nhận diện, đưa tên/mô tả, đánh giá suy ra từ thanh ảnh, thuộc tính và bảng cấp chiêu vào các trường backend cho phép. Không suy ra cấp tướng, tăng trưởng mỗi cấp, vai trò, đơn vị chưa rõ hoặc dạng chiêu chưa có ảnh. Giữ nguồn gốc và cờ cần kiểm tra trong `SOURCE_SNAPSHOT`; bản nháp vẫn lưu được khi thiếu dữ liệu.
- Chuẩn hóa các mã lệch đã đối chiếu như `apnette` → `annette`, `billo` → `billow`; hai bản Flowborn phải chọn dạng trước khi nhập. Edras có chiêu chụp trùng/số chiêu không khớp tên ảnh: lưu mục capture riêng để kiểm tra, không dùng nó ghi đè nhầm mã chiêu chuẩn. Import nguồn capture một phần giữ các biến thể cũ chưa được thu thập; import mảng đầy đủ thông thường vẫn theo chính sách thay thế đã chọn.
- Ghép ảnh tài nguyên là thao tác riêng có duyệt trước. Chỉ trường ảnh đã ánh xạ mới upload. Ảnh mới đi qua media presigned upload và complete như các ảnh khác, không lấy đường dẫn dev làm URL ảnh đã xuất bản. Bỏ ánh xạ ảnh sẽ giữ ID ảnh đang có theo mã kỹ năng/trang phục. Bỏ qua file GIF và trang phục tài nguyên chưa có tên thay vì tạo dữ liệu xác minh giả.
- Màn duyệt chỉ dựng nội dung khác biệt và đường dẫn ảnh khi mở từng tướng. Upload checkpoint và job dùng cùng ID bất biến, gửi lại không nhân đôi tác vụ. Phản hồi command rỗng không bị coi là JSON hỏng; dọn checkpoint thất bại sau khi job đã được nhận không đảo trạng thái thành thất bại.

Ví dụ bộ dữ liệu ngày 17/10/2026 do người cung cấp xác nhận thuộc trước S4: dùng mùa **S3 2026**. Bộ này từng nằm ở mốc quan sát `s3-2026-observed`; ngày 12/12/2026 mốc đó bị bỏ, trang bị, phù hiệu, ngọc, phụ trợ chuyển về patch ra mắt của từng mục (hoặc 2021-01-19), tướng chuyển về 2026-08-26 (V115, xem `backend/docs/04-QUAN-LY-THI-DAU-VA-PAGE.md`). Hai patch S4 tham khảo là [29/09/2026](https://lienquan.garena.vn/chi-tiet-ban-cap-nhat-vet-nut-thoi-khong-29-09-2026/) rồi [15/10/2026](https://lienquan.garena.vn/dieu-chinh-giua-mua-pb-vet-nut-thoi-khong-15-10-2026/). Việc bổ sung mã patch hoặc lịch chưa biết không lấy ngày tạo record làm ngày phát hành.

Nếu đã gắn nhầm bản nháp đầu tiên vào S4, phần quản lý cho phép đổi mốc có xác nhận, version và kiểm tra chưa có lịch sử xuất bản; giữ các section và ảnh. Trang import hỗ trợ duyệt/chuyển nhiều bản nháp đủ điều kiện, báo lỗi riêng từng dòng.

Sau khi xác minh và xuất bản mốc ban đầu: tạo bản nháp kế thừa vào patch tiếp theo, cập nhật các phần có nguồn, rồi so sánh các bản đã lưu. So sánh có đánh dấu theo từ và chế độ hai cột; số chưa biết khác số 0. Không có bản nguồn trả `BASELINE_ONLY`, không dựng thay đổi hoặc gọi tướng là mới ra mắt. Chênh lệch snapshot không tự thành buff/nerf hay changelog: biên tập viên kiểm tra nguồn và ghi lịch sử gameplay bằng thao tác riêng.

Màn hình so sánh gom theo `skillKey`, mỗi kỹ năng có một bảng trước/sau. Thông số trùng giữa hồi chiêu, bảng cấp chiêu và mô tả không tạo nhiều thẻ; mô tả đầy đủ được mở rộng trong cùng khối. Loại tăng/giảm/điều chỉnh/làm lại chỉ lấy từ change set khớp chính xác cả revision nguồn và đích; đổi sang cặp đối chiếu khác không giữ nhãn cũ hoặc suy luận từ dấu số.

Nút **Màu thay đổi** cho chọn riêng màu tăng/giảm và lưu trên trình duyệt, đồng bộ các tab. Mũi tên và tên loại không đổi theo màu. Ảnh kỹ năng ưu tiên media đã gắn; khi thiếu có thể dùng ảnh tài nguyên hiện tại khớp chính xác tướng/slot/biến thể, được ghi rõ là ảnh tham chiếu. Không có ảnh phù hợp thì hiển thị ô giữ chỗ; thêm/xóa liên kết ảnh trên kỹ năng hiện có hiển thị cặp trước/sau.

Link thư mục và ảnh chụp kỹ năng gốc được giữ để mở đối chiếu. Ghi chú nội dung tính theo review_index của bộ nguồn, gồm mô tả bị cắt và dạng chưa thu thập; các ghi chú đo màu/thanh đánh giá không làm tăng số tướng cần rà soát. Thông tin nguồn lặp trong mỗi kỹ năng không tạo chênh lệch kỹ năng khi chỉ đổi chỉ số tướng hoặc tên file ảnh. Ngôn ngữ đang xem và ngôn ngữ đích biên dịch được giữ độc lập khi chuyển tab.

## Ảnh tướng và bậc trang phục

Ảnh của một tướng và trang phục của tướng đó sửa ngay trong trang tướng. Các trang gom riêng đã bỏ: `/hero/media`,
`/portraits`, `/media/head`, `/media/cover` và `/media/head-cover` chuyển về `/files`; `/media/badges` và
`/files?tab=badges` chuyển về `/skins/badges`; `/files?tab=sources` và `/files?tab=storage` chuyển về trang của chúng.
Tìm kiếm (`q`) đi theo.

**Bậc trang phục** (`/skins/badges`, mở từ nút cùng tên ở trang **Trang phục**): mọi nhãn xếp theo nhóm, bấm một nhãn thì
bên phải hiện hình, nhóm và các trang phục đang dùng. Đổi nhóm ở ô chọn là lưu ngay; bút chì cạnh tên nhóm sửa nhóm, dấu
cộng thêm nhãn vào nhóm đó. Mỗi ngôn ngữ có tên và icon SKIN_BADGE riêng, mã nhãn dùng chung; hiển thị ghi ngôn ngữ dự
phòng, bản dịch thiếu icon giữ ô trống, không mượn icon của ngôn ngữ khác.

Nhập tài nguyên hiện có bằng `research/character-images/import-images.py` với preview, apply,
verify và checkpoint cục bộ. Lưu vào bản nháp, không tự xuất bản. Xem README cùng thư mục để chạy lại.

Mã tướng quốc tế và khóa trang phục đã chuẩn hóa cùng file tài nguyên theo ADR-010. Importer
nhận alias cũ trước khi ghép dữ liệu; không đổi UUID hoặc upload lại chỉ vì đổi tên file.

## Kho trang bị dùng backend

Bốn thẻ `/items`, `/enchantments`, `/arcana`, `/spells` dùng chung một trang (`ArmoryPage`): danh sách bên trái, mục đang
mở bên phải; điện thoại xem danh sách rồi mở từng mục. Dữ liệu lấy từ backend qua TanStack Query. Nội dung gameplay theo
ruleset; tên, mô tả, hiệu ứng dạng chữ và nhãn chỉ số nằm trong từng bản dịch.

- **Danh sách** theo nhóm cửa hàng, hệ, màu hoặc loại. Các mục phía trên thu hẹp nó: Patch này (patch đang chạy có đổi),
  Thử nghiệm, Đang sửa. Bộ lọc và mục đang mở nằm trên địa chỉ (`?item=` nhận UUID hoặc mã).
- **Bản đang chơi và bản thử nghiệm.** Trang luôn đọc bản đang chơi; bản của patch sau chỉ hiện khi được chọn. Mục Thử
  nghiệm (`?list=coming`) gom mọi thứ patch đó làm: mới, làm lại, cân bằng, đã gỡ. Mở một mục từ đó thì địa chỉ có
  `patch=`, số cũ gạch bên cạnh số mới, **So hai bản** kê từng dòng khác nhau; dải dưới tên chuyển qua lại giữa hai bản.
  Patch sau chưa lên máy chủ thử nghiệm thì mục này tên là "Bản tới". Mỗi mục chỉ có một bản nháp, nên đang sửa bản này
  thì bản kia chỉ xem được.
- **Sửa tại chỗ.** Bấm bút của từng phần (phân loại, chữ, chỉ số, công thức, vị trí…), sửa rồi Xong. Phần sửa dở giữ trong
  trình duyệt khi sang mục khác. Thanh dưới cùng nói mục đang ở bản nào, hỏi lý do một lần, rồi **Lưu nháp** hoặc
  **Xuất bản**; mục đã xuất bản tự có bản nháp, không phải tạo trước. Bấm tên bản để xem bản đó đổi những gì.
- **Lý do.** Chỉ sửa chữ thì mặc định là bản dịch, còn lại là sửa dữ liệu; thay đổi trong game thì chọn patch.
- **Bảng cửa hàng** (`?view=board`): kéo món để xếp chỗ, nối hai chấm để ghép công thức, có Hoàn tác, lưu một lần cho cả
  bảng. Công thức chỉ lấy quan hệ đã xác nhận; đường nối tránh các ô và đi từ nguyên liệu tới món ghép ra.
- **Menu của trang**: tạo mục mới (mã lấy từ tên), sửa nhóm cửa hàng hoặc hệ phù hiệu, xếp thứ tự các hệ.

Máy chủ trả mỗi mục ở phiên bản mới nhất, kể cả phiên bản của patch chưa ra. Chỗ nào cần dữ liệu người chơi đang có (danh
sách, build đề cử, cảnh báo build) thì đọc qua `useCatalogVersions` hoặc `useLiveCatalog`, không dùng thẳng
`useWarehouseCatalog`.

Trang bị và phụ trợ có thể xuất bản dữ liệu nền **chưa rõ patch** khi đủ nội dung còn lại; không coi ngày nhập dữ liệu là
ngày cập nhật. Bản sửa nội dung hoặc bản dịch của dữ liệu nền giữ ngữ cảnh này. Khi có nguồn xác nhận, sửa với lý do là
patch đó rồi chọn bản nền đã xuất bản trong **Bản trước để đối chiếu**. Danh sách đối chiếu loại bản nháp, bản của patch sau,
chính bản đang ghi nhận và phụ trợ lưu trữ. Thay đổi trong game luôn cần patch cụ thể.

Importer `research/warehouse/import-warehouse.py` nhập tài nguyên hiện có và ảnh qua Media
presigned upload, giữ nguồn và checkpoint cục bộ. Bộ nguồn gồm 112 trang bị, 31 phù hiệu,
88 ngọc, 14 phụ trợ, 255 ảnh và 192 quan hệ nguyên liệu. Hai công thức chưa xác nhận và hai
viên ngọc thiếu chỉ số không được điền giả. Lần nhập đầu giữ tất cả ở DRAFT trong aov-standard,
chưa tự gán patch theo ngày thu thập. Chạy lại không upload lại ảnh đã hoàn tất hoặc ghi đè
bản nháp đã được chỉnh ngoài importer. Xem README cùng thư mục để kiểm chứng bằng `--verify`.

### Phụ trợ lưu trữ

- Phụ trợ vừa "cũ" vừa "đã gỡ" được xuất bản không rõ patch khi đủ các nội dung bắt buộc khác. Đây là hồ sơ lưu trữ, không
  coi là gameplay hiện hành.
- Người có quyền xuất bản ghi patch loại bỏ kèm link nguồn trong phần Lịch sử. Sự kiện hiện ở patch tương ứng, không sửa lại
  bản đã xuất bản.

### Bảng cửa hàng và thứ tự phù hiệu

- Chọn thẻ trang bị để chỉ hiện nhánh ghép liên quan. Nguyên liệu trực tiếp dùng nét liền đậm, nguyên liệu gián tiếp và món
  ghép lên dùng nét đứt mảnh có mũi tên; các đường ra từ một thẻ chung một trục rồi mới tách. Cột đầu chỉ có cổng ra, cột
  cuối chỉ có cổng vào. Thẻ rộng tối thiểu 220 px; màn hình hẹp cuộn ngang. Esc để ẩn đường nối.
- Thứ tự các hệ và thứ tự phù hiệu trong cùng cấp chỉnh bằng hộp kéo thả có ảnh và tên, có nút lên xuống và dùng được bằng
  bàn phím. Chỉ lưu khi bấm Lưu thứ tự; backend kiểm tra version và ghi cả nhóm trong một transaction. Mục mới đứng cuối nhóm.

### Lịch sử và đường dẫn tướng

Dữ liệu nền tách Thêm mới; patch trống không tạo lịch sử giả. Phần Lịch sử của mỗi mục có các bản theo patch và xác nhận
phân loại, nguồn sau xuất bản. Tóm tắt lịch sử theo locale riêng với gameplay.
Đánh giá tổng thể tướng được lưu riêng, không suy từ nhãn của kỹ năng/chỉ số.
URL chuẩn: /hero, /hero/new, /hero/import, /hero/:id, /hero/:id/translations; /hero/media chuyển về /files.
/publishing/* chuyển tiếp giữ query/hash. Trang phiên bản tách xem thay đổi khỏi form lịch thị trường.
Cấu hình tooltip của thuật ngữ và tham chiếu dùng backend chung, không thay thế snapshot gameplay trong backend.

### Chèn tham chiếu theo nhóm (tiếng Việt)

Bộ chọn `@` gồm Tướng, Trang bị, Phù hiệu, Bảng ngọc, Phụ trợ và Thuật ngữ, dùng ảnh Media và
bản dịch từ backend. Có thể tìm tên trực tiếp, hoặc nhập `@Trang bị kiếm`, `@Phù hiệu cứu`,
`@Ngọc xanh`; tìm không dấu cũng được. Bộ chọn từ toolbar có nút nhóm để chọn nhanh.
Thẻ nguồn lưu kind và khóa ổn định thay vì tên dịch. Backend V030 cho phép lưu tùy chỉnh của
các nhóm này; frontend wiki không được tích hợp cố định trong đợt này theo yêu cầu.

Danh mục biên tập lấy từ một request `GET /admin/reference-catalog?rulesetId=...`, giữ toàn bộ bản
dịch và asset ID, không tải preview đầy đủ từng tướng. Query key tách theo người đăng nhập và ruleset;
các thao tác tạo/sửa/xuất bản/import làm mới danh mục. Metadata icon dùng chung TanStack Query với
kho ảnh, tải khi hàng trong popup `@` sắp xuất hiện và cập nhật khi thay phiên bản ảnh. Popup giới hạn
chiều cao, cuộn trong toàn bộ kết quả; không đẩy phần nội dung bên dưới.

Văn bản thường không mở popup hoặc gọi API tìm theo từng từ. Tên tướng và thuật ngữ đầy đủ được
nhận diện thụ động theo danh mục, không tự đổi đoạn viết tắt như `flo` thành Florentino. Ô nhập
dùng CSS Custom Highlight sau khoảng nghỉ 350 ms để giữ nguyên văn bản, caret, undo và định dạng;
trình duyệt chưa hỗ trợ vẫn cho soạn văn bản bình thường. Gõ `@` hoặc bấm nút Tham chiếu mới mở
bộ chọn và chèn thẻ có danh tính cố định. Chỉ mục tên được chuẩn bị một lần cho mỗi danh mục/ngôn
ngữ; IME không bị ngắt để nhận diện giữa quá trình ghép chữ.

Đội tuyển và tuyển thủ lấy từ API Community có quyền `tournament:read`; tên đầy đủ pháp lý của
tuyển thủ không nằm trong danh mục này. Có tìm theo tên viết tắt/tên khác của đội và tra lại các
UUID đã chèn ngoài trang kết quả đầu tiên. Quốc gia dùng danh mục cờ đóng gói trong UI; chọn
tham chiếu sẽ chèn cả cờ và tên. Các mục này do nguồn sở hữu quản lý, không lưu vào thiết lập Wiki.
Khi xem công khai, tham chiếu Community chưa có danh mục công khai giữ nhãn và icon dự phòng,
không mở trang quản trị hoặc truy vấn hồ sơ nháp.

Các thuật ngữ cơ bản có màu mặc định thích ứng sáng/tối, như sát thương phép màu tím, vật lý màu
cam và hồi máu màu xanh. Màu tùy chỉnh được ưu tiên. Gạch chấm hiển thị dưới cả cụm từ, không
tách theo từng khoảng trắng.

### Nhập liệu giải đấu

`/tournaments` dùng API thật `/api/community/v1`, độc lập dữ liệu và quyền của Wiki. Proxy dev/preview
trỏ `COMMUNITY_API_TARGET` (mặc định `http://localhost:8082`). Phiên đăng nhập hiện tại cấp access token
qua Wiki BFF; token cần audience `community-service`. UI đọc quyền từ `/admin/me` của dịch vụ cộng đồng,
không suy quyền giải đấu từ quyền biên tập Wiki. Ba quyền là `tournament:read`, `tournament:write`,
`tournament:publish`; sau khi thêm quyền cần làm mới phiên đăng nhập.

Tạo hồ sơ đội/tuyển thủ, tạo giải rồi tạo trận BO. Mỗi ván có hai đội, bốn ô cấm mỗi đội và năm vị trí
Caesar, Rừng, Giữa, Rồng, Hỗ trợ; mỗi vị trí có đúng một tướng và tối đa một phụ trợ. Có thể lưu nháp khi
chưa đủ, danh sách phần thiếu được hiển thị trước khi xuất bản. Mùa/patch được chọn riêng trên từng
ván, không gán một patch cố định cho cả giải. Đổi phạm vi giữ các lựa chọn đang có; backend kiểm tra
lại tham chiếu khi xuất bản. Tham chiếu chưa có trong Wiki được ghi bằng tên thủ công và đánh dấu
chưa liên kết, không tự xuất bản dữ liệu Wiki để tạo ảnh.

Danh sách đội và tuyển thủ lọc theo quốc gia bằng query `country`.
Logo có thể tải trực tiếp bằng quyền `media:write`: Media cấp URL ký, trình duyệt tải byte thẳng lên kho,
hoàn tất kiểm tra rồi lưu URL CDN bất biến vào hồ sơ đội. URL nguồn trước đó được giữ trong nguồn gốc ảnh.
Giải đấu dùng cùng luồng tải logo. Tên khác của đội được nhập cách nhau bằng dấu phẩy, tìm kiếm chung
với tên và mã nhưng không thay tên chính.
Hồ sơ tuyển thủ có tên khác, quốc gia và ảnh tùy chọn; ảnh dùng cùng luồng Media, không thay ảnh đại diện
của tài khoản quản trị. Tìm kiếm hỗ trợ tên thi đấu, họ tên, tên cũ và cách nhập không dấu.

Đội hình của một đội ở từng giải được sửa trong bước Đội & đội hình của giải đó; dữ liệu thuộc bộ ba giải/đội/tuyển thủ, không có trường đội hiện tại toàn cục. Vị trí chưa
có nguồn giữ `null`, trạng thái chưa rõ giữ `UNKNOWN`; dự bị và không tham dự được ghi riêng. Nguồn và
mức kiểm chứng tách khỏi vị trí, ngày tham gia có thể chưa biết. Đổi phạm vi hoặc đóng phần chỉnh sửa
khi còn thay đổi chưa lưu có cảnh báo; nội dung được ghi qua `/admin/roster-memberships`.
Danh sách giải có thẻ tổng quan ngay cả khi chưa ghi trận. Giải đa thị trường không tự suy ra thị trường
gameplay của ván: khởi tạo ở Quốc tế và hiển thị nhắc chọn đúng thị trường theo nguồn; mùa/patch vẫn để trống.

Nút Xóa trong hồ sơ và trên từng dòng đội hình kiểm tra số liên kết trước khi xác nhận chuyển vào thùng rác.
Mục còn được sử dụng không thể xóa; các liên kết Mở đưa tới dữ liệu cần xử lý. Không xóa dây chuyền đội,
tuyển thủ hoặc trận liên quan. Menu ba chấm trên trang chọn Thùng rác (`state=deleted`), đổi loại mục và
tìm tên/mã để khôi phục. Cần khôi phục các mục cha trước thành viên/trận/ván. Mã vẫn được giữ sau khi xóa.
Ván đã từng xuất bản giữ lịch sử và chỉ có thể gỡ công khai, không được xóa. Mỗi thao tác dùng đúng phiên
bản đã kiểm tra; thay đổi đồng thời yêu cầu tải lại thay vì ghi đè.

Phân hạng, loại giải, hình thức và trạng thái là thông tin bổ sung. Không tự xác định trạng thái hoặc đội vô
địch theo ngày. Đội vô địch, á quân và tỷ số trận cuối ghi ở bước Chung cuộc (`placements`); form giải không còn
nhóm "Kết quả". Kết quả mà lần nhập dữ liệu cũ đã ghi (`result`) được giữ nguyên khi lưu giải, vì Stream vẫn đọc
nó khi bảng chung cuộc chưa có đúng một đội hạng nhất. Mức kiểm chứng tách nguồn chính, nguồn phụ đã đối chiếu,
bản lưu, báo chí và chưa xác minh; không tự coi phân hạng hoặc kết quả từ nguồn phụ là thông tin chính thức.
Trận BO có thể ghi kết quả cuối cùng kèm nguồn ngay cả khi chưa thu thập từng ván; không tự tạo ván từ
tỷ số. Kết quả hoàn tất cần một đội đạt số ván thắng của thể thức, đội còn lại ít hơn.

Danh sách trận nhóm Playoffs và các lượt vòng bảng, sắp theo lịch thi đấu mới nhất. Mỗi thẻ có logo
hai đội, tỷ số, biểu tượng đội thắng và nút nguồn riêng. Bộ lọc `result=recorded|missing` phân biệt
đã có hoặc chưa có kết quả; không suy ra đang trực tiếp, đã xuất bản hay đã kết thúc từ ngày thi đấu.
Tìm kiếm hỗ trợ tên đội đầy đủ, viết tắt, tên khác và tiếng Việt không dấu. Những vòng tự đặt tên hoặc
chưa có lịch vẫn được giữ trong danh sách.

Mục Nhập dữ liệu nhận JSON `schemaVersion: 1`, tối đa 1 MB, có bước xem trước tên và thao tác của
từng mục trước khi ghi. Gói hồ sơ chứa `teams`, `players`, `tournament` và `rosters`; gói trận chứa
`series`. Mỗi mục có `content`; liên kết dùng `tournamentCode`, `teamCode`, `playerCode`, `teamACode`
và `teamBCode` thay vì UUID của máy khác. Đội hình có thể lấy mã giải chung từ `scope.eventCode`. Dòng đội hình nhận dấu `captain` (true/false) đặt cạnh
`content` như gói Liquipedia, hoặc trong `content`; dòng không có dấu giữ đội trưởng đang lưu.
Nhập gói hồ sơ trước gói trận nếu các danh tính cha chưa có. Gói mẫu và bằng chứng nằm trong bộ tệp nguồn
`esports-2026-post-apl` (thư mục `aog-sample/`); `pnpm sources:sync pull` kéo về `resources/esports/2026-post-apl/` khi cần.
Kiểm thử đọc mẫu nhỏ cùng dạng trong `tests/fixtures/registry-import/`; sau khi kéo dữ liệu, `pnpm check:source-data`
kiểm tra trên bộ đầy đủ.

Chương trình đối chiếu cả dữ liệu đang dùng và thùng rác theo mã; riêng đội hình đối chiếu bộ ba
giải/đội/tuyển thủ. Chỉ khôi phục những mục có trong file, giữ UUID và giữ ảnh hiện có nếu URL ảnh
đầu vào là `null`. Mục không đổi được bỏ qua. Quá trình chạy tuần tự trong trình duyệt và dừng
khi gặp lỗi; các mục đã lưu vẫn được giữ, có thể nhập lại cùng file để tiếp tục. Không tự xuất bản,
không xóa mục ngoài file và không tạo ván đấu từ tỷ số tổng. Giữ trang mở trong lúc nhập.

Ngọc/phù hiệu phân biệt “Chưa thu thập”, “Nguồn không hiển thị”, “Đã quan sát rõ”. Hai trạng thái đầu
không phải cấu hình trống. Khi biết đầy đủ, nhập số viên từng loại ngọc và nhánh/cấp của phù hiệu.
Phần build của một tuyển thủ nằm trên một bảng: phụ trợ, năm ô phù hiệu quanh ô chính, vòng ngọc và trang bị đã lên.
Bấm một chỗ trên bảng thì phần đó mở bên dưới, gợi ý của tướng nằm trên cùng. Ảnh danh mục chỉ hiện khi bấm một ô, và
chỉ có lựa chọn hợp với ô đó: ô Chính III mở phù hiệu cấp III của mọi nhánh, Chính II và Chính I mở cấp đó của nhánh
chính, ô Phụ mở cấp I và II của nhánh khác; mỗi màu ngọc mở ngọc cấp III của màu đó. Máy tính mở ô thành khung nổi,
điện thoại mở thành tấm kéo lên dưới video. Chọn xong thì ô đóng và con trỏ về lại ô.

Trang bị của một tuyển thủ là danh sách các món đã lên (`build`, chỉ cấp 2 và 3), ghi ở phần "Trang bị đã lên". Mỗi
món ghi một lần, nhiều nhất 24 món, không cần thời điểm; hộp "Ghi kèm lúc video" chỉ gắn giờ khi được bật. Bấm một
món để đổi thứ tự, bỏ, nâng lên món khác, ghi các món đã ghép thành nó (nhiều nhất ba) và thời điểm có món; "Nâng
lên" và "Lên từ" gợi ý theo công thức của Wiki. Không còn phần ghi sáu ô cuối ván hay "Mốc trang bị theo thời gian"
(01/12/2026). Ván cũ chưa có danh sách mà có ảnh chụp trang bị trong phút cuối thì các món đó đứng sẵn trong danh
sách như đã lên; lần sửa đầu tiên ghi chúng thành danh sách. Các ảnh chụp cũ vẫn được giữ, món thấy trong đó hiện ở
nhóm "Đã thấy" của danh mục. Mọi thay đổi hoàn tác được ở dòng trạng thái. Sáu ô trong Đội hình theo điều nguồn cho
thấy tại lúc đang xem; đã có danh sách mà nguồn không cho thấy gì, hoặc ván đã hết, thì là các món còn giữ.

Màn ghi trận lưu từng thay đổi vào bản nháp của ván ngay khi ghi. Xuất bản chốt nội dung, tên/ảnh tham chiếu
và mốc gameplay để người xem Stream không bị thay đổi theo các lần chỉnh Wiki sau đó. Sửa nháp không tác động
bản công khai; "Ngừng xuất bản" giữ bản nháp và lịch sử để sửa rồi xuất bản lại. Kiểm tra luồng này bằng
`pnpm --filter @aov/admin-aov test` trong thư mục `frontend`.

Ván thiếu tuyển thủ, phụ trợ, lượt cấm hoặc thời lượng vẫn xuất bản được; trang công khai ghi phần đó là chưa
rõ. Bước Công bố của giải và bảng Xuất bản của màn ghi trận chia các ván chờ xuất bản thành hai nhóm, mỗi nhóm
một nút: đủ dữ liệu, và xuất bản được, còn thiếu; hộp xác nhận của nhóm sau nêu phần sẽ hiện là chưa rõ.
Ván chưa xuất bản được khi chưa đủ mười tướng, chưa ghi đội thắng, hoặc máy chủ còn báo mục thiếu hay sai;
bước Công bố kê các lý do, bảng Xuất bản mở đúng chỗ ghi từng mục. Phần "Ván n, từng mục" gập dưới bảng đó gắn
nhãn "bắt buộc" cho mục còn chặn, "nên có" cho mục để trống thì hiện là chưa rõ, "tùy nguồn" cho phần còn lại.
Sau khi xuất bản, trận vẫn nêu mục còn thiếu để bổ sung rồi xuất bản lại.

## Giải đấu và dòng thời gian ván

- `/tournaments` và `/tournaments/:id`: xem [Trang Giải đấu](#trang-giải-đấu). `/tournaments/trash`: thùng rác để khôi phục
  bản ghi đã xóa.
  Hồ sơ của đội và tuyển thủ nằm ở trang Đội và tuyển thủ (`/teams`, `/players`); đường dẫn `/tournaments/registry` cũ
  chuyển về đó.
  Bản ghi thi đấu của một đội và các tuyển thủ trong đội hình của giải được sửa từ biểu tượng bút ở dòng đội trong tab
  Đội: bảng mở ra hiển thị logo, ảnh và thông tin chỉ đọc, mỗi mục có bút riêng mở form với Lưu/Hủy, rời form
  còn thay đổi thì hỏi trước khi bỏ.
- Phần Chung cuộc của tab Trận đấu đặt kết quả và thứ hạng đã ghi cạnh điều các trận cho biết (`src/features/competition/workspace/`,
  `final-state.ts` và `placements.ts`). Nhãn của phần này: "Đã đủ n đội",
  "n gợi ý chưa điền", "Kết quả chưa khớp", "x/y đội có hạng", "Có kết quả, chưa có thứ hạng", "Có giải thưởng, chưa có
  thứ hạng", "Giao hữu, không xếp hạng", "Chờ giải kết thúc" hoặc "Chưa có".
- Thứ hạng gợi ý đọc từ giai đoạn cuối mà mỗi đội đã đá. Ở nhánh đấu là vòng của trận thua cuối, kèm đối thủ và tỷ số
  trận cuối; chỗ kế hoạch không nối trận thì xếp trận theo giờ đấu và theo vòng, hai cách cho hạng khác nhau thì để
  trống. Ở vòng tròn là hạng trong bảng xếp hạng. Kết quả chưa nói rõ (bảng của giải chưa xong, nhiều bảng mà không có
  trận quyết định, trận hòa làm đổi thứ tự…) thì nêu lý do, không đoán.
- Có hai cách điền. "Điền n thứ hạng" thêm ngay các đội chưa có trong bảng, không sửa dòng đã ghi và không thêm tiền
  thưởng. "Thay n hạng lệch" hỏi trước, nêu hạng cũ → mới; tiền thưởng đi theo đội. Khi các trận cho thấy đội vô địch
  hoặc á quân khác với kết quả đã ghi thì cả hai nút ẩn đi, bước nhắc kiểm tra các trận cuối trong lịch trước.

### Màn xem và ghi trận

- `/tournaments/:id/matches/:seriesId` xem và ghi cả trận trên **một video YouTube chính thức** (IFrame API, không sao
  chép video). "Xem | Ghi" ở đầu màn đổi `?edit=1` (cần `tournament:write`). Link cũ `/games/:gameId` chuyển về trang
  trận với `?game=`. `?t=giây` mở video ở giây đó, trên khung là ván chứa giây đó hoặc ván ngay trước nó; `?view=data`
  mở phần Ván đấu. Ba tham số này đọc một lần rồi rời khỏi địa chỉ.
- **Bố cục.** Bên trái là hình, hàng điều khiển, thanh toàn video và đường thời gian; bên phải là khung ghi: các ván, ba
  phần Đội hình, Diễn biến, Ván đấu, nội dung của phần đang mở và chân khung. Từ 900px cả màn vừa một cửa sổ,
  chỉ nội dung khung ghi cuộn; hẹp hơn thì một cột (`frontend/docs/RESPONSIVE.md`). Không gì nổi đè lên hình.
- **Điều khiển video** chỉ có ở hàng dưới hình: mốc trước, −10, phát, +10, mốc sau, vị trí (bấm để gõ giây cần tới), âm
  lượng, tốc độ, "Hàng nút của YouTube", mở trên YouTube, toàn màn hình. Hàng hẹp thì các nút cuối vào menu `⋯` của chính
  hàng. Vị trí kéo ở thanh toàn video (đi xa) hoặc đường thời gian (đi gần). Vị trí nhớ theo trình duyệt cho từng trận,
  âm lượng nhớ theo trình duyệt, tốc độ nhớ tới khi đóng tab.
- **Trình phát** (`components/game/match-video.ts`): cả trận dùng một trình phát, không tự phát. Chọn ván cùng video chỉ
  tua; ván có video khác thì nạp vào chính trình phát đó, nên khung video không bị tạo lại. Yêu cầu tua lúc đang tải được
  giữ tới khi trình phát sẵn sàng. Video chưa phát lần nào chỉ được yêu cầu phát, từ giây trình phát được tạo, hoặc nạp
  lại ở giây khác; cần đứng hình thì chạy không tiếng tới khung hình đầu rồi dừng. Lý do: dừng trước khung hình đầu để
  lại khung đen, còn tua trước đó thì khung đen trong 6 trên 37 lần đo ngày 25/11/2026 (Edge chạy không cửa sổ). Sau 6
  giây chưa có khung hình nào và chưa tải được gì thì trình phát được tạo lại, vì không lệnh nào gỡ được khung đã đứng;
  vẫn không được thì ảnh bìa của YouTube trở lại, bấm phát là thử lại.
- **Giây của trình phát.** Trước khung hình đầu trình phát báo 0, số đó bị bỏ qua. Sau khi tua, mười lần đọc đầu (khoảng
  2,5 giây) còn báo chỗ cũ cũng bị bỏ qua, để ván trên khung không bị kéo theo. Đang chờ dữ liệu vẫn tính là đang phát.
  Video đã ghi xong dừng trước khi hết 1 giây, vì YouTube che hình khi video hết.
- **Chữ của YouTube trên hình.** "Hàng nút của YouTube" (chất lượng hình, phụ đề) cần trình phát mới, đứng đúng giây và
  giữ phát hoặc dừng. Tên video, "More videos" và logo YouTube phủ lên hình khi bắt đầu phát, khi tua lúc đang phát và khi
  con trỏ đi qua hình; chúng ẩn sau khi video chạy 4 đến 6 giây, dừng sớm hơn thì ở lại. Cần đọc mép dưới của hình thì để
  video chạy thêm vài giây rồi dừng; tua khi đang dừng không gọi chúng lại.
- **Ván trên video.** Ván có chỗ trên trục khi trỏ tới video đang mở và đã ghi giây vào trận hoặc giây bắt đầu cấm chọn;
  ván chưa có mốc mang dấu máy ảnh gạch và không được tự xếp chỗ. Video vào ván nào thì ván đó lên khung, giữa hai ván thì
  ván trước ở lại, đang mở biểu mẫu hoặc bảng thì giữ nguyên. Diễn biến lưu theo đồng hồ ván và quy đổi sang giây video,
  gồm phần mở đầu và các đoạn tạm dừng.
- **Thanh toàn video** vẽ mọi ván (cấm chọn gạch chéo), mốc của hai đội và khoảng đang xem. Video từ 4 giờ 30 phút trở lên
  chứa cả ngày đấu được cắt theo trận; nút "Trận này" đổi sang "Cả video". Nút khoảng ("14 phút") đổi giữa giai đoạn của
  ván và cả video, − và + đổi từng nấc.
- **Đường thời gian** có làn của đội bên xanh và bên đỏ của ván đang chọn, trục giữa mang bốn mốc của ván (bắt đầu cấm
  chọn, chốt đội hình, vào trận, kết thúc) và hai mép của mỗi đoạn tạm dừng. Đoạn tạm dừng phủ vàng gạch chéo lên hai
  làn, trên trục ghi thời lượng; đoạn đang ghi bằng phím P lớn dần theo video. Mốc trên làn là mục tiêu, hạ gục và trang
  bị cấp 3, xếp nhiều hàng khi chật. Bấm để tua, bấm đúp vào làn để ghi cho đội đó, kéo mốc hoặc mép tạm dừng để đổi
  giây (video chạy theo, Esc trả lại), Ctrl và lăn chuột để phóng. Khoảng xem tự theo giai đoạn của ván cho tới khi
  người ghi phóng tay.
- **Khung ghi** mở phần hợp với điều video đang chiếu (cấm chọn và chờ vào trận mở Đội hình, đang đấu mở Diễn biến) cho
  tới khi người ghi chọn một phần; chấm vàng là phần còn thiếu. Dấu trên số ván: tam giác là đã sửa sau khi xuất bản hoặc mốc chồng ván khác, máy ảnh
  gạch là chưa đặt mốc, vòng là đang ghi, chấm đặc là đủ dữ liệu chờ xuất bản. `+N` là ván tỷ số nói có mà chưa ghi.
  - Đội hình: dưới tên hai đội là bàn cấm chọn theo thứ tự lượt (hàng cấm trên hàng chọn, nút ⇄ giữa hai hàng cấm đổi
    bên), rồi hai đội đối mặt theo đường. Còn lượt chưa ghi, hoặc bấm một lượt đã ghi để sửa, thì ô chọn tướng hiện: bên
    cạnh các đường khi khung ghi rộng từ 760px, giữa bàn cấm chọn và các đường khi hẹp hơn (lưới tướng cuộn trong khung
    riêng để các đường vẫn gần). Ô chọn chỉ có tướng được phép; Enter lấy tướng đầu tiên. Lượt chỉ giữ thứ tự, không có
    giây video riêng; video chỉ đánh dấu lúc bắt đầu cấm chọn và lúc chốt. Đội bên phải đọc từ phải sang trái, tướng bị
    cấm mang cùng dấu cấm với Stream (`BAN_FACE`, `DRAFT_ROW` trong `@aov/ui/components/draft-marks`). Ván có mười tướng
    mà chưa có thứ tự lượt thì bàn hiện tướng như đã ghi, "Ghi 18 lượt" mới mở ô chọn; các lượt gom trong trình duyệt
    (`esports:pending-turns:<gameId>`) và lưu một lần khi đã gọi tên đủ các tướng đã ghi, vì lưu từng lượt sẽ bỏ chúng.
    Chỗ tên là ô chọn tuyển thủ; bấm ảnh để đổi tướng trong đội; bấm phụ trợ, phù hiệu, ngọc hoặc trang bị mở phần sửa
    của tuyển thủ đó thay chỗ bảng, dải mười khuôn mặt chuyển sang người khác và giữ nguyên phần. `⋯` của mỗi đội ghi mốc
    video cho cả đội và chép từ ván trước.
  - Diễn biến: sáu phím Trụ, Rồng, Tà thần của hai bên ghi ngay ở giây đang xem; "Diễn biến khác" mở biểu mẫu hạ gục, mục
    tiêu, trang bị, khoảnh khắc. Danh sách chạy theo video; bấm một dòng để tới, dời 1 giây, sửa, xóa, chép liên kết. Trang
    bị cấp 1–2 nằm sau "Lọc". Dưới nút giao tranh là "Tạm dừng" (phím P): bấm lúc đồng hồ game đứng, bấm lại lúc game
    chạy tiếp là ghi đoạn tạm dừng; giữa hai lần bấm có dòng vàng "Đang dừng ở …" với Hủy, Chạy lại và "Đội xin dừng"
    (hai nút đội, bấm lại để bỏ): đội chọn ở đó được ghi cùng đoạn. "N lần dừng" mở danh sách ở tab Ván đấu.
  - Ván đấu: đội thắng, MVP, bốn mốc (lấy giây đang xem hoặc gõ), đồng hồ game, tạm dừng, video của ván hoặc của cả trận,
    phiên bản game, bản công khai, xóa ván. Mỗi đoạn tạm dừng một dòng: đồng hồ game lúc dừng (bấm để tới), thời lượng (ghi "1 phút 30 giây", không ghi kiểu đồng hồ),
    hai nút đội xin dừng (đội đã ghi tô màu bên của đội), hai giây video, Sửa và Xóa; "Thêm" mở biểu mẫu hai giây video
    (gõ hoặc Lấy). Đội xin dừng ghi từ AIC 2026; ván trước đó để trống. Trên đường thời gian, thời lượng của đoạn có đội
    mang màu bên của đội đó và đầu đoạn có dấu ⏸ trên làn của đội xin dừng, như phòng xem trên Stream. Đoạn trùng đoạn khác, nằm ngoài ván hay
    kéo qua lúc kết thúc thì bị từ chối kèm lý do. Đoạn tạm dừng thuộc về video: thêm, sửa hay xóa một đoạn thì diễn
    biến, giao tranh, trang bị, các đoạn tạm dừng khác và lúc kết thúc vẫn đứng yên trên video, chỉ giờ game của chúng
    được tính lại (thời lượng ván ngắn đi đúng bằng phần dừng thêm). Điều đã ghi nằm trong đoạn mới thì về lúc game
    dừng. Đồng hồ game đọc từ màn hình cũng ghi tạm dừng theo cách này.
- **Dòng trạng thái** nói việc vừa lưu kèm Hoàn tác (tới 20 thay đổi của ván, Ctrl Z) và lý do một việc chưa làm được.
  Từ 900px nó nằm trên đầu màn, cạnh "Xem | Ghi" và Xuất bản (hẹp thì Hoàn tác chỉ còn biểu tượng); màn hẹp hơn giữ nó
  ở đầu khung ghi. Lỗi lưu kèm "Tải bản mới" vẫn ở chân khung.
- **Chân khung** có đúng một bước tiếp theo theo điều đã ghi và vị trí video (phím G): bắt đầu cấm chọn, chốt đội hình,
  vào trận, kết thúc kèm đội thắng, bỏ qua giờ nghỉ, phần còn thiếu. Nút ghi giây nào thì nêu giây đó. Khi chỉ còn xuất
  bản, chân khung không vẽ nút riêng: dùng nút Xuất bản trên đầu màn (số ván chờ nằm trong ô vàng; điện thoại: trong
  `⋯`), G vẫn mở bảng đó. Không có gì để nói thì chân khung ẩn.
- Ba bảng thay chỗ nội dung khung ghi, đóng bằng Esc: Xuất bản, Ghi nhanh (các ván chỉ biết đội thắng), Trận này (vòng,
  nguồn, sửa trận, chép liên kết và danh sách phím tắt, mở bằng `?`). Phím tắt tắt được bằng công tắc phím tắt của Admin
  và không có trên màn hẹp.
- Mọi thay đổi lưu thẳng qua `PUT /admin/games/{id}` của community-service: hạ gục, mục tiêu, khoảnh khắc và đoạn
  tạm dừng vào `timeline`; trang bị đã lên vào `build`, mua/bán vào `equipmentEvents` của tuyển thủ; link video, giây
  bắt đầu và thời lượng vào các trường của ván. Các lần lưu được xếp hàng theo phiên bản; xung đột với người sửa khác
  hiện lỗi kèm nút tải bản mới. Ván đã xuất bản chỉ thay đổi bản nháp cho tới khi xuất bản lại.
- Icon mục tiêu lớn (Caesar, Rồng, trụ, nhà chính) là icon game đã tải lên bản đồ chiến trường 5v5 trong Chế độ chơi:
  trang trận đọc bản đồ đó rồi đưa icon xuống qua `ObjectiveArt`. Chưa đọc được (hoặc không có quyền xem Chế độ chơi) thì
  hiện ký hiệu vẽ của Wiki. Stream lấy cùng icon từ bản đồ đã xuất bản.
- Cần chạy community-service bản có trường `timeline`; bản cũ bỏ qua trường lạ và UI sẽ báo cần khởi động lại.
- Thành phần trong `src/features/esports/components` và `model` không phụ thuộc API/phiên admin để dùng lại cho trang
  công khai; trang chỉ đọc chỉ cần bỏ quyền ghi.
- Xem nhanh bằng dữ liệu giả lập khi Vite dev đang chạy: `/tests/fixtures/esports.html`, thêm `?view` để xem chế độ chỉ
  đọc, `?match=` (`new`, `new-unlinked`, `unlinked`, `drafting`, `live`, `imported`, `videos`, `gone`, `score`, `clash`)
  để xem trận ở trạng thái khác. Kiểm thử: `pnpm --filter @aov/admin-aov test`.
