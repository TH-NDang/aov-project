# ADR-081 — Điểm của tuyển thủ so với người cùng đường

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-24

## Bối cảnh

Chủ dự án xem một trang thống kê AIC 2026 của người khác và muốn đưa cách phân tích đó vào Stream. Phần đáng học nhất của trang
ấy là so mỗi tuyển thủ với người cùng đường và vẽ thành ngũ giác. Stream đã có số cuối ván (ADR-061) ở 12 giải của năm 2026,
nhưng chỉ RoV Thailand Esports Premier League 2026 có vàng của từng tuyển thủ, và "Nổi bật từng vị trí" chỉ xếp theo số ván MVP.

## Quyết định

1. **Điểm so trong cùng đường của cùng một giải.** Mỗi mục được 1 đến 10 theo phần người cùng đường mà tuyển thủ hơn (bằng nhau
   tính một nửa): hơn mọi người là 10, thua mọi người là 1. Tuyển thủ thuộc đường họ chơi nhiều nhất.
2. **Bốn mục cộng điểm như nhau:** hạ gục mỗi ván, sát thương gây ra mỗi phút, tham gia hạ gục, ít chết. Điểm là trung bình.
3. **Chịu đòn có trên biểu đồ nhưng không cộng điểm.** Bên thua chịu đòn nhiều hơn, nên cộng vào là thưởng cho thua.
4. **Ngưỡng:** tuyển thủ cần 3 ván có số cuối ván, 5 ván khi giải có từ 40 ván; đường cần ít nhất 6 người như vậy. Thiếu thì
   không có điểm, không đoán.
5. **Đội chỉ có hạng từng mục, không có điểm chung.** Bảng xếp hạng và tỉ số đã nói đội nào mạnh hơn.
6. **Tính trên máy người xem** từ "Đội hình của mọi ván", như các số khác của tab Thống kê; không thêm API hay cột nào.

## Bằng chứng

Thử trên 12 giải năm 2026, 470 ván biết MVP và đủ số của năm người bên thắng. "Đoán trúng MVP" là người có điểm ván cao nhất đội
thắng cũng là MVP; "ổn định" là tương quan điểm của một người giữa hai nửa số ván.

| Cách tính                                    | Đoán trúng MVP | Ổn định   |
| -------------------------------------------- | -------------- | --------- |
| Năm mục đều nhau, có chịu đòn                | 59%            | 0,25      |
| **Bốn mục đều nhau, bỏ chịu đòn**            | **63%**        | **0,34**  |
| Trọng số riêng từng đường, bộ thứ nhất       | 60%            | 0,30      |
| Trọng số riêng từng đường, bộ thứ hai        | 66%            | 0,32      |

Bộ thứ hai đoán đúng hơn 10 ván trong 470 (29 ván chỉ nó đúng, 19 ván chỉ cách đều nhau đúng), chênh lệch có thể do ngẫu nhiên
(p = 0,19).

Hạ gục và chết tính mỗi ván hay mỗi phút cho kết quả ngang nhau, nên giữ mỗi ván như các số khác của Stream. Sát thương tính mỗi
phút vì ván dài làm tổng sát thương phình ra.

## Phương án đã cân nhắc

- **Chép nguyên cách chấm của trang mẫu.** Trang ấy có vàng của từng tuyển thủ, Stream thì hầu như chưa.
- **Cộng cả chịu đòn vào điểm.** Đoán MVP kém hơn và kém ổn định hơn, như bảng trên.
- **Trọng số riêng cho từng đường.** Không hơn rõ, mà người xem không tự tính lại được.
- **Dùng khoảng cách tới mức trung bình thay cho hạng.** Một người vượt xa làm mọi người khác dồn về giữa biểu đồ.

## Hệ quả

- Điểm chỉ có nghĩa trong một giải: 8,0 ở AIC không so được với 8,0 ở giải khác. Điểm cũng chưa tính đối thủ mạnh hay yếu.
- Khi số liệu cuối ván có thêm vàng của từng tuyển thủ, thêm mục đó thì phải đo lại như bảng trên.
