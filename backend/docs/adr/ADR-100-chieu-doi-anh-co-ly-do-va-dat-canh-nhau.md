# ADR-100 — Chiêu đổi ảnh có lý do, các bản của chiêu đặt cạnh nhau

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-29

## Bối cảnh

Chủ dự án nêu ba điểm về Bộ kỹ năng của trang tướng (28–29/12/2026): các khung nổi mở ra khi bấm là không cần thiết; với
tướng có chiêu đổi dạng, người đọc không biết chiêu nào đổi, chiêu nào giữ nguyên; ảnh chiêu đổi vì lý do gì thì phải nói ra.
Khi sang chiêu khác, nội dung nhảy từ dài sang ngắn và ngược lại.

Trong 129 tướng có 21 tướng với 30 chiêu chỉ đổi ảnh (`stateIcons`), nhưng dữ liệu chỉ có ảnh và nhãn, không có lý do. Chênh
lệch chiều cao giữa các chiêu của một tướng có trung vị 526px trên điện thoại và 388px trên khung 1280px.

## Quyết định

- **Không còn nút đổi dạng, không còn khung nổi.** Mọi bản của một chiêu (dạng, cường hóa, tái kích hoạt, trạng thái) hiện
  cùng lúc, cạnh nhau. Chủ dự án chọn kiểu này trên bản thử với dữ liệu thật của 32 tướng. Quyết định này thay thanh dạng
  cả bộ và thẻ biến thể của 01/12/2026.
- **Lý do nằm trong dữ liệu của trạng thái.** Mỗi trạng thái có `condition` (khi nào đổi) và `effect` (lúc đó chiêu làm gì)
  theo ngôn ngữ, đi theo revision kỹ năng (V137). Một trạng thái được bỏ trống ảnh để đặt tên cho lúc chiêu giữ ảnh của nó.
- **`effect` chép câu của mô tả, Wiki đọc câu hiện hành.** Wiki so từng câu theo cặp chữ cái, bỏ qua con số; giống từ 60% thì
  lấy câu trong mô tả. Hai câu cùng chữ, chỉ khác số (Yue ném 2 hay 4 ngọc phiến) thì lấy câu trùng nhiều con số hơn. Bản cập
  nhật đổi số trong mô tả thì phần trạng thái đổi theo mà không cần sửa hai chỗ.
- **Đổi chiêu không xê dịch trang.** Màn rộng xếp mọi chiêu chồng trong một ô nên khung giữ chiều cao của chiêu dài nhất, tối
  đa một màn hình. Điện thoại vuốt ngang, chiều cao đi theo ngón tay và chiêu kế vào từ đầu của nó.

## Các cách đã cân nhắc

- **Giữ nút đổi dạng, thêm nhãn "Đổi" / "Giữ nguyên"** (kiểu B trên bản thử): ít chữ hơn nhưng phải bấm qua lại để so.
- **Tạo bản ghi chiêu riêng cho mỗi trạng thái:** chép lại tên, mô tả, bảng cấp của cùng một chiêu, phải sửa nhiều chỗ mỗi
  bản cập nhật.
- **Đánh dấu trong mô tả câu nào thuộc trạng thái nào:** thêm cú pháp vào chữ của game ở năm ngôn ngữ, mất khi nhập lại mô tả.
- **Khung điện thoại cũng giữ một chiều cao:** để lại nửa màn hình trống dưới nội tại.

## Hệ quả

- Màn rộng có khoảng trống dưới chiêu ngắn, nhất là nội tại.
- Trạng thái chưa có lý do vẫn hiện ảnh và tên. Chữ của 30 chiêu được nhập qua Admin sau khi triển khai.
- Khi mô tả viết lại hẳn một câu, câu trong `effect` không còn khớp và hiện như biên tập đã viết; cần sửa lại ở Admin.

## Kiểm chứng

- Máy chủ: test đơn vị cho kiểm tra dữ liệu và snapshot, test tích hợp lưu và đọc lại lý do ở nhiều ngôn ngữ cùng một
  trạng thái không có ảnh.
- Wiki: `tests/ability-versions.test.ts` và `tests/ability-numbers.test.ts` giữ cách chia chữ và số.
- Đo trên trình duyệt với dữ liệu thật của 32 tướng ở ba bề ngang: chữ của mọi chiêu bắt đầu cùng một chỗ, hàng kỹ năng
  không di chuyển, phần sau Bộ kỹ năng chỉ đổi chỗ khi nó nằm ngoài màn hình. Vuốt trên màn cảm ứng giả lập: đầu của chiêu
  kế đứng yên từ lúc hiện ra tới khi vuốt xong.
