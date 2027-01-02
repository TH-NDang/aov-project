# ADR-111 — Nối video góc nhìn với tuyển thủ và trận, từ kênh của ba khu vực

**Trạng thái:** Chấp nhận  
**Ngày:** 2027-01-02

## Bối cảnh

Video góc nhìn tuyển thủ (ADR-105) chỉ lấy từ kênh esports Việt Nam. Ngày 02/01/2027 chủ dự án nhắc hai điều: kênh của khu
vực khác cũng có loại video này, nhất là với các giải chỉ đấu trong khu vực; và ở giải quốc tế nhiều kênh có thể đăng
cùng một tuyển thủ trong cùng một trận, mỗi kênh viết tiêu đề và mô tả bằng tiếng của mình.

Xem các kênh chính thức ngày 02/01/2027: kênh Đài Loan `@garenaaovtw` có ít nhất 80 video, kênh Thái Lan `@garenarovthai`
ít nhất 55 video. Kênh Indonesia và kênh toàn cầu không có video nào loại này.

Tiêu đề không đủ để biết video là của trận nào. "Trận mới nhất của tuyển thủ trước ngày đăng" chỉ đúng khoảng một nửa số
lần. Các ván đã ghi thì cho biết ai chơi tướng nào ở ván nào, nên tướng trong video chỉ ra được đúng trận.

## Quyết định

- **Đọc thêm hai kênh, chỉ lấy video góc nhìn.** Kênh trong thư viện có phạm vi (`scope`): `ALL` lấy hết, `PLAYER_VIEW` chỉ
  lấy video góc nhìn. Dấu hiệu nhận ra (`PlayerView`): "góc nhìn", "【選手視角】", "【第一視角】", "ส่องจอ", "เปิดจอ",
  "ส่องช็อต", "ส่องสเต็ป", "สเต็ปจอ" và các thẻ `#POV`, `#RoVPOV`. Video khác của các kênh này vẫn vào bảng tin như trước.
- **Mỗi video được nối với tuyển thủ và trận đã ghi** (`MatchFinder`), chỉ trong các trận đấu 12 ngày trước khi video đăng:
  1. Tuyển thủ: tên trong tiêu đề, rồi trong mô tả. Không có tên thì chỉ nhận khi video có từ ba ván trở lên và mọi ván
     đều khớp đúng một tuyển thủ.
  2. Trận: trận mà tuyển thủ dùng nhiều nhất các tướng của video, đúng cả số ván khi mô tả có danh sách ván; rồi tới tên
     hai đội trong tiêu đề và mô tả.
  3. Còn hai trận ngang nhau, hoặc không có gì ngoài tên người, thì để trống trận. Còn hai người ngang nhau thì để trống cả
     người. Không đoán.
- **Việc nối chạy lại** khi có ván được công bố trong khoảng ngày của video, vì trận thường được ghi sau khi kênh đăng.
  Biên tập viên bấm "Bỏ nối" thì kết quả đó được giữ.
- **Tiêu đề gắn thẻ đúng một tuyển thủ (`#YANYAN`) thì đó là người được theo**, dù tiêu đề còn nêu người khác. Tướng của
  video không khớp người đó thì để trống trận.
- **Tiêu đề nêu nhiều tuyển thủ thì tướng quyết định.** Tướng không phân được thì lấy người đứng ngay sau tên đội ("SGP Khoa"),
  trừ khi tiêu đề còn nêu đồng đội của người đó: khi ấy để trống. Trong mô tả, tên sau tên đội được xét trước tên đứng một
  mình. Tên ba chữ cái phải viết đúng số chữ ("BOOM" không phải Bờm). Thẻ `#` trong mô tả không kể là tên, vì `#GP` là thẻ
  của kênh.
- **Cùng tuyển thủ, cùng trận ở nhiều kênh là một thẻ.** Danh sách lấy bản của kênh nói tiếng người đọc, không có thì theo
  thứ tự kênh của thư viện; các bản kia nằm trong `versions` và người xem chọn kênh ngay dưới trình phát.
- **Tên thẻ lấy từ dữ liệu của trang**, theo ngôn ngữ người đọc: "Góc nhìn KHOA: SGP gặp FW". Tiêu đề gốc của kênh hiện
  khi mở video, và ở Stream khi trỏ vào tên. Video chưa rõ tuyển thủ giữ tiêu đề gốc, hoặc ghi "Góc nhìn tuyển thủ" nếu kênh nói tiếng khác.
- **Một loại riêng** `PLAYER_VIEW` trong thư viện thay cho Highlight và Hướng dẫn, trừ video biên tập viên đã chọn loại.
- **Mọi thẻ cùng một khuôn.** Tướng đã chơi luôn ở góc trái dưới của ảnh, độ dài ở góc phải. Dưới ảnh, Stream có đúng ba
  dòng, mỗi dòng cắt vừa chỗ: tên, giải hoặc ván, rồi thời gian viết như lời nói ("3 tuần trước") và bản của kênh khác.
  Trên Wiki các tên trong một hàng cao bằng tên dài nhất, nên dòng dưới tên luôn thẳng nhau.
  Logo đội đứng ngay trước tên của chính đội đó, không gom lại ở đầu dòng.
- **Hiện ở ba nơi:** trang tướng và mục Video của Wiki, trang tuyển thủ và trang trận của Stream.

Đọc thử 463 video thật bằng đúng các quy tắc này, với 2.157 trận đã ghi:

| Kênh | Số video | Biết tuyển thủ và trận | Chỉ biết tuyển thủ | Chưa biết |
|---|---|---|---|---|
| Việt Nam | 389 | 227 | 101 | 61 |
| Đài Loan | 47 | 13 | 29 | 5 |
| Thái Lan | 27 | 8 | 11 | 8 |

## Đánh đổi

- Kênh Đài Loan và Thái Lan ít khi ghi danh sách ván, và nhiều trận trong nước của họ chưa được ghi đủ tướng, nên số video
  biết đúng trận còn thấp. Ghi thêm trận thì số này tự tăng.
- Trong 463 video chưa có hai kênh nào đăng cùng một tuyển thủ trong cùng một trận. Phần chọn kênh làm cho giải quốc tế
  nhưng hiện ít khi gặp.
- Clip ngắn không nói gì ngoài tên tuyển thủ thì chưa nối được với trận. Ảnh bìa của chúng thường có tên hai đội và số ván;
  đọc ảnh bìa là việc riêng, cần chủ dự án đồng ý.
- Kết quả nối lưu cả tên đội và tên giải lúc nối, nên đổi tên sau đó chỉ hiện khi việc nối chạy lại.
