# ADR-042 — Thẻ hồ sơ công khai trên trang thành viên Stream

**Trạng thái:** Chấp nhận (chủ dự án duyệt mở PR và merge ngày 29/11/2026)  
**Ngày:** 2026-11-29

## Bối cảnh

- Trang thành viên Stream (`/members/{id}`, 04 mục "Trang thành viên") chỉ có tên, khu vực và số liệu. Chủ dự án muốn
  đầu trang giống các mạng cộng đồng game: ảnh bìa trải ngang, ảnh đại diện đè lên mép dưới, tên, một dòng giới thiệu.
- Giới thiệu và ảnh đại diện đã có trong hồ sơ dùng chung của module `user` ở `wiki-service` (ADR-008); Stream sửa chúng ở
  trang Tài khoản. ADR-008 (cập nhật 28/11/2026) không cho chép chúng sang `community-service` và đòi một contract đọc
  công khai, quyết định trong ADR riêng. Đây là ADR đó.
- `community-service` giữ trang thành viên theo khóa tài khoản `issuer` + xuống dòng + `subject` (lớp `CommunityActor`);
  `wiki-service` giữ hồ sơ theo cặp `(issuer, subject)`. Hai service cùng tin token của một Keycloak.
- Trang thành viên có thể bị ẩn; khi đó trang trả 404 và bài, bình luận không còn mã thành viên.

## Quyết định

**Khóa thẻ.** Mỗi tài khoản có một khóa thẻ hồ sơ: SHA-256 của chuỗi UTF-8 `issuer` + `\n` + `subject`, lấy 16 byte đầu
làm UUID phiên bản 8 (RFC 9562: byte 6 giữ 4 bit thấp và đặt `0x80`, byte 8 giữ 6 bit thấp và đặt `0x80`). Hai service tự
tính cùng một giá trị (`ProfileKey` ở `wiki-service`, `MemberProfileKey` ở `community-service`, cả hai có test ghim cùng
cặp đầu vào). Không service nào gửi `subject` cho service kia hay cho trình duyệt, và không có lời gọi giữa hai service.
`wiki-service` lưu khóa ở cột `user_profile.profile.public_key` (V097 tính cho hồ sơ cũ bằng đúng công thức đó trong SQL).

**Ai đưa khóa ra.** `community-service` chỉ đưa khóa của trang thành viên đang hiện: `profileKey` trên trang thành viên và
trong danh sách theo dõi, `authorProfileKey` trên bài và bình luận viết với tư cách cá nhân (null đúng khi `authorId` null).
Trang bị ẩn thì không ai nhận được khóa mới.

**Thẻ ở `wiki-service`.** `GET /api/wiki/v1/profile-cards?keys=` (công khai, tối đa 60 khóa, `no-store`) trả
`{items: [{key, biography, avatarUrl, coverUrl}]}` cho các hồ sơ đã lưu; khóa không có hồ sơ bị bỏ qua. `avatarUrl` là URL
ký sẵn 15 phút như ở trang Tài khoản. Đường dẫn nằm ngoài `/users`, vì mọi thứ dưới `/users` cần token. Đây không phải
danh sách hồ sơ: không tìm kiếm, không liệt kê, chỉ đọc theo khóa đã biết.

**Ảnh bìa.** Hồ sơ có thêm `cover_asset_id`: chỉ nhận ảnh minh họa trang phục (`HERO_SKIN_ART`) đang dùng được trên Wiki,
kiểm qua contract `media.MediaAssets`; ảnh khác trả 422 `USER_COVER_INVALID`. Người dùng không tải ảnh bìa lên, nên không
cần kiểm duyệt ảnh mới và không tốn dung lượng. `PUT /users/me` nhận `cover: {assetId}`; thiếu trường `cover` thì giữ ảnh
đang lưu (client cũ như Wiki, Admin không xóa mất), `assetId: null` thì gỡ. Thẻ của ảnh đã bị ngừng dùng không có ảnh bìa.
`UserMediaUsage` báo ảnh bìa là một chỗ dùng (`COVER`), nên media không cho ngừng dùng ảnh đang làm bìa mà không biết.

**Tên.** Trang thành viên vẫn hiện tên mà tài khoản viết dưới (`community.member.name`), như bài và bình luận, để một người
không có hai tên trên cùng một màn hình. Thẻ không mang tên hiển thị.

**Stream.** Trang thành viên đọc thẻ theo `profileKey`; bài, bình luận và danh sách theo dõi gom khóa của cả trang vào một
lần gọi. Không có thẻ hoặc chưa có ảnh thì dùng chữ cái đầu và nền mặc định như trước. Trang Tài khoản nói rõ giới thiệu,
ảnh đại diện và ảnh bìa hiện công khai trên trang thành viên, và có ô chọn ảnh bìa từ ảnh trang phục của Wiki.

## Hệ quả

- Không chép dữ liệu hồ sơ sang `community-service`, không thêm lời gọi giữa service, không thêm secret.
- Ai đã lưu một khóa khi trang còn hiện vẫn đọc được thẻ sau khi trang bị ẩn. Thẻ chỉ có giới thiệu, ảnh đại diện và ảnh
  bìa, những thứ người dùng tự viết để hiện ra; trang Tài khoản nói điều đó. Nếu cần chặn hẳn, thêm cờ ẩn thẻ ở module
  `user` trong một ADR khác.
- Khóa phụ thuộc chuỗi `issuer`: đổi URL issuer của Keycloak làm đổi mọi khóa, như nó đã làm đổi khóa tài khoản ở cả hai
  service.
- URL ảnh đại diện đổi sau mỗi lần đọc, nên trình duyệt không giữ ảnh lâu; chấp nhận được với lượng người dùng hiện tại.

## Kiểm chứng

`ProfileKeyTest` và `MemberProfileKeyTest` ghim cùng hai cặp (một có dấu tiếng Việt); hai giá trị đã được so với biểu thức
SQL của V097 trên PostgreSQL 17. `ProfileCardIntegrationTest` kiểm ảnh bìa hợp lệ, client bỏ trường giữ ảnh, ảnh không phải
ảnh trang phục bị từ chối, đọc thẻ không cần đăng nhập, giới hạn 60 khóa, ảnh bị ngừng dùng và báo chỗ dùng.
`PageApiIntegrationTest` kiểm khóa trên trang thành viên, bài, bình luận và không có khóa khi trang bị ẩn.
