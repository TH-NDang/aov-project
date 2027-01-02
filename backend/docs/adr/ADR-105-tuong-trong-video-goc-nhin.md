# ADR-105 — Tướng của từng ván trong video góc nhìn tuyển thủ

**Trạng thái:** Chấp nhận  
**Ngày:** 2027-01-02

## Bối cảnh

Kênh Liên Quân Mobile eSports-Garena đăng loạt "Góc nhìn tuyển thủ": mỗi video theo một tuyển thủ qua cả trận, mỗi ván
thường là một tướng khác, và tiêu đề chỉ nói về pha hay nhất. Thư viện video (ADR-047) gắn tướng theo tiêu đề, nên video
chỉ có ở trang của một tướng, hoặc không có ở trang tướng nào. Ngày 02/01/2027 chủ dự án nhắc rằng trong các video này
còn những tướng khác nữa.

Đếm trên kênh ngày 02/01/2027: 437 video góc nhìn từ năm 2019 tới nay, 247 video có tiêu đề không nhắc tới tướng nào.
Phần mô tả của video cho biết nhiều hơn tiêu đề:

- Từ tháng 8/2024, video dài có danh sách ván kèm mốc giờ, như `1:29 Game 2: Marja`.
- Trước đó, mô tả kể tên tướng trong câu, như "xử lý các vị tướng Keera - Aoi - Yan".
- Clip ngắn một pha (khoảng 30 giây tới 1 phút) không ghi gì về tướng.

Data API trả mô tả cùng lượt gọi với tiêu đề, nên đọc thêm phần này không tốn thêm lượt nào.

Đọc thử mô tả của cả 437 video bằng đúng các quy tắc dưới đây:

| | Chỉ theo tiêu đề | Thêm mô tả |
|---|---|---|
| Video có ít nhất một tướng | 190 | 285 |
| Video có từ hai tướng trở lên | 13 | 160 |
| Số lượt gắn tướng | 203 | 707 |
| Số tướng có video góc nhìn | 58 | 93 |

Còn 152 video không biết tướng nào: 134 clip dưới 2 phút và 18 video dài, trong đó 5 buổi phát trực tiếp dài hơn 4 giờ.

## Quyết định

- **Đọc danh sách ván từ mô tả, không AI** (`GameList`): mỗi dòng có mốc giờ, chữ "Game", "Ván" hoặc "Trận" kèm số, rồi
  tên tướng. Kênh đôi khi quên dấu hai chấm (`013 Game 1`) nên ba chữ số liền cũng là mốc giờ. Mọi video có danh sách như
  vậy đều được đọc, không chỉ loạt góc nhìn.
- **Không có danh sách thì đọc các câu của mô tả** (`PlayerWords`), chỉ với video có "góc nhìn" trong tiêu đề. Bỏ các dòng
  về trang phục tặng, liên kết, thẻ `#` và phần giới thiệu kênh, vì chúng nhắc tới tướng mà tuyển thủ không chơi.
- **Tướng của video** là tướng trong tiêu đề, rồi tướng của từng ván theo thứ tự chơi. Tướng biên tập viên đã chọn được
  giữ; các ván vẫn được đọc, vì chúng cho biết tướng bắt đầu ở đâu.
- **Lưu lại phần đã đọc** (V073): `games` (số ván, giây bắt đầu, chữ kênh viết, tướng) và `player_words`. Tướng mới của
  Wiki nhờ vậy được nhận ra khi đọc lại tiêu đề, không phải hỏi lại YouTube. Chữ không khớp tướng nào vẫn được giữ và hiện
  như kênh viết.
- **Kênh thường thêm danh sách ván sau khi đăng**, nên mô tả được đọc lại cùng lượt xem, mỗi 12 giờ trong 30 ngày đầu.
- **Wiki** mở video đúng lúc tướng bắt đầu khi đang ở trang của tướng hoặc mục "Video" lọc theo tướng; thẻ ghi "Ván 3, từ
  2:47". Dưới tên video là các ván với mặt tướng và mốc giờ, bấm để nhảy tới; ván đang chiếu được tô sáng theo giờ YouTube
  báo về.

## Đánh đổi

- Danh sách ván chỉ đúng như kênh ghi: kênh viết sai tên tướng thì ván đó không có tướng cho tới khi Wiki có tên gọi khác
  ấy hoặc biên tập viên gắn tay.
- Câu kể trong mô tả đôi khi nhắc tướng mà tuyển thủ không chơi, như "không phải những Krixi, Raz". Khi đọc thử, trong 76
  video được thêm tướng nhờ câu kể có 1 video như vậy; biên tập viên bỏ tướng thừa ở trang "Kênh chính thức".
- Clip ngắn không nói gì về tướng thì vẫn chưa gắn được. Muốn biết phải nhìn hình, việc đó cần chủ dự án đồng ý riêng.
