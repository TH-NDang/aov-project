# ADR-052 — Trang máy chủ thử nghiệm

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-10

## Bối cảnh

Chủ dự án muốn (09/12/2026) Wiki có trang cho những thay đổi đang có trên máy chủ thử nghiệm (bản beta, "MCTN"), kèm
video của kênh Trải Nghiệm Game khi có. Kênh này thường quay thay đổi tướng ở máy chủ thử nghiệm vài tuần trước khi bản
lên chính thức (xem ghi chú ghép video Trải Nghiệm Game với patch, 28/11/2026).

Wiki đã có đủ cách ghi một bản cập nhật: `patch.game_patch`, `patch.patch_variant` theo ruleset, lịch phát hành theo thị
trường (ADR-038), link ghi chú chung của variant, change set tướng và các mảng kho, video gắn patch. Thứ còn thiếu là một
cách nói "bản này đang ở máy chủ thử nghiệm từ ngày X" và một trang công khai đọc được thay đổi của bản chưa ra mắt.

## Quyết định

- **Bản thử nghiệm là chính patch sắp tới**, không phải một hệ thống riêng. V107 thêm cột `patch.patch_variant.test_opened_on`
  (`DATE NULL`): ngày máy chủ thử nghiệm mở bản này. Thay đổi được ghi như mọi patch (change set tướng, mảng kho, link
  ghi chú, video `PATCH`); khi bản ra mắt thì những gì đã ghi chính là thay đổi chính thức, sửa tại chỗ nếu khác lúc thử
  nghiệm (như quyết định sửa đè của ADR-016).
- **Bản nào hiện trên trang**: variant có `test_opened_on` không sau hôm nay (theo múi giờ của thị trường), thuộc ruleset
  đang áp dụng ở thị trường, đứng sau variant đang áp dụng (bản chưa ra mắt luôn đứng sau, ADR-091), patch không `ARCHIVED`. Variant có thể
  `DRAFT` hoặc `PUBLISHED`. Mới nhất trước. Khi thị trường lên bản đó (variant đang áp dụng có ordinal bằng hoặc lớn hơn),
  bản tự rời trang thử nghiệm và hiện ở trang bản cập nhật như thường.
- **API công khai** (module `query`): `GET /patches/test-server` trả `PageSlice` các patch như danh sách patch, thêm
  `testOpenedOn`, và `effectiveAt` khi lịch của thị trường đã có thời điểm; `GET /patches/test-server/{variantId}/changes`
  trả trang thay đổi theo mảng cùng dạng `/patches/{id}/changes`, 404 khi variant không ở máy chủ thử nghiệm của thị
  trường. `/patches` và `/patches/{id}` cũng trả `testOpenedOn`. Lịch sử tướng vẫn chỉ có bản đã ra mắt; kho và trang tướng mặc định đọc bản hiện hành, nên thay đổi thử nghiệm không lẫn vào số liệu hiện hành.
- **Đọc kho và tướng theo bản thử nghiệm** (21/12/2026): trang thử nghiệm dẫn tới từng món và từng tướng, nhưng trang đích
  chỉ biết bản đã ra mắt nên món mới báo không có, món đổi hiện số cũ. Các API danh mục và tướng nhận `patchVariantId` của
  bản đang thử nghiệm theo đúng điều kiện "bản nào hiện trên trang", chỉ khi gọi đích danh: không chọn bản hay chỉ chọn
  mùa thì không bao giờ ra bản thử nghiệm. Danh mục kế thừa như mọi mốc: món bản này chưa đổi giữ số hiện hành. Tướng đã
  xuất bản cho bản này thì có trang ở mốc đó, trước khi ra mắt vẫn 404 ở mặc định. `/patches/{id}/changes` vẫn từ chối bản
  chưa ra mắt, vì trang thay đổi của nó có địa chỉ riêng.
- **Wiki khi đang đọc bản thử nghiệm**: liên kết từ trang thử nghiệm mang `?patch=<variantId>`, trừ món bị gỡ (mở bản hiện
  hành). Bộ chọn phiên bản ghi "Dữ liệu bản thử nghiệm" kèm hình bình thí nghiệm, có mục "Máy chủ thử nghiệm" ở đầu menu
  và nút về bản hiện tại. Từ 22/12/2026 (chủ dự án yêu cầu) menu phiên bản của kho và trang tướng có nhóm "Máy chủ
  thử nghiệm" ở đầu, kèm dòng "Chưa ra mắt, số liệu có thể đổi" và số thay đổi theo loại, để mở thẳng kho hay trang
  tướng cũng chọn được bản này. Nhóm chỉ hiện ở phần kho có thay đổi của bản thử nghiệm và ở trang tướng mà bản đó đổi;
  bản đang đọc thì luôn còn trong menu. Trang build không có nhóm này vì build chỉ ghi ở bản đã ra mắt. Ở kho, mỗi ô
  món mà bản đang đọc thay đổi mang nhãn loại thay đổi, và tiêu đề dải thay đổi đếm từng loại. Chi tiết món có nhãn "Thử nghiệm" vì trên
  điện thoại nó che bộ chọn, và có `noindex`. Trang tướng giữ nội dung hiện hành kèm danh sách thay đổi của bản thử
  nghiệm và dòng báo kỹ năng chưa cập nhật; địa chỉ chuẩn của nó vẫn là trang hiện hành. Sơ đồ cửa hàng ở bản thử nghiệm
  dựng từ cửa hàng hiện hành như mục "Vị trí trong cửa hàng" bên dưới. Tướng hay món không có trang ở bản này (tướng mới
  chưa xuất bản, món bị gỡ) dẫn tới đúng chỗ của nó trong ghi chú thử nghiệm.
  Người đọc mà thị trường của họ đã chơi bản này thì đọc nó như bản hiện hành, không có nhãn thử nghiệm
  ([ADR-106](ADR-106-lien-ket-mo-theo-khu-vuc-nguoi-nhan.md)).
- **Ảnh của tướng và trang bị chưa ra mắt** (20/12/2026): trang tướng và kho hiện hành chưa có chúng, nên trang thay đổi
  tự mang ảnh. Dòng của tướng mà bản này giới thiệu (`introducesHero`) có `media` là ảnh đầu, ảnh dọc, ảnh lớn gắn ở bản
  nháp mới nhất của tướng; gắn ảnh vào bản nháp của tướng đó là công khai ảnh trên trang thử nghiệm. Dòng các mảng kho có
  `subject.icon`. Wiki vẫn ưu tiên ảnh của trang tướng và kho khi đã có. Thay đổi của trang bị lấy tên và ảnh ở bản sửa nội
  dung mới nhất cùng patch, nên thay ảnh tạm hay sửa tên bằng một bản sửa là đủ, không phải ghi lại thay đổi.
- **Ghi lại thay đổi của kho** (26/12/2026): bản thử nghiệm được chỉnh nhiều lần trước khi ra mắt, nên khi chưa thị trường
  nào có bản đó, `POST /admin/{items|arcana|spells|enchantments}/{id}/changes` cho cùng mục và cùng patch thay nội dung đã
  ghi (giữ nguyên id, vì liên kết chia sẻ trỏ tới nó) thay vì trả 409. Từ lúc một thị trường đang mở có bản, thay đổi khóa
  lại như mọi patch khác; database tự giữ luật này (V132). Tướng đã sửa được tại chỗ từ trước (ADR-016).
- **Vị trí trong cửa hàng** (20/12/2026): dòng trang bị có `subject.shopPositions` lấy ở bản mới nhất cùng patch. Mục "Món
  mới" ghi nhóm, cột và hàng của từng món; dưới đó là sơ đồ các nhóm có món mới. Sơ đồ dựng từ cửa hàng hiện hành: bỏ món
  bị gỡ, đặt món mới và món đổi chỗ vào đúng hàng đã ghi, các món còn lại giữ thứ tự và lấp phần trống. Vì vậy chỉ cần ghi
  vị trí cho món mới và món đổi thứ tự so với món quanh nó, không phải ghi lại cả cửa hàng. Món đổi theo vai trò của tướng
  (mỗi vai trò thấy một món, phân biệt bằng `variant`) đứng chung một ô như thư mục trên điện thoại, mỗi món một biểu tượng
  nhỏ; nhóm chỉ có một món loại này thì giữ biểu tượng lớn kèm dấu vai trò. Rê chuột, chạm hoặc bấm phím vào ô mở bảng ghi
  món nào hiện khi chơi vai trò nào và các vai trò khác có món ở nhóm nào. Mục "Món mới" cũng ghi vai trò của món.
- **Admin**: nút "Máy chủ thử nghiệm" bên cạnh Lịch phát hành, Video, Kiểm tra dữ liệu ở trang patch; đặt, đổi hoặc bỏ
  ngày qua `PUT /admin/patch-variants/{id}/test-server` `{ openedOn }` (quyền `patch:publish`, ghi nhật ký
  `PATCH_VARIANT_TEST_SERVER_SET` / `_CLEARED`). Patch đang thử nghiệm có nhãn ở đầu trang và trong danh sách mùa.
- **Wiki**: trang `/vi/cap-nhat/may-chu-thu-nghiem` (`/en/updates/test-server`) dùng lại thân trang bản cập nhật: nhãn
  "Máy chủ thử nghiệm", ngày mở và ngày dự kiến ra mắt, lời nhắc "Có thể thay đổi trước khi ra mắt", thay đổi theo mảng,
  và dải "Video trải nghiệm" là video gắn patch đó. Trang Cập nhật có thẻ "Máy chủ thử nghiệm" ở đầu danh sách và nút
  "Thử nghiệm" viền nét đứt ở góc phần trưng bày. Khi không có bản nào, trang nói vậy và dẫn về trang Cập nhật.

## Đánh đổi

- Ghi đè khi ra mắt nên mất giá trị lúc thử nghiệm (ví dụ số liệu MCTN bị chỉnh lại trước khi lên chính thức). Nếu sau này
  cần so "thử nghiệm và chính thức", phải thêm lịch sử cho change set, không suy ra được từ dữ liệu hiện có.
- Một patch chỉ có một ngày thử nghiệm cho mọi thị trường cùng ruleset. Các thị trường chung ruleset hiện ra mắt cùng bản,
  nên chưa cần ngày riêng.
- Thay đổi của variant `DRAFT` đang thử nghiệm là công khai; biên tập viên chỉ đặt ngày thử nghiệm khi đã sẵn sàng cho
  người đọc thấy.

## Kiểm chứng

- Test tích hợp với Postgres: 403 khi thiếu `patch:publish`, ngày trong tương lai chưa hiện, danh sách và trang thay đổi,
  404 cho variant không thử nghiệm, 400 cho tham số lạ, lịch sử tướng không có bản thử nghiệm, tổng quan Admin có
  `testOpenedOn`, bản rời trang sau ngày ra mắt, bỏ ngày, nhật ký.
- Test ảnh: tướng mới trên máy chủ thử nghiệm mang ảnh dùng được của bản nháp trong khi trang tướng vẫn 404; dòng kho
  mang biểu tượng dùng được; thay đổi đã ghi của trang bị hiện tên và biểu tượng của bản sửa mới nhất.
- Test vị trí: trang bị đứng ở chỗ bản sửa mới nhất của patch ghi, món bị gỡ hay chưa ghi chỗ thì không có; sơ đồ cửa hàng
  đẩy món cũ xuống, không để trống chỗ món bị gỡ, gộp các món cùng ô.
- Test đọc theo bản thử nghiệm: gọi đích danh thì ra đúng bản, chỉ chọn mùa hoặc sai mùa thì 404; tướng xuất bản cho bản
  thử nghiệm chỉ có ở mốc đó, 404 ở mặc định và trước ngày mở; trang thay đổi của bản phát hành từ chối bản thử nghiệm;
  điều kiện chọn bản theo ngày của thị trường, ruleset, thứ tự, trạng thái patch. Wiki: tên, đường dẫn và liên kết của bản.
- Test đường dẫn theo ngôn ngữ của `packages/ui`; test Admin cho nút lưu, bỏ ngày và nhãn khi mọi thị trường đã lên bản.
- Wiki và Admin chạy thử với dữ liệu giả (Playwright, màn hình rộng và điện thoại).
