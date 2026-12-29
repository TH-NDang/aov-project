# ADR-074 — Danh sách giải gọn và các đội đang thi đấu, mỗi thứ một câu trả lời

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-24

## Bối cảnh

Đo trên trang thật ngày 23/12/2026, khách chưa đăng nhập:

- Trang Giải đấu và các danh sách Cộng đồng đọc hết `GET /competitions?detail=LIST` để có tên, logo và nhà vô địch: 189
  giải, bốn lượt nối tiếp, 6,4 MB JSON (916 KB khi nén).
- Danh sách tuyển thủ đọc 25 lượt nối tiếp: dòng đầu sau 4,3 giây, đủ sau 18 giây, trang nhảy (CLS 0,97). 91% trong 807
  đội và 79% trong 2.444 tuyển thủ không thi đấu hơn hai năm.
- Nhãn "Đang đấu ở AIC 2026" xếp người theo đội gần nhất của họ, không theo đội hình đăng ký, nên 227 trong 328 người là
  thành viên cũ (Buriram United hiện 25 người, đội hình có 6).

## Quyết định

1. **`GET /competitions/cards`** trả mọi giải đã công bố trong một câu trả lời, mỗi giải chỉ còn thứ danh sách nói tới
   (`CompetitionCard`). Giải đang diễn ra, sắp diễn ra hoặc mới xong trong 45 ngày giữ lịch và bảng; giải cũ hơn chỉ giữ tên,
   ngày, hệ thống giải và thứ cho biết nhà vô địch: bốn hạng đầu (hai hạng đầu tới ADR-095), hoặc nhánh đấu cuối khi chưa có
   bảng chung cuộc.
   `entrantCount` giữ số đội vì danh sách đội đã bị cắt.
2. **`GET /competitions/scene`** trả các đội có thi đấu trong 365 ngày qua (`CompetitionScene`): giải mới nhất của đội, hạng ở
   giải đó, đội hình và ban huấn luyện của giải mới nhất có đăng ký, cùng những người bình luận và dẫn chương trình. Người
   đăng ký với trạng thái INACTIVE không có trong đội hình. `resting` là số đội còn lại, `firstYear` là năm đầu tiên.
3. **Máy chủ giữ bản đã tính** (`KeptReading`) tới khi có giải được công bố, thu hồi, hoặc sang ngày mới. Snapshot của mọi
   giải là nhiều MB JSON nên chỉ mở lại khi cần, mỗi lần 50 giải.
4. **Stream còn hai danh sách ở Cộng đồng** (từ ADR-095, Đội và tuyển thủ là trang Đội tuyển của Giải đấu): Kênh (`/channels`), Đội và tuyển thủ
   (`/teams`). Kênh có các kênh Liên Quân chính thức đứng đầu, vì một nơi tên là Cộng đồng mà thiếu tiếng nói của trò chơi
   thì khó hiểu (chủ dự án, 24/12/2026); kênh của khu vực người đọc hiện lớn, kênh không ra video hơn một năm bị ẩn. Mỗi
   đội là một thẻ có đội hình; đội và tuyển thủ lâu không thi đấu tìm bằng một ô ở cuối trang
   (`/competitions/participants`). `/creators`, `/pages`, `/players`, `/people` và `/explore` cũ chuyển sang trang mới;
   trang riêng của từng người không đổi.
5. **Logo lấy bản thu nhỏ** đã có cạnh ảnh gốc (ADR-055). Cách dựng địa chỉ chuyển từ Wiki sang `@aov/ui/lib/sized-image`.

## Đánh đổi

- Lịch của các năm trước không có trong `cards`: trang Lịch & kết quả vẫn đọc `detail=LIST`, sau khi đã hiện các trận gần
  đây từ `cards`.
- Người đầu tiên hỏi sau mỗi lần công bố chờ máy chủ mở lại các snapshot.
- Không còn danh sách duyệt được của mọi tuyển thủ từ năm 2017; họ được tìm bằng tên.

## Kiểm chứng

- `CompetitionCardTest`, `CompetitionSceneTest`, `CompetitionCardsApiIntegrationTest`; Stream: `tests/scene-model.test.ts`,
  `tests/people-lists.test.ts`, `tests/season-map.test.ts`.
- Tính trên dữ liệu thật ngày 23/12/2026: `cards` khoảng 106 KB khi nén, một lượt thay cho bốn. 16 logo của AIC 2026: 1.426 KB
  ở bản gốc, 56 KB ở bản rộng 128.
