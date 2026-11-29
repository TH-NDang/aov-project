# ADR-041 — Thể thức dùng chung: giải chép luật của mẫu và nhớ mẫu

**Trạng thái:** Chấp nhận (chủ dự án chọn "Chép và nhớ mẫu" ngày 29/11/2026)  
**Ngày:** 2026-11-29  
**Liên quan:** spec 04 "Thể thức dùng chung", "Luật và phiên bản của giai đoạn"

## Bối cảnh

Chủ dự án (29/11/2026) muốn phần thể thức thành phần dùng chung, dùng lại về sau. Dữ liệu lúc đó có 13 giải; cùng một
hệ thống giải lặp lại thể thức qua các mùa (GCS Spring và Summer 2026: vòng tròn 2 lượt 7 đội rồi loại trực tiếp; RPL
2026 Winter và Summer: vòng tròn 2 lượt 9 đội rồi loại trực tiếp; AOG: vòng tròn 2 lượt rồi nhánh thắng/thua 6 đội).
Admin chỉ có năm khung dựng sẵn trong mã và "Chép từ giải khác". Không chỗ nào nói hai giải dùng cùng một thể thức, và
năm vòng bảng 2 lượt được nhập với số lượt là 1 mà không ai thấy.

## Các phương án

- **A — Giải trỏ tới mẫu (liên kết sống).** Giải không giữ luật, đọc luật của mẫu. Sửa mẫu đổi luật của mọi giải, kể
  cả giải đã công bố và đã đá xong: sai với lịch sử, và mọi chỗ đọc kế hoạch phải tra thêm mẫu.
- **B — Chép và quên.** Như "Chép từ giải khác" hiện có: nhanh nhưng không biết giải nào cùng thể thức, không thấy khi
  một giải lệch khỏi mẫu.
- **C — Chép và nhớ mẫu (chọn).** Giải chép luật vào kế hoạch của nó và nhớ mẫu nào, ở phiên bản nào. Sửa mẫu không đổi
  giải; Admin so luật của giải với mẫu để báo "Giống mẫu", "Khác mẫu" hay "Mẫu đã đổi" và cho áp lại khi người sửa muốn.

## Quyết định

- Bảng `tournament.format_template` (V031): tên duy nhất không phân biệt hoa thường, ghi chú, danh sách giai đoạn
  (jsonb), version lạc quan, người sửa. Giai đoạn của mẫu chỉ giữ luật (mã, tên, cách đấu, BO, số lượt, điểm, đi tiếp,
  luật khi bằng điểm, cấm chọn, chọn bên, luật khác) và được kiểm bằng đúng luật giai đoạn của kế hoạch
  (`CompetitionRules`). Đội, ngày, patch và nguồn thuộc từng giải.
- Kế hoạch có thêm `formatTemplate {id, version, name}`, không có khóa ngoại. Bỏ mẫu không đổi giải; tên đi kèm để
  giải vẫn đọc được mẫu đã bỏ.
- "Giống mẫu" so từng giai đoạn theo thứ tự trên luật, không xét tên và mã, vì giải đã có trận giữ mã giai đoạn của nó
  (trận được xếp theo mã) và có thể gọi giai đoạn bằng tên riêng. Dịch vụ trả `same` cho mỗi giải dùng mẫu; Admin dùng
  cùng quy tắc (`formatDifferences` trong community-contracts) để ghi từng điểm khác.
- Chép mẫu là sửa bản nháp: không có API riêng, có hiệu lực khi lưu, hoàn tác được trước đó. Giải có trận chỉ nhận mẫu
  có cùng số giai đoạn.
- API chỉ cho Admin: `GET/POST /admin/format-templates`, `PUT /admin/format-templates/{id}`,
  `POST /admin/format-templates/{id}/remove`. Đọc cần `tournament:read`, ghi cần thêm `tournament:write`.

## Đánh đổi

- Luật nằm ở hai nơi (mẫu và từng giải). Đó là chủ ý: giải là bản ghi lịch sử, mẫu là gợi ý cho mùa sau.
- Danh sách mẫu đọc bản nháp kế hoạch của mọi giải nhớ mẫu để tính `same`. Với vài chục giải là đủ nhanh; khi nhiều
  hơn nhiều, có thể lưu `same` lúc lưu kế hoạch.

## Hệ quả

- Admin có trang Giải đấu › Thể thức và dòng mẫu ở đầu bước "Thể thức" của giải (chọn, đổi, đưa về như mẫu, lưu thành
  mẫu). Khung dựng sẵn vẫn còn cho giải chưa có trận nhưng không ghi mẫu.
- Stream không đổi: nó đọc luật trong bản công bố như trước.
- Việc sửa số lượt của năm vòng bảng nhập sai làm riêng, có chạy thử trước (spec 04).
