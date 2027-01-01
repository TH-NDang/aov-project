# ADR-096 — Tháng dự kiến của giải chưa có ngày

**Trạng thái:** Đề xuất  
**Ngày:** 2026-12-28

## Bối cảnh

Cuối mỗi năm Garena công bố lộ trình thi đấu của năm sau: giải nào sẽ có, rơi vào tháng nào, còn ngày, số đội và thể thức
thì để sau. Trước đây một giải chỉ có ngày bắt đầu và ngày kết thúc. Muốn nhập lộ trình thì phải bịa ra ngày, hoặc để trống
và khi ấy giải không nằm đâu trên dòng thời gian: mọi danh sách đưa nó lên đầu vì nó "đã công bố", kể cả giải còn mười một
tháng nữa mới đấu. Chủ dự án muốn nhập các giải năm 2027 và cho người đọc xem trên trang công khai (28/12/2026).

## Quyết định

- **Giải giữ hai tháng dự kiến riêng với ngày**: `expectedFrom` và `expectedUntil`, dạng `2027-02`. Không dùng chung
  `startsOn` với một ngày giả là mồng 1, vì mọi chỗ đọc ngày (đếm ngược, lịch của giải, kiểm tra trận ngoài thời gian) sẽ
  hiểu nhầm đó là ngày thật.
- **Có ngày bắt đầu thì tháng dự kiến bị bỏ** ngay lúc lưu, nên một giải không bao giờ nói hai điều khác nhau.
- **Tháng dự kiến thay cho ngày ở mọi chỗ xếp theo thời gian**: danh sách của Admin (V071), thẻ giải và phần của giải, các
  danh sách của Stream. Một quy tắc đọc cho mọi ứng dụng ở `@aov/community-contracts/event-dates`.
- **Người đọc luôn thấy chữ "Dự kiến"** cạnh những tháng ấy, và không có đếm ngược: chỉ ngày thật mới đếm được.
- **Trang Giải đấu có lịch của cả năm** (`year-plan.ts`), hiện khi năm đó còn giải chưa đấu. Máy tính trải giải theo mười hai
  tháng, mỗi khu vực một hàng; điện thoại đi từ tháng này xuống tháng khác. Giải có ngày là một vạch liền, giải mới biết
  tháng là vạch chia theo tháng. Giải đấu xong thì ghi nhà vô địch, nên lịch dùng được suốt năm chứ không chỉ lúc chờ.
- **Lịch không viết tháng dưới tên giải.** Chủ dự án thấy dòng chữ nhỏ ấy thừa (28/12/2026): chỗ đứng của giải đã nói thời gian,
  còn muốn rõ thì rê chuột hoặc nhấn giữ. Máy tính làm sáng các tháng của giải, điện thoại mở một thẻ có dải mười hai tháng.
- **Lịch nói rõ dựa vào đâu**: ảnh lộ trình và link bài viết của ban tổ chức đứng ngay dưới lịch, và trên trang của từng
  giải chưa có ngày. Ảnh nằm trong mã nguồn của Stream vì mỗi năm chỉ có một ảnh và chỉ lịch dùng đến.
- **Khu vực của một hàng lấy từ hệ thống giải**, không từ khu vực của giải: khu vực của giải là nơi tổ chức, nên AIC đấu ở
  Việt Nam vẫn thuộc hàng Quốc tế.
- **Giải của trò chơi khác chỉ là một dòng trên lịch, không có trang.** Lộ trình 2027 có KWS 4, KWC và KIC của Honor of Kings mà
  đội Liên Quân được dự. Chủ dự án muốn lịch nói rõ chúng là của Honor of Kings, và chưa muốn có trang cho chúng (28/12/2026).
  Vì vậy chúng không được nhập làm giải đấu: `@aov/community-contracts/other-games` giữ tên, tháng và trò chơi, dòng ấy không
  bấm được, và chúng không có mặt ở tìm kiếm, danh sách giải hay bảng hệ thống giải. Admin cũng cho thấy chúng ở phần giải sắp
  tới. AIC 2027 mời cả đội Honor of Kings nhưng là giải của Liên
  Quân, nên vẫn là một giải bình thường.

## Phương án khác

- **Nhập ngày giả và ghi chú "dự kiến"**: không phải sửa gì, nhưng trang sẽ đếm ngược tới một ngày không ai công bố.
- **Một trường "thời gian dự kiến" gõ tự do**: nhập được cả "giữa năm", nhưng không xếp thứ tự và không vẽ lên lịch được.
- **Một trang lịch riêng**: thêm một nơi phải tìm. Người muốn biết sắp có giải gì thì đã mở trang Giải đấu.
- **Thêm cột 2027 trống vào bảng Hệ thống giải**: bảng ấy là bảng các nhà vô địch, cột trống không nói được giải rơi vào
  tháng nào. Cột của năm mới vẫn chỉ mở khi năm ấy bắt đầu.

## Hệ quả

- Giải chưa bắt đầu (trạng thái đã công bố hoặc sắp diễn ra) được xuất bản khi mới có nguồn, chưa cần đội và thể thức. Trước đây
  mọi giải đều cần hai đội và một giai đoạn, nên không giải nào của lộ trình lên trang được. Giải đã bắt đầu vẫn theo luật cũ.
- Khi ban tổ chức công bố ngày, người nhập ghi ngày bắt đầu; tháng dự kiến tự mất, không phải xóa tay.
- Qua hết tháng dự kiến mà chưa ai ghi ngày thì giải không còn tính là sắp diễn ra, nhưng vẫn nằm trên lịch của năm.
- Giải chưa có hệ thống giải trên trang thì hiện bằng cả tên, vì tên ngắn là của hệ thống giải.

## Kiểm chứng

- Backend: `TournamentContentJsonTest`, `TournamentMetadataRulesTest`, `CompetitionRulesTest`, `CompetitionRecencyIntegrationTest`,
  `CompetitionCardsApiIntegrationTest`.
- Contracts: `tests/event-dates.test.ts`. Admin: `tests/tournament-create-model.test.ts`, `tests/tournament-registry.test.ts`,
  `tests/competition-workspace.test.ts`.
- Stream: `tests/year-plan.test.ts`, `tests/circuit-rows.test.ts`.
- Đã xem trên máy tính và điện thoại, nền sáng và nền tối, với các mùa giải thật 2024–2026 và lộ trình 2027 nhập thử.
