# ADR-060 — Đọc video giải đang chạy trên GitHub Actions qua hộp thư R2

**Trạng thái:** Chấp nhận (chủ dự án chọn hộp thư R2 ngày 14/12/2026)  
**Ngày:** 2026-12-14

## Bối cảnh

Chủ dự án muốn giải đang chạy tự lấy thông tin ván từ video, chạy trên GitHub Actions trong kho này, không thêm kho công
khai mới. ADR-049 đã cho máy chủ tự điền cặp, giờ và video của trận từ kênh phát; phần chi tiết ván (lúc vào trận, cấm
chọn, tuyển thủ, phụ trợ, phù hiệu, trang bị) vẫn do bộ đọc video (`research/video-recorder`) đọc, trên laptop hay VPS,
khi có người chạy. Laptop ít RAM, còn đọc video tốn CPU và lượt tải YouTube.

Máy của GitHub đọc được YouTube (cần cookie của một phiên đăng nhập) nhưng không tới được athahub: site và API chỉ trả lời
IP của chủ dự án. Bộ đọc cần danh sách ván (từ cơ sở dữ liệu), danh mục Wiki và biểu tượng, rồi kết quả phải được ghi vào
ván thật. Kho mã công khai, nên log và artifact của workflow ai cũng xem được.

Hai cách được đưa ra ngày 14/12/2026: hộp thư R2 riêng, hoặc cho máy GitHub vào mạng riêng với VPS (Tailscale) để đọc và
ghi API trực tiếp. Chủ dự án chọn hộp thư R2.

## Quyết định

- **Một bucket R2 riêng `aov-recorder-exchange`**, không custom domain, không `r2.dev`, với một token chỉ có quyền đọc ghi
  bucket đó, dùng chung cho máy chủ và GitHub. Chỉ đặt và lấy cả object theo tên cố định, không liệt kê: `inbox/bundle.tar.gz`
  (máy chủ gửi), `outbox/latest.tar.gz` và một bản theo giờ (GitHub trả), `state/state.tar.gz` (GitHub giữ cho lần sau)
  và `state/account-N.tar.gz` (phần mỗi tài khoản vừa đọc; khi lấy về, bản mới nhất của mỗi tệp thắng).
  Client S3 viết bằng thư viện chuẩn của Python (`r2.py`, Signature Version 4), để máy chủ không cần cài thêm gì.
- **Máy chủ gửi** (`exchange.py send`, timer `aov-recorder-send` 3 giờ một lần): các giải đang chạy theo đúng cửa sổ của
  ADR-049 (1 ngày trước ngày đầu tới 3 ngày sau ngày cuối, giờ Việt Nam, bỏ giải đã tắt đọc), ván của chúng như
  `export_games.py`, câu trả lời danh mục Wiki và biểu tượng chúng dùng. Danh mục đọc lại mới một lần mỗi ngày, gói không
  đổi thì không gửi, unit chạy ở mức ưu tiên thấp.
- **GitHub đọc** (`.github/workflows/running-tournaments.yml`, `run_running.py`): chỉ các ván từ năm 2026 đã có link video
  mà chưa có giờ bắt đầu, như `run_unread.py`; danh mục chỉ đọc từ bản gửi kèm (`AOV_WIKI_OFFLINE`).
- **Tối đa ba tài khoản YouTube song song** (chủ dự án hỏi ngày 14/12/2026): job `plan` chia video lần lượt cho các tài
  khoản đã đặt cookie, mỗi tài khoản một job `read` trên máy riêng, chỉ có cookie của mình; job `fills` gộp phần đọc rồi
  tính phần điền, chạy cả khi một tài khoản lỗi. Mỗi tài khoản giữ nhịp nhẹ như khi chạy tay: một video một lúc, nghỉ
  60 giây giữa hai video, tối đa 6 video và 240 phút mỗi lần; video đang phát hay đang xử lý để lần sau; YouTube từ chối
  thì chỉ job của tài khoản đó dừng và báo đỏ. Lịch tự chạy tắt cho tới khi chủ dự án đồng ý; chạy tay ở tab Actions.
- **Tách khỏi các luồng đọc trên máy chủ và laptop** (chủ dự án yêu cầu ngày 14/12/2026): các luồng đó đọc ván trước
  2026 (ADR-059), workflow chỉ đọc ván từ 2026, nên không bao giờ cùng một ván hay video. Dữ liệu và sổ điền của bên gửi
  nằm riêng (`/var/lib/aov-recorder`); cookie của GitHub là tài khoản Google khác với các luồng kia.
- **Người điền**: ghi vào ván vẫn là `apply_fills.py` trên máy chủ, chỉ điền ô trống, dạng bản nháp, không công bố
  (`FILLS_PATCHES` trỏ tới bản nhận về). GitHub không giữ quyền nào trên site.
- **Cookie YouTube** là secret `YT_COOKIES_B64` (và `YT_COOKIES_B64_2`, `YT_COOKIES_B64_3` cho tài khoản thêm; base64
  của `cookies.txt`) do chủ dự án tự đặt: giải mã vào tệp quyền
  `600` trong thư mục tạm của job, không in ra, xoá ở bước cuối dù job lỗi; yt-dlp chỉ thấy bản sao. Không artifact; log
  chỉ có số ván và mã video. Push và pull request chỉ chạy phần kiểm tra cài đặt, không cần secret.

## Đánh đổi

- Thêm một bucket, một token và một timer phải tự cài trên máy chủ. Đổi lại athahub vẫn đóng, và token lộ ra chỉ cho đọc
  ghi hộp thư: kết quả giả nhiều nhất thành phần điền nháp vào ô trống, người chạy `apply_fills.py check` xem trước.
- GitHub không ghi lại cookie YouTube đã làm mới, nên cookie hết hạn sau một thời gian; lần chạy dừng vì YouTube từ chối
  là dấu hiệu cần đặt lại secret. Máy GitHub là IP trung tâm dữ liệu nên dễ bị YouTube hỏi lại hơn laptop.
- Ván chưa có trong cơ sở dữ liệu, hay chưa có link video, không được đọc: workflow không tạo ván, không ghi tỷ số
  (tỷ số vẫn lấy từ Liquipedia trên máy chủ dự án, ADR-049).
- Danh mục đi kèm có thể cũ tới 3 giờ; tướng hay trang bị mới ra trong khoảng đó được đọc ở lần gửi sau.

## Kiểm chứng

- Kiểm thử đơn vị: chữ ký S3 so với các ví dụ của tài liệu Amazon S3, đóng gói và mở gói (từ chối tên thoát khỏi thư
  mục), phần giữ cho lần sau chỉ gồm ván còn gửi, bản mới nhất thắng khi gộp, chia video cho các tài khoản, gộp tóm tắt
  chỉ của lần chạy này, gói không đổi thì không gửi.
- Push vào `research/video-recorder` chạy workflow ở chế độ kiểm tra: cài bộ đọc, nạp model OCR, yt-dlp và ffmpeg.
- Lần đọc thật đầu tiên cần bucket, secret và lần gửi đầu từ máy chủ; xem trang tóm tắt của job và `apply_fills.py check`.
