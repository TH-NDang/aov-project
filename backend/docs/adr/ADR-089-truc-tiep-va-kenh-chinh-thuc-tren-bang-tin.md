# ADR-089 — Hàng trực tiếp và kênh chính thức theo khu vực trên Bảng tin

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-26

## Bối cảnh

Chủ dự án yêu cầu ngày 26/12/2026: Bảng tin có một hàng kéo ngang gồm video các kênh của Stream đang phát trực tiếp, dưới đó là
hàng của kênh chính thức thuộc khu vực của tài khoản, rồi mới tới danh sách như cũ. Mỗi hàng có "Xem thêm" mở một trang riêng.
Các hàng phải giới hạn việc tải lại.

Trước đó Bảng tin chỉ biết một buổi phát khi người quản lý page tự bật (`GET /live`), nên gần như luôn trống. Video của kênh
chính thức chỉ có hai kênh Việt Nam trong thư viện (ADR-047); kênh Thái Lan, Đài Loan, Indonesia, Nhật Bản và kênh toàn cầu
chưa có chỗ nào ngoài trang của từng kênh.

## Quyết định

1. **Máy chủ tự biết kênh nào đang phát.** Danh sách video mới của mọi kênh đã được đọc 30 phút một lần cho trang Kênh
   (ADR-034) và có đánh dấu buổi phát. `LiveBroadcasts` hỏi lại trạng thái của riêng những buổi ấy, 5 phút một lần, mỗi lần một
   đơn vị cho tối đa 50 buổi. Một buổi mới vì vậy hiện sau nhiều nhất khoảng 35 phút, và tắt sau nhiều nhất khoảng 5 phút.
2. **Kênh chính thức ngoài thư viện được đọc riêng, một giờ một lần** (`OfficialUploads`): 40 video dài và 20 Shorts mới nhất
   mỗi kênh, khoảng 16 đơn vị một lượt cho năm kênh, luôn chừa 2.000 đơn vị cho người mở kênh. Không ghi vào cơ sở dữ liệu.
   Kênh không đăng gì hơn một năm thì không hiện.
3. **Câu trả lời không bao giờ chờ YouTube** (như ADR-073). Ngay sau khi khởi động lại, câu trả lời rỗng, không cho trình
   duyệt giữ, và trang hỏi lại vài lần. Sau đó trình duyệt giữ một phút, trang chỉ hỏi lại khi dữ liệu cũ hơn 5 phút.
4. **Khu vực của kênh lấy từ quốc gia của page**, không lưu thêm cột. Page viết "Việt Nam" hay "VN" đều hiểu; page không ghi
   quốc gia là kênh toàn cầu.
5. **Khu vực của người xem** là khu vực trong tài khoản. Khách hoặc tài khoản chưa chọn thì đoán theo ngôn ngữ trình duyệt,
   rồi múi giờ. Múi giờ Bangkok không dùng để đoán, vì Windows đặt múi giờ ấy cho cả máy ở Việt Nam. Việc đoán nằm ở trình
   duyệt, máy chủ không biết và không lưu.
6. **Một video không xuất hiện hai lần trên Bảng tin**: danh sách bên dưới bỏ qua video đã có trong hàng kênh chính thức.
   Hai kênh phát cùng một buổi dưới cùng một tên thì kênh thứ hai xuống cuối hàng.
7. **Ít kênh đang phát thì hàng trực tiếp thêm buổi vừa phát xong** (chủ dự án yêu cầu cùng ngày): dưới 6 buổi thì thêm bản
   ghi kết thúc trong 24 giờ cho đủ 6 thẻ, khu vực của người xem trước. Thẻ ghi "Xem lại" và giờ kết thúc. Không còn ai
   phát thì hàng mang tên "Vừa phát xong". Máy chủ thấy một buổi đã tắt thì đưa ngay vào phần vừa phát xong khi YouTube có
   độ dài của bản ghi, không chờ lượt đọc danh sách kênh kế tiếp.
8. **Trình duyệt nhớ video đã xem tới đâu**, 300 video gần nhất, không gửi lên máy chủ (`lib/watched-videos.ts`). Video xem
   dở có vạch ở chân ảnh và mở lại thì chạy tiếp từ đó; video đã xem hết ghi "Đã xem" và không còn trong hai hàng kéo ngang.
   Buổi trực tiếp được nhớ theo giờ người xem rời đi, vì trình phát YouTube đếm giây của buổi đang phát không khớp với bản
   ghi; bản ghi có giờ đăng là giờ kết thúc, nên từ đó tính ra chỗ xem tiếp.

## Phương án đã cân nhắc

- **Tìm buổi phát bằng `search.list?eventType=live`.** Tìm ra ngay buổi mới, nhưng mỗi kênh tốn 100 đơn vị một lần: một
  lượt cho 59 kênh đã gần 6.000 trong ngân sách 8.000 của cả ngày.
- **Đưa mọi kênh chính thức vào thư viện video.** Thư viện là phần của Wiki, tự đăng video lên Wiki và đọc trọn kho cũ. Video
  tiếng Thái hay tiếng Trung không thuộc Wiki tiếng Việt.
- **Lưu lịch sử xem vào tài khoản.** Đồng bộ được giữa máy tính và điện thoại, nhưng cần bảng mới, và là dữ liệu riêng tư
  phải có chỗ xem và xóa. Khách không có tài khoản vẫn cần bản trong trình duyệt, nên bản này làm trước.
- **Hỏi vị trí theo địa chỉ IP.** Cần thêm dịch vụ và một dữ liệu cá nhân mới chỉ để đoán điều người xem tự chọn được.

## Đánh đổi

- Buổi phát mới có thể hiện muộn tới khoảng nửa giờ.
- Hàng trực tiếp chỉ gồm kênh có page trên Stream.
- Video đã xem không theo người dùng sang máy khác, và mất khi xóa dữ liệu trình duyệt.
- Đọc trạng thái mỗi 5 phút suốt ngày tốn tối đa khoảng 600 đơn vị, kênh chính thức khoảng 400, trong ngân sách 8.000 một ngày.

## Kiểm chứng

- `LiveBroadcastsTest`, `OfficialUploadsTest`, `ChannelRegionTest`, `YouTubeClientTest` và `FeedApiIntegrationTest`.
- Stream: `live-model.test.ts` (thứ tự, khu vực, tên buổi phát, thêm buổi vừa xong), `watched-videos.test.ts` (xem dở, xem hết), `feed-order.test.ts` (không lặp video).
