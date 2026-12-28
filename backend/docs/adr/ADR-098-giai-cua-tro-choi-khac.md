# ADR-098 — Giải của trò chơi khác

**Trạng thái:** Đề xuất  
**Ngày:** 2026-12-28

## Bối cảnh

Lộ trình 2027 của Garena có ba giải của Honor of Kings mà đội Liên Quân được dự: KWS 4 (nữ), KWC 2027 và KIC 2027. Trên trang,
chúng đứng cạnh các giải của Liên Quân và chỉ khác ở tên viết tắt, nên người đọc dễ tưởng là giải của Liên Quân. Chủ dự án muốn
trang nói rõ giải nào là của Honor of Kings (28/12/2026).

## Quyết định

- **Giải có `game`**, hiện chỉ một giá trị `HONOR_OF_KINGS`. **Bỏ trống là giải của Liên Quân**: trang này là trang về Liên Quân,
  và mọi giải nhập trước đây đều như vậy. Khác với `division` (ADR-097), nơi bỏ trống là chưa ai nói.
- **`game` nói giải là của trò chơi nào**, không nói đội của trò chơi nào được dự. Giải của Honor of Kings chỉ có mặt ở đây vì có
  đội Liên Quân dự, nên đầu trang giải nói luôn điều đó. AIC 2027 mời cả đội Honor of Kings nhưng vẫn là giải của Liên Quân, nên
  để trống.
- **Dấu gồm biểu tượng của trò chơi và tên.** Biểu tượng là dấu `kwc` đã vẽ, vì logo KWC chính là biểu tượng của Honor of Kings.
  Lịch năm trên máy tính và gợi ý của ô tìm kiếm chỉ đủ chỗ cho "HoK" (trên lịch, rê chuột thì thấy tên đủ); mọi chỗ khác viết
  "Honor of Kings".
- **Tìm được theo tên trò chơi**: gõ "honor of kings" hoặc "hok" ra các giải này.

## Phương án khác

- **Ghi tên đủ của giải** ("Honor of Kings World Cup 2027"): không cần trường mới, nhưng quá dài cho lịch, không theo cách Garena
  gọi trong lộ trình, và KIC, KWS vẫn phải viết tắt ở chỗ hẹp.
- **Đoán theo mã giải** (`kwc-`, `kic-`, `kws-`): không phải nhập, nhưng mã là do người nhập đặt, và giải mới của trò chơi khác sẽ
  bị bỏ sót mà không ai biết.
- **Lập hệ thống giải "Honor of Kings"** cho ba giải này: chúng không phải các mùa của một giải, và sẽ chiếm chỗ trên bảng hệ
  thống giải.

## Hệ quả

- Tạo mùa mới từ mùa trước thì lấy theo mùa trước.
- Dữ liệu nằm trong nội dung JSON của giải, không cần migration.
- Thêm một trò chơi khác thì thêm giá trị ở `OtherGame` (backend, contracts), tên trong Admin và biểu tượng ở Stream.

## Kiểm chứng

- Backend: `TournamentContentJsonTest`. Admin: `tests/tournament-create-model.test.ts`. Stream: `tests/year-plan.test.ts`,
  `tests/search-model.test.ts`.
