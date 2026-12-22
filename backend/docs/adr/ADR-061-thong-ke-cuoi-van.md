# ADR-061 — Thống kê cuối ván

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-15

## Bối cảnh

Ngày 14/12/2026 chủ dự án muốn thu thập phần thống kê sau cùng của trận, trừ trang bị cuối trận (đã có trang bị đã lên),
ưu tiên năm gần nhất trước. Ngày 15/12/2026 xem màn hình cuối trận của 11 giải năm 2026, mỗi giải 2 ván: giải nào cũng
chiếu một bảng thống kê. RPL và TEPL chiếu ngay khi trận kết thúc; AIC, Đấu Trường Danh Vọng, APL, Queens Showdown và
GCS chiếu sau khoảng 2 đến 5 phút, sau phần phát lại và bàn bình luận.

Bảng có K/D/A, sát thương gây ra và sát thương nhận vào của từng tuyển thủ; K/D/A, vàng, số trụ đã phá và số Rồng,
Tà thần của mỗi đội. Các giải của Garena Việt Nam (AIC, Đấu Trường Danh Vọng, APL) có thêm BOSS và một biểu đồ chênh lệch
vàng theo phút. TEPL có thêm vàng và điểm của từng tuyển thủ. Vàng và sát thương là số đã làm tròn của bảng (`47.9k`,
`27k`); AIC và Đấu Trường Danh Vọng ghi vàng của đội đủ chữ số (`47,942`).

Ván chưa có chỗ cho các số này: `GameSide` chỉ có đội, lượt cấm và tuyển thủ; `Participant` có tướng, phụ trợ, ngọc,
phù hiệu và trang bị. Nội dung ván nhận thân yêu cầu với `fail-on-unknown-properties: true`, nên ghi số vào ván cần
trường mới trong hợp đồng.

## Quyết định

- **Thống kê của tuyển thủ** ở `participants[].stats`: `kills`, `deaths`, `assists`, `gold`, `damageDealt`,
  `damageTaken`. **Thống kê của đội** ở `sides[].stats`: `kills`, `deaths`, `assists`, `gold`, `towers`, `dragons`,
  `slayers`, `bosses`. `dragons` là Rồng (`ABYSSAL_DRAGON`), `slayers` là Tà thần (`DARK_SLAYER`),
  `bosses` là mục tiêu các bảng gọi BOSS.
- **Số như bảng chiếu.** Vàng và sát thương ghi bằng số nguyên của bảng: `43.3k` là 43300, `27k` là 27000. Không quy
  đổi, không ước lượng phần bị làm tròn.
- **Thiếu thì để trống.** Mỗi số là `null` khi bảng không chiếu hoặc không đọc chắc; cả `stats` vắng khi chưa đọc gì.
  Trường không có thì không ghi vào JSON.
- **Kiểm tra khi lưu.** Mỗi số không âm và trong giới hạn rộng: đếm (hạ gục, chết, hỗ trợ, trụ, mục tiêu) tối đa 200,
  vàng của đội tối đa 1.000.000, sát thương của một người tối đa 10.000.000. Số ngoài giới hạn báo
  `sides[i].stats.<số>.range` hoặc `sides[i].participants[j].stats.<số>.range`. Thống kê không bắt buộc khi công bố.
- **Không có trong lần này:** biểu đồ chênh lệch vàng, điểm và tỉ lệ tham gia giao tranh của TEPL, số lính. Admin và
  Stream chưa hiện các số này; ván giữ chúng qua mọi lần lưu vì Admin chép nội dung ván khi sửa.
- **Cập nhật 15/12/2026:** chủ dự án muốn dùng các số này cho thống kê và KDA của tuyển thủ, sát thương trung bình theo
  tướng. Stream hiện chúng ở trang ván, phần Tuyển thủ và trang tướng của thống kê giải, trang tuyển thủ;
  `GET /competitions/{id}/lineups` mang `stats` của từng lượt chọn và từng bên, `GET /players/{id}/statistics` cộng mọi giải
  (spec 04, "Số liệu của một tuyển thủ" và "Số liệu cuối ván trên Stream"). Admin vẫn chưa hiện.

## Đánh đổi

- Số làm tròn khác nhau giữa các giải (một chữ số thập phân, hai chữ số, hay số nguyên nghìn), nên so sát thương giữa
  các giải chỉ đúng tới mức làm tròn của bảng thô hơn.
- Bộ đọc video (`research/video-recorder`) cần một bố cục cho mỗi kiểu bảng. Tổng K/D/A của năm người phải bằng K/D/A của
  đội; ván lệch thì bộ đọc bỏ phần không khớp.
- Mục tiêu có tên theo bảng (DRAGON, SLAYER, BOSS) chứ không theo tên trong game, vì bảng không ghi tên trong game.

## Kiểm chứng

- `TournamentContentJsonTest`: thống kê đọc lại đúng, đội không có thống kê thì JSON không có khóa `stats`.
- `GameRulesTest`: số âm hay quá giới hạn bị báo đúng đường dẫn, số hợp lệ không bị báo.
