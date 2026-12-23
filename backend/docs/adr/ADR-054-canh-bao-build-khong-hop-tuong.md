# ADR-054 — Cảnh báo build không hợp chất tướng

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-11

## Bối cảnh

Chủ dự án muốn (11/12/2026) mọi chỗ nhập build có cảnh báo khi trang bị không hợp chất tướng, không chỉ trong "Build
đề cử": đỡ đòn lên đồ phép không máu hay đồ chí mạng là có vấn đề; trợ thủ lên phép vẫn được; Mina lên Nanh hay Thương
khung kiếm là bình thường; Marja cầm ngọc đỏ tốc đánh kèm tỷ lệ chí mạng là để lấy tốc đánh; tướng vật lý cầm vài ngọc
chí mạng là thường; Skud lên giày phép được vì có sát thương phép; hai món giống nhau có thể có, ba món trở lên là có vấn
đề (Ignis bộ 3 với 3 Sách thánh).

Ba cách đã được đo trên 171 build Pro (bản chụp vn-pro-20261111) và 12.685 lượt build giải đấu đã ghi:

- A, đọc chất tướng từ chiêu: 4/171 build bị cảnh báo, 4 trên 61.889 lượt mua ở giải.
- B, bảng theo vai trò: 8/171, sai ở Paine và Zill (sát thủ phép), 996 lượt mua (Keera 559).
- C, độ hiếm so với giải: 33/84 build, phần lớn là đồ thủ bình thường.

Cách A được chọn: nó theo chiêu của từng tướng nên tự đúng khi tướng được làm lại.

## Quyết định

- **Máy chủ chỉ đưa sự thật về bộ chiêu**: `GET /hero-kits?region=VN` (module `hero`, công khai) trả mỗi tướng và dạng
  người đọc đang thấy `{id, code, roles, attackScaling, magicScaling, physicalDamage, magicDamage, trueDamage}`, mỗi mảng
  là các `skillKey`. Tăng theo Công vật lý / Công phép đọc từ mô tả chiêu ("(+90%Công vật lý)", "mỗi 100 công phép",
  "+60% bonus Ability Power"), bỏ qua chỗ "giảm 20% công vật lý của mục tiêu". Loại sát thương đọc từ nhãn của game trong
  `SOURCE_SNAPSHOT` (`Vật lý`, `Phép`, `Chuẩn`, `ST hỗn hợp` là cả hai); chiêu không có nhãn sát thương mới đọc mô tả
  ("sát thương phép", bỏ "giảm sát thương phép"). Tướng có dạng có một dòng gộp mọi dạng, các dạng có dòng riêng.
  `HeroKits` (domain) đọc, `HeroKitIndex` ghép.
- **Luật nằm một chỗ ở frontend**: `@aov/ui/lib/build-fit` (`buildFitWarnings`, `buildFitText`), cạnh các luật lắp build
  của `frontend/docs/LUAT-BUILD.md`. Luật chỉ cảnh báo, không chặn:
  - món lặp từ 3 lần;
  - món cho tỷ lệ chí mạng khi tướng là đỡ đòn (không kiêm xạ thủ, sát thủ), là pháp sư tăng theo Công phép nhiều hơn
    Công vật lý, hoặc không có chiêu nào tăng theo Công vật lý;
  - món mà không chỉ số sát thương nào hợp tướng (Công vật lý cần chiêu tăng theo nó; Công phép cần chiêu tăng theo nó
    hoặc vai trò trợ thủ; xuyên giáp, hút máu cần sát thương vật lý; xuyên giáp phép, hút máu phép cần sát thương phép
    hoặc trợ thủ) và cho sát thương nhiều hơn máu, giáp, giáp phép (quy đổi theo một món đầy đủ);
  - ngọc mà chỉ số chính (nặng nhất sau quy đổi) không hợp tướng; tốc đánh, tốc chạy, giảm hồi chiêu, máu, giáp không bao
    giờ bị cảnh báo;
  - đồ đi rừng mà phụ trợ không phải Trừng trị, Trừng trị mà build đủ 6 món không có đồ đi rừng, đồ đi rừng cùng đồ trợ thủ.
- Chỉ xét món đã hoàn chỉnh (cấp III, hoặc giày): món cấp thấp là đồ mua trên đường lên món khác. Quả cầu băng sương và
  Liềm đoạt mệnh được mua vì hiệu ứng nên không xét chỉ số (`BOUGHT_FOR_EFFECT`).
- **Nơi hiện**: Admin Build đề cử (xem và sửa bộ), phần ghi trận (dưới bảng build của tuyển thủ), Wiki trang Build. Admin
  có nút "Giữ nguyên" ẩn một cảnh báo; trình duyệt nhớ (`localStorage`, theo bộ hoặc theo ghế của ván), không lưu lên máy
  chủ. Wiki chỉ hiện.

## Đánh đổi

- Đọc chữ của chiêu có thể sót cách viết mới. Sót thì tướng có ít sự thật hơn, nên cảnh báo nhiều hơn chứ không im lặng
  sai; ví dụ thật sẽ được thêm vào mẫu đọc.
- Luật không biết build "dị giáo" cố ý. Vì thế chỉ cảnh báo, có nút giữ nguyên, và không có bảng ngoại lệ theo tướng cho
  tới khi cần.
- "Giữ nguyên" chỉ nhớ trong một trình duyệt. Khi nhiều người cùng duyệt cần lưu chung thì thêm cột ở build, ADR khác.

## Kiểm chứng

- `HeroKitsTest`, `HeroEvaluationIntegrationTest.kitIndexListsWhatThePublishedSkillsOfEachHeroDeal`.
- `packages/ui/tests/build-fit.test.mjs`: mỗi luật một ca (Mina chí mạng, Lindis đồ phép, trợ thủ lên phép, giày phép
  của tướng có sát thương phép, ngọc tốc đánh của pháp sư, 3 món giống nhau, rừng và trừng trị).
- Chạy trên 171 build Pro ngày 11/12/2026: cảnh báo Mina bộ 1 (Thánh kiếm), Ignis bộ 3 (3 Sách thánh), Preyta bộ 2 (đồ
  chí mạng), Lindis bộ 2 (Thập tự kiếm, Gươm tận thế).
