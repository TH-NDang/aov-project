# ADR-058 — Thẻ của bài viết: bài nói về tướng, đội, tuyển thủ, giải

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-13

## Bối cảnh

Chủ dự án hỏi (13/12/2026): một bài trên Stream thường gắn với một thứ, như tướng, tuyển thủ hay giải, và từ thứ đó phải
tìm ngược ra được bài; web chưa làm tốt điều này.

Lúc đó bài không lưu nó nói về gì. Tên trong bài chỉ thành liên kết lúc hiển thị (luật ở `reference-names.ts`), nên không
truy vấn được. Tab "Bài viết" của page chỉ có bài page tự viết; trang đội, tuyển thủ, giải, trận và trang tướng trên Wiki
không có bài liên quan; Admin không có trang bài viết.

Đã cân nhắc:

- Đọc tên trong bài lúc lưu để tự gắn: sai một liên kết tệ hơn thiếu một (luật đọc tên đã nói vậy), và tên ngắn hay trùng
  rất nhiều. Bỏ; tên tìm thấy trong bài chỉ là gợi ý để người viết bấm.
- Lưu thẻ trong cột jsonb của `community.post`: gọn khi đọc một bài, nhưng tìm ngược cần index GIN và câu hỏi theo jsonb.
  Một bảng riêng có index (kind, entity_id) đơn giản hơn và không đổi `version` của bài khi Admin sửa thẻ.

## Quyết định

- Bảng `community.post_subject` (V051): mỗi dòng một thẻ của một bài, `kind` trong 11 loại, `entity_id`, `origin`
  (AUTHOR hoặc STAFF), `position` theo thứ tự người viết; unique(post_id, kind, entity_id), xoá theo bài.
- Thẻ viết `kind:id` như tham chiếu trong văn bản (`<ref=team:…>`). Id là id của tham chiếu: id Wiki cho tướng, trang bị,
  phù hiệu, ngọc, phép bổ trợ; id page cho hệ thống giải, tổ chức, nhân sự; id giải; id danh mục cho đội và tuyển
  thủ. Tối đa 8 thẻ (`PostSubject.MAX`).
- Viết và sửa bài nhận `subjects`: null giữ nguyên, danh sách thay tất cả. Thẻ mới của danh mục hoặc page phải đang hiển
  thị (`CompetitionFollowTargets`, thẻ page đã đăng đúng loại); thẻ đã có thì không xét lại. Thẻ Wiki nhận như gửi: Wiki
  có cơ sở dữ liệu riêng, Stream chỉ hiện thẻ nó đọc được tên từ danh mục Wiki.
- Bài trả `subjects` theo thứ tự. Đọc theo lô cùng lượt thích và bình luận, một câu cho cả trang danh sách.
- `GET /posts?about=kind:id` tìm ngược bài người khác viết về thứ đó: bài có thẻ đó, trừ bài của page đứng cho nó (page
  đội, tuyển thủ theo `entity_id`; page hệ thống giải, tổ chức, nhân sự là chính nó). Bài page tự viết ở tab "Bài viết"
  của page; chủ dự án muốn hai phần tách riêng, mỗi phần một cách trình bày (13/12/2026). Cùng luật hiển thị với bảng
  tin chung.
- Admin: `GET /admin/posts` (ALL / UNTAGGED / HIDDEN, tìm theo tiêu đề, nội dung, tên người viết), `GET /admin/posts/counts`,
  `PUT /admin/posts/{id}/subjects` (tournament:write, `origin` STAFF cho thẻ mới, thẻ giữ lại giữ người chọn),
  `POST /admin/posts/{id}/visibility` (tournament:publish; bài của page qua phần duyệt của page). Khoá page rồi mới khoá
  bài, cùng thứ tự với lúc page viết bài.
- Thẻ không chặn việc đưa đội hay tuyển thủ vào thùng rác: `PostReferences.identityReferences` vẫn trả 0.

## Đánh đổi

- Thẻ Wiki có thể trỏ tới mục đã bị xoá; Stream không đọc được tên thì không hiện thẻ, không có dọn dẹp ở máy chủ.
- Người viết gửi danh sách thẻ của mình thì thay cả thẻ Admin vừa thêm trong lúc họ đang sửa. Hiếm, và người viết là
  người hiểu bài nhất; khi cần thì thêm `version` riêng cho thẻ.
- Bài của thành viên không có nhật ký page, nên Admin đặt thẻ hay ẩn bài thành viên không có dòng nhật ký, như việc ẩn
  qua báo cáo trước đây.
- Thẻ trận đấu và patch có trong bản thiết kế nhưng chưa làm: trận dùng thẻ giải và hai đội; thêm loại mới chỉ cần mở
  CHECK của bảng và enum.
- Chế độ chơi không làm thẻ: tham chiếu chế độ trong văn bản dùng mã (`5v5`), không phải UUID như cột `entity_id`.

## Kiểm chứng

- `PostSubjectTest`: đọc `kind:id`, thứ tự, trùng, tối đa 8, loại lạ.
- `PostSubjectApiIntegrationTest`: tìm bài theo mọi thẻ, bài của page đội không nằm trong bài người khác viết về đội, thẻ phải đang hiển thị, giữ và
  xoá thẻ khi sửa, `about` sai dạng là 400, bàn bài viết của Admin (Chưa gắn, đếm, đặt thẻ giữ người chọn, ẩn và hiện lại,
  quyền).
- `packages/community-contracts/tests/post-subjects.test.ts`.

## Bổ sung 22/12/2026: bài không cần thẻ

Danh sách "Chưa gắn" của Admin không bao giờ hết việc: bài không nói về tướng, đội hay giải nào thì mãi nằm đó. V052 thêm
`community.post.subjects_settled_at`, ghi khi Admin đặt thẻ của bài, kể cả đặt rỗng. `UNTAGGED` là bài đang hiện, không có
thẻ và chưa có mốc này. `PUT /admin/posts/{id}/subjects` nhận thêm `settled` (mặc định true); false đưa bài về lại hàng chờ,
dùng cho Hoàn tác. Người viết sửa bài không xoá mốc.
