# ADR-047 — Thư viện video của kênh chính thức

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-04

## Bối cảnh

Chủ dự án muốn (04/12/2026) Wiki tự lấy và hiện video của hai kênh YouTube chính thức của Liên Quân Việt Nam: highlight,
hướng dẫn tướng, trang phục, cập nhật, giải đấu, và cả Shorts của họ, với giao diện Shorts hợp với Wiki. Phần quản lý thì
nhờ xem xét giúp. Trên thẻ quyết định, chủ dự án chọn **"Tự hiện, Admin ẩn khi cần"**: video mới lên Wiki ngay, Admin ẩn,
đổi loại hoặc sửa tướng khi cần, không có hàng chờ duyệt.

Hai kênh: "Garena Liên Quân Mobile" (`UCIzzawIg4eCPgZggwFzEQbQ`, khoảng 3.400 video, 1.300 Shorts) và "Liên Quân Mobile
eSports-Garena" (`UCpnQwjzvDm1MOMtZV2zkVpA`, khoảng 14.500 video, phần lớn là buổi phát trực tiếp cả ngày). Khung kênh
YouTube trên Stream (ADR-034) đã có khóa Data API, ngân sách lượt gọi và client YouTube trong `community-service`, nhưng chỉ
đọc lúc người xem mở, không lưu.

## Quyết định

- **Lưu vào `community-service`** (module `library`, V047): `community.video_channel` (kênh đọc, bật/tắt, tự hiện, chỗ dừng
  của danh sách cũ, lỗi lần đọc cuối) và `community.library_video` (mã YouTube, dạng `VIDEO|SHORT|LIVE`, loại, tướng, trạng
  thái `PUBLISHED|HIDDEN|DRAFT`, lượt xem, thời lượng, ngày đăng, `gone_at` khi YouTube không còn video). V047 thêm sẵn hai
  kênh trên, bật và tự hiện.
- **Đọc nền mỗi 10 phút** (lần đầu 3 phút sau khi khởi động), chỉ khi có khóa Data API:
  - Video mới từ feed RSS của kênh (miễn phí, biết được Shorts); khi mọi video trong feed đều mới thì đọc thêm trang đầu của
    hai danh sách bên dưới.
  - Video cũ từ hai danh sách ẩn của kênh: `UULF…` (video dài) và `UUSH…` (Shorts), mỗi lần tối đa 20 trang 50 video mỗi
    danh sách, tiếp từ chỗ lần trước dừng tới hết. Mỗi trang tốn 2 lượt (danh sách và chi tiết video).
  - Lượt xem và việc video còn trên YouTube của video 30 ngày gần nhất được đọc lại sau mỗi 12 giờ; kênh đổi tiêu đề video
    thì loại và tướng được đọc lại, trừ khi biên tập viên đã chọn.
  - Thư viện để lại 2.000 lượt mỗi ngày cho khung kênh trên Stream. Hết lượt thì dừng, ghi lỗi vào kênh, mai đọc tiếp.
  - Chat trực tiếp (ADR-046) dùng chung khóa khi không có `YOUTUBE_CHAT_API_KEY`, với 3.000 lượt riêng. Lấy hết video cũ
    tốn chừng 720 lượt một lần; sau đó thư viện chỉ tốn vài trăm lượt mỗi ngày, nên hai phần hiếm khi chạm 10.000 của
    Google. Nếu Google báo hết quota, cả hai tự dừng tới ngày mới.
- **Buổi phát trực tiếp:** video có `liveStreamingDetails` dài hơn 30 phút (hoặc chưa biết thời lượng) là bản ghi của buổi
  phát, lưu dạng `LIVE` và ẩn. Phát sóng ngắn hơn là công chiếu, giữ như video thường. Đang phát hoặc mới hẹn thì chưa lưu.
  Biên tập viên hiện được một buổi phát; Wiki thấy nó như video dài.
- **Loại và tướng đọc từ tiêu đề, không AI** (`TitleReading`): loại theo từ mà hai kênh hay dùng (bỏ dấu, nguyên từ, thứ tự
  Cốt truyện → Trang phục → Hướng dẫn → Cập nhật → Tướng mới → Highlight → Giải đấu → Sự kiện, không khớp thì Khác); tướng
  theo tên và tên gọi khác của danh mục tham chiếu công khai của wiki-service (giữ dấu, nguyên từ, tên dài thắng tên ngắn
  nằm trong nó, viết liền dấu nháy như `Tel'Annas`/`TelAnnas`). Loại hay tướng biên tập viên đã sửa được giữ khi đọc lại;
  "Theo tiêu đề" trả cả hai về cách đọc tự động. Từ "cập nhật" giữ dấu khi so, vì bỏ dấu thì "đẳng cấp nhất" cũng khớp.
  Loạt "Tâm điểm tướng" của kênh Garena Liên Quân Mobile vào loại Tướng mới, "Giải thích chiêu thức" vào Hướng dẫn
  (06/12/2026).
  Sau mỗi lần khởi động, lần đọc nền đầu tiên đọc lại tiêu đề đã lưu (như nút "Đọc lại tiêu đề" của Admin), nên luật đọc
  mới và tướng mới của Wiki tự áp cho video cũ.
- **Wiki:** mục "Video" (`/vi/video`, `/en/videos`) nhóm Tin tức: hàng Shorts, rồi từng loại; lọc Shorts, loại, theo tướng;
  trình xem Shorts dọc vuốt lên xuống (cả màn hình trên điện thoại, khung 9:16 trên máy tính), video dài mở trong trình phát
  của Wiki. Phần mô tả và nút tiếng của Wiki không nằm đè lên khung YouTube, để thanh thời gian và các nút của YouTube
  luôn dùng được: trên máy tính chúng ở hai bên khung, trên điện thoại ở thanh trên và dưới khung. Trang tướng gom mọi
  video vào một mục "Video" chia tab: "Tâm điểm & hướng dẫn" (video loại Tướng mới rồi Hướng dẫn gắn tướng đó), Shorts,
  "Video khác" (video dài loại khác) và "Wiki chọn lọc" (video biên tập viên gắn trên wiki-service). Mỗi tab đếm mọi video
  cùng loại theo `totalElements`; dải video chỉ hiện vài video mới nhất, ô cuối "+N" dẫn sang mục "Video" lọc theo tướng.
  Trên ảnh tướng ở đầu trang có thẻ "Tâm điểm tướng" mở ngay video loại Tướng mới mới nhất (06/12/2026). Wiki chỉ nhận video
  `PUBLISHED`, chưa `gone_at`.
- **Admin:** trang "Kênh chính thức" (Quản lý game, `tournament:read`): thẻ kênh với số video đang hiện, ẩn, nháp, tiến độ
  lấy video cũ, lần đọc và lỗi cuối, công tắc "Đọc kênh" và "Tự hiện", nút "Lấy ngay", thêm kênh bằng link. Danh sách lọc
  theo dạng, trạng thái, loại, tướng, kênh, chưa gắn tướng, tìm theo tiêu đề; mỗi dòng đổi loại, gắn hoặc bỏ tướng, ẩn hoặc
  hiện, chọn nhiều để hiện, ẩn hoặc đổi loại cùng lúc; "Đọc lại tiêu đề" đọc lại mọi video chưa sửa tay. Gắn tướng cần
  `tournament:write`; ẩn, hiện, kênh và đọc lại cần thêm `tournament:publish`.

## Đánh đổi

- Đọc tiêu đề bằng từ khóa sẽ có video xếp sai loại hoặc sót tướng (tên tướng trùng từ thường, tiêu đề viết tắt). Vì video
  tự hiện, việc sửa là sau khi đã lên Wiki; bộ lọc "Chưa gắn tướng" và chọn nhiều giúp sửa nhanh.
- Danh sách cũ của kênh esports lớn (hơn 14.000 video, phần lớn là buổi phát bị ẩn), nên vài lần đọc đầu tốn nhiều lượt
  hơn; xong thì mỗi lần chỉ đọc feed và chi tiết video mới.
- Video chỉ là liên kết và ảnh của YouTube, phát bằng `youtube-nocookie.com`. Video bị gỡ trên YouTube biến khỏi Wiki ở
  lần đọc lại lượt xem (trong 30 ngày đầu); video cũ hơn bị gỡ vẫn còn tới khi biên tập viên ẩn.
- Không có Data API thì thư viện không đọc gì, Wiki và Admin chỉ hiện video đã lưu.

## Kiểm chứng

- Test `TitleReading`: loại theo từ, nguyên từ, thứ tự tướng, tên dài, dấu nháy và hoa thường, dấu tiếng Việt và ranh giới.
- Test tích hợp với Postgres: Shorts tách riêng, buổi phát bị ẩn, công chiếu được giữ, feed sau khi đọc hết danh sách cũ,
  loại của biên tập viên giữ khi đọc lại, version cũ 409, quyền 403, hiện một buổi phát, kênh tắt "Tự hiện" thành nháp,
  trang đầu thư viện và các lỗi 400/404/401/403 của endpoint công khai; client YouTube nhận ra buổi phát và đọc danh sách
  theo mã kênh.
- Wiki và Admin chạy thử với dữ liệu giả (Playwright, màn hình rộng và điện thoại); test API của Admin.
