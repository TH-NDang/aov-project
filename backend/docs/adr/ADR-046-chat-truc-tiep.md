# ADR-046 — Chat bên cạnh buổi phát trực tiếp

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-04

## Bối cảnh

Chủ dự án muốn (04/12/2026) khi một giải đang phát trực tiếp, Stream hiện chat của buổi phát trên YouTube, cho người xem gõ
chat ngay trên Stream, và dịch được tin chat. Chủ dự án chọn:

- **Phòng chat riêng của athahub**, không gửi tin lên YouTube bằng tài khoản Google của người xem.
- **Chỉ YouTube trước.** Nguồn chat cắm thêm được, để sau này thêm TikTok hoặc Facebook. TikTok không có API chính thức đọc
  chat LIVE của người khác (chỉ có thư viện dò ngược, rủi ro điều khoản); Facebook chỉ cho đọc bình luận live của Page mà
  ứng dụng quản lý, Page khác cần Page Public Content Access qua App Review. Không làm hai nguồn này khi chưa hỏi lại.

Giới hạn chính là quota của YouTube Data API: `liveChatMessages.list` tốn 5 đơn vị một lần, `videos.list` 1 đơn vị, mặc
định 10.000 đơn vị một ngày (đặt lại lúc nửa đêm giờ Thái Bình Dương), dùng chung với khung kênh YouTube (ADR-034).

## Quyết định

**Phòng.** Một phòng là một video YouTube (`youtube:<mã video>`), nên mọi chỗ chiếu cùng buổi phát dùng chung một phòng.
Phòng chỉ có với video mà site đang chiếu: video trực tiếp của một page đã công bố, hoặc video mà một giải đã công bố có
liên kết. Video khác trả 404 `LIVE_CHAT_NOT_FOUND`. Phòng mở cho gõ khi YouTube nói video đang live; không có Data API thì
mở khi site đang chiếu. Buổi phát kết thúc thì phòng thành chỉ đọc (409 `LIVE_CHAT_CLOSED`).

**Tin của site.** Lưu trong `community.live_chat_message` (V046). Gõ cần đăng nhập. Tin tối đa 200 ký tự, bỏ ký tự điều
khiển, gộp khoảng trắng. Giới hạn tự động: cách nhau ít nhất 2 giây, tối đa 12 tin một phút, không lặp lại cùng một tin
trong 1 phút (429 `LIVE_CHAT_TOO_FAST` kèm `retryAfterSeconds`). Người viết gỡ được tin của mình. Người có
`tournament:publish` ẩn hoặc hiện lại một tin và cấm một tài khoản gõ ở mọi phòng trong 1 đến 8760 giờ
(`community.live_chat_mute`, 403 `LIVE_CHAT_MUTED`).

**Tin của YouTube.** Không lưu. `community-service` đọc chat của buổi phát **một lần cho mọi người xem**, chỉ khi có người
đang theo dõi phòng:

- Mỗi lần đọc chờ ít nhất 12 giây (`COMMUNITY_LIVE_CHAT_YOUTUBE_INTERVAL`), hoặc lâu hơn nếu YouTube bảo
  (`pollingIntervalMillis`).
- Quota riêng cho chat, mặc định 3000 đơn vị một ngày (`COMMUNITY_LIVE_CHAT_YOUTUBE_UNITS`), tức khoảng 2 giờ đọc liên tục
  cho một phòng. Máy chủ (07/12/2026, chủ dự án chọn) lấy 8000 trong 10.000 của project và đọc 20 giây một lần, khoảng 9
  giờ một buổi phát mỗi ngày; phần còn lại của site chỉ dùng vài trăm. Hết quota, hoặc YouTube trả lỗi quota, thì chat
  YouTube tạm dừng (`PAUSED`) tới ngày sau (15:00 giờ Việt Nam), chat của site vẫn chạy.
- Tối đa 3 phòng đọc YouTube cùng lúc; phòng thứ tư thấy `PAUSED`.
- `YOUTUBE_CHAT_API_KEY` là khóa riêng của chat nếu muốn; trống thì dùng `YOUTUBE_API_KEY`. Hai khóa phải cùng một
  project Google và chung quota của project đó: chính sách YouTube (Developer Policies III.D.1) cho mỗi ứng dụng đúng một
  project, nên tạo project thứ hai không phải cách thêm quota. Khóa đi trong header `X-Goog-Api-Key`.
- Giữ tin có chữ (tin thường, Super Chat, Super Sticker, thành viên mới, mốc thành viên, tặng thành viên); tin bị YouTube
  xóa thì gỡ khỏi người xem; `chatEndedEvent` hay `offlineAt` thì chat YouTube thành `ENDED`.

**Gửi tới người xem.** Server-Sent Events (`GET .../events`). Mỗi phòng đang được theo dõi nằm trong bộ nhớ: một nhịp mỗi
giây đọc tin mới của site trong DB (lùi 15 giây và bỏ tin đã gửi, nên tin ghi qua tiến trình khác lúc deploy vẫn tới), hỏi
lại YouTube mỗi phút xem còn live, đọc chat YouTube khi tới lượt, và gửi ping 20 giây một lần. Phòng không ai theo
dõi 2 phút thì bị bỏ. Tối đa 3000 người theo dõi cùng lúc trên một tiến trình, trong đó tối đa 200 người từ một địa chỉ IP
(từ 24/12/2026), để một máy không giữ hết chỗ; quá thì trả 503 `LIVE_CHAT_FULL`. Một lô tin YouTube
kèm `spreadMillis` để Stream nhả dần trong khoảng chờ thay vì hiện cả lô một lúc. Người xem chậm quá 500 sự kiện thì bị
ngắt và tự nối lại. Caddy không nén đường SSE.

**Dịch** (đã bỏ ngày 13/12/2026, xem phần bổ sung cuối bài). Dùng đường dịch của ADR-037 (Claude Haiku 5.5, bảng thuật ngữ, ngân sách tháng chung), chỉ khi người xem bật.
Mỗi phòng dịch theo lô cho mỗi ngôn ngữ đang có người xem, không theo từng người: tối đa 40 tin một lần, cách nhau ít nhất
3 giây, tối đa 2000 tin mỗi giờ cho một phòng một ngôn ngữ, effort `low`. Tin đã đúng ngôn ngữ hoặc không có chữ thì không
gửi model. Người vào sau nhận ngay các bản dịch đã có.

## Đánh đổi

- Tin YouTube không lưu, nên khởi động lại service thì phòng chỉ còn tin của site; tin YouTube đọc lại từ trang hiện tại
  của YouTube.
- Quota mặc định chỉ đủ khoảng 2 giờ chat YouTube một ngày. Muốn nhiều hơn thì nâng `COMMUNITY_LIVE_CHAT_YOUTUBE_UNITS`
  trong 10.000 đơn vị của project, đọc thưa hơn (`COMMUNITY_LIVE_CHAT_YOUTUBE_INTERVAL`), hoặc xin YouTube thêm quota qua
  mẫu kiểm tra tuân thủ (miễn phí; quota YouTube không tính tiền và không mua thêm được).
- Phòng nằm trong bộ nhớ của một tiến trình. Hai tiến trình cùng chạy vẫn đúng tin của site (đọc lại DB), nhưng mỗi tiến
  trình đọc YouTube riêng.

## Kiểm chứng

- Test đơn vị: làm sạch chữ, mã phòng, đọc JSON của YouTube (tin, tin bị xóa, kết thúc, Super Chat), hub (người mới nhận
  phòng và tin mới nhất, tin ghi qua tiến trình khác tới đúng một lần, YouTube đọc một lần cho mọi người và nhả dần, hết
  quota thì dừng YouTube, tin bị ẩn, bỏ phòng không ai theo dõi, buổi phát kết thúc).
- Test tích hợp API: phòng có hoặc không, gõ, quá nhanh, buổi phát không live, gỡ tin của mình, ẩn và cấm, quyền, luồng SSE.

## Bổ sung 13/12/2026: bỏ dịch chat

Chủ dự án xem lại và quyết định bỏ dịch tin chat; chat vẫn hiện như cũ. Stream không còn nút Dịch, tin hiện đúng như người
viết gõ. `community-service` bỏ `ChatTranslations`, `ClaudeChatTranslator` và ba cấu hình `translation-*` của chat, nên
chat không còn gọi Claude API và không tiêu ngân sách dịch của ADR-037 (dịch bài đăng vẫn giữ). Phòng và sự kiện `state`
không còn `translation`, `translationLocales`; sự kiện `translations` không còn. `GET .../events` vẫn nhận tham số
`translate` của trang mở từ bản cũ và bỏ qua nó, để luồng của các trang đó không bị từ chối.

Tên người viết của tin YouTube là `authorDetails.displayName` mà YouTube trả về. Từ cuối 2025 chat trực tiếp của YouTube
hiện handle (`@ten`) thay cho tên kênh, và API trả đúng handle đó; người chưa tự đặt handle có handle YouTube tự tạo, trông
như một mã. Chủ dự án giữ handle vì không trùng và chủ kênh tìm được người viết.

