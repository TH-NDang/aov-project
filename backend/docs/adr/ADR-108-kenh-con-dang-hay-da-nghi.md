# ADR-108 — Kênh còn đăng hay đã nghỉ, và gợi ý thay cho kênh đã nghỉ

**Trạng thái:** Đề xuất  
**Ngày:** 2027-01-02

## Bối cảnh

Chủ dự án nhận xét ngày 02/01/2027: nhiều kênh YouTube của tuyển thủ dường như không còn hoạt động; cần kiểm tra để rõ, trang
của họ nên có dấu hiệu khi kênh im từ 6 tháng hay 1 năm, và gợi ý nội dung cần hợp hơn, cả khi họ ra nội dung mới.

Đọc 43 kênh của tuyển thủ cùng ngày: 31 kênh còn đăng, 5 kênh im từ 6 tháng tới dưới 1 năm, 7 kênh im hơn 1 năm. Trang của họ
trông như nhau: video ba năm trước nằm ở chỗ của video mới. Có kênh chỉ còn làm về trò chơi khác (15 video gần nhất của Jiro đều là
FIFA). Khám phá, hàng trực tiếp và phần "Xem tiếp" chỉ đọc kênh chính thức và nhà sáng tạo, nên video mới của tuyển thủ không
hiện ở đâu ngoài trang của chính họ.

## Quyết định

1. **Tình trạng của kênh tính từ 15 video mới nhất, không lưu và không có ai nhập tay.** Video gần nhất cách đây 180 ngày trở lên là
   _im lâu_, 365 ngày trở lên là _đã dừng_; còn đăng nhưng 180 ngày qua không có video nào về Liên Quân là _chuyển sang trò chơi
   khác_. Buổi phát mới hẹn giờ không tính là đã đăng. Kênh đăng lại thì dấu hiệu tự mất ở lần đọc kế tiếp, chậm nhất khoảng một
   giờ.
2. **Video về trò chơi khác nhận ra từ tiêu đề** (`OtherGame`): tiêu đề có tên một trò chơi khác và không có tên Liên Quân (AOV, RoV,
   傳說對決...). Mỗi video của kênh có thêm `otherGame`. Tiêu đề không nói gì thì coi là của mình, vì phần lớn buổi phát đặt tên
   chung chung. Các video đó không lên bảng tin, hàng trực tiếp, gợi ý và phần video trên trang; khung kênh vẫn có đủ.
3. **Bảng tin đọc cả kênh của tuyển thủ**, cạnh nhà sáng tạo (`ChannelBook.people`). Họ có trong video mới, buổi phát và "Xem tiếp".
4. **`GET /feed/picks`** trả mỗi kênh một video, mới trước, chỉ kênh đã đăng trong 180 ngày; lọc theo loại page và khu vực. Kênh vừa
   đăng một bản ghi từ một giờ trở lên mà không nói tướng nào thì nhường cho video có tên tướng trong 7 ngày qua, nếu có.
5. **"Xem tiếp" thêm điểm cho cùng khu vực**, dưới cùng chương trình và cùng tướng, trên cùng kênh.
6. **`GET /pages?channel=true`** chỉ trả page có link YouTube. Danh sách 176 tuyển thủ nặng 1,3 MB (114 KB khi nén) mà chỉ 43 người có
   kênh.

## Phương án đã cân nhắc

- **Cột tình trạng trong hồ sơ, biên tập viên đánh dấu.** Sai ngay khi kênh đăng lại, và phải có người đi xem từng kênh.
- **Ẩn link của kênh đã dừng.** Người xem vẫn tìm kênh ấy, và video cũ của một tuyển thủ vẫn đáng xem.
- **Hỏi YouTube thể loại hay trò chơi của video.** Data API không trả tên trò chơi; thể loại chỉ ghi chung là Gaming.
- **Một ngưỡng duy nhất là 1 năm.** Kênh im 7 tháng vẫn bị giới thiệu như kênh đang chạy.

## Đánh đổi

- Tiêu đề không nói tới trò chơi nào thì không nhận ra được. Thử trên 1.886 tiêu đề thật của 129 kênh: không thấy video Liên Quân nào
  bị nhận nhầm là trò chơi khác.
- Thêm 43 kênh phải đọc: khoảng 100 đơn vị một giờ khi không có ai vào, tối đa khoảng 4.800 một ngày khi có người xem liên tục, trong
  ngân sách 8.000.
- Kênh xóa hết video gần đây thì bị coi là im lâu hơn thực tế.

## Kiểm chứng

- `OtherGameTest`, `ChannelViewsTest`, `CreatorUploadsTest`, `LiveBroadcastsTest`, `VideoOrderTest`, `OlderVideosTest`,
  `FeedApiIntegrationTest`; phía Stream `channel-activity.test.ts`, `creator-model.test.ts`, `feed-order.test.ts`.
- Trang dựng lại từ dữ liệu thật đọc ngày 02/01/2027 của 129 kênh, trên máy tính và điện thoại.
