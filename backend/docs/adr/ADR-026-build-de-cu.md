# ADR-026 — Build đề cử theo tướng

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-11-12

## Bối cảnh

### Trong game

- Màn **Chuẩn bị** của một tướng có nút **Ph.án khác** mở hộp thoại “Hệ thống đề xuất” với ba tab: *Hệ thống đề cử*,
  *Phương án Hot*, *Đề cử Pro*. Mỗi mục của tab Đề cử Pro có tên người chơi, chiến lực, tỷ lệ thắng và một bộ đồ; nút
  **Dùng combo** chép bộ đó vào ô đang chọn của màn Chuẩn bị.
- Một bộ gồm: 6 trang bị theo thứ tự mua, 5 phù hiệu (3 ô nhánh chính bậc I–III, 2 ô phụ), bảng ngọc gồm nhiều loại ngọc
  kèm số lượng (mỗi màu tối đa 10, đủ thì cấp 90) và 1 phụ trợ.
- Dấu thoi xanh dưới ô trang bị luôn đi kèm cùng 12 món (các món Đại địa, Liệt hỏa, Nham thuẫn, Quả cầu băng sương,
  Thương khung kiếm, Xạ nhật cung…) ở mọi bộ: đó là thuộc tính của trang bị, không phải lựa chọn của bộ.
- Ngọc bậc III chỉ có khoảng 11 biểu tượng cho 28 loại (ví dụ ba loại ngọc đỏ “công vật lý” chung một hình kiếm). Màn
  Chuẩn bị chỉ hiện biểu tượng và số lượng, nên không biết chắc loại ngọc; cần mở chi tiết bảng ngọc (nút con mắt).
- Số La Mã dưới hai ô phụ là thứ tự ô, không phải bậc: bộ có `hap-huyet` (bậc 1) vẫn ghi “II” ở ô phụ thứ hai. Luật
  ghép phù hiệu giống luật đã dùng cho giải đấu (`community-service`, `GameRules`): 3 ô chính cùng nhánh đủ bậc 1–3;
  2 ô phụ khác nhánh chính, cùng một nhánh thì bậc 1 và 2, khác nhánh thì cả hai bậc 1.

### Dữ liệu đầu tiên

- Macro `pro-builds` (11/11/2026, 12:02–18:28, tài khoản test, máy chủ Việt Nam) chụp 57 tướng × 3 mục đầu tab Đề cử Pro:
  171 ảnh màn Chuẩn bị 2400 × 1080 sau khi bấm Dùng combo. Ảnh không có tên người chơi, chiến lực, tỷ lệ thắng.
- So chữ ký màu của từng ô trên 171 bộ: bộ đầy đủ còn 152 kiểu và không kiểu nào trùng giữa hai tướng; trang bị theo thứ
  tự 137 kiểu; phù hiệu tối đa 71 kiểu, 19 kiểu dùng ở nhiều tướng; **bảng ngọc chỉ 44 kiểu**, một trang dùng ở 27 bộ.
- 18/57 tướng có hai mục pro giống hệt nhau từng ô. Chưa biết là thật hay macro bấm lại cùng mục; dữ liệu giữ nguyên như
  ảnh và Wiki gộp các bộ trùng.
- 3 trang bị trong ảnh chưa có trong Kho trang bị (112 món); các bộ dùng chúng phải chờ Kho bổ sung.

### Trong dự án

- Chưa có khái niệm build. “build path” ở mục 4.4 của bản đặc tả là công thức ghép trang bị.
- Tiền lệ gần nhất là thống kê đấu hạng (ADR-025): một lần chụp, ảnh dẫn chứng theo SHA-256 nằm ngoài DB, cờ chờ duyệt,
  xác nhận cả lần chụp.
- Một bộ đồ tham chiếu năm module (tướng, trang bị, ngọc, phù hiệu, phụ trợ). Các module này chưa có contract công khai
  để module khác đọc mã, màu ngọc hay nhánh/bậc phù hiệu.

## Quyết định

### Module `build` riêng

Module mới `com.wikiaov.build`, schema `build`. Nó công bố SPI `BuildReferenceProvider` ở gốc module; `hero`, `item`,
`arcana`, `enchantment`, `spell` cài đặt SPI trong `internal/.../infrastructure` của mình, như `VideoSubjectProvider`
(ADR-019). Tham chiếu sang các module đó là UUID logic, không có khóa ngoại; chỉ có khóa ngoại sang `patch`, như mọi
module catalog.

Không đặt trong `hero` như ADR-025: thống kê đấu hạng chỉ chạm tướng, còn build ghép năm module và sẽ còn build do biên
tập viên viết hoặc thống kê “tướng hay dùng trang bị này”.

### Bảng ngọc và phù hiệu dùng chung, trang bị nằm trong từng bộ

- `arcana_page` (trang ngọc) và `enchantment_set` (bộ phù hiệu) là giá trị **bất biến, khóa theo nội dung**: cùng nội
  dung thì cùng một dòng. Nhiều bộ trỏ tới một trang ngọc.
- Trang bị (6 ô theo thứ tự) và phụ trợ nằm trên bộ, vì gần như không lặp. Không lưu dấu thoi xanh theo bộ.
- Bảng ngọc là phần tùy chọn: một bộ đủ khi có 6 trang bị, 5 phù hiệu và phụ trợ. Ngọc chỉ được lưu khi biết chắc từng
  loại; ảnh màn Chuẩn bị đầu tiên không đủ nên lần chụp 11/11/2026 chưa có ngọc.
- Mỗi bộ có `content_key` (SHA-256 của toàn bộ nội dung) để nhận ra cùng một bộ giữa các tướng, các mục trùng và các lần
  chụp sau mà không cần bảng “bộ dùng chung”.
- Sửa một bộ không sửa trang ngọc dùng chung: bộ được trỏ sang trang có đúng nội dung (tạo mới nếu chưa có). Trang
  không còn bộ nào trỏ tới bị xóa cùng giao dịch.

### Lần chụp, duyệt, xác nhận

- `capture` là một lần chụp một tab (`PRO`, `HOT`, `SYSTEM`) ở một thị trường, có thời điểm, múi giờ, lượt chạy macro,
  ghi chú và bản cập nhật đang áp dụng lúc chụp (`patch_variant_id`, tìm qua `GameplayContexts`).
- Mỗi tướng trong lần chụp có kết quả (`COLLECTED`, `NO_BUILDS`, `FAILED`). Mỗi bộ có thứ tự trong danh sách của game,
  ảnh dẫn chứng, cờ chờ duyệt và ghi chú. Vùng từng ô suy ra từ bố cục cố định của màn Chuẩn bị (`layout = PREPARE`),
  nên không lưu vùng cho từng ô.
- Bổ sung 11/12/2026: ảnh của một bộ thay hoặc bỏ được trong Admin. Ảnh mới phải là ảnh cả màn Chuẩn bị, tỷ lệ 20:9
  (lệch tối đa 3%), vì Admin cắt phần build theo bố cục cố định. Admin tải ảnh lên Tệp nguồn của lần chụp
  (`raw/builds/<ngày>/thay-anh/`), hoặc bộ `build-anh-thay` khi không tìm thấy bộ của lần chụp. Lần chụp giữ mọi ảnh
  từng có nên bỏ ảnh không mất gì và hoàn tác được; nội dung và trạng thái duyệt của bộ không đổi.
- Bổ sung 22/12/2026: lần chụp nhập qua API chỉ ghi SHA-256 của ảnh, nên ảnh có thể chưa có trong kho. Admin nhận cả thư
  mục ảnh một lượt ("Thêm ảnh gốc"), nhận ra ảnh của lần chụp bằng SHA-256 và tải những ảnh còn thiếu lên
  `raw/builds/<ngày>/anh-goc/` (hoặc bộ `build-anh-thay`). Ảnh lạ không được tải lên.
- Bổ sung 25/12/2026: theo yêu cầu của chủ dự án, Admin không còn hiện, thêm, thay hay bỏ ảnh dẫn chứng; hai bổ sung trên
  chỉ còn ở API. `PUT .../builds/{buildId}/image` và cột ảnh giữ nguyên cho lần chụp đã nhập.
- Tên người chơi, chiến lực, tỷ lệ thắng là cột tùy chọn; lần chụp đầu để trống.
- Bộ đọc thiếu hoặc khớp yếu được nhập với `needs_review`. Biên tập viên sửa nội dung hoặc xác nhận. Xác nhận cả lần chụp
  khi không còn bộ chờ duyệt; đánh dấu chờ duyệt lại một bộ thì bỏ xác nhận. Xóa lần chụp xóa mọi bộ của nó.
- Nhập qua API từ `build-manifest.json` do script đọc ảnh tạo ra. Ảnh nằm ở `resources/raw/builds/<ngày>/`, không commit;
  Admin dev đọc ảnh qua middleware `/__build-captures`.

### Quyền

Xem trong Admin cần `catalog:read`; nhập, sửa, xóa cần `hero:write`; xác nhận (làm bộ hiện trên Wiki) cần `hero:publish`.

### Wiki

API công khai `GET /builds?hero=<mã>&region=VN` chỉ đọc lần chụp **đã xác nhận** mới nhất có tướng đó cho mỗi tab. Các bộ
trùng nội dung được gộp, kèm số mục pro dùng bộ đó. Trang tướng có phần “Build thường lên” ghi số người chơi, khu vực và
ngày ghi. Tên người chơi không hiện.

Từ 24/12/2026 mỗi thị trường có lần chụp riêng (VN, TH, ID, TW). API trả thêm `markets`, là các thị trường đang có bộ của
tướng đó. Theo yêu cầu cùng ngày của chủ dự án, Wiki không liệt kê từng bộ nữa mà cộng mọi khu vực thành **“Build thường
lên”** (`frontend/apps/aov-wiki/src/lib/usual-build.ts`, dùng cho trang tướng và trang Build):

- Tách theo cách chơi trước khi cộng: đi rừng (có Trừng trị), trợ thủ (có đồ trợ thủ), đi đường. Cách chỉ có một người
  chơi thì bỏ qua khi đã có cách khác phổ biến hơn. Các cách hiện cùng lúc, mỗi cách một khung riêng đặt cạnh nhau, không
  giấu sau nút chọn. Khi mọi cách đều lắp ngọc như nhau, ngọc chỉ ghi một lần trong một khung chung, tính trên mọi người
  chơi; khác một màu thì mỗi khung có bảng ngọc của mình.
- Sáu món nhiều người lên nhất, xếp theo thứ tự mua trung bình; nhóm chỉ được giữ một món (giày, rừng, trợ thủ) chỉ lấy
  món đứng đầu nhóm.
- Món thay được tính theo từng người: đặt bộ của họ cạnh bộ thường lên, mỗi món khác của họ lấp đúng một chỗ họ bỏ
  trống, kiểu đổi nhiều người cùng làm được ghép trước. Món thứ hai trùng món thường lên cũng tính là món khác.
- Mọi lựa chọn đều được ghi, kể cả của một người, và mỗi người chỉ đếm một lần ở một chỗ, nên mỗi cột cộng lại đúng 100%.
  Khi ngang nhau, cái được nhiều người chơi tướng đó ở mọi cách dùng hơn đứng trước.
- Phù hiệu: trong các bộ game cho phép (ba viên cùng một nhánh chính, hai viên phụ là một cặp có người dùng), lấy bộ mà
  năm viên được nhiều người chọn nhất ở đúng chỗ của chúng, nên bộ luôn đúng luật và mở được sang trang Build. Vì phải
  đúng luật, đôi khi một viên thường lên ít người dùng hơn viên thay nó (6 trên 840 chỗ).
- Dưới mỗi viên là mọi viên người khác lắp ở chỗ đó, kể cả của nhánh chính khác; không ghi lại cả bộ, vì hai bộ khác nhau
  một viên sẽ lặp bốn viên giống nhau. Cặp phụ không phân biệt viên nào trước, được xếp sao cho một viên ít bị ghi ở cả hai
  chỗ nhất.
- Ngọc ghi theo từng màu, vì người chơi lấp 10 ô của một màu bằng một loại hoặc một cặp. Các bảng cùng loại viên tính là
  một dù lệch một hai viên, hiện tỷ lệ chia phổ biến nhất (ví dụ ×6 và ×4). Mỗi viên ghi kèm chỉ số, vì nhiều viên cùng màu có
  hình giống nhau. Phụ trợ là cái nhiều người mang nhất.
- Mọi phần chỉ ghi **chỗ khác**, không chép lại cả bộ và không ghi riêng từng khu vực. Mỗi cách chơi một thẻ, trong thẻ
  không lồng thêm ô: sáu món một hàng, phù hiệu một hàng thẳng cột với sáu món, ba viên chính cách hai viên phụ một cột
  trống; dưới một vạch là “Thay bằng”, món thay nhỏ hơn và nằm thẳng dưới món nó thay. Phụ trợ là một phần riêng, không
  đứng chung hàng với phù hiệu vì dễ hiểu lầm là cùng một bộ. Phụ trợ một dòng, ngọc mỗi màu một dòng, bên phải là cái
  người khác dùng.

Thử trên 168 cách chơi của 130 tướng (24/12/2026): 160 bộ cộng ra trùng ít nhất 5 trên 6 món với một bộ có người lên thật,
mọi chỗ cộng đúng 100%, mọi bộ đều hợp luật.
Admin vẫn xem từng bộ theo từng khu vực. Danh sách ở đó gọi tướng theo tên của Wiki; tên trong game của khu
vực (`nameOnScreen`, chữ Hán ở bản Đài Loan) ghi nhỏ bên cạnh khi khác và vẫn tìm được.

## Đánh đổi

- Dữ liệu là ảnh tĩnh của game tại một thời điểm; build pro thay đổi liên tục nên cần chụp lại sau mỗi bản cân bằng.
- Trang ngọc dùng chung cần quy tắc tạo/dọn khi sửa; đổi lại đếm “trang ngọc phổ biến” và tái dùng trang ngọc chỉ là
  một phép nhóm.
- Bố cục cố định chỉ đúng với màn Chuẩn bị hiện tại. Đổi giao diện game thì thêm giá trị `layout` mới.
- Ảnh dẫn chứng chỉ xem được ở máy có `resources/`; DB giữ tên tệp, mã băm và kích thước.
- Bộ không có ngọc vẫn hiện trên Wiki, ghi rõ chưa có bảng ngọc. Muốn có ngọc phải chụp thêm màn chi tiết bảng ngọc.
- Nếu sau này cần dấu thoi xanh (nhiều khả năng là trang bị có kỹ năng kích hoạt), đó là dữ liệu của Kho trang bị.

## Kiểm chứng

- Kiểm thử tích hợp: nhập, trang ngọc/bộ phù hiệu dùng chung giữa các bộ, mã lạ, luật phù hiệu và ngọc, sửa một bộ không
  đổi bộ khác, dọn trang không còn dùng, xác nhận bị chặn khi còn bộ chờ duyệt, xung đột version, xóa, API công khai chỉ
  trả lần chụp đã xác nhận và gộp bộ trùng.
- Dữ liệu 11/11/2026: 57 tướng, 171 bộ; bộ đủ có đúng 6 trang bị, 5 phù hiệu theo luật, 1 phụ trợ; bộ có trang bị chưa
  có trong Kho được nhập ở trạng thái chờ duyệt.
