# ADR-077 — Máy dự đoán trận từ các ván đã đấu

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-24

## Bối cảnh

Chủ dự án muốn các trận, các ván sắp hoặc đang diễn ra có dự đoán của máy ở hai thời điểm: trước giờ đấu, và sau cấm chọn
nhưng trước khi vào ván. Dữ liệu đã công bố ngày 24/12/2026 có 189 giải và khoảng 15.900 ván ghi đủ hai đội, mười tướng và
đội thắng, từ năm 2017.

Trước khi viết, các cách làm được thử lại trên dữ liệu đó theo thứ tự thời gian: mỗi trận chỉ được đoán bằng các ván trước nó.
Các con số của mô hình chỉnh trên ván tới giữa năm 2025, rồi mới đo trên 830 trận sau đó.

| Thứ đưa vào | Kết quả trên các ván sau giữa 2025 |
| --- | --- |
| Sức mạnh đội và khu vực | Chọn đúng đội thắng 69,2% số trận, 61,4% số ván |
| Thêm sức mạnh từng tướng, sau cấm chọn | 62,6% số ván; log loss của ván 0,6421 → 0,6354 (lợi 0,0068 ± 0,0023) |
| Sức mạnh từng tuyển thủ, tuyển thủ với tướng | Không khá hơn |
| Tướng hợp nhau, tướng khắc nhau | Không khá hơn |
| Bên xanh hay đỏ, lượt cấm | Không khá hơn |

Cấm chọn thường chỉ đổi cơ hội khoảng 4 điểm phần trăm (một phần mười số ván đổi từ 10 điểm), và đổi đội được đoán thắng ở
khoảng 12% số ván.

## Quyết định

1. **Mô hình là sức mạnh cộng dồn** (`Strengths`): mỗi khu vực, đội, tướng có một điểm và độ chưa chắc của điểm đó. Mỗi ván kéo
   điểm của hai bên về phía kết quả, thắng đội mạnh được cộng nhiều hơn, và độ chưa chắc tăng lại theo thời gian vì đội hình và
   bản cập nhật đổi. Khu vực chỉ học từ các trận khác khu vực; nhờ vậy đội ít ra quốc tế vẫn có chỗ đứng hợp lý. Tướng chỉ
   nhận phần kết quả mà sức mạnh hai đội không giải thích được, nên tướng được đội mạnh ưa dùng không vì thế mà mạnh.
2. **Cơ hội cả trận tính từ một chênh lệch chung cho mọi ván** (`Outlook`), không tung đồng xu từng ván: đội thắng ván 1 dễ
   thắng ván 2 hơn. Từ đó có cơ hội thắng trận, cơ hội của từng tỷ số, và cơ hội mới sau mỗi ván. Chênh lệch thu lại còn 0,9
   vì số liệu thử cho thấy mô hình hơi tự tin.
3. **Không lưu dự đoán vào database.** `ForecastWalk` đi lại toàn bộ các trận theo thời gian (dưới 0,3 giây cho mười năm dữ
   liệu) và giữ kết quả trong bộ nhớ tới khi có giải hoặc ván được công bố (`KeptReading`, ADR-074); `PublishedArchive` chỉ
   mở lại snapshot vừa đổi. Dự đoán của trận cũ vì thế luôn là điều máy đã nói trước trận đó, và số lần đoán đúng đếm được công
   bằng. Sửa một ván cũ thì dự đoán sau nó đổi theo.
4. **Hai endpoint công khai**: `GET /competitions/{id}/forecasts` (cơ hội của các trận trong giải) và
   `GET /competitions/{id}/matches/{matchKey}/forecast` (một trận: trước trận, hiện tại, từng ván trước và sau cấm chọn, phần của
   từng tướng). Cả hai nói kèm số trận đoán đúng ở giải và trong 365 ngày qua.
5. **Không đoán khi không có cơ sở**: đội chưa đấu ván nào, chưa đủ hai đội, trận số ván chẵn (có thể hòa). Showmatch
   không được học và không được đoán. Đội có dưới 10 ván thì câu trả lời mang `fewGames` và trang ghi "Ít dữ liệu".
6. **Stream** có mục "Máy dự đoán" ở trang trận và một dòng ở thẻ xem nhanh của trận chưa xong. Sau trận, mục này nói máy đoán đúng
   hay trật từng ván; tỷ lệ đúng luôn đứng cạnh tiêu đề. Trang không bao giờ ghi 0% hay 100%, và lời giải thích nói rõ số này
   không dùng để cá cược.

## Đánh đổi

- Giải quốc tế khó đoán hơn: AIC 2026 đúng 27/43 trận, APL 2026 24/47, trong khi AOG và RPL mùa đông 2026 khoảng 74%.
- Mô hình không biết đổi người, chấn thương, bản cập nhật vừa ra hay đội đang giữ bài; chỉ biết các ván đã đấu.
- Dự đoán sau cấm chọn chỉ có khi mười tướng của ván đã được ghi và công bố trước khi ván kết thúc (người ghi ván trong Admin;
  bản lưu tự công bố sau 3 giây).
- Các con số của mô hình cố định trong code. Nên đo lại mỗi năm một lần bằng cùng cách thử.

## Kiểm chứng

- `OutlookTest`, `ForecastWalkTest`, `PublishedArchiveTest`, `MatchForecastApiIntegrationTest`; Stream:
  `tests/forecast-model.test.ts`.
- Code Java chạy trên cùng dữ liệu cho cùng kết quả với bản thử: 811 trận từ giữa 2025, đúng 69,2%, log loss 0,5691; cả chuỗi
  tính trong 65–95 ms, lần đầu 248 ms.
