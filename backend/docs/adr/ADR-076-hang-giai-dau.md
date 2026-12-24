# ADR-076 — Hạng giải đấu theo tiêu chí của trang

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-24

## Bối cảnh

Hạng S, A, B của 189 giải được chép từ Liquipedia khi nhập dữ liệu. Trang đó xếp Liên Quân chung với Honor of Kings và đổi
cách xếp theo năm, nên trên athahub:

- AIC 2017–2022 là hạng S, còn AIC 2023–2026 với cùng quy mô chỉ là hạng A, ngang với chính các giải chọn đội cho nó.
- Vòng loại mở, trận biểu diễn của AIC, AWC và APL 2020 mang hạng S của giải chính.
- Bảng "Hệ thống giải" của Stream xếp giải hạng cao lên trước nên không đưa được AIC, APL lên đầu.

## Quyết định

1. **Hạng cho biết giải đứng cách sân khấu quốc tế của Liên Quân bao xa**, không theo tiền thưởng hay theo nguồn nhập:

   | Hạng | Nghĩa |
   |---|---|
   | S | Giải quốc tế, đội giành suất từ giải khu vực: AIC, APL, AWC, Throne of Glory 2017 |
   | A | Giải cao nhất của một khu vực, có suất vào thẳng giải S: ĐTDV, RPL, GCS, ASL đến 2024, RoV Major League 2017 |
   | B | Vòng loại vào thẳng giải S; giải hạng hai (TEPL, Series B); giải khu vực không có suất thẳng (ASL Mùa Xuân 2025); giải nữ quốc tế; giải thử |
   | C | Vòng loại, vòng thăng hạng của giải A |
   | D | Vòng loại của giải B, vòng loại mở, giao hữu, biểu diễn, tập huấn |

2. **Vòng loại thấp hơn hai bậc so với giải mà nó chọn đội**, thấp nhất là D. Các vòng nối nhau của cùng một vòng loại mang
   chung một hạng.
3. **Mỗi mùa xếp theo suất của mùa đó.** ASL 2023 và 2024 là hạng A vì đội Indonesia dự APL, AIC không qua Wildcard; ASL Mùa
   Xuân 2025 chỉ được vào Wildcard nên là hạng B. Sau đó còn xét quy mô ở mục 8.
4. **V057** đổi hạng 100 giải, cả bản đang soạn lẫn bản đã công bố. Giải chỉ đổi khi hạng còn đúng như lúc rà soát, nên hạng ai
   đó đã sửa tay được giữ. 89 giải còn lại vốn đã đúng hạng.
5. **Admin gợi ý hạng:** phần mới của một giải lấy hạng thấp hơn giải chính hai bậc, trận giao hữu lấy hạng D, mùa mới lấy hạng
   của mùa làm mẫu nếu cùng loại giải. Người nhập vẫn chọn hạng khác được, danh sách chọn ghi nghĩa của từng hạng.
6. **Nhập từ nguồn ngoài không mang hạng của nguồn sang**: chọn hạng theo bảng trên.
7. Stream ghi nghĩa của hạng trong chú thích cạnh tên giải.
8. **Quy mô từng mùa (bổ sung 24/12/2026).** Bảng ở mục 1 cho hạng cao nhất mà một mùa có thể có. Giải S hoặc A trượt từ hai
   trong ba điều sau thì xuống một bậc:

   | Điều | Giải S cần | Giải A cần |
   |---|---|---|
   | Tiền thưởng, theo tỷ giá lúc đó | từ 300.000 USD | từ 50.000 USD |
   | Đội tham gia | từ 12 đội của 3 khu vực | khu vực đó có đội vào top 8 một giải S cùng năm |
   | Cấm chọn | toàn cục | toàn cục |

   - Trượt một điều thì giữ hạng: AIC 2017, AIC 2018, AWC 2018 cho chọn lại tướng như mọi giải lúc đó, vẫn hạng S.
   - Thiếu video, thiếu đội hình không hạ hạng: đó là phần trang chưa có. RPL Mùa Đông 2020 thưởng 10 triệu baht mà trang mới
     có đội hình của 20 trong 189 ván.
   - Vòng loại của mùa bị hạ cũng xuống theo mục 2. Giải B trở xuống không xét thêm.
   - **V059** hạ 21 giải: Throne of Glory 2017 xuống A; ĐTDV 2017 (ba mùa), ASL Mùa 1, Mùa 2 và ASL 2021–2024 (tám mùa)
     xuống B; bảy vòng loại của các mùa đó xuống D.

## Đánh đổi

- Hạng không khớp Liquipedia, người so hai trang sẽ thấy khác.
- Ba điều ở mục 8 do người nhập tự xét, Admin chưa tự tính.
- Đường dự giải quốc tế đổi thì hạng của mùa sau phải xem lại; không có gì tự đổi hạng.

## Kiểm chứng

- `SiteTournamentTiersMigrationIntegrationTest`, `SeasonTournamentTiersMigrationIntegrationTest`; Admin `tests/tournament-create-model.test.ts`.
- Danh sách 189 giải đọc từ API công khai ngày 24/12/2026: S 20, A 71, B 45, C 25, D 28 sau V057; S 19, A 59,
  B 58, C 18, D 35 sau V059. Chủ dự án duyệt cùng ngày.
