# ADR-059 — Chỉ ghi cuối cấm chọn của ván trước 2026

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-13

## Bối cảnh

Bộ đọc video (`research/video-recorder`, `run_unread.py`) đọc các ván chưa ghi của các năm 2017–2025, khoảng 9.000 ván,
để thêm tuyển thủ, phụ trợ, phù hiệu, trang bị, lúc vào trận và cấm chọn. Ngày 13/12/2026 chủ dự án chốt: với cấm chọn chỉ
cần danh sách tướng cấm và tướng chọn, thứ tự thì tự kéo, không cần giây của từng lượt mà chỉ cần vùng cấm chọn. Bộ đọc
chuyển sang chỉ đọc cuối cấm chọn (PR 321).

Sau thay đổi đó, việc tốn nhất của mỗi ván là tìm lúc bắt đầu cấm chọn. Bộ đọc lùi từng 20 giây qua cả lượt cấm chọn,
khoảng 25 khung, chiếm khoảng 40% thời gian đọc một ván (đo trên 76 ván ngày 13/12/2026). YouTube giới hạn lượng tải của
mỗi IP, nên tải ít hơn là đọc nhanh hơn. Xem số đo, chủ dự án quyết định cùng ngày: video trước 2026 chỉ cần phần cuối cấm
chọn, bỏ phần bắt đầu.

Backend đang bắt buộc có mốc bắt đầu cấm chọn khi có mốc chốt đội hình (`draft.lockedSecond.range`), Admin cũng vậy.

## Quyết định

- **Ván trước 2026 chỉ có mốc chốt.** Bộ đọc dừng lùi khi gặp cuối cấm chọn, ghi `draft.lockedSecond` và tướng cấm,
  không ghi `draft.startSecond`. Ván từ 2026 vẫn đọc cả hai mốc.
- **Mốc chốt đứng một mình được.** Backend chỉ bắt mốc chốt sau mốc bắt đầu khi có cả hai; hai mốc vẫn phải trước lúc
  vào trận. Admin cho đặt mốc chốt khi chưa có mốc bắt đầu, và cho bỏ mốc bắt đầu khi đã có mốc chốt.
- **Phần đã có vẫn giữ** (chủ dự án nhắc cùng ngày). Ván trước 2026 đã đọc trước thay đổi này giữ giờ bắt đầu đã
  đọc và khi ghi vẫn nhận cả hai mốc. Ván đã có mốc trên live không bị sửa, vì bộ ghi chỉ điền mốc cho ván chưa có mốc
  nào.
- Người ghi tay vẫn đặt được mốc bắt đầu cho mọi ván, kể cả ván trước 2026.

## Đánh đổi

- Stream chỉ dựng đoạn cấm chọn khi ván có mốc bắt đầu. Ván chỉ có mốc chốt thì đoạn xem bắt đầu từ lúc vào trận; Admin
  đồng bộ video của trận theo lúc vào trận như ván chưa có mốc cấm chọn.
- Với cấm chọn vẽ đè camera tuyển thủ, bộ đọc không còn khung lúc bắt đầu để biết thẻ còn trống. Việc ghép tuyển thủ với
  tướng được bảng theo dõi trong trận kiểm lại khi ghi (`patches.checked_by_panel`).
- Mỗi ván bớt khoảng 20 khung, nhanh hơn khoảng 30%.
