# ADR-069 — Tier 0–4 của tướng ở giải đấu và đấu hạng

**Trạng thái:** Đề xuất  
**Ngày:** 2026-12-22

## Bối cảnh

Chủ dự án muốn có tier 0, 1, 2, 3, 4 cho tướng ở đấu hạng và ở giải, tính theo chuẩn tốt nhất có thể (22/12/2026).
Trước đó tier do người chấm tay đã bị bỏ, nên tier phải tính được từ số liệu và ai cũng kiểm lại được.

Số liệu đang có:

- **Giải:** 6.170 ván đã xuất bản của 45 giải (08/2023 đến 12/2026), có chọn, cấm và thắng thua.
- **Đấu hạng:** bảng "Phân Bậc Tướng" trong game, mức Tinh Anh trở lên: tỷ lệ thắng, chọn, cấm và một tier của game.

Điều đọc được từ số liệu đó:

- Tier của game gần như chỉ là tỷ lệ chọn cộng 0,12 lần tỷ lệ cấm (sai thứ tự 22 trên 6.405 cặp tướng, bản chụp
  11/11/2026) và bỏ qua tỷ lệ thắng: Raz thắng 47,82% là T0, Omega thắng 55,09% là T4.
- Cắt đôi 28 giải từ 100 ván trở lên: tỷ lệ có mặt (được chọn hoặc bị cấm) của một tướng ở nửa đầu và nửa sau tương
  quan 0,89, tỷ lệ thắng chỉ 0,11. Ở giải, tỷ lệ thắng của một tướng phần lớn là ngẫu nhiên vì ít ván.
- Trước 41 bản cập nhật của 2025–2026, tỷ lệ có mặt ở giải tách được tướng sắp bị giảm sức mạnh (66) khỏi tướng sắp
  được tăng (165) với AUC 0,81; tỷ lệ thắng 0,60; dùng cả hai 0,83.

## Quyết định

- **Một công thức, hai trọng số**, ở `packages/ui/src/lib/hero-tier.ts`, không có React, dùng được ở cả Wiki và Stream:

  ```text
  điểm = log2(1 + có mặt % / 5) + phần thắng
  ```

  | | Giải (`draftTier`) | Đấu hạng (`rankedTier`) |
  |---|---|---|
  | Có mặt | ván được chọn hoặc bị cấm / ván có ghi cấm | tỷ lệ chọn + tỷ lệ cấm |
  | Phần thắng | 0,05 × ((thắng − thua) / 2) / (thắng + thua + 20) × 100 | 2/3 × (tỷ lệ thắng − 50) × chọn / (chọn + 1) |

  Lấy log vì từ 5% lên 15% đáng kể như từ 15% lên 40%. Ở giải cộng thêm 20 ván hòa để 3–0 không đọc như luôn thắng. Ở
  đấu hạng, tướng ít người chơi thì phần lớn người chơi là người chuyên tướng đó, nên tỷ lệ thắng chỉ được tính một
  phần.
- **Mốc tier cố định**: điểm của một tướng thắng nửa số ván với có mặt 60%, 35%, 15%, 5% là mốc của T0, T1, T2, T3;
  dưới nữa là T4. Mốc cố định thì tier đọc được thành lời ("có mặt từ khoảng 60% số ván") và so được giữa hai giải hay
  hai tuần; số tướng mỗi tier thay đổi theo thực tế.
- **Đổi tier chỉ được báo khi hơn mức ngẫu nhiên** (`draftTierMove`): tier khác nhau, và có mặt lệch ít nhất 2,5 lần
  sai số chuẩn, cùng mức `trends` đang dùng. Ở đấu hạng (`rankedTierMove`) bảng của game không ghi số ván, nên mức ngẫu
  nhiên được đo từ hai lần chụp: điểm phải lệch ít nhất 0,4.
- **Nơi ít trận thì tỷ lệ thắng tính nhẹ hơn** (29/12/2026). Với `n` là số trận của tướng trong tuần, phần thắng nhân thêm
  3,6 / (3,6 + 2500 / n): 3,6 là phương sai thật của tỷ lệ thắng giữa các tướng, 2500 / n là phần do may rủi. Ở đó đổi
  tier, và "tăng giảm mạnh nhất" của tỷ lệ thắng, chỉ được báo khi lệch ít nhất 2,5 lần sai số chuẩn. Số trận mỗi tuần
  không có trong game nên được ước tính và ghi ở `boardMatches` (`packages/ui/src/lib/hero-ranking.ts`); hiện chỉ có
  Indonesia, khoảng 22.000 trận. Nơi không ghi ở đó tính như cũ.
- **Tên tier nói đúng điều nó đo**: ở giải là mức các đội ưu tiên (Ưu tiên hàng đầu, Rất được ưu tiên, Thường gặp,
  Thỉnh thoảng gặp, Ít gặp), ở đấu hạng là sức mạnh (Mạnh nhất, Rất mạnh, Mạnh, Trung bình, Yếu hoặc ít người chơi).
- **Hiện ở Stream**: Thống kê của giải chỉ có hai tier cao nhất, bảng đủ T0 đến T4 có trang riêng (`view=tiers`), xem
  riêng từng đường và từng phần của giải; cột Tier và thứ tự "Tier" trong danh sách tướng; nhãn tier cạnh tên ở trang
  tướng và thẻ xem nhanh. Chỉ khi có từ 10 ván ghi cấm; so hai phần khi mỗi phần có từ 20 ván.
- **Nhãn nhận ra bằng hình, không bằng màu** (`HeroTierMark`, dùng chung cho Wiki, Stream và Admin; chủ dự án chọn ngày
  23/12/2026): T0 là vương miện, T1 đến T3 là hình lục giác nhạt dần (đặc, mờ, rỗng), T4 chỉ còn chữ. Nhãn chỉ dùng màu
  mực của trang, vì vàng, đỏ, xanh ở đây đều đã có nghĩa khác.
- **Tính ở giao diện, không lưu**: tier là một hàm của số liệu đã có, nên đổi trọng số không cần migration và mọi giải
  cũ cũng có tier.

## Phương án khác

- **Dùng tier của game cho đấu hạng**: có sẵn, nhưng gần như chỉ nói tướng nào được chơi nhiều.
- **Xếp theo tỷ lệ thắng**: ở giải không lặp lại được giữa hai nửa của cùng một giải.
- **Chia theo thứ hạng** (ví dụ 10% đầu là T0): giải nào cũng có đủ năm tier, nhưng tướng đổi tier vì tướng khác thay
  đổi, và một giải cân bằng vẫn phải có T0.
- **Báo mọi lần đổi tier**: xáo ngẫu nhiên các ván thì khoảng một nửa số tướng vẫn đổi tier.

## Hệ quả

- Tier ở giải nói các đội ưu tiên tướng nào, không nói tướng nào dễ thắng; tướng thắng nhiều nhưng ít ai chọn vẫn ở
  tier thấp.
- Trọng số và ngưỡng đấu hạng mới đo trên hai lần chụp của Việt Nam, cách nhau ba bản cập nhật, với 5 tướng bị giảm và 14
  tướng được tăng. Khi có vài tuần liền nhau không có bản cập nhật thì đo lại.
- Một tướng nhiều đường có một tier chung cho cả giải; lọc theo đường chỉ chọn tướng, không tính lại tier.

## Kiểm chứng

- Cùng 28 giải cắt đôi: 65% tướng giữ nguyên tier, 97% lệch không quá một tier; ở nửa đầu có từ 30 ván, 95% tướng T0
  vẫn là T0 hoặc T1 ở nửa sau.
- Xáo ngẫu nhiên các ván: dưới 1% tướng bị báo đổi tier nhầm ở mọi cỡ mẫu đã thử. Giữa hai phần thật liền nhau: 2,5%
  tướng ở 50 ván, 6% ở 80 ván, 12% ở 120 ván.
- Đấu hạng, hai lần chụp của Việt Nam (11/11/2026 và 13/12–19/12/2026, 130 tướng):
  - Tỷ lệ thắng của một tướng ở hai lần tương quan 0,88 (ở giải chỉ 0,11), nên phần thắng đáng được tính nặng hơn ở giải.
  - Ba bản 17/11, 26/11, 10/12 giảm sức mạnh 5 tướng và tăng 14 tướng. Điểm của lần chụp trước đó tách hai nhóm gần như
    hoàn toàn (AUC 1,00 với trọng số từ 0,5 đến 2/3); chỉ dùng có mặt 0,93, chỉ dùng tỷ lệ thắng 0,91, tier của game 0,89.
  - Trong 100 tướng không bị đổi, 76% giữ nguyên tier và tất cả lệch không quá một tier.
  - Tỷ lệ thắng của các tướng ít người chơi nhất cho cận trên của phần ngẫu nhiên. Với cận đó, ngưỡng 0,4 báo nhầm dưới 1%
    số tướng (ngưỡng 0,1 báo nhầm tới 6%), mà 12 trong 20 tướng có đổi sức mạnh vẫn được báo.
- Đấu hạng, cùng tuần 13/12–19/12/2026 ở Việt Nam, Thái Lan và Indonesia: cùng một bộ mốc cho 10–14 tướng T0, 9–13 T1,
  23–24 T2, 26–41 T3, 46–55 T4, nên không cần mốc riêng cho từng khu vực. Việt Nam và Thái Lan có 53% tướng cùng tier,
  94% lệch không quá một tier; Việt Nam và Indonesia 43% và 75%. Tier vì vậy luôn đọc theo từng khu vực.
- Đấu hạng, hai tuần liền không có bản cập nhật (13–19/12 và 19–25/12/2026, Indonesia 20–26/12):
  - Tỷ lệ thắng của hai tuần tương quan 0,995 ở Việt Nam, 0,986 ở Thái Lan, 0,981 ở Đài Loan, nhưng chỉ 0,60 ở Indonesia,
    trong khi tỷ lệ chọn và cấm ở Indonesia vẫn là 0,99. Số đã được đối chiếu với ảnh gốc.
  - Bình phương mức lệch của tỷ lệ thắng nhân với tỷ lệ chọn cho ra số trận: khoảng 22.000 trận một tuần ở Indonesia (trung
    vị và trung bình cho cùng một số), từ khoảng 600.000 trở lên ở ba nơi kia.
  - Tỷ lệ thắng đã tính nhẹ của tuần trước đoán tuần sau với độ dốc 0,98 (không tính nhẹ: 0,68) và sai số nhỏ nhất trong các
    mức đã thử.
  - Tướng bị báo đổi tier ở Indonesia: 51 trước, 4 sau. Ba nơi kia không đổi: 0, 0 và 1.
- `packages/ui/tests/hero-tier.test.mjs`, `apps/aov-stream/tests/hero-tiers.test.ts`.
