# ADR-097 — Giải và đội nam, nữ

**Trạng thái:** Đề xuất  
**Ngày:** 2026-12-28

## Bối cảnh

Lộ trình 2027 của Garena có thêm giải nữ riêng ở từng khu vực (Queens of Glory, Miss RoV, AoV Goddess Tournament), và AIC có
hai nội dung: Mở rộng và Nữ. Trước đây trang không có chỗ nào ghi một giải hay một đội là của nam hay của nữ: người đọc phải
đoán theo tên, và chỉ vài đội có chữ "Nữ" trong tên. Chủ dự án muốn thấy rõ giải nam, giải nữ và đội nam, đội nữ
(28/12/2026).

## Quyết định

- **Giải có `division`**: `MEN`, `WOMEN` hoặc `OPEN`. `OPEN` là giải mở rộng, đội nam và đội nữ đều dự được, đúng chữ Garena
  dùng cho AIC. **Đội có `division`** là `MEN` hoặc `WOMEN`; ghi `OPEN` cho đội thì bị từ chối.
- **Không ghi là chưa ai nói**, không phải là nam. Trang không hiện gì, thay vì tự coi mọi giải cũ là giải nam.
- **Nội dung thi đấu của giải lớn là một phần của giải**: AIC là giải chính (`OPEN`), nội dung nữ là một phần
  (`parentTournamentId`) ghi `WOMEN`. Lịch của năm hiện cả hai trên một dòng.
- **Đội mang theo điều này trong từng giải đã công bố**, như tên và logo, nên trang công khai không phải đọc thêm hồ sơ đội.
- **Dấu gồm ký hiệu và chữ** (♂ Nam, ♀ Nữ, ⚥ Mở rộng), không chỉ màu hay ký hiệu: ba ký hiệu ở cỡ nhỏ dễ lẫn. Nữ dùng màu
  nhấn của Stream vì là phần ít hơn và người đọc hay tìm; hai loại còn lại dùng màu chữ thường.

## Phương án khác

- **Đoán theo tên** ("Nữ", "Women", "Queens"): không phải nhập, nhưng AoV Goddess Tournament và KWS đã nằm ngoài quy tắc, và
  đoán sai thì trang nói sai về một đội có thật.
- **Đoán giải theo các đội dự**: giải chưa có đội thì không đoán được, đúng lúc lịch của năm sau cần nhất.
- **Thêm một loại giải** (`competitionType` là giải nữ): loại giải nói về thể thức. Một giải nữ vẫn là giải vô địch hay cúp.
- **Coi giải và đội không ghi gì là nam**: đỡ nhập, nhưng thành ra khẳng định điều chưa ai kiểm tra cho gần hai trăm giải cũ.

## Hệ quả

- Giải và đội cũ không đổi cho tới khi có người ghi. Tạo mùa mới từ mùa trước thì lấy theo mùa trước.
- Dữ liệu nằm trong nội dung JSON của giải và đội, không cần migration.
- Giải đã công bố chỉ có thông tin mới của đội sau khi được công bố lại, như với tên và logo.

## Kiểm chứng

- Backend: `TournamentContentJsonTest`, `CompetitionSceneTest`, `TournamentApiIntegrationTest`.
- Admin: `tests/tournament-create-model.test.ts`. Stream: `tests/year-plan.test.ts`.
- Đã xem trên máy tính và điện thoại, nền sáng và nền tối, với lộ trình 2027 nhập thử.
