# ADR-049 — Tự cập nhật giải đang diễn ra từ kênh phát

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-04

## Bối cảnh

Chủ dự án muốn (04/12/2026) giải đang diễn ra tự cập nhật những gì cần, vì AIC 2026 đã đấu mà athahub không có link
video nào. Lý do: lịch AIC 2026 nhập từ Liquipedia ngày 06/11, trước khi bốc cặp vòng Swiss, nên cả 47 trận vẫn là "Chưa
xác định", không có đội, giờ hay trận thật (`series`) để gắn video. Trước giờ video chỉ được gắn bằng các lần rà tay
(V040–V045).

Kênh phát đã có đủ thứ cần: buổi phát cả ngày của kênh Liên Quân Mobile eSports-Garena ghi các cặp trong tiêu đề
(`BME vs BMG | ANK vs SLX | … | SWISS STAGE | AIC 2026 (NGÀY 03/12)`) và giờ từng trận trong mô tả (`⚡ 13:00 ▶ BME vs
BMG`, giờ Việt Nam); sáng hôm sau kênh đăng video riêng từng trận với tên đầy đủ của hai đội
(`BURIRAM UNITED ESPORTS VS SAIGON PHANTOM | SWISS STAGE | AIC 2026 (NGÀY 03/12)`). Kênh không ghi tỷ số. Trong lúc phát,
tiêu đề buổi phát đổi theo trận đang đấu, còn mô tả giữ lịch cả ngày.

Liquipedia có tỷ số nhưng đã chặn IP của chủ dự án ngày 03/12 vì đọc dồn; luật API của họ cho `action=parse` một lần mỗi
30 giây và không cho cào. Chủ dự án vẫn muốn lấy tỷ số từ Liquipedia, đọc từ máy của họ.

## Quyết định

- **Đọc kênh phát trên máy chủ** (`community-service`, capability `tournament/internal/broadcasts`, V048), mỗi 15 phút (lần
  đầu 4 phút sau khi khởi động), cho mọi giải có ngày thi đấu từ 1 ngày trước ngày đầu tới 3 ngày sau ngày cuối, theo giờ
  Việt Nam. Chỉ chạy khi có `YOUTUBE_API_KEY`; `COMMUNITY_TOURNAMENT_UPDATES_ENABLED=false` tắt việc đọc nền.
- **Kênh đọc:** link kênh YouTube trong `links` của giải và của giải chính, trong hồ sơ nhà tổ chức và hồ sơ hệ thống giải
  (bản công bố và bản nháp), cộng kênh Liên Quân Mobile eSports-Garena (`community.tournament-updates.preferred-channels`).
  Video của kênh này là video chính của trận ở mọi nơi kênh có video, như luật của spec 04 "Video chính và video khác của
  trận".
- **Đọc YouTube tiết kiệm:** feed RSS của kênh (miễn phí) cho video mới; danh sách tải lên `UU…` (1 lượt mỗi trang 50
  video) đọc ngược tới ngày đầu của giải một lần, sau đó chỉ khi mọi video trong feed đều mới; chi tiết video (mô tả, giờ
  bắt đầu phát) 1 lượt cho 50 video, chỉ với video mà tiêu đề nhắc tên giải, giữ một ngày, buổi đang phát hay sắp phát
  đọc lại sau 5 phút. Phần này để lại 1.000 lượt mỗi ngày cho khung kênh và Admin. Mọi thứ giữ trong bộ nhớ; khởi động lại
  thì đọc lại một lần. Module `tournament` hỏi qua cổng `BroadcastChannels` ở gốc module; module `community` (nơi có client
  YouTube) trả lời.
- **Đọc tiêu đề và mô tả, không AI:** video thuộc giải khi tiêu đề hay ba dòng đầu mô tả nhắc tên giải: tên ngắn của hệ
  thống giải cộng phần tên giải thêm vào ("AIC 2026"), tên ngắn với năm, tên giải, và các tên biên tập viên thêm trong
  Admin. Cặp đấu lấy từ các đoạn `A vs B` của tiêu đề; buổi phát thêm cặp và giờ từ các dòng `giờ … A vs B` của mô tả (mô
  tả có mục lục `0:00` thì không đọc giờ). Ngày lấy từ `NGÀY dd/mm` hay `(dd/mm)` của tiêu đề, không có thì từ giờ bắt
  đầu phát hay ngày đăng. Tên đội khớp với tên, tên ngắn, mã, tên gọi khác của đội, bỏ dấu và các đuôi như "Esports",
  "Gaming", nhận cả tên có tiền tố nhà tài trợ và viết tắt (SLX → Solyx). Tên không khớp đội nào được báo trong Admin.
- **Xếp vào trận:** một cặp đã nằm trong một trận gần ngày đó thì dùng trận đó. Nếu không, cặp vào trận còn trống (ô
  "Chưa xác định") của giai đoạn mà cả hai đội đấu, chấm theo ngày ghi trong tên trận, lượt (số trận trước đó của đội
  trong giai đoạn), thành tích ghi trong tên trận ("1-0") và giai đoạn mà tiêu đề nhắc. Trận lệch quá 2 ngày thì bỏ. Trận
  mà ô chờ người thắng hay thua của trận chưa có tỷ số thì cặp chờ, và được báo "chờ tỷ số của trận trước".
- **Chỉ điền chỗ trống:** đội vào ô "Chưa xác định", giờ vào trận chưa có giờ. Trận có đủ hai đội thì được mở (tạo
  `series`). Video: trận chưa có video (hay chỉ có link trang Liquipedia) nhận video chính; buổi phát cả ngày mở tới giây
  của trận (giờ trận trừ giờ bắt đầu phát); khi kênh đăng video riêng của trận, video riêng thay buổi phát và buổi phát
  sang `otherVideos`; video của các kênh chính thức khác vào `otherVideos`. Video mà biên tập viên chọn không bị thay.
- **Công bố:** bản nháp không có gì chưa công bố trước lần đọc thì thay đổi được công bố luôn. Bản nháp đang có sửa đổi
  của người thì thay đổi nằm trong bản nháp, Admin báo để người đó xem rồi công bố. Bản nháp mới được người lưu trong
  20 phút thì lần đọc nền để lại; "Đọc ngay" thì không chờ. Lần ghi kiểm phiên bản bản nháp và giữ khóa ghi thi đấu;
  lịch sử kế hoạch ghi `system:tournament-updates`.
- **Admin:** trang Tổng quan của giải có bảng "Tự cập nhật từ YouTube": trạng thái, lần đọc cuối, thay đổi gần đây theo
  trận, các cặp chưa xếp được và lý do, các kênh đã đọc, tên giải trong tiêu đề (tự tìm và tên thêm tay, tối đa 10), công
  tắc "Tự đọc" và nút "Đọc ngay". Bảng `tournament.broadcast_follow` giữ công tắc, tên thêm tay và báo cáo (thay đổi của
  80 lần gần nhất, việc còn mở của lần cuối).
- **Tỷ số:** chủ dự án chọn Liquipedia, đọc từ máy của họ (trình duyệt), một yêu cầu `action=query` cho cả trang Swiss
  và Playoffs, không đọc dồn. Lần đầu làm tay ngày 04/12/2026 cho lượt 1 Swiss của AIC 2026. Máy chủ chưa đọc Liquipedia.

## Đánh đổi

- Đọc tên bằng luật sẽ sót tên lạ (tên nhà tài trợ mới, viết tắt khác). Admin liệt kê tên lạ kèm video; thêm tên gọi khác
  cho đội là lần sau khớp.
- Giờ trong mô tả là giờ dự kiến; trận đấu muộn thì giây trên buổi phát lệch. Video riêng của trận thay buổi phát sau
  vài giờ nên chỗ lệch không ở lâu.
- Vòng có nhiều trận trống cùng ngày, cùng lượt (Swiss) thì thứ tự trận trên kênh quyết định trận nào nhận cặp nào; tên
  trận vì vậy có thể khác số thứ tự trên Liquipedia, nhưng cặp, giờ và video đúng.
- Playoffs cần tỷ số để biết ai vào trận sau, nên khi chưa có tỷ số thì cặp playoffs chờ.
