# ADR-109 — Người xem góp ý kênh YouTube và đề cử người làm nội dung

**Trạng thái:** Đề xuất  
**Ngày:** 2027-01-02

## Bối cảnh

Trang của tuyển thủ giờ nói rõ kênh đã nghỉ (ADR-108), nhưng nhiều người đã nghỉ kênh cũ vì có kênh khác mà trang chưa biết. Cũng
có người làm nội dung Liên Quân mà web chưa có trang. Chủ dự án yêu cầu ngày 02/01/2027: người xem biết kênh khác thì góp ý được,
và đề cử được người web chưa có.

Đã có ba chỗ gần giống: yêu cầu quản lý trang (chỉ chủ kênh gửi, kết quả là quyền sửa), báo cáo (nói cái gì sai, không mang dữ
liệu) và góp ý nội dung Wiki (ở dịch vụ khác, không gắn với page).

## Quyết định

1. **Một bảng `channel_suggestion` cho cả hai việc.** Có `page_id` là góp ý kênh cho một page; không có thì là đề cử, kèm tên, loại
   người (`CREATOR`, `PLAYER`) và khu vực. Cả hai đều xoay quanh một kênh YouTube, chờ cùng một người duyệt và trả lời cùng một kiểu.
2. **Chỉ nhận link kênh, đọc bằng `ChannelAddress` như mọi chỗ khác.** Link video, trang mạng xã hội khác bị từ chối ngay trong biểu
   mẫu.
3. **Kiểm tra kênh ngay khi dán link, trước khi gửi.** `GET /me/channel-check` so link với các page rồi hỏi YouTube: kênh đã có thì nói
   ở trang nào, chưa có thì hiện hình, tên và số người đăng ký để người gửi thấy đúng kênh, không tồn tại thì nói ngay. Lúc gửi, máy chủ
   kiểm tra lại. Một kênh được nhận ra bằng link đã viết, @tên và mã kênh (`KnownChannel`), nên trang ghi link kiểu nào cũng nhận ra;
   khóa lưu lại là mã kênh, thứ không đổi khi kênh đổi tên. Không hỏi được YouTube thì vẫn gửi được và người duyệt kiểm tra sau.
4. **Phải đăng nhập; mỗi tài khoản có tối đa 10 góp ý đang chờ**, và không gửi hai lần cùng một kênh cho cùng một page. Người gửi
   thấy góp ý của mình trong tài khoản và nhận thông báo khi có trả lời.
5. **Người duyệt thấy kênh trước khi trả lời.** Admin đọc kênh từ YouTube lúc mở: tên, số người đăng ký, các video mới nhất với ngày
   và dấu trò chơi khác, và những page đã ghi kênh ấy. Không tự duyệt: tên giống nhau không chứng minh được là cùng một người.
6. **Duyệt là xong việc.** Kênh đứng đầu các link YouTube của page, ở cả bản nháp và bản đã công bố, nên khung kênh và phần video trên
   trang đổi theo; kênh cũ được giữ trừ khi người duyệt bỏ. Với đề cử, duyệt tạo và công bố page có tên, đường dẫn, khu vực người
   duyệt đã xem lại, nguồn là chính kênh YouTube. Những thay đổi khác đang chờ trong bản nháp không bị công bố theo.
7. **Mọi người cùng góp ý một kênh cho một page được trả lời một lần.**

## Phương án đã cân nhắc

- **Dùng báo cáo.** Người duyệt phải tự tìm kênh trong câu chữ rồi sửa tay, và người gửi không biết kênh có được nhận không.
- **Cho sửa thẳng như wiki.** Một link sai đưa người xem tới kênh giả mạo; sửa lại thì đã muộn.
- **Hai bảng, hai hàng chờ.** Trùng gần hết trường, luật chống gửi trùng và màn hình duyệt.
- **Mở cho người chưa đăng nhập.** Không trả lời được cho họ và khó chặn gửi dồn.
- **Để đề cử thành bản nháp.** Người duyệt phải mở thêm một màn hình để công bố một page mà họ vừa xem xong.

## Đánh đổi

- Người duyệt vẫn phải tự xem có đúng là kênh của người đó.
- Page do đề cử tạo ra chỉ có tên, khu vực và kênh; phần còn lại bổ sung sau trong Admin.
- Mở một góp ý tốn một lần đọc kênh (khoảng 3 đơn vị YouTube), dùng chung bản đã giữ nếu có.
- Người đã đăng nhập hỏi được YouTube về kênh bất kỳ, khác với ADR-034. Mỗi lần tra tốn một đơn vị, kết quả giữ một ngày, và mỗi tài
  khoản tra tối đa 60 link một ngày.
- Trang ghi link kiểu cũ `/c/tên` chỉ được nhận ra khi người gửi viết đúng link ấy. Trong 129 link kênh hiện có chỉ có một link như vậy.

## Kiểm chứng

- `ChannelLinksTest`, `KnownChannelTest`, `ChannelSuggestionApiIntegrationTest`; phía Stream `channel-check.test.ts`,
  `channel-links.test.ts`, `notification-text.test.ts`; phía Admin `community-inbox-model.test.ts`.
- Biểu mẫu, tài khoản và màn hình duyệt chạy với dữ liệu mẫu trên máy tính và điện thoại.
