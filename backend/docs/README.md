# Tài liệu backend

Đọc [hướng dẫn chạy service](../wiki-service/README.md) nếu cần khởi động ứng dụng. Các tài liệu ở đây
giải thích sản phẩm, hợp đồng dữ liệu và những quyết định thiết kế; không thay thế code hoặc báo cáo
kiểm thử thực tế.

## Đặc tả và hướng dẫn

| Tài liệu | Nội dung và cách dùng |
|---|---|
| [01 — Đặc tả dự án](01-BAN-DAC-TA-DU-AN.md) | Nghiệp vụ, quyền, vòng đời dữ liệu, mùa/patch và quy tắc xuất bản |
| [02 — Database](02-DATABASE-DU-AN.md) | Ownership schema, bảng, ràng buộc, migration và tính nhất quán |
| [03 — API](03-API-DU-AN.md) | Hợp đồng API, versioning, lỗi và quy tắc endpoint |
| [Tái cấu trúc application services](TAI-CAU-TRUC-APPLICATION-SERVICES.md) | Theo luồng catalog, Hero import và lịch release; các bất biến khi sửa tiếp |
| [Ghi chú Spring Boot 4](NOTE-SPRING-BOOT-4.md) | Ghi chú khởi đầu và ví dụ tham khảo; có những đề xuất lịch sử chưa phản ánh trạng thái hiện tại |

Bộ 01/02/03 là đặc tả nghiệp vụ hiện hành. Cấu trúc thư mục và các quyết định tổ chức mới theo
[ADR-013](adr/ADR-013-backend-organization.md). Khi sửa hợp đồng, cập nhật đặc tả và kiểm thử cùng
thay đổi; không tự chọn hành vi khác chỉ vì tài liệu cũ và code chưa khớp.

OpenAPI được sinh từ interface HTTP `*Api` và mapping của controller. Xem cách lấy JSON/YAML có
phân quyền trong [README service](../wiki-service/README.md#api-và-openapi). Bản sinh khi kiểm thử nằm
trong `target/openapi/`, không được xem là một đặc tả thủ công cần sao chép ngược vào tài liệu này.

## Quyết định kiến trúc

| ADR | Quyết định |
|---|---|
| [006](adr/ADR-006-object-storage-s3.md) | Object storage tương thích S3, presigned upload và quyền sở hữu Media |
| [007](adr/ADR-007-admin-auth-gateway.md) | Form đăng nhập admin qua backend và Keycloak |
| [008](adr/ADR-008-shared-user-profiles.md) | Hồ sơ người dùng dùng chung |
| [009](adr/ADR-009-DURABLE-HERO-IMPORT.md) | Import Hero chạy bền ở backend |
| [010](adr/ADR-010-canonical-character-identifiers.md) | Mã định danh nhân vật và ảnh |
| [011](adr/ADR-011-shared-terminology.md) | Thuật ngữ và tham chiếu dùng chung |
| [012](adr/ADR-012-reference-read-model-cache.md) | Projection danh mục và Redis cache có thể bỏ qua |
| [013](adr/ADR-013-backend-organization.md) | Tổ chức backend, cấu hình local và cổng kiểm tra kiến trúc |
| [014](adr/ADR-014-public-assets-private-staging.md) | Bucket assets công khai và vùng upload/import riêng tư trên R2 |
| [015](adr/ADR-015-manual-tournament-recording.md) | Backend giải đấu độc lập, dữ liệu quan sát và snapshot theo mùa/patch của từng ván |
| [016](adr/ADR-016-patch-note-changes.md) | Ghi thay đổi tướng từ ghi chú cập nhật và suy ra dữ liệu patch cũ |
| [017](adr/ADR-017-media-owner-catalog.md) | Danh mục chủ sở hữu ảnh: chuẩn hóa tên, đổi tên và gộp |
| [019](adr/ADR-019-video-theo-doi-tuong.md) | Gắn nhiều video cho tướng, kỹ năng, trang phục và kho trang bị; nhập dữ liệu thu thập |
| [020](adr/ADR-020-ty-gia-va-hien-thi-tien.md) | Lịch sử tỷ giá theo ngày, job lấy tỷ giá định kỳ và hiển thị tiền theo đơn vị người dùng chọn |
| [021](adr/ADR-021-dong-goi-chay-mot-may.md) | Đóng gói toàn hệ thống trên một máy: Keycloak ở `/idp/`, tách địa chỉ công khai và nội bộ; từ 17/11/2026 ảnh và upload đi thẳng R2, stack nhận lại database và bucket của dev, backup media chép R2 ra đĩa |
| [022](adr/ADR-022-wiki-static-prerender.md) | Prerender tĩnh cho Wiki công khai: tiêu đề, xem trước, sitemap từ dữ liệu đã xuất bản, địa chỉ kho trang bị theo path |
| [023](adr/ADR-023-che-do-choi-va-tuong-tac-doi-hinh.md) | Chế độ chơi, cẩm nang Cờ Liên quân, đội hình cộng đồng và lượt thích trong `wiki-service` |
| [024](adr/ADR-024-tuong-nhieu-dang.md) | Tướng nhiều dạng (Flowborn): tướng danh mục chứa các dạng chơi được, mỗi dạng giữ danh tính và lịch sử riêng |
| [025](adr/ADR-025-thong-ke-dau-hang.md) | Bản chụp thống kê đấu hạng: đọc từ ảnh Bảng Phân Bậc Tướng, mỗi giá trị có ảnh dẫn chứng và trạng thái duyệt |
| [026](adr/ADR-026-build-de-cu.md) | Build đề cử theo tướng: module `build`, trang ngọc và bộ phù hiệu dùng chung theo nội dung, lần chụp có duyệt và xác nhận |
| [027](adr/ADR-027-thu-vien-anh-tuong.md) | Thư viện ảnh của tướng: ảnh theo bản tính khi đọc, ảnh gắn thêm cho icon chiêu trước khi làm lại, sticker và ảnh sự kiện |
| [028](adr/ADR-028-account-security-settings.md) | Cài đặt bảo mật tài khoản: mã email đổi mật khẩu, phiên đăng nhập, xác thực hai bước |
| [029](adr/ADR-029-danh-gia-tuong.md) | Đánh giá tướng: số liệu đấu hạng đã xác nhận, 34 đặc điểm có hay không theo bảy nhóm, lưu trong phần kỹ năng do biên tập viên xác nhận và hiện thành nhãn của kỹ năng, nhận định do người viết trong hồ sơ; không tự tính điểm, không xếp hạng |
| [030](adr/ADR-030-tep-nguon-va-dung-luong-r2.md) | Tệp nguồn riêng tư trên R2 (ảnh đối chứng, dữ liệu nhập), theo dõi dung lượng so với gói miễn phí, bỏ `resources/` khỏi git |
| [031](adr/ADR-031-ma-dung-chung-cua-bon-kho.md) | Mã thuần giống hệt ở bốn module kho (giới hạn trang, cắt trang, thứ tự patch) vào `platform` hoặc contract của `patch`; luồng nghiệp vụ giữ riêng (bổ sung ADR-013) |
| [032](adr/ADR-032-lien-ket-ban-ghi-thi-dau.md) | Liên kết giữa các bản ghi thi đấu: ê-kíp phát sóng, ban huấn luyện, MVP, đội của giải thưởng, giải của mốc lịch sử, tổ chức chủ quản; kiểm tra id khi lưu, chặn xóa, điền ngược bằng script có duyệt |
| [035](adr/ADR-035-theo-doi-ghi-chu-cap-nhat.md) | Theo dõi bài cập nhật chính thức và máy chủ thử nghiệm của các nhà phát hành: lịch theo nguồn (mặc định 08:00 mỗi ngày), hộp bài trong Admin, `page-reader` cho trang tin Indonesia |
| [036](adr/ADR-036-chi-so-tuong-mac-dinh-chung.md) | Chỉ số tướng: mặc định chung không theo patch (`hero.stat_rule`, có giới hạn), tăng theo cấp trở lại, một thuật ngữ cho mỗi chỉ số |
| [037](adr/ADR-037-dich-bai-dang-stream.md) | Dịch bài đăng Stream bằng Claude Haiku 5.5 trong `community-service`: thuật ngữ đọc từ danh mục công khai của wiki-service, chữ trong ảnh, kiểm tra câu trả lời, lưu theo bài và ngôn ngữ, giới hạn giờ và ngân sách tháng |
| [038](adr/ADR-038-phat-hanh-patch-giua-cac-thi-truong.md) | Một thời điểm phát hành cho mọi thị trường (kế hoạch cả patch, ngoại lệ từng nơi), nguồn theo khu vực, video của patch (xem trước, tổng hợp, trải nghiệm) |
| [039](adr/ADR-039-duong-dan-wiki-theo-ngon-ngu.md) | Đường dẫn Wiki theo ngôn ngữ (`/vi/tuong/ngo-khong`, `/en/hero/wukong`): từ mục và slug theo ngôn ngữ, bảng slug của từng module (V093), slug cũ giữ mãi, chỉ mục `/slugs` và API đổi slug |
| [040](adr/ADR-040-xep-hang-tuong-theo-dac-diem.md) | **Bị thay 29/11/2026.** Xếp hạng tướng trong từng đặc điểm theo thứ tự biên tập viên tự sắp; chủ dự án bỏ phần hạng, V098 xóa `hero.hero_trait_order`, đặc điểm chỉ còn là nhãn (ADR-029) |
| [041](adr/ADR-041-the-thuc-dung-chung.md) | Thể thức dùng chung: giải chép luật của mẫu và nhớ mẫu (`tournament.format_template`, `formatTemplate` trong kế hoạch), sửa mẫu không đổi giải; Admin báo Giống mẫu / Khác mẫu / Mẫu đã đổi |
| [043](adr/ADR-043-goi-y-build-theo-tran-da-ghi.md) | Gợi ý build khi ghi ván: phụ trợ, phù hiệu, ngọc cấp 3, trang bị cấp 3 theo ván đã ghi của tướng, rồi tướng giống (lớp, đặc điểm, đường của Wiki), rồi cùng lớp hoặc đường; `GET /admin/build-suggestions` |
| [044](adr/ADR-044-lich-su-tuong.md) | Lịch sử đáng nhớ của tướng: mục Lịch sử trên Wiki gộp ra mắt và làm lại từ thay đổi theo patch với dấu ấn biên tập (`hero.hero_history_entry`: thay tướng cũ, đổi tên, ảnh cũ, dấu ấn), có hiệu lực ngay; patch cũ vẫn hiện ảnh hiện tại (ADR-016) |
| [045](adr/ADR-045-doc-anh-khi-ghi-van.md) | Đọc ảnh khi ghi ván: dịch vụ `image-reader` (Python, ONNX Runtime trên CPU) tìm tướng, trang bị, phù hiệu, phụ trợ ở bất kỳ chỗ và cỡ nào trong ảnh bằng so khớp với ảnh danh mục, tên bảng ngọc bằng Indra OCR; không AI bên ngoài; `POST /admin/image-readings` |
| [046](adr/ADR-046-chat-truc-tiep.md) | Chat cạnh buổi phát trực tiếp: phòng chat riêng của site theo video YouTube, đọc chat YouTube một lần cho mọi người xem với quota riêng, gửi qua Server-Sent Events, dịch tin theo lô bằng Claude khi người xem bật dịch, người có `tournament:publish` ẩn tin và khóa chat (`community.live_chat_message`, `community.live_chat_mute`, V046). |
| [047](adr/ADR-047-thu-vien-video-kenh-chinh-thuc.md) | Thư viện video của kênh chính thức: `community-service` đọc nền video và Shorts của hai kênh YouTube Liên Quân VN (feed, danh sách `UULF`/`UUSH`), đọc loại và tướng từ tiêu đề, buổi phát trực tiếp bị ẩn; video tự lên Wiki (mục Video, Shorts dọc, trang tướng), Admin ẩn, đổi loại, sửa tướng |
| [048](adr/ADR-048-trang-ban-dich.md) | Trang Bản dịch: chữ giao diện giữ tiếng Việt và tiếng Anh cạnh nhau trong code, lint chặn chữ mới thiếu tiếng Anh (danh sách cũ chỉ giảm, `// vi-only:` cho chữ không phải giao diện); nội dung đã xuất bản đếm theo trường và ngôn ngữ, chữ chép tiếng Việt tính là thiếu; `GET /admin/translation-coverage`; từ 22/12/2026 gõ bản dịch ngay trong trang, mỗi mục một bản chỉ đổi chữ; từ 25/12/2026 đọc và ghi vào bản người đọc đang thấy, không phải bản trên máy chủ thử nghiệm |
| [049](adr/ADR-049-tu-cap-nhat-giai-dang-dien-ra.md) | Tự cập nhật giải đang diễn ra: `community-service` đọc mỗi 15 phút kênh YouTube phát giải và kênh esports VN (feed, danh sách tải lên, chi tiết video), đọc cặp, ngày, giờ từ tiêu đề và mô tả, điền đội và giờ vào trận còn trống, mở trận, gắn buổi phát kèm giây rồi video riêng của trận; công bố ngay khi bản nháp không có sửa đổi chưa công bố; Admin bảng "Tự cập nhật từ YouTube" (`tournament.broadcast_follow`, V048, `/admin/competitions/{id}/broadcasts`) |
| [051](adr/ADR-051-khu-vuc-doi-va-suat-du-giai-quoc-te.md) | Khu vực đội và suất dự giải quốc tế: `team.region` (`CompetitiveRegion`), khu vực hệ thống giải từ quốc gia của hồ sơ, `plan.berths` ở giải nhận đội, `entrant.source` cho từng đội, `qualification` {sources,onward} tính lúc đọc một giải, cột `source_ids`/`published_source_ids` (V049) |
| [052](adr/ADR-052-may-chu-thu-nghiem.md) | Trang máy chủ thử nghiệm: bản thử nghiệm là chính patch sắp tới với `patch_variant.test_opened_on` (V107); `GET /patches/test-server` và `/patches/test-server/{variantId}/changes` đọc bản của ruleset đang áp dụng, mới hơn bản hiện hành, đã tới ngày thử nghiệm; Admin đặt ngày bằng `PUT /admin/patch-variants/{id}/test-server`; Wiki `/vi/cap-nhat/may-chu-thu-nghiem` kèm video gắn patch |
| [054](adr/ADR-054-canh-bao-build-khong-hop-tuong.md) | Cảnh báo build không hợp chất tướng: `GET /hero-kits` đưa chiêu nào tăng theo Công vật lý / Công phép (đọc mô tả) và gây sát thương vật lý / phép / chuẩn (nhãn của game, thiếu nhãn thì đọc mô tả); luật một chỗ ở `@aov/ui/lib/build-fit` (chí mạng, đồ không hợp, ngọc theo chỉ số chính, 3 món giống nhau, rừng và Trừng trị), chỉ cảnh báo; hiện ở Admin Bộ đề cử, phần ghi trận (có "Giữ nguyên" nhớ trong trình duyệt) và Wiki trang Build |
| [055](adr/ADR-055-ban-thu-nho-anh-lam-san.md) | Bản thu nhỏ của ảnh làm sẵn: wiki-service làm WebP ở 128/256/384/768/1536 (không phóng to) cho mọi version lúc tải lên và làm dần ảnh cũ ở nền, lưu `assets/{a}/{v}/w{width}.webp` cạnh ảnh gốc; Wiki `VITE_IMAGE_RESIZE=copies` thay Cloudflare Image Transformations (hạn mức 5.000 lượt/tháng); cột `copy_*` (V113), tiến độ `GET /admin/storage/sized-copies`, xóa kèm khi xóa ảnh |
| [056](adr/ADR-056-anh-nhieu-trang-thai.md) | Ảnh nhiều trạng thái trên thẻ danh sách: ảnh `STATE` trong thư viện ảnh của tướng (V114, tên trạng thái ở `caption`, trang phục ở `part_key`), `GET /hero-art-states` công khai; Wiki thẻ tướng và thẻ trang phục giữ 4,3 giây rồi lau chéo 1,4 giây sau mép vàng, dừng khi trỏ chuột, ra khỏi màn hình, tab ẩn; giảm chuyển động thì mờ chồng |
| [058](adr/ADR-058-the-cua-bai-viet.md) | Thẻ của bài viết: bảng `community.post_subject` (V051) giữ tối đa 8 thẻ `kind:id` mỗi bài (tướng và mục Wiki theo id Wiki, hệ thống giải/tổ chức/nhân sự theo id page, giải, đội, tuyển thủ theo id danh mục), `origin` AUTHOR/STAFF; `subjects` khi viết bài (null giữ, rỗng xoá); `GET /posts?about=kind:id` tìm ngược bài người khác viết về thứ đó (trừ bài của page đứng cho nó, nằm ở tab của page); Admin `GET /admin/posts` (ALL/UNTAGGED/HIDDEN), đặt thẻ, ẩn/hiện |
| [059](adr/ADR-059-chi-doc-cuoi-cam-chon-truoc-2026.md) | Chỉ ghi cuối cấm chọn của ván trước 2026: bộ đọc video dừng lùi khi gặp cuối cấm chọn, ghi `draft.lockedSecond` và tướng cấm, không ghi `draft.startSecond`; mốc chốt đứng một mình được ở backend và Admin, Stream chỉ dựng đoạn cấm chọn khi có mốc bắt đầu |
| [061](adr/ADR-061-thong-ke-cuoi-van.md) | Thống kê cuối ván: `participants[].stats` (hạ gục, chết, hỗ trợ, vàng, sát thương gây ra và nhận vào) và `sides[].stats` (K/D/A, vàng, trụ, Rồng, Tà thần, boss) ghi số như bảng cuối trận chiếu, `null` khi không đọc chắc; mỗi số không âm và trong giới hạn rộng, không bắt buộc khi công bố |
| [062](adr/ADR-062-stream-static-prerender.md) | Prerender tĩnh cho Stream: job `stream-prerender` đọc hai endpoint công khai của community-service, ghi trang riêng cho danh sách, giải đấu, đội, tuyển thủ, người làm giải và trang cộng đồng đã xuất bản, kèm `/stream/sitemap.xml` (robots.txt của Wiki trỏ tới); một hàm head chung cho app và file tĩnh; Caddy tìm `{path}/index.html` trước `200.html` có `noindex`; job này thay `web-publish` cho Stream |
| [064](adr/ADR-064-dong-hieu-ung-trang-phuc.md) | Dòng hiệu ứng của trang phục: `hero.hero_skin_feature_list` / `_line` (V118) giữ các dòng bảng chi tiết trang phục trong game liệt kê, mỗi dòng một icon (16 loại, null là tiêu đề), theo thị trường, sửa có hiệu lực ngay; `V119` nạp 327 trang phục Việt Nam đọc từ ảnh chụp game; Admin sửa dưới từng trang phục, Wiki hiện trong khung xem trang phục; danh sách rỗng nghĩa là trong game không có mục hiệu ứng, khác với chưa ghi; `almost_none` (V122) để Wiki ghi "Gần như không có hiệu ứng" cho trang phục bậc A và thưởng hạng chỉ có dòng tạo hình |
| [066](adr/ADR-066-anh-xem-truoc-link-build.md) | Ảnh xem trước của link build: service `share-cards` (image `aov/web`, `scripts/share-server.mts`) trả trang Build với thẻ mô tả đúng build trong query và ảnh 1200×630 `/share/build/<ngôn ngữ>/<tướng>.jpg` vẽ bằng `@napi-rs/canvas`; Caddy chỉ chuyển tới nó yêu cầu không phải trình duyệt mở trang (`Sec-Fetch-Mode`), service dừng thì trả file tĩnh |
| [067](adr/ADR-067-nut-chia-se-va-anh-xem-truoc-kho.md) | Nút chia sẻ chung (`ShareLink` của `@aov/ui`: thẻ xem trước đọc từ phần đầu trang, chép link, Facebook, bảng chia sẻ của máy) trên Wiki và Stream; `share-cards` vẽ thêm ảnh 1200×630 cho từng trang bị, phù hiệu, ngọc, phụ trợ (`/share/entry/…?v=`) và cho đội hình Cờ Liên Quân trong query của trang Xếp đội hình |
| [068](adr/ADR-068-thong-ke-dau-hang-theo-thoi-gian.md) | Thống kê đấu hạng theo thời gian và theo khu vực: chuỗi các lần chụp đã xác nhận, so sánh trước và sau mỗi bản cập nhật, bỏ "thắng nhiều khi gặp" (V120), xác nhận được khi còn giá trị thiếu, bộ đọc ảnh `research/ranking-reader` |
| [069](adr/ADR-069-tier-tuong-dau-hang-va-giai.md) | Tier 0–4 của tướng tính từ số liệu bằng một công thức cho giải và đấu hạng (`@aov/ui/lib/hero-tier`): có mặt theo log cộng phần thắng, mốc cố định, chỉ báo đổi tier khi hơn mức ngẫu nhiên; bảng tier ở Thống kê của giải trên Stream |
| [070](adr/ADR-070-clip-minh-hoa-thuat-ngu.md) | Clip quay trong game trên thẻ thuật ngữ: Media nhận MP4 cho riêng loại `TERM_CLIP`, bảng `terminology.term_clip` (V123) gắn video, ảnh đứng thay, tốc độ và chú thích theo ngôn ngữ; Wiki chạy clip khi trỏ vào thẻ hoặc khi clip ở giữa màn hình điện thoại, ghi rõ clip tua nhanh hay phát chậm |
| [071](adr/ADR-071-ban-do-chien-truong-3d.md) | Bản đồ chiến trường 3D trên Wiki: tự vẽ bằng WebGL2, mô hình dựng bằng mã từ dữ liệu bản đồ, ảnh trong game phủ lên lưới độ cao (`relief` trong nội dung bản đồ, đăng từ Admin), ảnh phủ đọc qua API của Wiki |
| [072](adr/ADR-072-gia-va-trang-phuc-theo-khu-vuc.md) | Giá tướng và trang phục theo khu vực: Wiki vẫn đọc theo Việt Nam, trang tướng kèm giá nơi khác và không bao giờ lấy giá nơi này cho nơi kia; trạng thái `NOT_RELEASED` và link nguồn (V124), giá Thái Lan, Đài Loan và Indonesia đọc trong cửa hàng của game (V125); danh mục trang phục trả các thị trường đã có và chưa có, thị trường chưa kiểm tra không nằm ở danh sách nào |
| [073](adr/ADR-073-bang-tin-mot-dong-va-man-xem-video.md) | Bảng tin của Stream có hai làn cố định, không tab: bài trước, video của kênh chính thức chen giữa, Shorts và nhà sáng tạo ở làn bên, page chính thức đứng đầu 24 giờ, thứ đang theo dõi được đẩy lên; màn xem `/videos/{id}`, `/shorts/{id}`; các đường dẫn `/feed/*` đọc từ dữ liệu đã giữ |
| [074](adr/ADR-074-danh-sach-giai-gon-va-doi-dang-dau.md) | Danh sách giải gọn và các đội đang thi đấu, mỗi thứ một câu trả lời: `GET /competitions/cards` (mọi giải, giải cũ chỉ còn tên và nhà vô địch) thay bốn lượt `detail=LIST`, `GET /competitions/scene` (đội thi đấu trong 365 ngày kèm đội hình đăng ký gần nhất); Cộng đồng của Stream còn hai danh sách, logo lấy bản thu nhỏ của ADR-055 |
| [075](adr/ADR-075-bo-cai-dat-chia-se.md) | Bộ cài đặt chia sẻ bằng một mã của Wiki: tab "Bộ cài đặt" để chọn, gửi link `?set=`, chép mã hoặc dạng chữ, dán để xem; mã `<khu vực>1-…` ghi thị trường tạo bộ, số của từng cài đặt vĩnh viễn (`settings-numbers.ts`), mục lạ được đếm chứ không hiện |
| [076](adr/ADR-076-hang-giai-dau.md) | Hạng giải đấu theo tiêu chí của trang, không theo Liquipedia: S giải quốc tế, A giải đầu khu vực có suất thẳng, B vòng loại quốc tế và giải hạng hai, C vòng loại của giải A, D vòng loại mở và giao hữu; vòng loại thấp hơn hai bậc so với giải nó chọn đội; V057 đổi 100 giải, Admin gợi ý hạng cho phần mới |
| [077](adr/ADR-077-may-du-doan-tran.md) | Máy dự đoán trận từ các ván đã đấu: thành tích, phong độ và kinh nghiệm của hai đội, sau cấm chọn thêm sức mạnh và tier của tướng; đúng khoảng 70% số trận khi thử lại; cơ hội vô địch của từng đội và ba mức chắc của máy; không lưu, tính lại khi có ván mới; hai endpoint `forecasts` và `forecast`, mục "Máy dự đoán" và "Cơ hội vô địch" trên Stream |
| [078](adr/ADR-078-hang-giai-tu-tinh.md) | Hạng giải tự tính theo điểm từng mùa, thay nghĩa hạng của ADR-076: vai trò 30, các đội 20, tiền thưởng 20, luật cấm chọn 10, video xem lại 10, năm 10; mốc so sánh lấy từ giải quốc tế ba năm gần nhất nên tự đổi theo thời gian; giải bị hủy có trạng thái riêng và mất điểm theo phần chưa đấu; ghim hạng kèm lý do cho trường hợp đặc biệt; V059 |
| [079](adr/ADR-079-tam-nhin-tren-ban-do.md) | Tầm nhìn trên bản đồ 5v5: bán kính đo từ ảnh thao trường, luật bụi cỏ, cắm mắt hai phe và giữ cả thế đứng trong địa chỉ trang |
| [080](adr/ADR-080-so-luat-tinh-hang-giai.md) | Máy chủ giữ sổ các luật tính hạng giải đã dùng, thêm dòng mỗi khi con số hay mốc so sánh đổi; Admin đọc ở trang "Cách tính hạng giải" với luật đang dùng, mốc hiện nay và lý do bỏ từng luật cũ; V060 |
| [082](adr/ADR-082-ten-tuong-da-ngon-ngu.md) | Tên tướng ở nhiều ngôn ngữ: tên khu vực khác và tên gọi khác nằm trong bộ thuật ngữ dùng chung, `GET /hero-names` trả một lần; trang tướng hiện, ô tìm kiếm tìm được, tiêu đề Google có tên gọi khác đầu tiên; Admin sửa ở trang "Tên tướng" |
| [083](adr/ADR-083-trang-bi-bo-truoc-ban-dau-tien.md) | Trang bị bị bỏ trước bản cũ nhất của Wiki ghi được mà không cần bản: thay đổi `REMOVED` không có bản, đọc ở `/items/archived`, Wiki xếp vào "Trang bị cũ" kèm năm bị bỏ; V129 |
| [084](adr/ADR-084-wiki-ngon-ngu-thu-ba.md) | Wiki bằng tiếng Trung, tiếng Thái, tiếng Indonesia: sổ câu theo tiếng Anh cho mỗi ngôn ngữ, lint giữ sổ đủ câu; địa chỉ tiếng Anh dưới tiền tố riêng; trang chưa dịch không cho Google đọc; nội dung vào bằng tệp ở trang Dịch |
| [085](adr/ADR-085-hinh-cu-cua-trang-bi.md) | Hình cũ của trang bị vẫn còn trong game: dữ liệu biên tập cạnh trang bị, thêm hay bỏ có hiệu lực ngay, đọc một lần ở `/items/old-icons`, Wiki hiện mục "Hình cũ" trong chi tiết; V131 |

ADR mới cần nêu bối cảnh, quyết định, đánh đổi và cách kiểm chứng. Không dùng ADR để tuyên bố
đã hoàn thành một tính năng hoặc một lượt kiểm thử chưa thực hiện.
