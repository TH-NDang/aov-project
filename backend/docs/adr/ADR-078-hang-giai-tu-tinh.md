# ADR-078 — Hạng giải tự tính theo điểm của từng mùa

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-24

## Bối cảnh

ADR-076 xếp hạng theo đường tới giải quốc tế, nên mọi mùa của một hệ thống giải gần như cùng hạng. ĐTDV Mùa Xuân 2017 (thưởng
11.500 USD, được chọn lại tướng, chưa có video ván nào) đứng ngang ĐTDV Mùa Đông 2026 (thưởng 256.000 USD, đủ video). Chủ
dự án yêu cầu ngày 24/12/2026: tính cả giải bị hủy, giải thiếu video, luật cấm chọn, năm đấu, và **hạng phải động**, vì
tiền thưởng, trình độ và các tình huống đặc biệt sẽ còn đổi.

## Quyết định

1. **Hạng là kết quả của điểm, không gõ tay.** Mỗi giải đã công bố và đã bắt đầu được chấm 100 điểm theo sáu mục:

   | Mục | Điểm | Cách tính |
   |---|---:|---|
   | Vai trò | 30 | Giải quốc tế 30; giải khu vực có từ hai đội dự giải quốc tế 16; giải khác 10; vòng loại, wildcard của giải quốc tế 10; giải phụ của giải quốc tế 10; vòng loại, giải phụ khác 5 |
   | Các đội | 20 | Trung bình sức từng đội: đã dự giải quốc tế trong vòng một năm trước hoặc sau được 0,4, phần còn lại theo tỷ lệ thắng ở đó, thắng từ nửa số trận là trọn điểm |
   | Tiền thưởng | 20 | So với mức giữa của giải quốc tế ba năm gần nhất, thang log: bằng mức đó 20 điểm, bằng 1% thì 0 |
   | Luật cấm chọn | 10 | 6 điểm cho phần giai đoạn đấu theo luật mà giải quốc tế nay dùng, 4 điểm theo số lượt cấm so với nay |
   | Video xem lại | 10 | Phần ván đã đấu còn video của trận hoặc của ván |
   | Năm đấu | 10 | Năm nay 10, mỗi năm lùi lại bớt 1 |

   Giải phụ là phần có giải chính mà không chọn đội cho nó, như giải nữ Queens Showdown của APL 2026. Phần nào cũng chấm theo số
   liệu của chính nó, không theo hạng giải chính.

2. **S từ 85, A từ 58, B từ 38, C từ 20, còn lại D.** Giao hữu, biểu diễn, tập huấn luôn là D. Giải solo 1v1 (loại
   giải `SOLO`) không xếp hạng và không có điểm, vì mọi mục đều chấm theo đội (chủ dự án chọn ngày 24/12/2026).
3. **Mốc so sánh lấy từ dữ liệu**, không ghi cứng tên giải, số tiền hay luật: giải quốc tế là giải chính có đội của từ ba khu
   vực, không khu vực nào quá nửa; mức thưởng, luật và số lượt cấm "hiện nay" là của các giải quốc tế ba năm gần nhất. Tiền
   thưởng tăng, luật đổi, một khu vực mạnh lên thì mốc đổi theo và mọi giải được tính lại.
4. **Mục chưa rõ thì không tính.** Chưa ghi luật cấm chọn hay giải mới bắt đầu chưa có ván nào thì điểm chia cho các mục còn
   lại. Chưa ghi tiền thưởng thì 0 điểm mục đó, giải đã xong mà không còn ván nào xem được cũng vậy.
5. **Giải bị hủy** có trạng thái riêng `CANCELLED` ("Đã hủy"): kết quả đã đấu được giữ, không có nhà vô địch, điểm nhân với tỷ
   lệ trận đã đấu trên số trận dự kiến. Hủy trước khi đấu thì 0 điểm.
6. **Trường hợp đặc biệt: ghim hạng.** Người biên tập ghim một hạng kèm lý do (`tierPin`, bắt buộc có lý do, tối đa 300 ký tự).
   Hạng ghim thắng điểm cho tới khi bỏ ghim; Stream hiện lý do cạnh điểm.
7. **Tính lại** khi có giải hoặc ván được công bố hay gỡ, và mỗi ngày một lần (năm mới, tỷ giá, cửa sổ ba năm). `TierWorker` xem
   mỗi 5 phút, chỉ tính khi có gì đổi. Kết quả nằm ở `tournament.tier_assessment` (V059); hạng được ghi vào bản nháp và bản đã
   công bố mà không tăng `version`, nên người đang sửa giải vẫn lưu được, và lúc lưu máy chủ giữ hạng đã tính.
8. **Giải chưa bắt đầu** giữ hạng dự kiến mà người biên tập chọn, theo gợi ý ở mục 5 của ADR-076.
9. **Người đọc xem được vì sao.** `GET /competitions/{id}` có `tierAssessment` {score {tier, points, parts, facts}, previousTier,
   changedAt}. Bấm vào hạng ở đầu trang giải, Stream nói giải được điểm nhờ đâu và mất điểm vì đâu; điểm từng mục nằm ở dòng
   "Hạng giải" trong tab Thiết lập của Admin.
10. **Dấu "đã kiểm chứng" không theo hạng nữa** vì hạng tự đổi. Dấu cũ của phần thông tin vẫn có hiệu lực dù lúc đó giải ở hạng
    nào; ghim hạng thì phần đó thành "Đã đổi".

ADR-076 còn hiệu lực ở phần không chép hạng của Liquipedia và phần gợi ý hạng dự kiến. Nghĩa của từng hạng ở mục 1 và quy tắc
hai bậc ở mục 2 của ADR đó được thay bằng điểm.

## Phương án đã cân nhắc

- **Hạ một bậc khi trượt 2 trong 3 điều kiện cố định** (300.000 USD, 50.000 USD, top 8). Dễ giải thích, nhưng số cố định sẽ lỗi
  thời và không có chỗ cho video, năm, giải bị hủy.
- **Giữ hạng gõ tay, Admin chỉ gợi ý.** Mỗi lần mốc đổi phải sửa hàng chục giải bằng tay.

## Đánh đổi

- Mọi giải mất 1 điểm năm vào ngày 1/1, nên giải sát ngưỡng có thể xuống hạng dù không có gì mới. Giải muốn giữ hạng vì ý nghĩa
  lịch sử thì ghim.
- Thiếu video là chuyện của kho lưu trữ, không phải chất lượng lúc đấu; chủ dự án chọn tính vì không xem lại được.
- Bổ sung dữ liệu cũ (tiền thưởng, luật, link video) làm hạng đổi. Đó là chủ ý, và là lý do phần giải thích luôn hiện số liệu đã đọc.
- Các con số ở bảng trên và ở mục 2 là lựa chọn, nằm một chỗ trong `TierScoring`, `EventRole`, `TierCriterion`; phía giao diện chỉ
  chép ngưỡng hạng để nói hạng kế tiếp từ bao nhiêu điểm (`TIER_FLOORS`).

## Kiểm chứng

- `TierScoringTest`, `PrizeMoneyTest`, `TournamentTiersIntegrationTest`; `packages/community-contracts/tests/tier-points.test.ts`;
  Admin `competition-tier-sheet.test.tsx`, `competition-content-checks.test.ts`.
- Lần tính đầu trên máy chủ ngày 24/12/2026, 189 giải: S 14, A 49, B 33, C 45, D 48; 90 giải đổi hạng so với ADR-076.
  Bảng chạy thử trước đó đếm dư video nên cao hơn ở 13 giải; đếm lại từ API công khai thì khớp số của máy chủ.
