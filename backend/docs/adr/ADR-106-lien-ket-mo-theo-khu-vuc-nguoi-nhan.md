# ADR-106 — Liên kết Wiki mở theo khu vực của người nhận

**Trạng thái:** Chấp nhận  
**Ngày:** 2027-01-02

## Bối cảnh

Chủ dự án yêu cầu (2/1/2027): khi chia sẻ liên kết trang bị, bảng ngọc…, người ở khu vực khác vẫn mở được, và được ưu tiên
chuyển sang bản phù hợp khu vực họ đang ở.

Trước quyết định này, địa chỉ quyết định mọi thứ:

- Ngôn ngữ là tiền tố của địa chỉ (ADR-039). Người Thái nhận liên kết `/vi/…` đọc tiếng Việt, và ngược lại.
- Số liệu là của thị trường Việt Nam, thị trường duy nhất đang mở. Người Indonesia đã chơi bản S1 2027 từ 30/12/2026 vẫn đọc
  trang bị của bản 10/12.
- Liên kết ghi thị trường đang khóa (`?region=ID`, API trả 422) hoặc phiên bản không còn (`?patch=…`, 404) mở ra trang lỗi.
  Món chỉ có ở bản mới, hoặc đã bị bản mới gỡ, báo "Không tìm thấy".

## Quyết định

### Khu vực của người đọc

Trình duyệt tự đoán, không hỏi và không gửi đi đâu: ngôn ngữ của máy, rồi múi giờ (`packages/ui/src/lib/reader-region.ts`, lấy
ra từ cách Stream đoán khu vực nhà). Hồng Kông và Ma Cao tính vào thị trường Đài Loan.

Một trường hợp máy không cho biết: **Windows tiếng Anh**, vì Windows chỉ có một múi giờ chung cho Bangkok, Hà Nội và Jakarta. Khi
đó, theo đề nghị của chủ dự án, trang hỏi **địa chỉ mạng**: `GET /api/wiki/v1/reader-region` trả `VN`, `TH`, `ID` hoặc không có gì.

- Chỉ máy thuộc trường hợp trên mới hỏi. Máy đã cho biết khu vực thì theo máy, vì địa chỉ mạng đoán sai người đang ở nước ngoài
  hoặc dùng VPN.
- Trang chờ câu trả lời tối đa 1,5 giây, trong lúc đó vẫn hiện trang tĩnh. Chậm, lỗi hoặc địa chỉ ngoài ba nước thì coi như không
  biết. Trình duyệt giữ câu trả lời 6 giờ.
- Bảng địa chỉ nằm trong repository (`reader-region/address-ranges.txt`, 7.791 dải, lấy từ iptoasn-country, giấy phép PDDL), nên
  không gọi dịch vụ ngoài và không phụ thuộc nơi đặt máy chủ. Dịch vụ không lưu địa chỉ. `scripts/reader-addresses.py` ghi lại bảng;
  nên chạy khoảng nửa năm một lần.

### Ngôn ngữ

- Trang đầu tiên mở từ một **liên kết được gửi tới** hiện bằng ngôn ngữ của người nhận: ngôn ngữ họ đã tự chọn, rồi ngôn ngữ
  của thị trường họ ở, rồi ngôn ngữ đầu tiên của máy mà Wiki có, rồi tiếng Anh. Không biết thì giữ nguyên. Ứng dụng nhắn tin
  không để lại dấu vết, nên mọi lượt mở từ ngoài vào đều tính là liên kết được gửi, kể cả địa chỉ dán tay.
- **Không đổi** khi: tải lại hoặc quay lại trang; đi từ Wiki hay Stream; đi từ máy tìm kiếm, vì kết quả đã chọn đúng ngôn ngữ
  theo `hreflang`; người đọc là bot hoặc trình duyệt do chương trình điều khiển, vì mỗi ngôn ngữ phải đọc được ở địa chỉ riêng.
- Một dải mỏng thay dải beta ở đầu trang ghi đã chuyển sang ngôn ngữ nào, kèm nút về ngôn ngữ của liên kết và ngôn ngữ của máy.
  Bấm nút, hoặc đổi ngôn ngữ ở menu, được nhớ thành lựa chọn của người đọc (`picked` trong `aov-wiki:browsing:v1`), và các liên
  kết sau theo lựa chọn đó. Dải tự đi khi người đọc mở trang khác.
- `/` và địa chỉ cũ không tiền tố: khi chưa có lựa chọn nào thì theo cùng cách đoán, thay cho "luôn về tiếng Việt" của ADR-039.

### Phiên bản

- Trang tướng và kho không ghi phiên bản trong địa chỉ thì mở ở **phiên bản thị trường của người đọc đang chơi**, nếu thị
  trường đó đi trước thị trường của trang. Nguồn là ngày phát hành từng thị trường của các bản ở `GET /patches/test-server`, tính
  theo lịch của thị trường đó; tới ngày ra mắt thì tự đổi, không cần làm gì thêm.
- Với người đọc đó, bản ấy là bản hiện hành: gọi bằng ngày ra mắt, không mang nhãn "Thử nghiệm". Menu phiên bản ghi rõ bản nào
  đang áp dụng ở đâu và luôn có cả bản của Việt Nam.
- Phiên bản này **không được ghi vào địa chỉ**, nên liên kết họ gửi tiếp vẫn mở theo khu vực của người nhận sau. Chọn bản khác
  thì bản đó mới nằm trong địa chỉ.

### Luôn mở được

- Thị trường đang khóa hoặc không có trong địa chỉ được bỏ đi, trang mở ở thị trường mặc định. Phiên bản hay mùa không có ở thị
  trường đó cũng vậy.
- Món, ngọc, phép, tướng hoặc build mà phiên bản đang đọc không có thì trang tìm lần lượt ở bản của người đọc, bản hiện hành (kèm
  danh sách đã gỡ), rồi các bản sắp ra, và mở ở bản đầu tiên có nó. Không bản nào có mới báo không tìm thấy. Trang chỉ tự
  chuyển một lần; sau đó người đọc chọn bản nào thì giữ bản đó.

## Đánh đổi

- Người dùng VPN, hoặc đặt máy theo múi giờ nước khác, có thể bị đoán sai; một lần bấm ở dải đầu trang là đủ sửa cho các lần sau.
- Bảng địa chỉ cũ dần: dải mới cấp chưa có trong bảng thì trang giữ ngôn ngữ của liên kết, như khi không biết.
- Người mở địa chỉ `/en/…` từ dấu trang mà chưa từng tự chọn ngôn ngữ cũng được chuyển một lần.
- Người đọc ở khu vực khác thị trường của trang chờ thêm một câu trả lời nhỏ trước lần hiện đầu tiên, để số liệu không đổi
  trước mắt họ.
- Ảnh xem trước trong ứng dụng nhắn tin vẫn vẽ theo ngôn ngữ và số liệu của địa chỉ, vì bot đọc một lần cho mọi người nhận.
- Khi mở thêm thị trường, liên kết ghi `?region=` vẫn đọc thị trường đó; cần quyết định lại việc tự chọn thị trường theo khu vực.
- Stream chưa theo quyết định này: địa chỉ của Stream không có ngôn ngữ, và giao diện chỉ có tiếng Việt và tiếng Anh.

## Kiểm chứng

- Kiểm thử đơn vị của Wiki: `arrival`, `reader-home`, `home-version`, `address-resolution`, `test-build`, `seo-prerender` (script
  chuyển tiếp); của gói `ui`: `reader-region`.
- Chạy Wiki với câu trả lời thật của API (chép ngày 2/1/2027), giả lập người đọc ở Việt Nam, Indonesia và Thái Lan trên máy tính
  và điện thoại: liên kết tiếng Thái, tiếng Việt, món mới của S1 2027, món bị S1 2027 gỡ, build có món mới, thị trường khóa,
  phiên bản không có, mã không tồn tại, bot, tải lại và quay lại trang.
- Máy Windows tiếng Anh ở múi giờ chung, lần đầu vào, chưa chọn gì: địa chỉ ở Việt Nam, Thái Lan, Indonesia, ngoài ba nước, dịch vụ
  chưa có endpoint, câu trả lời chậm. Kiểm thử của wiki-service: `AddressRangesTest`, `RegionIntegrationTest`.
