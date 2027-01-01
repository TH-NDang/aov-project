# ADR-068 — Thống kê đấu hạng theo thời gian và theo khu vực

**Trạng thái:** Đề xuất  
**Ngày:** 2026-12-22

## Bối cảnh

ADR-025 lưu từng lần chụp Bảng Phân Bậc Tướng, nhưng người đọc chỉ thấy lần chụp xác nhận mới nhất của một thị trường.
Ngày 22/12/2026 chủ dự án yêu cầu phần thống kê Đấu hạng (Tinh Anh trở lên):

1. không lấy phần "thắng nhiều khi gặp";
2. có nhiều khu vực game;
3. sau mỗi bản cập nhật biết được từng chỉ số tăng hay giảm so với trước bản đó;
4. cập nhật khoảng 7 ngày một lần.

Lần chụp 11/11/2026 chưa từng được xác nhận: 12 giá trị chờ duyệt thuộc phần "thắng nhiều khi gặp", 10 giá trị thuộc hai
hàng không có trên ảnh nào. Giá trị rỗng không bỏ cờ được, nên lần chụp đó không bao giờ xác nhận được và Wiki chưa có số
liệu nào.

## Quyết định

### Bỏ "thắng nhiều khi gặp"

`COUNTER_1..3` không còn là chỉ số. V120 xóa các dòng đã lưu, bỏ cột `hero_value`, API nhập từ chối chúng và API công khai
không còn `counters`. Ảnh gốc vẫn nằm trong tệp nguồn (ADR-030) nên đọc lại được nếu đổi ý.

### Bỏ bậc của game

Bậc T0–T4 trên Bảng Phân Bậc Tướng gần như chỉ xếp theo tỷ lệ chọn và bỏ qua tỷ lệ thắng (Raz thắng 47,8% là T0, Omega
thắng 55,1% là T4), nên chủ dự án chọn không hiện nó. Mọi nơi ghi tier (trang Meta tướng, kho tướng, trang tướng, Admin) dùng
cách tính của ADR-069. API công khai không còn `tier`, tệp nhập mới không ghi `TIER`. Giá trị của lần chụp 11/11/2026 vẫn
nằm trong database.

### Mỗi lần chụp là một điểm của chuỗi

- Không thêm bảng. Chuỗi là các lần chụp đã xác nhận của cùng thị trường và chế độ, xếp theo `captured_at`.
- Bảng của game cộng số liệu của 7 ngày trước ngày cập nhật ghi trên trang (ô "?" của game, đọc ngày 22/12/2026), và có
  thể chậm hơn ngày chụp vài hôm. `captured_at` vì vậy ghi theo ngày cập nhật đó. Số liệu trong 7 ngày đầu của một bản
  còn lẫn trận của bản trước, trang nói rõ điều này.
- Một endpoint trả cả chuỗi của một thị trường (`GET /hero-ranking-series`), một endpoint trả một tướng ở mọi thị trường
  (`GET /heroes/{heroId}/ranking/series`). Mỗi chỉ số là một mảng có đúng một chỗ cho mỗi lần chụp, `null` khi thiếu.
  130 tướng × 16 lần × 9 chỉ số là khoảng 19 nghìn số, gửi một lần rồi mọi phép so sánh chạy ngay trên máy người đọc.
- Backend không biết bản cập nhật nào đổi gì. Wiki ghép chuỗi với danh sách bản cập nhật đã có, theo ngày phát hành
  **ở chính thị trường đó** (ADR-038). Một thị trường có thể có bản mới trước các thị trường mà Wiki đang mở (bản S1 2027 tới
  Indonesia ngày 30/12/2026, khi Việt Nam còn chưa có). Bản đó chỉ nằm trong `GET /patches/test-server` (ADR-052), nên Wiki
  ghép cả hai danh sách. Thiếu danh sách thứ hai thì số liệu của bản mới sẽ bị tính cho bản trước và lọt vào bảng gộp.

### So sánh trước và sau một bản cập nhật

- **Trước** là lần chụp cuối cùng trước ngày bản cập nhật tới thị trường. **Sau** là lần chụp mới nhất trước khi có bản kế
  tiếp. Vì vậy số "sau" tự đổi mỗi tuần cho tới bản kế tiếp, còn số "trước" đứng yên.
- Tỷ lệ thắng, chọn, cấm so bằng **điểm phần trăm** (49,4% thành 51,0% là +1,6), chỉ số mỗi trận so bằng **phần trăm**.
- Game không ghi số trận, nên không tính được sai số. Danh sách "tăng giảm nhiều nhất" của tỷ lệ thắng chỉ lấy tướng có
  tỷ lệ chọn từ 1% ở cả hai lần chụp, và thay đổi dưới 0,1 không tô màu.
- Trang luôn ghi số liệu "sau" cách ngày cập nhật bao nhiêu ngày, vì vài ngày đầu số còn đổi nhiều.
- Người đọc đổi được mốc so sánh: một bản cập nhật trước đó, hoặc lần chụp ngay trước.

### Nhịp cập nhật

Bình thường mỗi khu vực được chụp khoảng 7 ngày một lần. Ngày 01/01/2027 chủ dự án yêu cầu nhịp nhanh hơn sau một phiên bản
rất mới (bản đầu mùa): chụp lại sau ngày ra mắt ở khu vực đó 1 ngày, rồi 3 ngày một lần để theo xu hướng. Nhịp này kéo dài hai tuần,
đủ để có một bảng trọn 7 ngày của bản mới và một bảng nữa để so, rồi trở lại hằng tuần.

Vì bảng cộng 7 ngày, lần chụp trong 7 ngày đầu còn lẫn trận của bản trước. Trang vẫn hiện và ghi rõ mới có mấy ngày trong 7
ngày là của bản mới. Hai lần chụp cách nhau 3 ngày chung nhau khoảng 4 ngày trận, nên chênh lệch giữa chúng nhỏ hơn thay đổi thật.

### Gộp các khu vực

Wiki gộp ngay trên máy người đọc từ chuỗi của từng thị trường, không thêm endpoint. Chỉ gộp những lần chụp cùng một phiên
bản: bản mới nhất mà ít nhất hai thị trường đã có số liệu trọn 7 ngày của riêng bản đó, nên lần chụp còn lẫn hai bản không
được gộp. Game không ghi số trận của mỗi thị trường nên mỗi nơi tính như có
số trận bằng nhau: tỷ lệ chọn và cấm là trung bình cộng; tỷ lệ thắng và chỉ số mỗi trận lấy tỷ lệ chọn làm trọng số, để nơi
hầu như không ai chọn tướng đó không kéo lệch kết quả; tier tính lại từ ba tỷ lệ gộp (ADR-069). Tăng giảm vẫn chỉ đọc theo
từng thị trường, vì mỗi nơi nhận bản cập nhật một ngày khác nhau.

### Xác nhận được khi còn giá trị thiếu

`POST …/confirm` nhận thêm `openValues`: số giá trị chờ duyệt mà biên tập viên đã thấy và chấp nhận để trống. Khớp với số
đang chờ thì xác nhận được, giá trị đó vẫn chờ duyệt và người đọc thấy "—". Không gửi thì luật cũ giữ nguyên. Nhờ vậy một
hàng bị ảnh che không chặn cả tuần số liệu.

### Đọc ảnh

`research/ranking-reader` đọc một lượt chụp của app collector thành tệp nhập trong khoảng 10 giây, không dùng AI, và tự
kiểm tra cả bảng (tổng tỷ lệ chọn gần 1000%, tỷ lệ thắng bình quân gần 50%). Mỗi khu vực cần thêm hình sáu chữ vai trò của
ngôn ngữ đó.

## Phương án khác

- **Chỉ trả hai lần chụp cần so sánh**: nhẹ hơn, nhưng mỗi lần đổi mốc là một lần tải, và không vẽ được đường biến động.
- **Tính sẵn chênh lệch theo bản cập nhật ở backend**: module `hero` phải biết lịch phát hành của `patch`, và mốc so sánh
  là lựa chọn của người đọc.
- **Bảng rộng cho chuỗi**: đọc nhanh hơn nhưng trùng dữ liệu với `ranking_snapshot_value`. Chưa cần ở cỡ này.
- **Giữ `COUNTER_*` nhưng ẩn**: vẫn phải duyệt ba chân dung mỗi tướng mỗi tuần cho dữ liệu không ai đọc.

## Hệ quả

- Tệp nhập cũ có `COUNTER_*` không nhập được nữa; đọc lại lượt chụp bằng `research/ranking-reader`.
- Xóa dòng `COUNTER_*` không hoàn tác được trong database.
- Kỳ thống kê của bảng vẫn chưa rõ. Nếu game cộng dồn cả mùa thì số "sau" pha lẫn các ngày trước bản cập nhật và chênh
  lệch thật lớn hơn số hiện ra; `period_label` chờ thông tin từ nút "?" trên bảng.
- Giới hạn 52 lần chụp mỗi lần đọc, đủ một năm chụp hằng tuần.
