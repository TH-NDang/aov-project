# ADR-073 — Bảng tin một dòng và màn xem video

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-24

## Bối cảnh

Chủ dự án thấy Bảng tin của Stream lặp nội dung và ít nội dung, rồi nêu hướng (24/12/2026): bỏ hết các tab ở trên; bấm
video thì có màn để lướt như TikTok hoặc xem tiếp theo gợi ý như YouTube, nên không cần tab Video; tỷ số và phần giải đấu để
trang Giải đấu lo. Điều họ lo: khi thành viên và các kênh chính thức cùng đăng, người đọc làm sao vẫn tới được bài cần đọc.

Đo trên trang thật ngày 23/12/2026: bảng tin chưa có bài nào, trong khi thư viện kênh chính thức có hơn 16.000 video (82
video trong bảy ngày) mà Stream không dùng, và kênh của các nhà sáng tạo ra 281 video trong bảy ngày. Bài chỉ xếp theo giờ
đăng. Tỷ số trên bảng tin buộc trang tải 6,4 MB dữ liệu giải.

## Quyết định

1. **Hai làn cố định, không tab.** Làn chính là bài viết, sau mỗi bốn bài có một video của kênh chính thức; hết bài thì
   video nối tiếp, nên ngày chưa có bài làn này vẫn đầy. Làn bên có Shorts, video của nhà sáng tạo và tướng đang được nói
   tới. Bài đăng nhiều hay ít cũng không đẩy phần nào của làn bên xuống. Màn hẹp chỉ có một cột nên các hàng của làn bên
   đứng ở chỗ cố định trong danh sách (`FEED_ROWS` trong `feed-order.ts`). Bản đầu xếp mọi thứ vào một danh sách; chủ
   dự án xem ảnh rồi nói không rõ cấu trúc và sợ bài nhiều đẩy video xuống. `GET /feed/videos?official=` tách hai nguồn. Tỷ số, giải nổi bật và cột "Đang theo dõi" bị bỏ khỏi bảng tin.
2. **Thứ tự theo người viết.** Bài page chính thức đứng đầu trong 24 giờ. Thứ người đọc theo dõi (page, thành viên, thẻ của
   bài) và bài của chính họ được tính mới hơn một ngày. Không có điểm tương tác: ít bài thì điểm đó chỉ là nhiễu, và thứ tự
   phải giải thích được bằng một câu.
3. **"Chính thức" là page của một kênh trong thư viện video** (ADR-047), không phải `represented`: page của một người có đại
   diện không phải là tiếng nói của trò chơi.
4. **Tìm theo thứ, không theo loại bài.** Hàng hình tròn cho biết trang nào vừa đăng; thẻ tướng mở bảng tin về đúng
   tướng đó (`?about=`, ADR-058); tướng theo dõi được (`EntityFollow` HERO, V056). Phần "Đang được nói tới" của bản đầu bỏ
   ngày 28/12/2026 theo yêu cầu của chủ dự án.
5. **Màn xem riêng.** `/videos/{id}` giữ một khung phát cho mọi video của lượt xem, vì trình duyệt chặn khung mới tự phát.
   `/shorts/{id}` dùng `ShortsReel` của `@aov/ui`, chung với Wiki. Các bước bên trong thay mục lịch sử, nên Back về bảng tin.
   Địa chỉ mang mã video, chia sẻ được.
6. **Không câu trả lời nào chờ YouTube.** Module `feed` đọc thư viện video và một bản giữ trong bộ nhớ các video mới của nhà
   sáng tạo, đọc lại sau lưng người đọc khi quá mười phút. Các câu trả lời giống nhau với mọi người nên trình duyệt giữ một
   phút; phần riêng của người đọc (đang theo dõi) do Stream ghép.

## Đánh đổi

- Tướng của video lấy từ tên tướng trong tiêu đề, nên video không nhắc tên trong tiêu đề không vào trang của tướng, và video
  nhắc tên chỉ để so sánh vẫn vào.
- Ngay sau khi service khởi động, video của nhà sáng tạo chưa có cho tới lần đọc đầu tiên xong; bảng tin lúc đó chỉ có video
  chính thức.
- Cộng một ngày cho thứ đang theo dõi làm bài cũ hơn đứng trên bài mới của người lạ. Chấp nhận được khi mỗi ngày có ít bài;
  cần xem lại khi có vài trăm bài mỗi ngày.
- Hai video dài của một kênh cách nhau dưới một ngày thì chỉ video mới hơn lên bảng tin; video kia vẫn ở trang của kênh và
  ở "Xem tiếp".

## Kiểm chứng

- Backend: `VideoOrderTest`, `VideoSeriesTest`, `CreatorUploadsTest`, `FeedApiIntegrationTest`;
  `ModuleArchitectureTest` cho ranh giới module.
- Stream: `feed-order.test.ts`, `video-paths.test.ts`, `people-lists.test.ts`.
- Bấm thử trên 1280, 1024 và 390px: mở video, sang video kế, tự phát, bật tắt tự phát, Back về đúng chỗ đã cuộn, lướt Shorts
  bằng phím và bằng tay, mở thẳng địa chỉ, địa chỉ cũ `?tab=`.
