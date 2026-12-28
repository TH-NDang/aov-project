# ADR-098 — Giữ dữ liệu đọc từ YouTube qua lần khởi động lại

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-28

## Bối cảnh

Chủ dự án báo ngày 28/12/2026: lần đầu vào Bảng tin hay trang Kênh phải chờ rất lâu, và có phần của Bảng tin một lúc lâu sau
mới hiện; qua lại vài lần thì bình thường. Yêu cầu là việc này không xảy ra nữa, kể cả sau một lần triển khai mới.

Mọi thứ đọc từ YouTube chỉ nằm trong bộ nhớ của community-service (ADR-034, 073, 089). Mỗi lần triển khai, hoặc khi máy thiếu bộ
nhớ và dịch vụ bị tắt, bộ nhớ ấy trống. Dựng lại trên máy thử, YouTube trả lời sau 250–600 ms:

- Người đọc đầu tiên nhận danh sách rỗng ở Đang trực tiếp, Kênh chính thức, Nhà sáng tạo và hàng kênh vừa đăng, 2 trên 7 kênh
  chính thức; lần đọc ở phía sau chỉ bắt đầu khi có người hỏi.
- Danh sách 50 kênh của trang Kênh mất 21,7 giây. Các lượt đọc chờ bên trong khóa của Caffeine nên giữ chặt luồng thật của máy:
  máy có mấy nhân thì chỉ đọc được bấy nhiêu kênh một lúc.
- "Đang được nói tới" được đếm khi chưa đọc xong kênh nào, và câu trả lời trống ấy được giữ hai phút cho mọi người.

Cùng ngày, lúc 21:27, trang thật trả lời đúng như vậy: 2 trên 7 kênh chính thức và không có tướng nào được nói tới; vài giây sau
đủ 7 kênh, tướng thì vẫn trống.

## Quyết định

1. **Mỗi lần đọc xong thì ghi câu trả lời vào cơ sở dữ liệu**, bảng `community.kept_youtube_answer` (V072): tên, JSON, giờ đọc. Khởi
   động lại thì đi tiếp từ câu trả lời ấy, kể cả giờ đọc, nên không gọi YouTube nếu nó còn mới. Câu trả lời cũ hơn một ngày thì
   bỏ. Bản đọc sau không bị bản cũ hơn ghi đè. Không ghi được hay không đọc được thì chỉ ghi log, trang vẫn chạy như trước.
2. **Dịch vụ tự đọc, không chờ người đọc đầu tiên** (`FeedKeeper`): một giây sau khi khởi động, rồi mỗi giờ một lần. Phần nào còn
   mới thì không đọc lại.
3. **Danh sách kênh đọc song song thật.** `PageChannels` dùng `AsyncLoadingCache`, nên việc chờ nằm ngoài khóa. Danh sách quá hạn thì
   trả bản đang có và đọc lại ở phía sau; chỉ kênh chưa từng đọc mới phải chờ.
4. **"Đang được nói tới" chỉ được giữ khi video của nhà sáng tạo đã đọc ít nhất một lần.**
5. **Wiki không trả lời thì video giữ nguyên các tướng đã nhận ra ở lần đọc trước** (`NamedHeroes`), vì hai dịch vụ thường khởi động
   cùng lúc.
6. **Trang giữ chỗ và nhớ câu trả lời trước.** Mỗi phần của trang có khung đúng chiều cao trong lúc đọc. Trình duyệt giữ câu trả lời
   gần nhất của các hàng (trừ Đang trực tiếp) và khu vực của người đọc, nên lần vào sau hiện ngay rồi đọc lại ở phía sau. Câu
   trả lời còn thiếu thì hỏi lại sau 8 giây, tối đa 5 lần.

## Phương án đã cân nhắc

- **Redis.** Giữ được qua lần khởi động lại của dịch vụ, nhưng thêm một thứ phải chạy trên máy vốn ít bộ nhớ (ADR-021), trong khi dữ
  liệu này chỉ vài trăm KB và một giờ mới ghi vài lần.
- **Chờ YouTube rồi mới trả lời.** Không còn hàng rỗng, nhưng người đọc đầu tiên chờ cả lượt đọc, và YouTube hỏng thì cả trang chờ.
- **Chưa nhận khách cho tới khi đọc xong.** Mỗi lần triển khai lâu hơn, và YouTube hỏng thì dịch vụ không khởi động được.

## Đánh đổi

- Ngay sau khởi động, người đọc có thể thấy dữ liệu của lần đọc trước trong vài giây. Hàng trực tiếp ghi kèm giờ kiểm tra, và trang
  hỏi lại sớm khi giờ ấy quá cũ.
- Đọc mỗi giờ dù không có ai vào tốn khoảng 75 đơn vị một giờ, trong ngân sách 8.000 một ngày.
- Lần khởi động đầu tiên có bảng này vẫn trống, vài giây sau mới đủ.

## Kiểm chứng

- Đo lại trên cùng máy thử: ngay sau khi khởi động lại, các hàng đủ từ câu trả lời đầu tiên, danh sách 50 kênh còn 0,65 giây, không
  gọi YouTube lần nào. Lần đầu với bảng trống: 3,8 giây.
- Trang với các câu trả lời đến lệch nhau từ 0,5 tới 2 giây: độ xô lệch bố cục (CLS) 0,02 trên máy tính, 0,04 trên điện thoại.
- `CreatorUploadsTest`, `LiveBroadcastsTest`, `OfficialUploadsTest`, `PageChannelsTest`, `StoredAnswersIntegrationTest`.
