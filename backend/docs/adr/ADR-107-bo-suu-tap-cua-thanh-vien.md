# ADR-107 — Bộ sưu tập của thành viên

**Trạng thái:** Chấp nhận  
**Ngày:** 2027-01-02

## Bối cảnh

Chủ dự án yêu cầu ngày 02/01/2027: người dùng gom được nội dung thành nhóm, gồm bài đăng, video được link và ảnh. Trước đó trang
thành viên chỉ có danh sách bài theo ngày; video và ảnh chỉ đi kèm một bài, không xếp lại được, và bài cũ trôi xuống dưới.

## Quyết định

1. **Một bộ sưu tập chứa ba loại mục, xếp chung một hàng**: bài đăng, link video, link ảnh. Chủ của nó đặt tên, mô tả, thứ tự và
   ghi chú cho từng link. Người xem lọc theo loại khi bộ có từ hai loại.
2. **Bài được giữ bằng mã, link được giữ nguyên chữ.** Bài hiện đúng như lúc này: sửa bài thì bộ sưu tập đổi theo, bài bị ẩn thì
   vắng mặt, xóa bài thì mục mất. Video và ảnh vẫn chỉ gắn bằng link như bài viết; trang không tải tệp lên.
3. **Chỉ gom bài của chính mình**, viết với tư cách cá nhân. Lời người dùng chưa nói có gom bài của người khác không, nên bản đầu
   không cho. Luật nằm gọn trong một phương thức (`MemberCollections.gathers`), bảng không có ràng buộc nào về người viết, nên mở
   ra sau không cần đổi dữ liệu.
4. **Mọi người hoặc chỉ mình tôi.** Bộ công khai hiện ở mục Bộ sưu tập của trang thành viên và có trang riêng `/collections/{id}`.
   Bộ công khai chưa có gì để xem thì không hiện trong danh sách và không được đếm. Bản nháp nằm trong bộ chỉ chủ thấy. Ẩn trang
   thành viên thì mọi bộ sưu tập ẩn theo, chủ vẫn mở được ở mục Tài khoản.
5. **Giới hạn**: 50 bộ mỗi tài khoản, 200 mục mỗi bộ. Cùng một bài hoặc một link trong một bộ chỉ nằm một chỗ; thêm lại thì trả
   mục đã có.
6. **Báo cáo và gỡ.** Người đã đăng nhập báo cáo được một bộ sưu tập; báo cáo vào hàng chờ chung của Admin. Ẩn một bộ thì người
   khác không mở được nữa và chủ không tự đổi lại thành công khai. Chủ thấy dấu "Đã bị gỡ".
7. **Ba lối thêm**: dán link hoặc chọn bài ở trang bộ sưu tập, chọn bộ trong menu của bài, chọn bộ ngay lúc viết
   bài. Bài đã đăng mà chưa vào được bộ thì nói riêng, không báo là đăng hỏng.
   Link hiện theo hai dạng đổi qua lại được mà không mất gì: **Ô** (mỗi link một ô, "Thêm ô" thêm đúng một ô) và **Chữ** (mỗi
   dòng một link, chữ sau link là ghi chú). Dán nhiều link thì tự tách, dù giữa chúng là xuống dòng, khoảng trắng, dấu phẩy,
   chấm phẩy, gạch đứng, danh sách đánh số, Markdown, HTML hay dính liền; chữ nằm cùng dòng với một link đứng riêng thành ghi
   chú của link đó. Nút "Dán" đọc bộ nhớ tạm khi trình duyệt cho. Hai địa chỉ của cùng một video YouTube tính là một link. Các
   nút nằm ở chân khung, không trôi theo danh sách.
8. **Công cụ tìm kiếm không lập chỉ mục**, giống trang thành viên.

## Phương án đã cân nhắc

- **Nhãn hoặc thư mục gắn trên bài.** Gọn hơn nhưng không chứa được link video và ảnh không thuộc bài nào, và không có thứ tự riêng.
- **Mỗi loại một kiểu album** (album ảnh, danh sách phát, tuyển tập bài). Người dùng phải chọn kiểu trước khi biết sẽ bỏ gì vào, và
  một chủ đề bị tách làm ba.
- **Chép nội dung bài vào bộ sưu tập.** Bài sửa hay bị gỡ thì bản chép vẫn còn, nên kiểm duyệt phải làm hai lần.
- **Cho tải ảnh lên.** Cần chỗ chứa, giới hạn dung lượng và kiểm duyệt ảnh riêng; bài viết hiện cũng chưa có.

## Đánh đổi

- Link ảnh hỏng hoặc trang nguồn chặn nhúng thì ô đó chỉ còn chữ.
- Admin gỡ được một bộ qua báo cáo nhưng chưa có nút mở lại; cần thì sửa `status` trong cơ sở dữ liệu.
- Số mục và ảnh bìa đọc lại mỗi lần từ các mục còn hiện, nhiều nhất 200 mục mỗi bộ, đổi lại không có bộ đếm nào để sai.
- Chia sẻ link của một bộ sưu tập chưa có thẻ xem trước riêng ở ứng dụng khác.

## Kiểm chứng

- `CollectionApiIntegrationTest`: tạo, sửa, xóa, thứ tự, trùng, giới hạn, riêng tư, trang ẩn, bài nháp và bài bị ẩn, người khác,
  báo cáo và gỡ. `ItemKindTest`, `ItemOrderTest`: loại của mục và phép chuyển chỗ.
- Stream: `pasted-links.test.ts` (tách link dán vào, chia vào các ô), `collection-model.test.ts` (ô của từng loại, chuyển chỗ khi danh sách tải dở).
- Admin: `community-inbox-model.test.ts` (các báo cáo về một bộ gộp làm một).
