# ADR-045 — Đọc ảnh khi ghi ván

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-03

## Bối cảnh

Khi ghi một ván, biên tập viên dò video rồi chọn tay từng tướng cấm, tướng chọn, trang bị đã lên, phù hiệu, phụ trợ của mười
tuyển thủ. Chủ dự án muốn (03/12/2026) bấm một nút "Lấy thông tin" trong trình ghi, chụp khung video (mặc định cả khung, kéo
gọn được), lấy ra nhanh những gì có trong ảnh rồi kéo thả vào đúng chỗ. Bảng ngọc chỉ khi màn hình có tên ngọc. Yêu cầu thêm:

- Không dùng AI bên ngoài; Python được, miễn nhanh và tốt.
- Đọc chữ bằng Indra OCR thay Tesseract.
- Không ràng buộc vị trí cố định của biểu tượng trong ảnh: sau này người dùng tải lên ảnh thông tin bất kỳ vẫn đọc được.

Biểu tượng trong ảnh là đúng ảnh của danh mục Wiki, chỉ khác cỡ, nén video, khung và nền. Tướng trên màn hình thi đấu thường
mang trang phục, nên đầu tướng mặc định không đủ.

## Quyết định

- **Dịch vụ riêng `image-reader`** (`infra/image-reader`, Python, chạy trên máy chủ cạnh `community-service`, không mở cổng
  ra ngoài mạng của stack), cùng kiểu `page-reader` (ADR-035): image riêng, read-only, không capability, giới hạn 1 GB RAM.
- **Tìm biểu tượng bằng so khớp ảnh, không học máy:**
  1. Dò thô mọi ô vuông mọi cỡ (từ 18 điểm ảnh hoặc 1,65% cạnh dài, mỗi bậc gấp 1,15) trên bản thu nhỏ còn 10 điểm ảnh mỗi
     ô, làm mờ nhẹ, cách nhau 2 điểm ảnh. Mỗi ô so với mọi biểu tượng theo nét vẽ (chiếu lên 32 trục chính), màu trung
     bình và độ tương phản trong không gian Lab, chạy thành một graph ONNX (ONNX Runtime trên CPU).
  2. Khớp tinh ứng viên ở 28 điểm ảnh: dời ±5%, đổi cỡ ±6%.
  3. Kiểm tra với mọi ảnh của danh mục, cả trang phục; giữ khi điểm ≥ 0,76 và hơn thứ khác ≥ 0,15 (thứ vẽ giống hệt, như các
     bậc của một phụ trợ, thành `alternatives`). `sure` khi ≥ 0,82 và hơn ≥ 0,25.

  Trang bị so phần vuông giữa (bỏ khung), tướng, phù hiệu, phụ trợ so phần tròn giữa. Trang phục chỉ dùng ở bước kiểm tra,
  không ở bước dò, vì thêm chúng vào bước dò làm chậm gấp rưỡi và sinh nhầm (thử trên ảnh thật 03/12/2026).
- **Bảng ngọc theo tên:** Indra OCR 1.2.0 (không model toán) đọc chữ khi yêu cầu có `text: true`; tên khớp không dấu, không
  phân biệt hoa thường, sai một hai chữ vẫn nhận; số như `x10` trên cùng dòng thành `count`. Model nằm sẵn trong image.
- **`community-service` là cửa vào:** `POST /admin/image-readings` (`tournament:write`), thân là ảnh PNG, JPEG hoặc WebP tối
  đa 8 MB, tham số danh mục như `GET /admin/catalog` và `text`. Nó đọc danh mục của ván và đầu mọi trang phục (`/skins` của
  wiki-service, giữ một giờ), gửi sang `image-reader`, rồi trả về tham chiếu của danh mục: `{width, height, found [{kind
  HERO|ITEM|ENCHANTMENT|SPELL|ARCANA, id, box, score, sure, alternatives, source ICON|TEXT, text?, count?}], missingIcons}`.
  `IMAGE_READER_URL` trống thì tắt (503 `TOURNAMENT_IMAGE_READER_UNAVAILABLE`); ảnh không đọc được là 400
  `TOURNAMENT_IMAGE_UNREADABLE`.
- **Biểu tượng chỉ tải từ `MEDIA_PUBLIC_BASE_URL`**, không theo chuyển hướng, giữ trong RAM của `image-reader`. Bộ biểu
  tượng đã dựng của hai danh mục gần nhất được giữ, nên chỉ lần đọc đầu của một patch phải tải và dựng.
- **Admin:** nút "Lấy thông tin" trong trình ghi chụp khung video: trên Chrome máy tính chia sẻ chính tab (cắt theo khung
  video bằng Region Capture, giữ luồng tới khi rời trận); ở đâu cũng dán hoặc chọn được ảnh. Ảnh mở với vùng mặc định cả
  khung và đọc ngay; kéo một vùng nhỏ hơn thì đọc lại vùng đó. Kết quả nhóm theo loại, kéo thả (hoặc chạm rồi chạm chỗ đặt
  trên điện thoại) vào ô cấm/chọn, trang bị đã lên, phù hiệu, phụ trợ, bảng ngọc.

## Đánh đổi

- So khớp ảnh chỉ nhận thứ có trong danh mục của ván. Biểu tượng chưa có ảnh trên Wiki, hoặc ảnh Wiki khác ảnh trong game
  (bản vẽ lại), không được nhận; `missingIcons` báo số ảnh không tải được.
- Biểu tượng nhỏ hơn 18 điểm ảnh (khung video nhỏ) dễ sót; chụp ở khung lớn hoặc kéo vùng gọn cho kết quả tốt hơn.
- Một khung 1440×810 mất khoảng một giây với 4 luồng trên máy thử; máy chủ ít lõi chậm hơn. Mỗi lúc chỉ đọc một ảnh.
- Model của Indra OCR theo license OpenRAIL-M sửa đổi: miễn phí khi vốn và doanh thu dưới 5 triệu USD, không dùng để cạnh
  tranh với API của Datalab. Vượt mức đó phải mua license hoặc thay phần đọc chữ.
- Lần đọc đầu sau khi `image-reader` khởi động phải tải khoảng một nghìn biểu tượng nên chậm (vài chục giây).

## Kiểm chứng

- Test Python với biểu tượng và màn hình tự vẽ: tìm đúng chỗ và cỡ, ảnh lớn, cùng hình khác màu, trang phục thành tướng,
  thứ giống hệt thành `alternatives`, màn hình không có biểu tượng; khớp tên ngọc; kho biểu tượng; dịch vụ và máy chủ HTTP.
- Workflow `image-reader` build image, tìm biểu tượng tự vẽ và đọc chữ tự vẽ bằng model OCR trong image với giới hạn của
  Compose, rồi kiểm tra health.
- Test `community-service`: dựng danh sách từ danh mục và trang phục, đổi kết quả thành tham chiếu, tắt, ảnh quá cỡ, ảnh
  không đọc được, dịch vụ vắng; client HTTP; đọc trang phục theo trang; quyền và tham số của endpoint.
- Thử trên ba ảnh thật (khung phát sóng 1440, trang Stream, bảng tổng kết): khoảng 45 đến 58 thứ mỗi ảnh, không thấy nhận
  nhầm trong các thứ `sure` khi xem lại bằng mắt.

## Bổ sung 04/12/2026

Chủ dự án thử trên ảnh thật và muốn thêm: nhận tướng cấm, bỏ chữ tiêu đề và thanh dưới của YouTube khỏi khung chụp, nhận logo
và tên đội, nhận tên tuyển thủ cùng đường họ đi.

- **Tướng cấm:** mỗi tướng có thêm một bản xám, dò riêng trên những ô gần như không có màu; tìm được theo cách này thì trả
  `grey: true` và khay kết quả vẽ xám có gạch chéo. Vẫn là so khớp ảnh, nên tướng cấm vẽ bằng ảnh toàn thân bị cắt (không
  phải đầu tướng) có thể không nhận được.
- **Đội và tuyển thủ:** trình ghi gửi thêm `teams` và `players` (tối đa 4 đội, 60 tuyển thủ, của trận đang ghi).
  `community-service` gửi sang `image-reader` mỗi đội với tên, tên viết tắt, biệt danh và hai logo (nền sáng, nền tối), mỗi
  tuyển thủ với tên và biệt danh. Logo được so bằng sáng tối (đường viền và hình trên nền xám, đảo sáng tối cũng tính) vì màn
  hình hay vẽ logo một màu. Tên đọc bằng OCR như bảng ngọc, thêm một lần đọc ảnh xoay ngang cho tên viết dọc theo thẻ.
- **Đường:** năm dấu đường được dò ở mọi cỡ; mỗi tên tuyển thủ ghép với một dấu gần nhất, mỗi dấu một tên, tổng khoảng cách
  nhỏ nhất. Kết quả `{kind PLAYER, lane}`; khay có nút "Xếp N tuyển thủ vào đội hình" ghi tất cả bằng một thay đổi, một lần
  hoàn tác, hỏi trước khi thay người đã ghi. Kéo một tuyển thủ chỉ thả được vào ghế của đội họ; kéo logo đội vào một bên của
  bảng cấm chọn thì đổi bên khi đội đang ở bên kia.
- **Khung chụp sạch:** YouTube vẽ tiêu đề, "Video khác" và thanh điều khiển lên video đang dừng. Khi chụp một video đang
  dừng, trình ghi cho nó chạy im lặng từ 4 giây trước (theo tốc độ phát) tới đúng giây đó, chụp lúc đang chạy, rồi dừng lại
  đúng chỗ cũ; trang không nhận thời gian hay trạng thái phát trong lúc đó. Video đang chạy thì chụp ngay.

Kiểm chứng: test Python với thẻ tuyển thủ, dấu đường và logo tự vẽ (mọi cỡ, mọi nền, logo trắng); dấu đường đúng trên ba màn
hình thật (cấm chọn, phù hiệu, danh sách tuyển thủ). Logo và tên tuyển thủ chỉ thử bằng ảnh tự vẽ, vì ảnh logo thật và model OCR
không tải được từ máy thử; cần thử lại trên máy chủ.
