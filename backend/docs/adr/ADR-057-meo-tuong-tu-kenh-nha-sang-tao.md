# ADR-057 — Mẹo tướng từ kênh nhà sáng tạo

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-13

## Bối cảnh

Chủ dự án muốn (13/12/2026) trang tướng của Wiki có video mẹo và cách chơi từ các kênh YouTube, TikTok chất lượng, dễ
hiểu, không chỉ từ hai kênh chính thức. Thư viện video ([ADR-047](ADR-047-thu-vien-video-kenh-chinh-thuc.md)) đã đọc kênh
YouTube nền, lưu loại và tướng theo tiêu đề, có Admin để ẩn, hiện, đổi loại, và đã có công tắc "Tự hiện" cho từng kênh.
Nhưng kênh nhà sáng tạo đăng lẫn mẹo với video giải trí, giao lưu, live; tiêu đề viết tự do hơn kênh chính thức; và video
của họ không nên lẫn vào hàng video chính thức của Wiki.

Tìm theo từ khóa bằng Data API (`search.list`) tốn 100 lượt mỗi lần, mà Google chỉ cho dự án 10.000 lượt mỗi ngày, phần
lớn đã dành cho chat trực tiếp ([ADR-046](ADR-046-chat-truc-tiep.md)). Đọc danh sách video của một kênh chỉ tốn 1 lượt
cho 50 video. TikTok không có cách tìm video chính thức cho trang như athahub (Research API chỉ cấp cho nhà nghiên cứu
phi lợi nhuận); Wiki đã phát được video TikTok bằng khung nhúng `tiktok.com/player/v1`.

## Quyết định

- **Kênh có loại** `kind` (V051): `OFFICIAL` (mặc định, hai kênh cũ) hoặc `CREATOR`. Admin thêm kênh nhà sáng tạo bằng
  link như kênh chính thức; kênh nhà sáng tạo bắt đầu với "Tự hiện" tắt. Đổi loại được ở thẻ kênh.
- **Đọc như kênh chính thức** (feed, danh sách `UULF`/`UUSH`, lượt xem gần đây), nên chỉ tốn lượt đọc danh sách: khoảng 2
  lượt cho mỗi 50 video cũ, rồi vài lượt mỗi ngày.
- **Chọn mẹo theo tiêu đề, không AI** (`TitleReading.tip`, `CreatorPick`): mẹo là tiêu đề có từ dạy chơi (mẹo, cách,
  hướng dẫn, combo, bí kíp, lên đồ, build, bảng ngọc, phù hiệu, sai lầm, giáo án, setting, khắc chế, tại sao, cơ bản, nâng
  cao…) và không thuộc trang phục, cốt truyện, sự kiện, trận đấu, live, giao lưu, highlight, mod skin, hack. Video mới được
  giữ khi là mẹo, nêu 1 hoặc 2 tướng (nhiều hơn là danh sách "top"), đăng trong 2 năm và, nếu là video dài, không quá 25
  phút (dài hơn là cả trận có bình luận). Video được giữ thành nháp, hoặc hiện ngay nếu chủ dự án bật "Tự hiện" cho kênh;
  video còn lại lưu ẩn, để lần đọc sau không đem về. Mẹo có loại Hướng dẫn, kể cả khi đọc lại tiêu đề.
- **Tách khỏi video chính thức**: `GET /videos` không có `kind` và `channel` chỉ trả video của kênh chính thức, nên mục
  Video, hàng Shorts và các tab cũ của trang tướng giữ nguyên. `kind=CREATOR` trả mẹo đã duyệt. `GET /videos/overview`
  chỉ đếm và liệt kê kênh chính thức. Một video theo mã YouTube (`GET /videos/{id}`) trả mọi video đã hiện.
- **Duyệt ở Admin**: trang "Kênh video" (trước là "Kênh chính thức") lọc được nguồn (chính thức, nhà sáng tạo) cùng trạng
  thái, tướng, kênh; chọn nhiều rồi Hiện.
- **Wiki**: tab "Mẹo hay" trong mục Video của trang tướng, sau "Tâm điểm & hướng dẫn": video dài và Shorts mẹo của kênh nhà
  sáng tạo, ghi tên kênh trên từng video, phát trong trình xem của Wiki.
- **TikTok** không có đọc nền và không tìm tự động (chủ dự án chọn ngày 13/12/2026). Người biên tập dán link video mẹo
  ở Admin, "Kênh video" › "Thêm video TikTok": đó là video của tướng ở `wiki-service` (cùng form Video), tiêu đề và tên
  kênh lấy từ oEmbed công khai của TikTok. Video TikTok của tướng có loại Cách chơi cơ bản hoặc Combo & nâng cao hiện ở
  tab "Mẹo hay", cùng hàng với Shorts mẹo, thay vì "Wiki chọn lọc"; Wiki phát bằng khung nhúng chính thức
  `tiktok.com/player/v1`. TikTok không cho ảnh bìa lâu dài nên thẻ dùng nền tối có dấu TikTok.

## Đánh đổi

- Đọc tiêu đề bỏ sót mẹo viết lạ và giữ cả video không hẳn là mẹo; chủ dự án duyệt trước khi hiện, video ẩn vẫn tìm được
  trong Admin theo kênh.
- Luật 2 năm không biết tướng được làm lại; video trước lần làm lại do người duyệt bỏ.
- Kênh nhà sáng tạo lớn (hàng nghìn video) làm vài lần đọc đầu tốn thêm lượt và lưu nhiều dòng ẩn.

## Kiểm chứng

- Test `TitleReading`: mẹo và không phải mẹo với tiêu đề thật của các kênh; loại Hướng dẫn chỉ cho kênh nhà sáng tạo.
- Test `CreatorPick`: số tướng, độ dài, tuổi video, live.
- Test Wiki `heroShelves`/`isTikTokTip`: video TikTok hướng dẫn được đếm vào "Mẹo hay", không vào "Wiki chọn lọc".
- Test Admin `lookupTikTokVideo`: đọc tiêu đề, tên kênh từ oEmbed, không gửi cookie, câu trả lời thiếu thì không điền.
- Test tích hợp: kênh nhà sáng tạo thêm với "Tự hiện" tắt, mẹo thành nháp, video khác ẩn, lọc `kind` ở Admin, Wiki chỉ
  thấy mẹo khi hỏi `kind=CREATOR`, trang đầu thư viện không có kênh nhà sáng tạo.
