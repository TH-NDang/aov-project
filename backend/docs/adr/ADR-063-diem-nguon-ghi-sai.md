# ADR-063 — Điểm nguồn ghi sai

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-19

## Bối cảnh

Đội hình và lượt cấm của các giải cũ lấy từ Liquipedia. Ngày 19/12/2026 đối chiếu với video thì thấy chính trang Liquipedia ghi sai ở
một số ván: gán đội hình cho nhầm đội (Hertz vs DG, AOV Star League Spring 2022, ván 1), hoặc ghi một tướng bị cấm thành tướng được
chọn (T3S vs Overclock, AWC 2021, ván 2, Hayate). Trong 47 trang, 5.246 ván, có 65 ván ghi một tướng vừa được chọn vừa bị cấm hoặc ở cả
hai đội.

Sửa ván theo video làm dữ liệu đúng, nhưng người xem mở link nguồn ra so sẽ thấy hai bên khác nhau mà không biết bên nào đúng. Chủ dự án
muốn lưu phần sai của nguồn và hiện nó gần link nguồn trên Stream.

## Quyết định

- **Lưu trong ván**, ở `Game.sourceCorrections`, không lập bảng riêng. Điểm sai nói về đội hình của đúng ván đó, được sửa, công bố và thu
  hồi cùng ván, nên người xem không bao giờ thấy lời ghi mà chưa thấy đội hình đã sửa. Nội dung ván là `jsonb`, nên không cần migration.
- **Có cấu trúc, không phải chữ tự do.** Mỗi điểm có trang ghi sai, loại sai, đội, tướng trang ghi, tướng đúng, video và giây làm chứng.
  Nhờ vậy câu hiện ra viết được bằng cả tiếng Việt và tiếng Anh, tên tướng theo danh mục, và link mở đúng giây. Điều không vừa các loại thì
  dùng `OTHER` với một câu ghi chú.
- **Không thay đội hình.** Điểm nguồn ghi sai không được áp vào ván hay vào thống kê; ván phải tự ghi điều đúng.
- **Lượt chưa xác minh được** (bổ sung cùng ngày). Có ván trái luật của trận mà không còn video nào, nên không biết nguồn sai ở ván
  nào; chủ dự án cũng không tìm ra và muốn có cách xử lý. Điểm đó mang `unsettled`: ván giữ như nguồn ghi, người xem thấy lượt nào
  đáng ngờ, và thống kê không đếm tướng của lượt đó. Không đoán ván nào sai, không xoá tướng khỏi đội hình, và không bật cho chọn lại
  cả trận, vì làm vậy sẽ che cả những lỗi khác của trận.
- **Tổng hợp theo giải đi cùng `GET /competitions/{id}/statistics`**, vì trang giải đã đọc câu này và nó đã đọc mọi ván đã công bố.

## Đánh đổi

- Liquipedia là wiki, có thể được sửa sau. Lời ghi khi đó thành cũ; `checkedOn` cho biết ngày đối chiếu, và người ghi bỏ điểm đó ở Admin.
  Hệ thống không tự đọc lại trang để kiểm tra.
- Sửa một ván đã công bố tạo thay đổi nháp, nên phải công bố lại mới hiện trên Stream.
- Thân yêu cầu từ chối trường lạ, nên backend phải lên trước khi công cụ nhập hay Admin gửi trường này.

## Kiểm chứng

- `SeriesPickRuleTest`, `StatisticsTallyTest`, `CompetitionStatisticsApiIntegrationTest`: lượt chưa xác minh được không chặn việc lưu
  và không được đếm cho tướng nào.
- `SourceCorrectionsTest`: từng điều kiện báo đúng đường dẫn, điểm hợp lệ không bị báo.
- `StatisticsTallyTest`, `CompetitionStatisticsApiIntegrationTest`: ván đã công bố có điểm sai xuất hiện trong câu trả lời của giải, với tên
  tướng theo danh mục của ván.
- `source-corrections.test.ts` (community-contracts, aov-stream), `esports-source-corrections.test.ts` (admin-aov): câu chữ, link video
  đúng giây, thứ tự các dòng của giải, và điểm ghi từ biểu mẫu.
