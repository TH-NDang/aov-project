# ADR-051 — Khu vực đội và suất dự giải quốc tế

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-06

## Bối cảnh

Chủ dự án muốn (06/12/2026) backend biết rõ mỗi đội đang ở khu vực nào, biết giải quốc tế lấy đội từ thứ hạng nào của
các giải nội địa, và trang giải nội địa đã xong ghi "đi tiếp tới giải nào" như cột "Qualifies To" của Liquipedia.

Hiện trạng (dữ liệu công khai 06/12/2026):

- `team.country` là nơi đội đến từ, nhập như khu vực (VN, TH, TW…), một số đội bỏ trống.
- `tournament.region` là thị trường tổ chức hay danh mục (AIC 2026 là VN), không phải khu vực thi đấu.
- Chỉ hồ sơ hệ thống giải AOG có quốc gia (VN).
- AIC 2026 và Wildcard ghi nguồn bằng chữ: `via` (AOG, RPL, GCS, Wildcard) và `note` ("Hạng 1 AOG Mùa Đông 2026").
  APL 2026 không ghi gì.
- Thứ hạng cuối của giải nội địa do Stream tính từ kết quả, không lưu.

Nghiên cứu Liquipedia 2017–2026 (báo cáo "Khu vực đội và suất dự giải quốc tế"):

- Từ 2023, các mùa nửa đầu năm (AOG Mùa Xuân, GCS Spring, RPL Summer, giải Indonesia) dẫn tới APL Wildcard rồi APL
  (giữa tháng 6 – tháng 7).
- Các mùa nửa cuối năm (AOG Mùa Đông, GCS Summer, RPL Winter) dẫn tới AIC Wildcard (giữa tháng 11) rồi AIC (tháng 12).
- 2022 đảo ngược lịch AIC và APL.
- Số suất đổi theo năm, ví dụ:
  - 2025: hạng 1–4 vào thẳng, hạng 5–6 vào Wildcard.
  - 2026: Wildcard có thêm hạng 1–2 của giải Indonesia.

## Quyết định

Chủ dự án chọn "Luật suất + nguồn từng đội" (06/12/2026).

- **`team.region`** là enum `CompetitiveRegion`, nằm ở gốc module `tournament`:
  - Các mã: VN, TH, TW, ID, MSP, JP, KR, CN, SAS, EU, NA, LATAM, TR, MENA.
  - Nghĩa: khu vực mà đội đang đá giải quốc nội.
  - `country` giữ nghĩa nơi đội đến từ.
- **Khu vực của hệ thống giải** đọc từ quốc gia của hồ sơ hệ thống giải qua `CompetitiveRegion.ofCountry`.
  - Không cần trường mới.
  - Có trong `Circuit` của snapshot và được đọc lại mỗi lần đọc qua `About`.
- **`plan.berths[]`** đặt ở giải nhận đội: dải hạng của một giải khác `{tournamentId, place, placeTo?, stageCode?, label?}`.
  - Luật nằm ở nơi đội đến.
  - Giải nội địa không phải biết trước giải quốc tế nào sẽ lấy đội của nó.
  - Một giải có thể lấy từ nhiều giải.
- **`entrant.source`** `{tournamentId, place, placeTo?}` ghi đội nào vào nhờ hạng nào.
  - Thứ hạng giải nội địa không được lưu, nên cần ghi nguồn cho từng đội.
  - `via` và `note` giữ nguyên để dữ liệu cũ vẫn đọc được.
- **Liên kết tính lúc đọc**:
  - `qualification.sources` và `qualification.onward` được tính trong `CompetitionQualifications`.
  - Không lưu vào snapshot, nên giải nội địa thấy "đi tiếp" ngay khi giải quốc tế được công bố, không phải công bố lại.
  - Danh sách giải không tính phần này.
- **V049** thêm hai cột sinh ra kiểu uuid[] với index GIN: `source_ids` (bản nháp) và `published_source_ids` (bản công bố).
  - Câu tìm `onward` chỉ đọc các cột nhỏ này.
  - Câu tìm không mở mọi snapshot, vì mỗi snapshot nặng.
- **Xóa**: giải đang được nêu trong `berths` hay `source` không xóa được nhờ phép đếm tham chiếu sẵn có (tìm id trong văn
  bản kế hoạch).

## Hệ quả

- Admin nhập luật suất một lần cho mỗi giải quốc tế, rồi điền đội theo thứ hạng.
- Stream:
  - Hiện nguồn từng đội ở giải quốc tế.
  - Hiện "Đi tiếp" ở giải nội địa.
  - Nhóm đội theo khu vực đại diện mà không đoán từ chữ `via`.
- Dữ liệu cũ phải chuyển: `team.region`, quốc gia của các hồ sơ hệ thống giải, suất và nguồn của AIC/APL 2026 và
  Wildcard, rồi lịch sử 2017–2025. Việc chuyển chạy thử trên laptop trước, rồi công bố lại qua Admin khi chủ dự án đồng
  ý.
- Một bản công bố cũ không có `berths`. Phần "đi tiếp" của nó chỉ hiện sau khi giải nhận đội được công bố lại.
