# ADR-093 — Lượt xem bài viết và mục Đã xem

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-27

## Bối cảnh

Chủ dự án hỏi ngày 27/12/2026: phần Tôi có lịch sử xem không, khi nào một bài viết được tính thêm một lượt xem, và khi nào
bài ấy được lưu vào mục đã xem. Lúc đó bài viết chưa đếm lượt xem (con số trên thẻ video là của YouTube), và chỉ trình duyệt
nhớ video đã xem tới đâu (ADR-089, điểm 8), nên đổi máy hay xóa dữ liệu trình duyệt là mất.

## Quyết định

1. **Một mốc duy nhất cho cả hai việc.** Bài được coi là đã đọc khi một trong hai điều sau xảy ra; đúng lúc đó bài thêm một
   lượt xem và, nếu người đọc đã đăng nhập, vào mục Đã xem:
   - người đọc **mở bài**: trang riêng của bài, "Xem thêm", ảnh lớn, bình luận, hoặc bấm phát video của bài;
   - bài **đứng yên trên màn hình 5 giây liền**, thấy ít nhất nửa bài, hoặc bài chiếm ít nhất nửa màn hình khi nó dài hơn
     màn hình. Lướt qua, chuyển sang tab khác, hay có ngăn kéo hoặc ảnh lớn che lên thì đếm lại từ đầu.
2. **Mỗi người một lượt cho mỗi bài trong 24 giờ.** Tài khoản do máy chủ nhớ. Khách không có tên nên trình duyệt của họ nhớ bài
   đã tính, máy chủ chỉ chặn trên: mỗi địa chỉ tối đa 20 lượt cho một bài trong 24 giờ, vì nhiều người có thể chung một địa
   chỉ. Người viết đọc bài của mình không tính. Bài nháp và bài bị ẩn không nhận lượt.
3. **Không lưu ai đã xem bài.** Cơ sở dữ liệu chỉ giữ tổng số lượt của từng bài, và số lượt của bài ấy theo từng ngày. Phần nhớ "đã tính rồi" nằm trong bộ nhớ của
   máy chủ và mất khi khởi động lại, nên một người có thể được tính thêm một lần sau mỗi lần triển khai.
4. **Lịch sử là của riêng tài khoản.** `history_entry` giữ mỗi bài hoặc video một dòng, lần xem gần nhất, tối đa 1.000 dòng mỗi
   tài khoản. Chỉ chủ tài khoản đọc được. Bỏ từng dòng hoặc xóa hết thì xóa hẳn khỏi cơ sở dữ liệu; lượt xem của bài giữ nguyên.
   Bài bị ẩn hoặc của page đã gỡ không hiện trong danh sách.
5. **Video đi theo tài khoản.** Chỗ đang xem dở của 300 video gần nhất tải về khi đăng nhập, nên mở trên máy khác thì xem
   tiếp. Video vào lịch sử theo mốc cũ của ADR-089 (quá 30 giây, buổi trực tiếp quá 3 phút), Shorts sau 5 giây. Trang báo cho
   máy chủ lúc bắt đầu tính, khi dừng, hết, rời trang, và nửa phút một lần khi đang phát.
6. **Khách vẫn có bản trong trình duyệt.** Khi đăng nhập, trang dùng bản của tài khoản và không gửi bản của khách lên, vì máy có
   thể nhiều người dùng; đăng xuất thì bản của tài khoản rời trình duyệt.
7. **Giới hạn riêng ở proxy.** Trang tự báo chứ không phải người bấm, nên các lượt này có mức 300 lần mỗi phút một địa chỉ,
   tách khỏi mức 60 của việc viết bài và bình luận.
8. **Admin xem lượt xem và lượt thích ngay trong phần Bài viết** (chủ dự án yêu cầu ngày 27/12/2026): 7, 30 hoặc 90 ngày gần
   nhất tính cả hôm nay, theo lịch Việt Nam. Danh sách xếp theo mới nhất, xem nhiều hoặc thích nhiều; có tổng số và biểu đồ
   theo ngày của mọi bài hoặc của một bài, sáu page hoặc thành viên đứng đầu. Ngày trước khi trang bắt đầu đếm lượt xem là
   "chưa đếm", không phải 0, nên kỳ trước chỉ hiện ra khi đã đếm đủ. Không có nút sửa con số.
9. **Lượt thích đọc từ các lượt đang có**, không giữ bảng tổng riêng: mỗi tài khoản một lượt mỗi bài, cảm xúc nào cũng là một
   lượt, tính vào ngày bày tỏ. Bỏ thích thì số của ngày ấy giảm theo; đổi cảm xúc không đổi ngày.

## Phương án đã cân nhắc

- **Tính khi bài vừa lọt vào màn hình.** Số lớn hơn nhưng không nói lên điều gì: lướt một lần cả bảng tin là mọi bài thêm một
  lượt, và mục Đã xem đầy những bài chưa đọc.
- **Chỉ tính khi mở trang riêng của bài.** Nhiều bài ngắn đọc hết ngay trên bảng tin nên sẽ luôn là 0.
- **Lưu mỗi lượt xem một dòng kèm người xem.** Tính được số người khác nhau, nhưng là dữ liệu riêng tư lớn dần mà chưa ai cần.
  Bảng số lượt theo ngày đủ cho biểu đồ và thứ hạng của Admin.
- **Một phần Lượt xem riêng cạnh Bài viết.** Đã dựng rồi bỏ: cùng những bài ấy nằm ở hai nơi, và lượt thích không có chỗ
  đứng.
- **Đếm hoàn toàn ở trình duyệt.** Ai cũng gửi lại được bao nhiêu lần tùy ý.

## Đánh đổi

- Khách xóa dữ liệu trình duyệt, hoặc dùng nhiều trình duyệt, được tính nhiều hơn một lượt, tới mức chặn trên.
- Khách ở một địa chỉ rất đông người (trường học, quán net) có thể không được tính sau lượt thứ 20 của một bài.
- Bài đăng trước ngày này bắt đầu từ 0.
- Chạy nhiều bản của `community-service` thì phần nhớ trong bộ nhớ phải chuyển ra chỗ chung.

## Kiểm chứng

- `HistoryApiIntegrationTest`: lượt xem của khách và tài khoản, người viết, bài nháp; thứ tự, lọc, xóa; chỗ xem dở của video.
- `StaffPostFiguresApiIntegrationTest`: lượt xem và lượt thích theo ngày, kỳ trước, thứ hạng bài và người đăng, bài bị ẩn,
  bài nháp, quyền.
- Admin: `post-figures-model.test.ts`, `community-page.test.tsx`.
- Stream: `post-reads.test.ts` (mỗi ngày một lượt), `watched-videos.test.ts` (đổi giữa khách và tài khoản).
