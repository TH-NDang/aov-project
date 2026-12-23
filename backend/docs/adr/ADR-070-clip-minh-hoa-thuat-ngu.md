# ADR-070 — Clip minh họa trên trang Thuật ngữ

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-23

## Bối cảnh

Trang Thuật ngữ của Wiki chỉ có chữ. Chủ dự án muốn (22/12/2026) có clip quay trong game cho từng thuật ngữ, người làm
tự chọn tướng, trang bị và tình huống. 28 clip đã quay trong Thao trường, dài 3–9 giây, không có tiếng, chủ dự án đã
duyệt (23/12/2026). Phần lớn là hai hình đặt cạnh nhau trên cùng một khung: không có và có chỉ số đó. Có clip phải tua
nhanh (hồi máu mỗi 5 giây) hoặc phát chậm (chí mạng) mới nhìn ra, nên trang phải nói rõ clip nào không chạy đúng tốc độ
của game.

Media chỉ nhận ảnh PNG, JPEG, WebP. Bảng video (`video.video`) chỉ giữ liên kết tới YouTube, TikTok và tệp ngoài, mỗi
video là một mục trong mục Video, không hợp với clip câm vài giây nằm trong thẻ. Tệp của game không được vào mã nguồn
([ADR-030](ADR-030-tep-nguon-va-dung-luong-r2.md)).

## Quyết định

- **Clip là tệp của Media, loại `TERM_CLIP`.** Loại này nhận MP4 ngoài ba định dạng ảnh; mọi loại khác vẫn chỉ nhận ảnh,
  vì nơi dùng nó vẽ bằng `<img>`. Media nhận diện MP4 bằng hộp `ftyp` và đọc kích thước từ `moov/trak/tkhd` của đường hình, không giải
  mã. Giới hạn dung lượng, SHA-256, đường dẫn `assets/…`, nguồn ảnh và xóa giống ảnh. Video không có bản thu nhỏ (ADR-055).
- **Mỗi clip có hai asset:** video và một ảnh lấy từ clip, lúc kết quả đang hiện. Ảnh đứng thay clip khi clip chưa chạy và
  có bản thu nhỏ như mọi ảnh.
- **Gắn clip ở bảng riêng** `terminology.term_clip` (V123), khóa theo `reference_key`, không nằm trong cấu hình tham chiếu:
  cấu hình đó được mọi trang của Wiki tải và được ghi lại cả khối mỗi lần lưu. Lưu có hiệu lực ngay, có `version` chống ghi đè.
- **Chữ không nằm trong hình.** Mỗi hình có tên trường hợp, tướng hoặc trang bị, con số và đơn vị, theo từng ngôn ngữ,
  nên bản tiếng Anh dùng chung một tệp. Clip so sánh đặt hai hình bằng nhau cạnh nhau, giữa có vạch 8px.
- **Một lần đọc công khai** `GET /term-clips` trả clip của các thuật ngữ trang Thuật ngữ liệt kê. Đọc hỏng thì trang vẫn hiện
  giải thích, không có clip.
- **Trên trang Thuật ngữ:** máy có chuột chạy clip khi trỏ vào thẻ hoặc đi tới bằng bàn phím; màn cảm ứng chạy clip đang ở
  giữa màn hình. Clip chỉ tải khi sắp chạy, chờ 0,25 giây để lướt qua không tải. Người đọc chọn giảm chuyển động hoặc tiết
  kiệm dữ liệu thì clip không tự chạy. Bấm vào hình mở clip lớn: máy tính giữ hai hình cạnh nhau, điện thoại xếp hai hình
  trên dưới bằng hai trình phát của cùng một tệp, giữ cùng thời điểm. Nhãn "Tua nhanh 4 lần" hoặc "Phát chậm lại" nằm ngay
  trên hình.

## Đánh đổi

- Thẻ có clip cần bề rộng, nên danh sách còn tối đa hai cột thay vì ba.
- Hai trình phát của clip so sánh trên điện thoại giải mã một tệp hai lần. Clip nhỏ (khung cao 500px) nên chấp nhận được.
- Admin xem được clip trong Quản lý tệp nhưng chưa có biểu mẫu gắn clip: clip được gắn qua API quản trị. Làm biểu mẫu khi
  biên tập viên cần tự đổi clip.
- MP4 nhận theo hộp ngoài cùng, không kiểm tra codec. Người tải lên phải dùng H.264 (`yuv420p`) để mọi trình duyệt chạy được.

## Kiểm chứng

- `ImageInspectorTest`: đọc cỡ MP4 từ đường hình; từ chối tệp cụt, tệp không có đường hình và ảnh HEIC dùng cùng kiểu hộp.
- `MediaAdminApiIntegrationTest.onlyATermsClipMayBeAVideoAndAVideoGetsNoSizedCopies`.
- `TermClipsIntegrationTest`: gắn, thay, bỏ clip; tệp sai loại, ngôn ngữ lặp, số hình lệch nhau; Media báo clip đang dùng.
- `apps/aov-wiki/tests/term-clip-model.test.ts`: chọn ngôn ngữ, bỏ clip thiếu tệp, nhãn tốc độ, giữ hai hình cùng thời điểm.
- Ảnh chụp trang ở 1440px, 1000px, 760px, 390px, 320px và khung xem lớn trên máy tính, điện thoại (23/12/2026).
