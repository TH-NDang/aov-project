# ADR-102 — Tự nhận ra giao tranh từ video

**Trạng thái:** Chấp nhận  
**Ngày:** 2027-01-02

## Bối cảnh

Ván của giải giữ các pha giao tranh (`timeline.fights`): từ giây nào tới giây nào, mạng của mỗi đội, chỗ đánh. Người
quản trị ghi tay từng pha; mới một ván của năm 2026 được ghi như vậy. 844 trong 2.209 ván năm 2026 có pha do máy tính
từ các lần đọc video dày tháng 11/2026, đều không có chỗ đánh trừ khi có rồng hay Caesar ngay sau đó. 1.365 ván năm 2026
và cả 1.959 ván năm 2025 chưa có pha nào.

Ngày 02/01/2027 chủ dự án muốn chương trình tự nhận ra các khoảnh khắc giao tranh, năm 2026 trước rồi 2025, để người
xem nhảy tới và chia sẻ được từng pha.

Video của giải chỉ đọc được từng khung (một khung chính mỗi 15 giây khi đọc trang bị), vì YouTube giới hạn lượng tải.

## Quyết định

- **Dựa vào tỉ số mạng ở đỉnh hình**, không đoán giao tranh từ hình ảnh trận. Mọi phát sóng đã xem đều chiếu tỉ số và
  đồng hồ. Số mạng chỉ tăng, nên cả dãy số của một ván được khớp một lượt; một lần đọc sai không thành một pha.
- **Một pha** là các mạng cách nhau không quá 24 giây, ít nhất 2 mạng, mở 8 giây trước mạng đầu. Mạng chỉ biết tới
  khoảng rộng hơn 45 giây thì chỉ tính vào tỉ số.
- **Pha kết thúc ván** thường nằm sau khung cuối cùng. Khi thống kê cuối ván có số mạng của đội, số mạng còn thiếu
  (tối đa 5) được tính vào khoảng từ khung cuối tới hết ván. Số đó là tổng của năm người, không đủ năm người thì là số
  của đội trên bảng; bảng của giải Đài Loan không dùng vì số 8 đôi khi bị đọc thành 9 hay 1. Nhiều ván không có thống
  kê, nên mỗi ván lấy thêm hai khung: 3 giây trước và 3 giây sau lúc kết thúc.
- **Đồng hồ chạy lệch giờ đã ghi** qua ít nhất 3 khung liền là ván thiếu một lần tạm dừng hoặc ghi sai giờ bắt đầu, không
  phải đoạn chiếu lại. Đoạn đó được báo ra (`strays`) và không lấy pha nào, vì pha sẽ nằm sai chỗ trong video.
- **Chỗ đánh** là nơi tướng hai đội đứng gần nhau trên bản đồ nhỏ, ghi bằng mã của bản đồ 5v5. Khi đánh nhau các tướng
  che nhau, chỉ còn hở một phần viền: mỗi khung được so với bản đồ lúc bình thường của chính ván đó để biết chỗ nào có
  tướng. Một đội đứng riêng trong nhà của mình là vừa hồi sinh, không tính là chỗ đánh. Không thấy bản đồ thì
  lấy hang của rồng hay Caesar bị hạ ngay sau; không có thì để trống.
- **Giữ lại phần hình cần đọc**: mỗi khung giữ thanh tỉ số, bản đồ nhỏ và bảng đáy, khoảng 85 KB, ở thư mục dữ liệu của
  bộ đọc. Lần đọc trang bị cũng giữ các khung này, nên một lần tải phục vụ cả hai việc và đọc lại không hỏi YouTube.
  Khung hình không vào Git.
- **Ghi như các phần đọc từ video khác**: bản nháp, chỉ vào ván chưa có pha nào. Mã pha là `auto-1`, `auto-2`… để phân
  biệt với pha ghi tay.
- **Đọc lại được khi bộ đọc tốt hơn**: mỗi lần đọc nhớ kết quả các lần trước. Kết quả mới chỉ thay bản cũ khi ván còn
  giữ đúng những gì lần đọc trước đã ghi; phần người quản trị đã sửa hay xoá không bị đụng tới.

## Đánh đổi

- Khung cách nhau 15 giây nên giây của một mạng lệch tới khoảng 7 giây, và hai pha liền nhau đôi khi nhập một. Giả lập
  trên 854 ván từng đọc dày: 88% số pha có đúng các mạng như khi đọc dày, mỗi pha dài hơn khoảng 10 giây.
- Pha không có mạng nào, hay chỉ một mạng, không được ghi, dù người ghi tay có ghi một số pha như vậy.
- Phát sóng vẽ tỉ số kiểu mới phải thêm một kiểu cắt (`LOOKS` trong `kill_score.py`).

## Kiểm chứng

- 1.972 khung đã giữ của 242 ván thuộc 7 giải 2025–2026: trên 98% số mạng đọc được khớp với dãy số của ván. Ở 138 ván biết
  giây của từng khung, bản đồ nhỏ tìm được ở tất cả; số mạng cuối vượt thống kê cuối ván ở 1 trong 64 đội có đủ thống kê
  (các đội còn lại bằng, hoặc thấp hơn vì khung cuối nằm trước các mạng cuối).
- 4 ván AIC 2026 có khung suốt ván, cách nhau 15 giây: số mạng cuối đọc được bằng thống kê ở 5 trong 7 đội có đủ thống
  kê; 2 đội còn lại thiếu đúng các mạng sau khung cuối. 17 pha, chỗ đánh xem lại bằng mắt trên bản đồ nhỏ đều hợp lý.
  Một ván lộ ra thiếu lần tạm dừng 140 giây.
- 28 ván từng đọc dày hơn hồi tháng 11, đọc lại từ khung cách 15 giây: 80 trong 105 pha có đúng số mạng của mỗi đội.
  Phần lớn chỗ lệch là pha kết thúc ván, khi chưa có hai khung lấy thêm.
- 59 pha của 20 ván chưa có giao tranh, xem bằng mắt từng pha trên bản đồ nhỏ: 2 pha sai chỗ đánh, do đội vừa hồi sinh
  trong nhà, nay đã hết (một pha để trống).
- Số mạng của đội trên bảng cuối ván thêm 11 pha kết thúc ván ở 55 ván có khung cách 15 giây (189 thành 200) và bổ sung
  mạng cho 9 pha. 8 ván trong số đó từng đọc dày: 17 trong 18 mạng thêm
  vào có trong lần đọc dày ở đúng khoảng giây, mạng còn lại rơi sau lần đọc cuối của cả hai.
- Kiểm thử đơn vị trong `research/video-recorder` (`test_fights.py`, `test_score_line.py`, `test_kill_score.py`,
  `test_small_map.py`, `test_run_fights.py`) trên hình vẽ, không dùng khung hình của giải.
