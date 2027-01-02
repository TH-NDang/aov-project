# Quản lý thi đấu và page cộng đồng

Phần mở rộng đặc tả 01/02/03 theo ADR-018, được người dùng chấp nhận ngày 01/11/2026.
Áp dụng cho community-service; không thay hợp đồng Wiki hay snapshot ván của ADR-015.

## Luồng sử dụng

Admin chia một giải thành bốn tab: Trận đấu, Ghi ván, Đội, Thiết lập
(xem "Không gian giải đấu trong Admin" bên dưới). Đội tham dự độc lập trận đấu. Page tổ chức, đội, tuyển thủ có thể được tạo trước. Tạo page TEAM/PLAYER
không có entityId sẽ tạo danh tính thi đấu tương ứng; một danh tính chỉ gắn một page cùng loại.

Trong phần thông tin giải, biên tập viên chọn hoặc tạo nhanh hồ sơ ORGANIZATION của kênh phát sóng ngay tại chỗ (xem
"Kênh phát sóng của giải").
Tạo nhanh lưu nháp hồ sơ và chọn vào bản nháp giải, không chuyển khỏi màn hình hay tự công bố.
Tên tổ chức không nhập riêng: khi có organizerPageId, backend xác minh loại hồ sơ và lấy tên/logo
từ hồ sơ tổ chức. Snapshot giải có organizer {id,code,name,logoUrl,published}. Lưu/đọc nháp dùng
thông tin nháp mới nhất; công bố dùng thông tin đã công bố của tổ chức và chặn nếu tổ chức còn nháp.
Thay đổi tổ chức không viết lại snapshot giải cũ. organizer dạng chữ được giữ để đọc dữ liệu trước
đây chưa liên kết; giao diện mới dùng lựa chọn hồ sơ thay cho ô nhập tên tự do.

Mẫu AOG: vòng tròn hai lượt BO5 (9 đội = 72 trận, 18 vòng, mỗi vòng một đội nghỉ); playoffs 6 đội BO7,
8 trận nhánh thắng/thua và chung kết tổng. Hạt giống 1 chọn gặp hạt giống 3 hoặc 4. Mẫu là điểm bắt đầu
biên tập: nguồn điều lệ, tiêu chí phụ và nhánh xuống của đội 5/6 phải được đối chiếu trước công bố.
Không coi mẫu là chứng nhận điều lệ chính thức.

Suất đấu có loại TEAM, SEED, WINNER, LOSER, TBD. Tham chiếu thắng/thua chỉ trỏ về trận đứng trước;
không tạo đội giả. Materialize tạo loạt trận thật cho cặp đã xác định và không tạo trùng khi gọi lại.
Đổi lịch/tên/giai đoạn kế hoạch đồng bộ loạt trận đã liên kết. Khi kết quả trước đó làm lệch cặp ở
vòng sau, chặn mở trận/công bố và yêu cầu biên tập viên kiểm tra, không tự sửa kết quả đã nhập.

Xếp hạng theo điểm thắng/thua rồi áp dụng lần lượt HEAD_TO_HEAD, GAME_DIFF, GAME_WINS đã cấu hình.
Đối đầu chỉ áp dụng khi đủ các lượt giữa nhóm đang bằng điểm. Giai đoạn không ghi luật phân hạng thì Stream xếp đội bằng
điểm theo hiệu số ván rồi số ván thắng và ghi rõ dưới bảng; suất đi tiếp không dựa vào thứ tự đó. Vẫn bằng nhau thì cùng hạng; không
dùng tên hay UUID phân thắng thua. Chỉ xác nhận suất đi tiếp khi đủ toàn bộ cặp/lượt và cả nhóm đồng
hạng nằm trong số suất cho phép. Bảng chưa đủ trận luôn có nhãn tạm tính.

Giải có bản nháp và snapshot công bố chứa thông tin giải, kế hoạch, đội, tuyển thủ, đội hình, loạt trận,
suất đã giải quyết và bảng xếp hạng. Sửa nháp không đổi snapshot. Công bố cần ít nhất hai đội, một
giai đoạn và URL nguồn; đội hình, lịch và kết quả có thể bổ sung sau. Giải chưa bắt đầu (trạng thái đã công bố hoặc sắp diễn
ra) chỉ cần URL nguồn, vì ban tổ chức công bố mùa giải trước đội và thể thức nhiều tháng (ADR-096). Lưu/công bố/thu hồi có revision.

### Không gian giải đấu trong Admin (12/11/2026)

Người dùng chọn Đấu Trường Danh Vọng Mùa Đông 2026 làm giải đầu tiên ghi chi tiết và duyệt bố cục mới ngày
12/11/2026. Thay đổi chỉ ở giao diện Admin; không thêm endpoint hay migration.

Từ 11/12/2026 bảy bước cũ gom còn bốn tab theo yêu cầu của chủ dự án (bớt tab, bớt nội dung thừa):

| Tab       | Nội dung                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trận đấu  | Dãy giai đoạn, cuối dãy là Chung cuộc. Vòng tròn: trận gom theo vòng hoặc theo ngày, kèm bảng xếp hạng. Loại trực tiếp và nhánh thắng/thua: sơ đồ nhánh dựng từ suất WINNER/LOSER. Chung cuộc: kết quả và thứ hạng, đối chiếu với các trận (25/11/2026), giải thưởng của giải (`placements`, `awards`, `links`)                                                                                                                                                                                                      |
| Ghi ván   | Bảng từng ván và từng phần dữ liệu đã ghi, đang ghi dở hay còn thiếu; mở thẳng chỗ ghi (10/12/2026, xem "Theo dõi và ghi ván")                                                                                                                                                                                                                                                                                                                                                                                       |
| Đội       | Gộp hai bước "đội tham dự" và "đội hình": mỗi đội một khối có logo, trạng thái tham dự và đội hình ở giải này vẽ ra ngay (năm vị trí chính thức có ảnh và tên tuyển thủ, rồi dự bị, người đã rời); sửa đội hình mở bảng riêng. Nút "⋯" của dòng đội có: hồ sơ đội và tuyển thủ; suất, nhóm và trạng thái; đổi thứ tự; gỡ khỏi giải. "Hồ sơ đội và tuyển thủ" mở bảng sửa bản ghi đội và bản ghi các tuyển thủ trong đội hình của giải (18/11/2026), là nơi duy nhất sửa các bản ghi này từ khi màn Registry cũ bị bỏ |
| Thiết lập | Những thứ đặt một lần, mỗi thứ một dòng ghi giá trị đang có: tên và thời gian, đơn vị tổ chức và nguồn, tiền thưởng, địa điểm, ê-kíp phát sóng, các phần của giải, tự cập nhật từ YouTube; từng giai đoạn, suất tham dự, bốc thăm                                                                                                                                                                                                                                                                                    |

Nút "Xuất bản" ở cuối hàng tab, có ở mọi tab. Nút mở một tấm bên phải gồm việc cần làm, thay đổi chưa công bố, các ván
chờ xuất bản, phần chưa kiểm chứng và nút công bố.

Từ 22/12/2026 dòng "Việc đang chờ" nằm trên mọi tab của người có quyền sửa: tối đa ba việc (chỗ hẹp hai rồi một), mỗi việc
một câu ngắn và một nút làm ngay hoặc đưa tới đúng chỗ làm; "Cả n việc" mở tấm Xuất bản. Thứ tự: giải đã công bố thì tỷ số
còn thiếu đứng đầu, giải chưa công bố thì mục bắt buộc đứng đầu; rồi các ván đủ dữ liệu chờ xuất bản, lỗi dữ liệu và mục
nên bổ sung. Hết việc thì dòng này không hiện.

Giải đã công bố hoặc sắp diễn ra (từ 28/12/2026) có dòng chuẩn bị ở cùng chỗ: ngày thi đấu, đội, thể thức, lịch đấu, mỗi
mục cho biết đã có gì và bấm vào thì mở chỗ nhập. Trước khi giải bắt đầu, thiếu đội, thể thức hay lịch không tính là việc
đang chờ. Khi giải chưa có cả đội lẫn thể thức, dòng này có nút chép từ mùa gần nhất đã đấu của cùng hệ thống giải; tấm
"Chép thiết lập" mở ra với mùa đó đã chọn sẵn. Đủ cả bốn mục thì dòng chuẩn bị không hiện.

Bấm một mục nào cũng mở một tấm bên phải (điện thoại: gần hết màn hình), trang phía sau đứng yên. Một trận bấm ở sơ đồ
nhánh, ở vòng hay ở danh sách đều mở cùng một tấm: hai đội và tỷ số, kết quả, các ván, video, người xuất sắc, lịch; mỗi
phần có nút sửa riêng. Trang không nhắc lại tên, ngày và số đội đã có ở đầu trang; bảng thống kê tướng chỉ còn ở Stream.

Đường dẫn `?step=` nhận `schedule`, `final`, `record`, `teams`, `overview` (Thiết lập). `format` mở giai đoạn trong
Thiết lập, `publish` mở tấm "Xuất bản" (`check=1` mở tấm đó trên tab đang xem); số 0–5 của bố cục cũ vẫn đọc
được. Không có `step` thì mở Trận đấu, hoặc Thiết lập khi giải chưa có trận nào.

Chống sửa nhầm: dữ liệu hiển thị ở dạng chỉ đọc; ô nhập chỉ mở sau thao tác "Sửa" hoặc "Nhập" và có Lưu/Hủy.
Ghi đè một giá trị đã có (tỷ số, hạt giống) và mọi thao tác xóa phải xác nhận, hộp xác nhận nêu giá trị cũ → mới.
Trang công khai chỉ đổi khi công bố.

Tỷ số của loạt trận đã liên kết nhập ngay trong tab "Trận đấu", cùng nguồn kết quả, mức xác minh và link
video của trận (`sourceUrl` của loạt trận, xem "Dữ liệu giải lịch sử"). Quy tắc tỷ số theo BO giữ nguyên. Tỷ số
không tự suy ra từ đội thắng các ván. Trận chưa đủ hai đội hiển thị suất chờ ("Thắng …", "Thua …").
Từ 22/12/2026 cặp đã đủ hai đội nhập được tỷ số ngay: lúc lưu, Admin gọi `materialize` để tạo loạt trận rồi ghi tỷ số vào
đó. "Tạo trận" trong Công cụ lịch chỉ còn cần khi muốn ghi ván trước khi có tỷ số.

Giải đang diễn ra dùng cùng màn hình: công bố sớm rồi công bố lại sau mỗi ngày đấu. Khi giải đã công bố, Admin so
bản nháp với snapshot công khai và liệt kê "thay đổi chưa công bố" (tỷ số mới hoặc đổi, lịch đổi, trận thêm/bớt,
đội tham dự, thể thức, thông tin giải); nút mở tấm công bố có ở mọi tab. Mỗi lần công bố
vẫn chụp toàn bộ giải, không công bố riêng từng trận. Bảng xếp hạng chưa đủ trận giữ nhãn tạm tính.

Từ 24/11/2026 Admin tự nhận ra các lỗi dữ liệu trong giải, mỗi lỗi kèm cách sửa hoặc đường tới đúng chỗ sửa. Từ
11/12/2026 chúng nằm trong mục "Cần làm" của tấm "Xuất bản". Phần này chỉ dùng dữ liệu không gian giải đã đọc và các API sẵn có. Sửa bản ghi
(đội hình, ban huấn luyện, giải) hỏi xác nhận, nêu giá trị cũ → mới, và ghi thẳng; sửa kế hoạch thì vào bản nháp và hoàn
tác được.

| Lỗi                                      | Cách nhận ra                                                                                                 | Cách sửa                                                                                                                                                              |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ban huấn luyện gắn với đội không tham dự | Dòng `staff` của giải có `teamId` không thuộc đội tham dự, đội có đội hình hay đội có loạt trận ở giải       | Chuyển dòng sang đội của giải có cùng tên chính (bỏ hậu tố như "Esports", "VN", "Vietnam") khi chỉ có một đội như vậy; bỏ dòng nếu đội đó đã có đúng người và vai này |
| Một người hai dòng trong một đội hình    | Hai dòng đội hình của cùng đội ở giải, của hai hồ sơ khác nhau mà biệt danh hoặc tên khác trùng nhau         | Bỏ một trong hai dòng vào thùng rác; gộp hồ sơ vẫn làm ở bảng sửa tuyển thủ                                                                                           |
| Đội đá trận mà không có đội hình         | Đội có loạt trận ở giải nhưng không có dòng đội hình                                                         | Khi đúng một đội có đội hình mà không đá trận nào mang cùng tên chính, chuyển các dòng đội hình đó sang đội đá trận                                                   |
| MVP chưa liên kết                        | Ván của giải có ghi chú "MVP: …" mà chưa có `mvpPlayerId`                                                    | Mở màn "Liên kết cần xem"                                                                                                                                             |
| Tỷ số lệch với ván đã ghi                | Mọi ván của trận đã có đội thắng, phân định được loạt và khác tỷ số của trận                                 | Mở lịch, lọc đúng các trận đó                                                                                                                                         |
| Đã ghi đủ ván nhưng chưa có tỷ số        | Như trên nhưng trận chưa có tỷ số                                                                            | Mở bảng nhập kết quả, điền theo ván đã ghi                                                                                                                            |
| Đội hình chính lệch vị trí               | Đội có từ năm người thi đấu chính mà một vị trí trùng hoặc trống                                             | Mở bảng đội hình của đội                                                                                                                                              |
| Một người thi đấu chính ở hai đội        | Cùng hồ sơ là `ACTIVE` ở hai đội của giải                                                                    | Mở đội hình từng đội                                                                                                                                                  |
| Trận chưa nằm trong lịch                 | Loạt trận của giải không có trong `matches`                                                                  | Thêm vào giai đoạn cùng mã, giữ đội, giờ, tỷ số (vào bản nháp)                                                                                                        |
| Giai đoạn chưa theo thứ tự ngày đấu      | Trận đầu của giai đoạn sau đấu trước giai đoạn trước                                                         | Xếp lại theo ngày (vào bản nháp)                                                                                                                                      |
| Nhánh đấu chưa nối                       | Giai đoạn loại trực tiếp có từ ba trận mà không suất nào là thắng/thua, trong khi kết quả cho biết ai đi đâu | Mở lịch, nối nhánh theo kết quả                                                                                                                                       |
| Một đội hai trận cùng giờ                | Hai trận cùng `scheduledAt` có chung một đội                                                                 | Mở bảng xếp lịch ở trận đó                                                                                                                                            |
| Trận ngoài thời gian của giải            | Ngày đấu (theo múi giờ của giải) trước `startsOn` hoặc sau `endsOn`                                          | Nới thời gian của giải theo lịch                                                                                                                                      |
| Trạng thái giải lệch ngày                | `status` trái với `startsOn`/`endsOn`                                                                        | Đặt trạng thái theo ngày                                                                                                                                              |

Tấm "Xuất bản" đánh dấu "Cần để xuất bản" cho mục bắt buộc (nguồn kiểm chứng, ít nhất hai đội, ít nhất một giai đoạn, tổ chức đã công bố
nếu có liên kết; giải chưa bắt đầu thì đội và giai đoạn không bắt buộc), khác với mục nên bổ sung (đội hình, lịch, giờ đấu, kết quả khớp suất, kết quả đủ, thứ hạng chung
cuộc). Mục nên bổ sung không chặn công bố.

### Thao tác nhanh trong không gian giải (24/11/2026)

Người dùng yêu cầu ngày 24/11/2026 để biên tập nhanh hơn và làm được mọi việc mà không rời màn hình. Nguyên tắc cũ giữ
nguyên: chỉ đọc trước, ghi đè thì hỏi và nêu cũ → mới, công bố chủ động.

**Cả bản nháp.** Đầu trang nêu số thay đổi chưa lưu, mở ra là danh sách từng thay đổi. Hoàn tác/làm lại từng thao tác trong
bản nháp (Ctrl+Z, Ctrl+Shift+Z), Ctrl+S lưu, Alt+1…4 mở tab; gõ chữ liền nhau trong một ô là một lần hoàn tác. "Lịch sử
bản nháp" liệt kê các bản đã lưu và nạp lại một bản vào bản nháp: trận đã mở thành loạt trận thật từ đó tới nay được giữ,
cùng giai đoạn và đội của chúng. "Chép thiết lập từ giải khác" chép thông tin, đội, đội hình, giai đoạn, ban huấn luyện và
ê-kíp; đội và giai đoạn vào bản nháp, đội hình và nhân sự ghi ngay sau xác nhận. Không chép lịch, kết quả, phiên bản game,
nguồn và ghi chú của đội hình, người đã rời.

**Đường dẫn tới đúng chỗ.** Ngoài `step` và `match`, đường dẫn nhận `team`, `stage`, `key` (khóa trận trong kế hoạch),
`show` (lọc trận, ván hoặc đội còn thiếu) và `open` (mở sẵn chỗ ghi: `roster`, `record`, `stage`, `result`, `results`,
`times`). Mục kiểm tra, việc nên làm và điều kiện công bố đều dẫn thẳng bằng các tham số này.

| Phần       | Thao tác thêm                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đội        | Thêm nhiều đội bằng danh sách tên, tạo đội tại chỗ, chép từ giải khác, đổi thứ tự. Đội hình sửa cả bảng: vị trí và trạng thái một lần bấm, thêm nhiều người, chép từ giải khác, dán danh sách, tạo hồ sơ, cảnh báo trùng/thiếu vị trí, ghi một lần. Các đội chưa có đội hình chép từ giải gần nhất trong một lần xác nhận                                                                                                                                                                                                                           |
| Thể thức   | Đổi thứ tự giai đoạn, xếp theo ngày đấu, nhân đôi, năm mẫu, chọn đội của từng giai đoạn                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Trận đấu   | Lọc theo việc còn thiếu (chưa có tỷ số, giờ, video; thiếu ván; tỷ số lệch ván; lệch suất; chưa công bố). "Nhập kết quả": bảng tỷ số và video của nhiều trận, gõ số là sang ô kế, dán nhiều dòng, điền theo ván đã ghi, hỏi một lần khi ghi đè. "Xếp lịch": bảng giờ, vòng, cặp đấu, BO, thứ tự; dời giờ, xếp giờ lần lượt, đánh số vòng, chuyển giai đoạn, thêm/bỏ trận. Nối nhánh theo kết quả. Hạt giống lấy xen kẽ từ các bảng                                                                                                                   |
| Chung cuộc | Giải thưởng gom theo tên giải, thêm người nhận cùng giải, điền đội theo đội hình của giải; trận tranh hạng ba cho hạng 3 và 4. Từ 25/11/2026 thứ hạng gợi ý đọc từ nhánh đấu và từ bảng xếp hạng, kết quả chưa nói rõ thì để trống kèm lý do; nhãn của bước nói còn thiếu gì (đã đủ đội, gợi ý chưa điền, kết quả chưa khớp, chờ giải kết thúc…). "Điền" chỉ thêm đội chưa có trong bảng; "Thay" đổi hạng lệch sau khi xác nhận cũ → mới, tiền thưởng đi theo đội; các trận cho thấy đội vô địch hoặc á quân khác với kết quả đã ghi thì không điền |
| Công bố    | Đếm ván đủ dữ liệu, mục còn thiếu nhiều nhất, xuất bản mọi ván đủ dữ liệu của giải trong một lần, báo từng ván bị từ chối. Từ 25/11/2026 ván công bố được nhưng còn thiếu dữ liệu là nhóm thứ hai, có nút xuất bản riêng (xem "Công bố ván còn thiếu dữ liệu")                                                                                                                                                                                                                                                                                      |

Nối nhánh theo kết quả đọc trận trước đó của mỗi đội trong giai đoạn: đội thắng đi tiếp bằng suất `WINNER`, đội thua bằng
`LOSER`. Chỉ nối khi trận trước có tỷ số và chưa suất nào dùng kết quả đó, nên cặp đấu và tỷ số không đổi; các trận của
giai đoạn được xếp lại để suất chỉ trỏ tới trận đứng trước.

### Luật và phiên bản của giai đoạn (23/11/2026)

Người dùng chọn cách này ngày 23/11/2026. Ô chữ `patchNote` ("Phiên bản / quy tắc cấm chọn") của giai đoạn gộp hai
việc và không liên kết được tới Wiki, nên được thay bằng các trường có cấu trúc. Chưa giai đoạn nào ghi `patchNote`
(0/714 trên dữ liệu thật ngày 23/11/2026); migration bỏ khóa này khỏi kế hoạch đã lưu.

| Trường          | Giá trị                                                                                                                                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `draftRule`     | `GLOBAL`: cấm chọn toàn cục, đội không chọn lại tướng đã dùng trong loạt (luật hiện có ở 01, kể cả ngoại lệ ván 7 của BO7; BO3 và BO5 không có ngoại lệ). `STANDARD`: cấm chọn thường, đội được chọn lại tướng. Bỏ trống là chưa ghi |
| `sideSelection` | `HOME_FIRST_THEN_LOSER`: đội đứng trước trong lịch đấu chọn bên ván 1, các ván sau đội thua ván trước chọn. `OTHER`: cách khác, ghi ở `rulesNote`. Bỏ trống là chưa ghi                                                              |
| `rulesNote`     | Luật khác của giai đoạn, tối đa 2000 ký tự                                                                                                                                                                                           |
| `patches`       | Tối đa 30 dòng phiên bản dùng trong giai đoạn, theo thứ tự thời gian                                                                                                                                                                 |

Mỗi dòng phiên bản có `label` (khoảng áp dụng, ví dụ "Tuần 2–4"), `releasedOn` (ngày bản cập nhật có hiệu lực theo
nguồn), `name` (tên bản cập nhật), `patchId` (patch của Wiki), `seasonId` và `seasonName` (mùa xếp hạng của Wiki, ví dụ
"S4 2026"), `sourceUrl` (bài cập nhật chính thức của nhà phát hành, ví dụ trang patch notes của Garena) và `note`
(ngoại lệ, ví dụ tướng mới được phép dùng). Một dòng cần ít nhất `patchId`, `releasedOn` hoặc `sourceUrl`.

Liên kết tới Wiki là tham chiếu mềm: community-service không gọi Wiki khi lưu kế hoạch. Admin chọn patch và mùa từ danh
sách của Wiki. Khi Wiki chưa có bản đó, dòng giữ ngày, tên và bài viết chính thức, Admin gắn nhãn "Chưa có trong Wiki"
và gợi ý liên kết khi Wiki có patch cùng ngày (mã patch của Wiki là ngày `yyyy-mm-dd`). `seasonName` được lưu kèm để
Stream hiển thị mà không gọi Wiki.

`draftRule` là luật của giai đoạn; mỗi loạt trận vẫn giữ `repeatPicksAllowed` riêng. Loạt trận do materialize tạo mới
nhận `repeatPicksAllowed = true` khi giai đoạn của nó là `STANDARD`, còn lại giữ mặc định áp dụng luật. Loạt trận đã
có không bị đổi.

Admin hiện luật và phiên bản trong tấm của giai đoạn ở tab "Thiết lập" và cho sửa ngay tại đó. Stream hiện
chúng trong phần thể thức của trang giải.

### Phạm vi patch của ván (24/11/2026)

Người dùng chọn cách này ngày 24/11/2026: patch của giải đặt theo phạm vi ở giai đoạn, không ghi riêng từng ván. Trước
đó ván chỉ có patch khi người ghi chọn tay (0/327 ván của AOG Mùa Đông 2026), nên ván không ghi patch được công bố theo
patch mới nhất của Wiki.

- **Phạm vi:** dòng phiên bản của giai đoạn có hiệu lực từ `releasedOn` tới trước dòng có ngày kế tiếp của cùng giai
  đoạn. Giai đoạn chỉ có một dòng không ghi ngày thì dòng đó áp cho cả giai đoạn. Dòng không ngày trong giai đoạn có
  nhiều dòng không tạo phạm vi.
- **Ngày của ván:** `startedAt` của ván, thiếu thì lịch `scheduledAt` của trận, đổi sang ngày theo
  `timezone` của kế hoạch giải. Giai đoạn của ván là `stage` của trận.
- **Nguồn patch của ván** (`source`):
  - `GAME`: ván tự ghi `seasonId` hoặc `patchVariantId`; đây là ngoại lệ (ví dụ trận đá bù) và luôn thắng.
  - `STAGE`: dòng phiên bản của giai đoạn phủ ngày của ván; ván lấy `patchId` và `seasonId` của dòng.
  - `NONE`: không dòng nào phủ, ví dụ giai đoạn chưa có dòng hoặc ván diễn ra trước dòng đầu tiên.
- **Không ghi vào ván:** patch theo phạm vi được suy ra khi đọc và khi công bố. Sửa một dòng là mọi ván trong phạm vi đổi
  theo; bản công bố của ván vẫn giữ ngữ cảnh đã đóng băng lúc công bố.
- **Catalog:** catalog của Wiki nhận patch theo mã bản phát hành của thị trường (`patchVariantId`) hoặc theo mã patch
  Wiki (`patchId`); mã patch được đổi sang bản phát hành của thị trường của ván.
- **Công bố ván:** ván `STAGE` được công bố trong mùa và patch của dòng; ván `GAME` như trước; ván `NONE` theo
  mùa hiện tại như trước.
- **API:** `GET /admin/tournaments/{id}/game-patches` (`tournament:read`, không nhận tham số) trả mỗi ván
  `{gameId, source, seasonId, patchId, patchVariantId, stageCode, playedOn, lineLabel, lineName, lineReleasedOn}`,
  theo ngày thi đấu.
- **Admin:** phần phiên bản của ván ghi rõ "Theo giai đoạn" với nhãn và tên dòng, và cho ghi đè patch riêng. Catalog
  khi ghi ván đọc theo patch đã suy ra. Bảng "Kiểm tra dữ liệu" báo các ván không thuộc phạm vi nào khi giải đã có
  dòng phiên bản.

### Danh sách mượn từ mốc sau cùng mùa (29/11/2026)

Người dùng báo ngày 29/11/2026: ghi ván ĐTDV Mùa Đông 2026 (patch 2026-08-26, mùa S3 2026) không thấy phù hiệu và
ngọc để chọn. Wiki chỉ có phù hiệu và ngọc của S3 2026 ở mốc quan sát `s3-2026-observed`, xếp sau patch cuối của
mùa, nên catalog của các patch trước nó không có hai danh sách này.

- **Quy tắc:** catalog của ván đọc từng danh sách (tướng, trang bị, ngọc, phù hiệu, phụ trợ) ở patch của ván như
  trước. Danh sách nào rỗng thì đọc ở các patch sau của cùng mùa, gần nhất trước, và lấy danh sách đầu tiên có mục.
  Không mượn sang mùa khác; mùa không có patch nào chứa danh sách đó thì danh sách vẫn rỗng.
- **Ghi nhận:** `resolvedContext.borrowed` liệt kê các danh sách đã mượn: `{kind, patchVariantId, patchCode,
patchTitle}`. Danh sách không mượn thì không có mục; trường vắng khi không mượn gì.
- **Kiểm tra khi công bố:** dùng cùng catalog nên mục chọn từ danh sách mượn hợp lệ; bản công bố giữ
  `resolvedContext` kèm `borrowed`.
- **Admin:** phần Phù hiệu và Ngọc ghi một dòng ngắn khi danh sách là danh sách mượn (tên mốc), hoặc khi Wiki chưa có
  danh sách đó cho patch và các mốc sau trong mùa.

### Bản cũ lấy thêm mục của các bản sau (12/12/2026)

Người dùng quyết định ngày 12/12/2026: trang bị, ngọc, phụ trợ và phù hiệu trên Wiki phần lớn được ghi sau khi chúng
có trong game, nên một mục chỉ có ở bản sau vẫn có thể đã có từ trước. Khi xuất bản các ván video năm 2026, Thương
khung kiếm và Xạ Nhật cung chỉ có từ mốc `s3-2026-observed` (ghi chú cập nhật 7/2023 của Wiki đã có hai món này), còn
phù hiệu và ngọc của S1, S2 2026 trống, nên 848 ván bị từ chối.

- **Quy tắc:** danh sách trang bị, ngọc, phù hiệu và phụ trợ của ván gồm các mục của patch của ván, cộng các mục mà
  patch đó chưa có nhưng các patch sau có, gần nhất trước, ở cùng mùa và các mùa sau cùng bộ luật. Mục patch của ván
  đã có thì giữ bản của patch đó; mục có ở nhiều patch sau thì lấy bản của patch gần nhất. Thay cho quy tắc mượn
  nguyên danh sách ở trên với bốn loại này.
- **Tướng:** giữ quy tắc cũ: danh sách rỗng thì mượn nguyên danh sách của patch sau gần nhất cùng mùa có tướng.
- **Ghi nhận:** `resolvedContext.borrowed` vẫn chỉ nêu loại mà patch của ván không có mục nào, với patch gần nhất đã
  cho mục. Mục lấy thêm vào một danh sách vốn có mục thì không được nêu.
- **Kiểm tra khi công bố:** dùng cùng catalog, nên mục lấy thêm từ bản sau là hợp lệ.
- **Admin:** dòng ghi chú bỏ chữ "cùng mùa": "Danh sách theo mốc X (patch Y chưa có … trên Wiki)", và "Wiki chưa có …
  cho patch Y hay mốc nào sau nó".

### Mỗi mục áp dụng từ patch nó ra, bỏ mốc `s3-2026-observed` (12/12/2026)

Người dùng yêu cầu ngày 12/12/2026: xem các patch chưa có trang bị, phù hiệu, ngọc, phụ trợ, mỗi mục áp dụng từ patch
nào, và bỏ `s3-2026-observed` vì nó chỉ là mốc ghi. Mốc này không có ngày ra, không có ghi chú cập nhật, xếp ngay sau
2026-08-26, nhưng giữ bản ghi đầu tiên của gần hết trang bị, phù hiệu, ngọc, phụ trợ và bộ chiêu của 26 tướng trước
2026-09-29. Vì vậy mọi patch trước đó không có phù hiệu và ngọc nào, trang bị chỉ có bản nền chưa rõ patch.

- **Wiki (V115):** mỗi trang bị, phù hiệu, ngọc, phụ trợ đã ghi ở mốc này áp dụng từ patch nó ra mắt theo ghi chú cập
  nhật; mục ghi chú không nói ngày ra thì áp dụng từ patch đầu tiên Wiki có (2021-01-19), vì đã có từ trước đó. Mục có
  ngày ra: Cầu chiêm tinh 2022-12-02; Xạ Nhật cung, Thương khung kiếm 2023-07-19; sáu trang bị Trợ thủ Thần tốc, Hồi
  huyết, Ma nhãn của hai dòng Đại địa và Liệt hỏa 2024-04-24; Ma pháp trường bào, Thệ ước Carano, Huyết ảnh đao, Chùy
  băng sương 2025-06-19; phù hiệu Luyện kim 2021-07-06; phụ trợ Suy nhược 2022-01-24. Bản nền chưa rõ patch của các
  trang bị, phụ trợ có ngày ra cũng chuyển về patch đó, để patch trước không còn mục này. Nội dung (chỉ số, nội tại)
  vẫn là bản ghi năm 2026 cho đến bản sửa sau; ghi chú cập nhật chưa đủ để dựng lại chỉ số từng patch.
- **Tướng:** bản ghi của tướng ở mốc này chuyển về 2026-08-26, patch đang áp dụng khi ghi. Đọc ngược kỹ năng không đổi,
  vì change set của 2026-08-26 vẫn tính là trước bản ghi.
- **Bỏ mốc:** sau khi chuyển, biến thể và patch `s3-2026-observed` bị xóa. Ván đã công bố còn tên mốc trong
  `resolvedContext.borrowed` của bản công bố; Stream không đọc trường này nên để nguyên.
- **Giải đấu:** thay cho quy tắc "Bản cũ lấy thêm mục của các bản sau" ở trên: danh sách trang bị, ngọc, phù hiệu và
  phụ trợ của ván là danh sách của patch của ván. Chỉ khi patch đó không có mục nào của một loại thì mượn nguyên danh
  sách của patch sau gần nhất cùng bộ luật có loại đó, ở mùa nào cũng được, và nêu trong `resolvedContext.borrowed`.
  Tướng giữ quy tắc cũ (cùng mùa).
- **Kiểm tra lại:** với dữ liệu ngày 12/12/2026, 132.518 mục đã ghi trong các ván chỉ có phụ trợ Dịch chuyển ở 33 ván
  (tháng 2–7/2026) đứng trước patch nó ra (2026-09-29); có lẽ là đọc nhầm từ video, cần xem lại các ván đó.

### Ván không gắn bản chọn được mục đã bị loại (21/12/2026) — ADR-065

Người dùng đồng ý ngày 21/12/2026: phù hiệu Cả lợi và hại (bị loại ở bản 06/07/2021) có trong video ASL Spring 2021,
nhưng ván năm 2021 không gắn được bản vì Wiki chỉ có mùa từ S3 2024. Ván không gắn bản đọc danh sách hôm nay, không còn
phù hiệu này, nên xuất bản bị từ chối (`unavailableInPatch`).

- **Quy tắc:** ván không gắn bản (không `seasonId`, không `patchVariantId`, không dòng phiên bản nào phủ) đọc danh
  sách trang bị, ngọc, phù hiệu, phụ trợ của hôm nay, rồi thêm các mục đã bị loại mà danh sách chưa có (`GET
/{kind}/removed` của Wiki). Ván có bản giữ đúng danh sách của bản ấy. Tướng không đổi.
- **Dữ liệu:** `Reference.removedInPatch` là mã bản đã loại mục; vắng với mục còn trong game. Bản chụp catalog của ván
  đã xuất bản giữ trường này.
- **Kiểm tra khi công bố:** dùng cùng catalog, nên mục đã bị loại hợp lệ cho ván không gắn bản.
- **Không dùng:** mục đã bị loại không vào nhận diện ảnh và gợi ý build.
- **Admin:** ô chọn ghi "Đã bị loại" dưới tên mục; di chuột vào thấy bản đã loại nó.

### Phù hiệu lộ qua biểu tượng (29/11/2026)

Người dùng yêu cầu ngày 29/11/2026: nhiều ván chỉ thấy phù hiệu chính, nhưng vài phù hiệu tự lộ trên màn hình. Ví
dụ Quả cầu băng sương (Thành Khởi Nguyên cấp I) chiếm một ô đồ từ 4:00 và chỉ dùng một lần. Phù hiệu đó là Chính hay
Phụ tùy nhánh chính của tuyển thủ.

- **Dữ liệu:** `Reference.activation` mang cách phù hiệu hoạt động theo Wiki (`PASSIVE`, `ACTIVE`, `TALENT_UPGRADE`,
  `UNKNOWN`); chỉ phù hiệu có trường này. Bản chụp catalog của ván giữ trường này. Không thêm trường nào cho ván.
- **Admin:** ở chế độ "chỉ ô chính", phần Phù hiệu có khối "Lộ qua biểu tượng" liệt kê phù hiệu `ACTIVE` và
  `TALENT_UPGRADE`. Bấm một ô thì ghi vào ô Chính nếu cùng nhánh với nhánh chính đã ghi, vào ô Phụ nếu khác nhánh.
  Phù hiệu cấp III luôn vào ô Chính. Chưa ghi nhánh chính thì ô hiện hai nút "Chính" và "Phụ". Bấm lại để bỏ.
- Phù hiệu ghi qua khối này vào đúng ô của nó trong năm ô; trạng thái là "Một phần" cho tới khi đủ năm ô.

### Bảng đấu, mẫu nhánh, đội hình ghi cả đội và lịch sử kế hoạch (24/11/2026)

Người dùng yêu cầu ngày 24/11/2026: Admin thao tác giải đấu nhanh hơn, thiếu thao tác thì bổ sung. Phần này ghi các
thay đổi ở service; phần giao diện xem "Thao tác nhanh trong không gian giải".

**Đội của giai đoạn.** Giai đoạn có thêm `teamIds`: các đội tham dự đá giai đoạn đó, ví dụ một bảng. Bỏ trống là mọi đội
tham dự. `teamIds` chỉ được nêu đội trong `entrants`, mỗi đội một lần. Lịch vòng tròn và bảng xếp hạng của giai đoạn chỉ
tính các đội này; giai đoạn đã lưu trước đây không có `teamIds` nên giữ nguyên.

**Mẫu nhánh.** Xem trước lịch (`POST /admin/competitions/preview`) nhận thêm `teams` (số hạt giống) và `thirdPlace`:

| Thể thức           | Cách dựng                                                                                                                                                                                            |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SINGLE_ELIMINATION | 2–64 hạt giống, mặc định là mọi đội của giai đoạn. Hạt giống 1 và 2 ở hai nửa khác nhau; số đội không tròn lũy thừa của 2 thì hạt giống cao vào thẳng vòng sau. `thirdPlace` thêm trận tranh hạng ba |
| DOUBLE_ELIMINATION | 6 hạt giống (mặc định): mẫu playoffs AOG với `opponent`. 4, 8, 16, 32 hạt giống: nhánh thắng/thua chuẩn, đội thua nhánh thắng rơi xuống nửa đối diện để không gặp lại ngay                           |

Số hạt giống không vượt quá số đội của giai đoạn.

**Đội hình ghi cả đội.** `POST /admin/roster-memberships/batch` nhận `{create, update, remove}`, tối đa 500 dòng, ghi tất
cả hoặc không ghi dòng nào. Thứ tự: bỏ, sửa, thêm. Thêm một tuyển thủ mà dòng của đội đó đang ở thùng rác thì dòng cũ
được khôi phục với nội dung mới, thay vì báo trùng.

**Lịch sử kế hoạch.** Mỗi lần lưu, tạo trận, công bố hay gỡ đều đã chụp một bản (`plan_revision`). Admin đọc danh
sách các bản và nội dung kế hoạch của một bản để nạp lại vào bản nháp đang sửa; không có thao tác ghi đè trực tiếp từ
lịch sử, nên khôi phục vẫn đi qua "Lưu bản nháp" và các kiểm tra của nó.

### Tên trận theo mã (18/11/2026)

Người dùng chọn cách này ngày 18/11/2026 để tên trận do lịch tự động sinh ra hiển thị đúng ngôn ngữ người đọc. Trận
trong kế hoạch và loạt trận có thêm `title` {kind, leg, round, number}: mã cho biết trận là gì trong giai đoạn, kèm các
số cần thiết. Ứng dụng đọc (Admin, Stream) viết tên từ `title` bằng ngôn ngữ người đọc, không đọc chữ để quyết định
hiển thị. `label` của trận và `name` của loạt trận là tên biên tập viên tự đặt, không bắt buộc; khi có thì hiển thị thay
cho `title`. Đổi tên không bỏ `title`, xóa tên thì trận lại hiển thị theo `title`.

| kind            | Số                                 | Tiếng Việt             | Tiếng Anh                 |
| --------------- | ---------------------------------- | ---------------------- | ------------------------- |
| ROUND_ROBIN     | `leg`, `round`                     | Lượt 1 · Vòng 2        | Leg 1 · Round 2           |
| ROUND_OF        | `round` (số đội còn lại), `number` | Vòng 16 đội · 3        | Round of 16 · 3           |
| QUARTERFINAL    | `number`                           | Tứ kết 2               | Quarterfinal 2            |
| SEMIFINAL       | `number`                           | Bán kết 1              | Semifinal 1               |
| THIRD_PLACE     | —                                  | Tranh hạng ba          | Third place match         |
| FINAL           | —                                  | Chung kết              | Final                     |
| UPPER_ROUND     | `round`, `number`                  | Vòng 1 nhánh thắng · 4 | Upper bracket round 1 · 4 |
| UPPER_SEMIFINAL | `number`                           | Bán kết nhánh thắng 1  | Upper bracket semifinal 1 |
| UPPER_FINAL     | —                                  | Chung kết nhánh thắng  | Upper bracket final       |
| LOWER_ROUND     | `round`, `number`                  | Vòng 1 nhánh thua · 2  | Lower bracket round 1 · 2 |
| LOWER_SEMIFINAL | —                                  | Bán kết nhánh thua     | Lower bracket semifinal   |
| LOWER_FINAL     | —                                  | Chung kết nhánh thua   | Lower bracket final       |
| GRAND_FINAL     | —                                  | Chung kết tổng         | Grand final               |
| EXTRA           | —                                  | Trận bổ sung           | Additional match          |

- Lịch tạo tự động (vòng tròn, các mẫu nhánh) chỉ có `title`, không có `label`. Trận Admin thêm thủ công có `title`
  EXTRA.
- `title` phải có `kind`; `leg`, `round`, `number` nếu có thì từ 1 đến 99. Sai trả 400 `TOURNAMENT_INVALID_CONTENT`, ở
  kế hoạch lẫn ở loạt trận.
- Lưu kế hoạch đồng bộ `label` sang `name` và `title` sang `title` của loạt trận đã liên kết; materialize tạo loạt trận
  có cả hai.
- Suất TBD không còn bắt buộc nhãn. Suất chưa có nhãn được ứng dụng viết là "Chưa xác định" / "TBD"; Admin không ghi
  sẵn "Đội A", "Đội B" nữa.
- Snapshot công bố, lịch sử kế hoạch và snapshot ván đã chụp trước đây không có `title`; ứng dụng hiển thị tên đã lưu
  trong đó cho tới lần công bố sau.

## Page và quyền đại diện

### Tham chiếu hồ sơ (03/11/2026)

Loại `CIRCUIT` mô tả hệ thống giải xuyên nhiều mùa, ví dụ Đấu Trường Danh Vọng; không tạo danh tính đội hay
tuyển thủ. Hồ sơ có giới thiệu, ảnh, liên kết, lịch sử, nguồn và tab các mùa giải; không có đội hình hoặc thành tích
thi đấu. Đây là trang thông tin biên tập, không phải danh tính cộng đồng. Quyền biên tập/công bố thuộc admin;
không nhận đại diện, bàn giao, thành viên quản lý, lớp trình bày của đại diện hoặc bài viết. Từ 29/11/2026 hệ thống
giải nhận theo dõi như page khác (chủ dự án đồng ý): nút Theo dõi ở đầu trang, số người theo dõi, có trong danh sách
đang theo dõi của tài khoản và trang thành viên. Public có Tổng quan, Các mùa giải và Lịch sử; vẫn xem nguồn và gửi
đề xuất chỉnh sửa. Danh bạ vẫn tìm được hệ thống giải; gợi ý theo dõi, danh sách quản lý và bảng tin loại CIRCUIT.
API chặn các thao tác cộng đồng khác bằng 403 PAGE_ACTION_FORBIDDEN, kể cả gọi trực tiếp.
Dữ liệu cộng đồng cũ được giữ, không tự xóa; không áp dụng lớp trình bày cũ lên nội dung hệ thống giải.
Thuật ngữ giải thích (BO5, nhánh thắng/thua…) thuộc kho thuật ngữ, không tự tạo hồ sơ cộng đồng.

Kênh thông tin của CIRCUIT là tùy chọn, nằm trong Thông tin chung; header không hiển thị icon mạng xã hội
chưa có liên kết. Website, kênh phát sóng và mạng xã hội riêng lưu trong `links`; nguồn đối chiếu vẫn ở
`sources`. `channelOrganizationId` tùy chọn tham chiếu một ORGANIZATION cung cấp kênh chung, không sao chép
URL hoặc cấp quyền đại diện. Chỉ CIRCUIT nhận trường này; backend kiểm tra tổ chức tồn tại khi lưu và đã
công bố khi công bố hệ thống giải. Tham chiếu trong nháp/công bố chặn xóa nháp tổ chức. Public đọc tổ chức
qua API công khai và dẫn tới trang tổ chức; nếu tổ chức được thu hồi thì hiển thị trạng thái chưa công bố.
Thay đổi lựa chọn trong nháp không đổi tham chiếu công khai cho đến lần công bố tiếp theo.

Câu trả lời công khai của giải đọc lại `shortName` và `introduction` (đoạn đầu của giới thiệu) từ hồ sơ hệ thống giải đang
công bố, nên sửa hồ sơ không cần công bố lại từng mùa. Các trường còn lại của `circuit` giữ như lúc công bố giải.

Kế hoạch mùa giải thêm `circuitPageId` tùy chọn, chỉ nhận hồ sơ CIRCUIT. Backend lấy tên từ hồ sơ thay vì tin
chuỗi `circuit` gửi lên; snapshot thêm `circuit {id,code,name,logoUrl,published}`. Bản nháp dùng hồ sơ nháp,
công bố dùng hồ sơ đã công bố và chặn nếu hồ sơ còn nháp. Tên chữ cũ vẫn đọc được khi chưa có tham chiếu.
Tham chiếu đã lưu trong kế hoạch hoặc revision chặn xóa hồ sơ; thay đổi hồ sơ không viết lại snapshot cũ.

GET `/admin/competitions` và `/competitions` nhận bộ lọc `circuitPageId`, lần lượt lọc bản nháp và snapshot
công bố. Admin tìm/chọn hoặc tạo nhanh hồ sơ trong popup; bấm tên có tham chiếu mở giới thiệu nhanh rồi mới
chọn mở trang đầy đủ. Tạo nhanh chỉ lưu hồ sơ nháp; chọn vào giải vẫn cần lưu bản nháp giải.

Nguồn ảnh của Wiki có thể lưu `ownerPageId` và `relatedPageId` để nối hồ sơ chủ sở hữu và nội dung ảnh nhắc
tới. Đây là UUID tham chiếu mềm giữa hai dịch vụ, không truy cập chéo database, không cấp quyền đại diện và
không xác minh bản quyền. Khách chỉ đọc được hồ sơ đã công bố; tham chiếu hỏng hoặc chưa công bố vẫn giữ
tên ghi công và URL nguồn ảnh độc lập. Chi tiết lưu nguồn ảnh theo đặc tả 02/03 và ADR-017.

Nhân sự thi đấu (02/11/2026): bổ sung loại PERSON cho huấn luyện viên và ê-kíp broadcast. PERSON không
tạo danh tính tuyển thủ giả và không nhận entityId. PLAYER giữ hợp đồng danh tính thi đấu hiện có.
`PageContent.personRoles` là danh sách vai trò nghề nghiệp: COACH, TEAM_ANALYST, HOST, INTERVIEWER,
CASTER, GUEST_ANALYST; độc lập vai trò quản lý trang OWNER/EDITOR/MODERATOR. PERSON cần ít nhất một vai trò;
PLAYER có thể thêm các vai trò này trên cùng hồ sơ; TEAM/ORGANIZATION không nhận vai trò nhân sự. Dữ liệu
cũ thiếu danh sách được đọc thành rỗng. Một người kiêm nhiều vai trò dùng chung page, lịch sử và quyền đại diện.
Danh sách admin/public nhận `personRole`: một mã vai trò hoặc nhóm COACHING (COACH, TEAM_ANALYST),
BROADCAST (HOST, INTERVIEWER, CASTER, GUEST_ANALYST). Bộ lọc public chỉ đọc vai trò đã công bố.
Admin có tab Tuyển thủ, Ban huấn luyện và Broadcast; vai trò được chọn từ danh sách trong form tạo/sửa.
Nhà sáng tạo nội dung (26/11/2026): vai trò CREATOR cho người được biết đến qua kênh riêng (video, livestream về
Liên Quân) chứ không qua đội hay ê-kíp một giải. CREATOR không thuộc nhóm COACHING hay BROADCAST; admin có tab
Nhà sáng tạo riêng, lọc bằng chính mã CREATOR. Kênh là link YouTube của hồ sơ; khung xem kênh trong Stream chỉ
mở cho hồ sơ đã công bố. Tuyển thủ hay bình luận viên có kênh lớn có thể thêm CREATOR trên cùng hồ sơ.
PERSON có thông tin, hoạt động/sự nghiệp, nguồn và quyền đại diện; không mặc định hiện thành tích hay trận đấu.
Thông tin từ đội hình của một giải được ghi rõ tên giải, trạng thái chính thức/dự bị/đã rời đội và nguồn;
không suy diễn ngày gia nhập/rời đội từ ngày diễn ra giải. Nhân sự broadcast được ghi sự kiện trong lịch sử
hoạt động, không tự liên kết vào một mùa giải chưa được tạo trong ứng dụng. Từ 19/11/2026, giải đã có trong ứng dụng
ghi ê-kíp phát sóng và ban huấn luyện bằng liên kết tới hồ sơ (xem "Liên kết giữa các bản ghi thi đấu").

Page ORGANIZATION, TEAM, PLAYER, PERSON độc lập tài khoản và không giữ mật khẩu. Tài khoản dùng issuer + subject
của JWT. Page chưa có đại diện vẫn có thông tin biên tập, nguồn, lịch sử và người theo dõi.

PageContent: tên, tên ngắn, quốc gia, giới thiệu, avatar, cover, links, sources, history, achievements,
roster. Mỗi link có thể đánh dấu `official` (kênh do chính tổ chức/đội/tuyển thủ vận hành); nội dung cũ
không có trường này được coi là không chính thức. History/roster có ngày bắt đầu/kết thúc, vai trò, nguồn và UUID page liên quan; achievement có
UUID mùa giải. Bản nháp riêng bản xuất bản; công bố cần ít nhất một nguồn. Đại diện có lớp trình bày
riêng (giới thiệu, ảnh, liên kết), không được sửa thành tích, lịch sử, đội hình hay kết quả biên tập.

Thứ hạng của thành tích (18/11/2026): `placement` là chữ hiển thị đúng như biên tập viên viết ("Vô địch", "Champion",
"MVP"). Thứ hạng lưu riêng bằng số, cùng cách ghi hạng với `placements` của giải: `place` là hạng chung cuộc (1 là vô
địch, 2 là á quân), `placeTo` là hạng cuối của một hạng đồng hạng ("5-8" là `place` 5, `placeTo` 8); `award: true` đánh
dấu giải thưởng cá nhân (MVP, tuyển thủ xuất sắc), không có hạng. `place` từ 1 đến 999; `placeTo` chỉ có khi có `place`,
lớn hơn `place` và tối đa 999; giải thưởng cá nhân không có `place`. Sai trả 422 PAGE_INVALID_CONTENT.

Stream chọn dấu của mỗi giải (cúp cho vô địch, số hạng, dấu giải thưởng) theo hạng tốt nhất đã lưu. Thành tích cũ chưa có
thứ hạng được đọc từ chữ bằng một hàm dùng chung của `@aov/community-contracts`, hiểu cả tiếng Việt và tiếng Anh ("Vô
địch", "Champion", "1st", "Á quân", "Runner-up", "Hạng 3", "3rd", "Hạng 5-8", "5th–8th", "Top 8" là hạng 5–8); chữ
không đọc được coi là giải thưởng như trước. Admin chọn thứ hạng trong form thành tích. Người đại diện không sửa thành
tích nên Stream không có ô nhập.

Nội dung giao diện phân theo loại hồ sơ: ORGANIZATION có giới thiệu, lịch sử hoạt động và giải đấu tổ chức;
TEAM có đội hình/ban huấn luyện, lịch sử và thành tích; PLAYER có sự nghiệp và thành tích. Tổ chức không
hiển thị hoặc cho nhập đội hình/thành tích thi đấu; dữ liệu cũ vẫn giữ nguyên khi lưu các mục khác.
Người quản lý trang thuộc quyền đại diện, độc lập với đội hình thi đấu. Bài viết, theo dõi, nguồn thông tin
và quyền đại diện vẫn dùng chung. Giải đấu tổ chức được lấy từ liên kết organizerPageId: admin dùng liên kết
trong bản nháp và thấy cả mùa giải chưa công bố; public chỉ dùng liên kết trong snapshot đã công bố.

Claim có bằng chứng riêng tư, người có tournament:read + tournament:publish duyệt; không tự duyệt.
Một OWNER/page. Owner mời EDITOR/MODERATOR bằng mã một lần, hạn 7 ngày; DB chỉ lưu SHA-256.
Chuyển owner cho thành viên đã thêm, owner cũ thành editor. Quản trị viên thu hồi owner thì thu hồi
cả người được ủy quyền và thư mời. Page/lịch sử/người theo dõi vẫn được giữ lại.

Bàn giao page (02/11/2026): page do AthaHub quản lý qua admin cho đến khi tổ chức, đội hoặc tuyển thủ liên
hệ; không tạo hay chia sẻ tài khoản, mật khẩu cho page. Sau khi xác minh qua kênh chính thức của họ, người có
tournament:read + tournament:publish tạo mã bàn giao OWNER dùng một lần, hạn 7 ngày, cho page đã công bố và
chưa có owner. Mã chỉ hiển thị một lần (DB lưu SHA-256); tạo mã mới hoặc hủy mã thì mã cũ hết hiệu lực. Người
nhận đăng nhập bằng tài khoản của chính họ và nhận mã qua /me/invitations/accept để thành OWNER. Khi page đã
có owner, mã bàn giao không dùng được nữa.

OWNER/EDITOR được viết thay page và sửa trình bày. OWNER/MODERATOR ẩn/khôi phục bài, ẩn bình luận.
Bài trên page luôn là bài của page. Người thường theo dõi, bình luận, báo cáo, và đăng bài của chính mình (mục "Bài của
thành viên"). Không đổi danh tính tác giả khi sửa bài. Người có quyền viết page sửa bài page. Bài đã kiểm duyệt không
được tự xuất bản lại. Thông báo nội bộ cho bài page mới,
bình luận, xử lý yêu cầu và thay đổi quyền; không gửi email. Quyền page không cấp quyền quản trị giải.

Nội dung thông báo (18/11/2026): backend không lưu câu chữ của thông báo. Mỗi thông báo lưu `kind` và `parameters`;
ứng dụng của người đọc viết câu bằng ngôn ngữ người đọc chọn (Stream có tiếng Việt và tiếng Anh) và không đọc câu chữ để
quyết định hiển thị.

| kind                                     | Khi nào                                                       | parameters          |
| ---------------------------------------- | ------------------------------------------------------------- | ------------------- |
| PAGE_POST_PUBLISHED                      | Page đang theo dõi đăng bài với tư cách page                  | `pageName`          |
| PAGE_LIVE_STARTED                        | Page đang theo dõi bắt đầu phát trực tiếp                     | `pageName`, `title` |
| POST_COMMENTED                           | Người khác bình luận bài của mình                             | —                   |
| REPORT_RESOLVED                          | Báo cáo của mình đã được xử lý                                | —                   |
| PAGE_CLAIM_APPROVED, PAGE_CLAIM_REJECTED | Yêu cầu quản lý trang được chấp thuận / không được chấp thuận | —                   |
| CHANNEL_SUGGESTION_APPROVED, CHANNEL_SUGGESTION_REJECTED | Kênh YouTube đã góp ý hoặc đề cử được nhận / không được nhận (ADR-109); đề cử bị từ chối không có page | pageName |
| PAGE_OWNERSHIP_RECEIVED                  | Nhận quyền OWNER bằng mã bàn giao hoặc được chuyển owner      | —                   |
| PAGE_MEMBERSHIP_REVOKED                  | Bị thu hồi quyền quản lý trang                                | —                   |

`pageName` là tên công bố của page lúc gửi, không đổi khi page đổi tên sau đó; `title` là tiêu đề buổi phát. Mỗi loại
có đúng các tham số trong bảng. Thông báo gửi trước V018 không có `kind` và giữ câu đã lưu trong `message`; ứng dụng
hiển thị câu đó như trước. Loại mà ứng dụng chưa biết thì hiển thị `message` nếu có, nếu không thì một câu chung.

Thích bài viết (02/11/2026): tài khoản đã đăng nhập thích/bỏ thích bài đã đăng của page công khai, mỗi
tài khoản tối đa một lượt mỗi bài; gửi lại cùng trạng thái không đổi gì. Bài trả số lượt thích; `liked`
chỉ đúng với người xem đã đăng nhập (danh sách công khai luôn false). Danh sách người thích không công
khai và lượt thích không tạo thông báo. Bài bị ẩn giữ nguyên lượt thích nhưng không nhận lượt mới.

Lượt xem bài viết và mục Đã xem (27/12/2026, ADR-093): bài đã đăng thêm một lượt xem khi người đọc mở nó (trang riêng,
"Xem thêm", ảnh lớn, bình luận, phát video của bài) hoặc khi ít nhất nửa bài đứng trên màn hình 5 giây liền. Mỗi người một
lượt cho mỗi bài trong 24 giờ, khách cũng tính, người viết thì không. Số lượt đứng sau giờ đăng, bài chưa có lượt nào thì
không ghi. Cùng lúc đó bài vào Tài khoản → Đã xem của người đã đăng nhập, cạnh các video họ đã xem: mới xem trước, chia Hôm
nay, Hôm qua, Trước đó, lọc theo Bài viết hoặc Video, bỏ từng dòng hoặc xóa hết sau một câu hỏi lại. Chỉ chủ tài khoản thấy
mục này. Video mở lại thì xem tiếp từ chỗ đã dừng, kể cả trên máy khác.

Bảng tin cộng đồng (02/11/2026): khách chưa đăng nhập vẫn đọc được bảng tin chung gồm bài đã đăng của mọi
page công khai, bài và bình luận của từng page. Thứ tự bài và phần video của bảng tin: mục "Bảng tin một dòng" bên dưới. Mỗi mục bảng tin kèm thẻ page (mã, loại, tên,
avatar theo bản trình bày, có đại diện hay không). Mọi bài trả kèm số bình luận đang hiển thị. Chỉ tài khoản đã
đăng nhập mới có bảng tin cá nhân (cùng nội dung nhưng `liked`/`own` đúng với người xem, lọc được theo các page
đang theo dõi), danh sách page đang theo dõi, gợi ý page để theo dõi và số thông báo chưa đọc. Gợi ý chỉ gồm page
công khai mà tài khoản chưa theo dõi và không quản lý, nhiều người theo dõi trước. Bảng tin không gồm bản nháp
(bản nháp cá nhân vẫn chỉ ở /me/pages/{id}/feed), bài bị ẩn hay page đã thu hồi. Đánh dấu tất cả thông báo đã đọc
chỉ ảnh hưởng hộp thông báo của chính tài khoản.

Bài viết nhiều dạng (03/11/2026): bài có `kind` TEXT (mặc định), NEWS (bắt buộc tiêu đề tối đa 200 ký tự)
hoặc VIDEO (bắt buộc `videoUrl` http/https; nội dung được để trống). TEXT và NEWS bắt buộc nội dung. Mỗi bài
có tối đa 4 ảnh (`imageUrls`, URL http/https). Ảnh trong kho được giữ như ảnh của page: không gắn được ảnh đã
thu hồi, và ảnh đang được bài viết (kể cả bài bị ẩn hoặc bản nháp) dùng thì không thu hồi được. Bài cũ được coi
là TEXT. Bảng tin công khai, bảng tin cá nhân và danh sách bài của page lọc được theo `kind`; bảng tin công khai
tìm được theo `q` trong tiêu đề và nội dung, theo cách của mục "Tìm kiếm công khai của Stream".

Ghim bài (03/11/2026): OWNER/EDITOR của page hoặc người có tournament:write ghim một bài đã đăng với tư cách
page. Mỗi page ghim tối đa một bài; ghim bài mới thì bài cũ bỏ ghim. Bài ghim đứng đầu danh sách bài của page,
không ảnh hưởng thứ tự bảng tin chung. Bài bị ẩn hoặc đưa về nháp thì tự bỏ ghim.

Trạng thái trực tiếp (03/11/2026): OWNER/EDITOR hoặc người có tournament:write bật trực tiếp cho page đã công
bố với {url,title}; url http/https, title tối đa 200 ký tự. Hồ sơ công khai trả `live` {url,title,startedAt}
khi đang phát; trạng thái tự hết sau 12 giờ nếu không tắt. Bật khi page đang không phát thì gửi thông báo nội
bộ cho người theo dõi; đổi link hay tiêu đề khi đang phát thì không gửi lại. GET /live liệt kê page công khai
đang phát, mới bắt đầu trước. Trạng thái này do người bật chịu trách nhiệm; buổi phát trên YouTube của các kênh thì máy
chủ tự đọc (GET /feed/live, ADR-089) và Bảng tin gộp cả hai.

Xóa hồ sơ nháp (02/11/2026): chỉ hồ sơ chưa từng công bố, chưa có người đại diện, yêu cầu nhận, thư mời,
bài viết, người theo dõi, báo cáo hay thông báo, và không được kế hoạch giải nào tham chiếu. Xóa cả lịch sử
thao tác của hồ sơ và giải phóng đường dẫn; ứng dụng ghi log người xóa. Các trường hợp khác trả 409
PAGE_CONFLICT; hồ sơ đã công bố chỉ được thu hồi. Danh tính đội/tuyển thủ tạo kèm page không bị xóa theo.

Bằng chứng claim, actor, token mời, audit không có trong API công khai. Ảnh còn được page hoặc lịch
sử giải tham chiếu bị chặn retire. Danh tính còn gắn page/kế hoạch/snapshot bị chặn xóa theo cơ chế hiện có, trừ
page nháp và kế hoạch của giải ở thùng rác nêu ngay dưới đây.

Đưa danh tính vào thùng rác (19/11/2026): page TEAM/PLAYER là một phần của danh tính nó đại diện khi page chưa từng
công bố, không có người đại diện, yêu cầu nhận, thư mời, bài viết, người theo dõi, báo cáo hay thông báo, và không nằm
trong đội hình của page TEAM nào mà đội đó còn ngoài thùng rác. Page như vậy không chặn việc xóa đội/tuyển thủ:
`deletion-impact` không tính nó vào usage `COMPETITION_PAGE`. Khi danh tính vào thùng rác, page đi theo: danh sách và ô
chọn hồ sơ trong Admin (`GET /admin/pages` ở mọi cách sắp xếp, kể cả khi lọc theo `entityIds`) và danh sách đội của một
thành viên (`/pages/{id}/teams`) không hiện nó; chi tiết `GET /admin/pages/{id}` vẫn đọc được; công bố bị từ chối cho
tới khi khôi phục danh tính. Khôi phục danh tính thì page hiện lại mà không cần ghi gì thêm. Page đã từng công bố hoặc
còn một trong các hoạt động trên vẫn giữ danh tính ngoài thùng rác như trước. Đội ở thùng rác không còn giữ thành viên
trong đội hình page của nó; còn việc xóa hẳn một page cá nhân vẫn bị chặn khi bất kỳ đội hình nào nêu tên nó, kể cả
đội hình của đội ở thùng rác, vì đội đó còn khôi phục được.

Kế hoạch và lịch sử kế hoạch của giải ở thùng rác cũng không còn giữ đội, tuyển thủ hay bản ghi nào khác của sổ đăng
ký ngoài thùng rác (ADR-015, bổ sung 2026-11-19). Chúng vẫn chặn xóa hẳn page tổ chức, chuỗi giải hay page khác mà
chúng nêu tên. Khôi phục giải không kiểm tra các đội trong kế hoạch: khôi phục đội trước rồi mới tới giải.

## Liên kết thành viên đội tuyển

Liên kết thành viên đội (03/11/2026): chọn hồ sơ PLAYER/PERSON có sẵn hoặc tạo nhanh rồi thêm vào bản nháp
đội. TEAM lưu tên từ hồ sơ liên kết khi tạo/lưu; tên cũ trong snapshot công bố không bị viết lại khi cá nhân
đổi tên. Dòng nhập tay trước đây chưa có pageId vẫn được giữ để bổ sung liên kết. Không nhận liên kết tới
tổ chức, đội khác hay UUID không tồn tại. Hồ sơ còn được đội hình nháp/công bố tham chiếu không thể xóa.
GET /admin/pages/{id}/teams trả các liên kết từ đội hình nháp; GET /pages/{id}/teams chỉ trả từ đội đã
công bố và yêu cầu cá nhân đã công bố. Mỗi mục gồm teamPageId, teamCode, teamName, teamAvatarUrl và member.
Thông tin đội hiển thị hai chiều từ cùng bản ghi roster, không sao chép/ghi đè các mốc lịch sử cá nhân.
Mốc có nguồn từ giải trước đây vẫn được giữ riêng, không suy diễn rằng thay đổi đội hiện tại sửa lại lịch sử.

Ở admin, danh sách thành viên hiển thị ảnh, tên, vị trí và trạng thái; icon mở hồ sơ, sửa và gỡ có nhãn
trợ năng. Thêm thành viên mở bảng chọn tuyển thủ hoặc ban huấn luyện, có tìm kiếm, kéo để tải thêm và tạo
hồ sơ nhanh. Tên/ảnh lấy từ hồ sơ đã chọn; vị trí, trạng thái, thời gian và nguồn thuộc lần tham gia đội.
Áp dụng chỉ cập nhật bản chỉnh sửa tại chỗ, Lưu nháp mới ghi đội hình. Hồ sơ tạo nhanh được lưu độc lập.
Vai trò kiêm nhiệm của tuyển thủ là tùy chọn; vị trí thi đấu chỉ chọn trong đội. Các mục lịch sử,
thành tích và nguồn thu gọn thành dòng tóm tắt, mở ô nhập qua icon sửa.

### Vị trí và trạng thái theo mã (18/11/2026)

Người dùng chọn cách này ngày 18/11/2026. Mỗi thành viên đội hình có thêm hai mã, không bắt buộc:

- `lane`: vị trí thi đấu, cùng mã với đội hình của giải (TOP, JUNGLE, MID, DRAGON, SUPPORT).
- `standing`: ACTIVE (đội hình chính), SUBSTITUTE (dự bị), STAFF (ban huấn luyện), LEFT (đã rời đội).

`role` và `status` vẫn là chữ hiển thị đúng như đã ghi ("Đi rừng · Đội trưởng", "Dự bị · AOG Winter 2026"); ứng dụng
đọc mã để nhóm thành viên, chọn icon vị trí và đánh dấu người ngồi ngoài, rồi viết tên nhóm và vị trí bằng ngôn ngữ người
đọc. Thành viên STAFF không có `lane`; sai trả 422 `PAGE_INVALID_CONTENT`, mã không có trong danh sách trả 400.

Admin chọn vị trí trong đội từ danh sách: chọn một vị trí thi đấu ghi `lane` cùng chữ của vị trí đó; chọn huấn luyện
viên hoặc phân tích đội tuyển ghi `standing` STAFF và bỏ `lane`; chữ tùy chỉnh đi kèm ô chọn vị trí thi đấu riêng.
Trạng thái chọn theo mã, kèm ô ghi chú tự do cho `status`. Stream nhóm đội hình theo `standing` (chính thức, dự bị,
ban huấn luyện, đã rời đội; dòng chưa có mã ở nhóm "Thành viên"), hiện icon và tên vị trí theo `lane`.

Đội trưởng (18/11/2026): thành viên có thêm `captain` (true/false, thiếu là false). Admin bật tắt bằng ô "Đội trưởng"
trong bảng thành viên và vẽ vương miện theo `captain`; Stream ghi "Đội trưởng"/"Captain" theo ngôn ngữ người đọc cạnh
tên. Không ứng dụng nào tìm chữ trong `role` để biết ai là đội trưởng nữa; chữ cũ trong `role` vẫn giữ nguyên. Với
thành viên có `lane`, Stream hiện tên vị trí theo mã và dấu đội trưởng, không hiện phần ghi chú sau vị trí trong `role`
(chữ đầy đủ vẫn xem được khi rê chuột).

### Đội trưởng của đội ở giải (26/11/2026)

Người dùng hỏi ngày 26/11/2026 vì Liquipedia ghi "Captain" trong đội hình từng đội của giải. Trước đó chỉ đội hình trên
trang đội có đội trưởng; dòng đội hình của giải không có, và bước nhập gói JSON bỏ dấu đội trưởng của gói đi.

- Dòng đội hình của giải (`roster_membership`) có thêm `captain`: chỉ lưu `true`, thiếu là không phải đội trưởng. Gửi
  `false` hay `null` đều lưu thành thiếu. Một đội có một đội trưởng ở mỗi giải: Admin giữ điều này khi sửa, backend không
  chặn hai dòng cùng có dấu.
- Admin: bảng đội hình của đội có nút vương miện ở mỗi dòng. Bấm một người thì người đó là đội trưởng và người cũ thôi;
  bấm lại chính người đó thì đội không còn đội trưởng. Khối đội ở tab "Đội" vẽ vương miện nhỏ cạnh tên.
- "Chép đội hình từ giải khác" mang dấu đội trưởng theo, trừ khi đội ở giải này đã có đội trưởng.
- Gói JSON: dấu `captain` (true/false) đứng cạnh dòng `rosters`, như gói lấy từ Liquipedia, hoặc trong `content`. Dòng
  không có dấu giữ đội trưởng đang lưu; giá trị khác true/false bị từ chối.
- Stream: tab Đội của trang giải và đội hình vẽ trên trang đội có chữ "C" nhỏ sau tên đội trưởng, tooltip "Đội trưởng"/
  "Captain". Đội hình trên trang đội (TEAM page) dùng cùng dấu này.
- Snapshot công bố chép dòng đội hình như mọi trường khác, nên dấu mới hiện trên Stream sau khi công bố lại giải.

Dữ liệu cũ (migration V028): Liquipedia ghi đội trưởng bằng `role=…, captain` trong `{{Person}}` của
`{{TeamParticipants}}`. Ngày 26/11/2026 chỉ 11 trang giải có dấu này (đều năm 2026: AOG, APL, AIC, RPL, Queens of Glory,
Tứ Phương Đại Chiến), tổng 97 người; trang cũ hơn dùng `{{TeamCard}}` không có ô đội trưởng. V028 tìm giải theo
`sourceUrl` trỏ tới trang đó (đã giải mã, `_` là dấu cách) và gắn dấu cho dòng đội hình duy nhất của giải có tuyển thủ
mang tên đó, tên trang Liquipedia của người đó, mã hoặc tên khác (so như kiểm tra trùng tên). Tên hai dòng cùng mang thì
bỏ qua. Lần nhập trước đã ghi đội trưởng của AOG 2026 Mùa Đông thành câu "Đội trưởng." trong `note`; câu đó thành dấu và
rời khỏi ghi chú. Snapshot công bố đổi theo dòng của nó, `version` của dòng tăng một; lịch sử kế hoạch giữ nguyên.

## Dữ liệu giải lịch sử (06/11/2026)

Giải đã kết thúc được nhập từ nguồn ngoài (Liquipedia, kho phân tích YouTube) nên mô hình nhận thêm những gì
chúng ghi nhận, không suy diễn số liệu:

- Hạng giải thêm `D`; loại giải thêm `SHOWMATCH` và `OTHER`, từ 24/12/2026 thêm `SOLO` (solo 1v1). Hạng S, A, B, C, D theo tiêu
  chí của trang (ADR-076), không chép tier của Liquipedia: hạng của nguồn chỉ là giá trị lúc nhập, V057 đã xếp lại. Từ khi giải bắt đầu, hạng tự tính theo
  điểm (xem "Hạng giải tự tính").
- Giải có `placements` (hạng dạng chữ vì có thể đồng hạng "5-8", đội, tiền thưởng USD và nội tệ, trận cuối),
  `awards` (giải cá nhân, người nhận, đội), `links` (nhãn, URL) và `localCurrency`. Tên trong các dòng này vẫn đọc
  được khi chưa có bản ghi liên kết. Từ 19/11/2026, `teamId`/`playerId` của các dòng này không còn là tham chiếu mềm:
  backend kiểm tra khi lưu và chặn xóa bản ghi được nhắc (xem "Liên kết giữa các bản ghi thi đấu").
- Trận nhận BO2, BO4 là thể thức đấu đủ số ván: tổng hai vế bằng BO, được hòa. BO lẻ giữ quy tắc cũ. Trận hòa không có
  đội thắng hay thua: suất chờ kết quả của nó vẫn trống, bảng xếp hạng tính là đã đá mà không tính thắng hay thua cho đội
  nào, và đối đầu tính là một lượt đã đá (25/11/2026; trước đó suất chờ và đối đầu coi đội đứng sau là đội thắng, còn bảng
  xếp hạng tính cả hai đội thua). Kế hoạch chưa có điểm hòa, nên hai đội nhận điểm thua của giai đoạn cho tới khi có luật
  riêng.
- Trận có `repeatPicksAllowed` khi được đấu không có luật cấm chọn lại tướng; chỉ khi đó backend và Admin mới
  bỏ qua luật này. Mặc định vẫn áp dụng luật.
- Tuyển thủ thêm `birthDate`, `lane` (vị trí thường đánh; vị trí trong từng giải vẫn ở đội hình),
  `careerStatus`, `signatureHeroes`.
- Link video: `sourceUrl` của trận là video cả trận hoặc cả buổi nếu có, nếu không là trang nguồn; `sourceUrl` của
  ván là video ván. Nguồn của kết quả nằm ở `result.sourceUrl`. Video chính là bản phát của kênh chính thức; bản phát
  lại của kênh khác nằm ở `otherVideos` (xem "Video chính và video khác của trận", 01/12/2026).

### Ngôn ngữ danh mục của ván (12/11/2026)

Ván ghi `region` và `locale` để đọc danh mục tướng, phụ trợ, trang bị, phù hiệu và ngọc từ Wiki. `locale` chỉ nhận
ngôn ngữ mà danh mục hỗ trợ, hiện là `vi-VN` và `en-US`. Giá trị khác bị từ chối cả khi lưu nháp lẫn khi công bố,
báo trong `missingFields` là `locale.unsupported`. Bản nháp vẫn được để trống `locale`; công bố thì bắt buộc như cũ.
Danh sách ngôn ngữ chỉ khai báo một nơi, dùng chung cho quy tắc của ván và cho lời gọi danh mục.

Lần nhập 06/11/2026 đã ghi `vi` cho mọi ván. Danh mục từ chối giá trị này nên trang trận không tải được ảnh tướng
và ván không thể công bố. Migration V015 đổi các giá trị `vi` đó thành `vi-VN` trong bản nháp, bản công bố và lịch
sử công bố của ván, không đụng tới trường nào khác.

## Danh bạ thi đấu trong Admin (06/11/2026)

Từ 22/12/2026 danh bạ gom vào một trang "Đội và tuyển thủ" có ba danh sách; chọn một dòng thì hồ sơ mở bên cạnh để đọc và sửa:

| Danh sách | Gồm                                             | Dòng ghi gì              | Lọc                                                                                      |
| --------- | ----------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------- |
| Đội       | Đội tuyển                                       | Số giải, ngày đấu cuối   | Quốc gia, thiếu logo, thiếu mạng xã hội                                                  |
| Người     | Tuyển thủ, rồi huấn luyện, bình luận, sáng tạo  | Vị trí và đội, hoặc vai trò | Vai trò, vị trí, trạng thái, quốc gia, thiếu trạng thái, thiếu mạng xã hội            |
| Đơn vị    | Tổ chức, hệ thống giải                          | Số giải hoặc mùa, các năm | Loại, thiếu logo, thiếu mạng xã hội                                                     |

Số trận thắng thua, chức vô địch, tiền thưởng, đội hình và giải gần nhất nằm trong hồ sơ.

"Đội gần nhất" của tuyển thủ là đội ở dòng đội hình có ngày hoạt động gần nhất, không khẳng định hợp đồng hiện tại. Vị trí lấy từ hồ sơ tuyển thủ, nếu trống thì lấy từ dòng đội hình gần nhất có ghi vị trí. Đội hình của đội bỏ qua thành viên đã rời (INACTIVE) và lấy giải gần nhất có đội hình, vì giải mới nhất có thể chưa nhập.

Số liệu được tính từ giải, trận và đội hình khi đọc, nên không cần lưu riêng và không lệch khi sửa dữ liệu.

## Ưu tiên gần đây trong quản lý thi đấu (07/11/2026)

Lịch sử nhập từ Liquipedia lùi về tới 2016, nên mọi danh sách và ô chọn trong Admin xếp cái đang làm và còn hoạt động lên trước, nhưng vẫn tìm được hồ sơ cũ. Thứ tự do database tính khi đọc, không lưu riêng và không nạp hàng vào bộ nhớ. "Hôm nay" là ngày của database. Mỗi thứ tự đều kết thúc bằng tên rồi UUID, nên cuộn tải thêm không lặp hay bỏ sót dòng.

### Giải đấu

Xếp theo nhóm, trong nhóm theo khoảng cách tới hôm nay:

| Nhóm               | Điều kiện                                  | Trong nhóm                          |
| ------------------ | ------------------------------------------ | ----------------------------------- |
| 0. Đang diễn ra    | Hôm nay nằm trong ngày bắt đầu và kết thúc | Sắp kết thúc trước                  |
| 1. Sắp diễn ra     | Bắt đầu trong 30 ngày tới                  | Sắp bắt đầu trước                   |
| 2. Còn lại có ngày | Đã kết thúc, hoặc bắt đầu sau hơn 30 ngày  | Gần hôm nay trước, tính cả hai phía |
| 3. Không có ngày   | Không có ngày và không có năm              | Theo tên                            |

Giải ở xa trong tương lai nằm xen giữa các giải đã qua cách hôm nay chừng ấy ngày, nên không chen lên đầu mà cũng không bị đẩy xuống cuối. Ngày quyết định, trạng thái chỉ dùng khi: giải ghi FINISHED hoặc CANCELLED thì không còn là đang diễn ra dù ngày chưa hết; giải không có ngày thì ONGOING vào nhóm 0, UPCOMING hoặc ANNOUNCED vào nhóm 1; giải ONGOING chỉ có ngày bắt đầu vẫn ở nhóm 0. Giải chỉ có năm thuộc nhóm 2, tính từ đầu đến cuối năm đó.

Giải chưa có ngày nhưng có tháng dự kiến (ADR-096) xếp như giải kéo dài từ đầu tháng thứ nhất đến hết tháng cuối: nhóm 1 khi
tháng ấy đang tới hoặc bắt đầu trong 30 ngày tới, còn lại ở nhóm 2, dù trạng thái là ANNOUNCED hay UPCOMING.

Các mùa của một tổ chức hoặc hệ thống giải (`/admin/competitions`) dùng cùng thứ tự này.

### Đội và tuyển thủ: ngày hoạt động gần nhất

`lastActiveOn` của đội là trận gần nhất đội đã đấu:

- Ngày của trận là ngày muộn hơn giữa lịch của trận và ván cuối, đọc theo UTC. Trận được tính khi đã có kết quả, đã có ván, hoặc lịch đã qua; trận hẹn trong tương lai chưa có kết quả thì chưa tính.
- **Ngày sai không đẩy được đội cũ lên đầu:** ngày của trận không được vượt ngày kết thúc của giải (giải chỉ có năm thì là cuối năm) và không vượt hôm nay. Dữ liệu dev có 106 trận ghi ngày ngoài giải: 27 trận sau ngày kết thúc, ảnh hưởng 26 đội (có trận ghi muộn đúng một năm), đều bị chặn lại ở ngày kết thúc giải; 79 trận trước ngày bắt đầu được giữ nguyên, vì đó phần lớn là vòng loại thật và ngày sớm không nâng hạng ai. Không sửa dữ liệu nguồn.
- Đội có mặt trong giải mà không có trận có ngày (trận không ghi lịch, đội hình, bảng xếp hạng cuối, đăng ký tham dự) lấy ngày kết thúc giải; nếu giải đang diễn ra hoặc bắt đầu trong 30 ngày tới thì lấy hôm nay; giải xa hơn 30 ngày hoặc không có ngày thì chưa có ngày hoạt động. Trận có ngày luôn thắng các dấu hiệu này trong cùng một giải.

Tuyển thủ lấy ngày của đội trong từng dòng đội hình của mình, ngày muộn nhất là `lastActiveOn`; "đội gần nhất" và "giải gần nhất" lấy theo đúng dòng đó. Không đọc đội hình từng ván: chỉ 12.989 trong 25.399 ván ghi tuyển thủ, mọi tuyển thủ được ghi trong ván đều đã có dòng đội hình, và không ai có ván mới hơn ngày suy từ đội hình. Việc mở từng ván để đọc cũng rất tốn (64 nghìn dòng). Vì vậy tuyển thủ dự bị được tính theo đội, và người chỉ ghi trong ván mà không có dòng đội hình sẽ chưa có ngày. Người đã rời đội (INACTIVE) chỉ được tính tới ngày đầu của giải đó.

Hồ sơ PERSON không có trận riêng, nên lấy mốc lịch sử có ngày muộn nhất (không vượt hôm nay); mốc không ghi ngày không được tính. Tổ chức và hệ thống giải lấy giải gần nhất của mình theo quy tắc "có mặt trong giải" ở trên.

Dòng không có ngày xếp cuối, theo tên rồi UUID. Trên dev hiện còn 12 đội và 94 tuyển thủ như vậy.

### Tìm kiếm

Khi có từ khóa, độ khớp tên đứng trước độ gần đây: khớp nguyên tên, rồi đầu tên, rồi đầu một từ trong tên, rồi chỗ khác. Mỗi tên gọi khác, tên ngắn và mã đều tính là một tên. Không phân biệt hoa thường, dấu, và dấu câu giữa các từ. Vì vậy gõ đúng tên một tuyển thủ đã giải nghệ sẽ thấy người đó đầu tiên, trước những người mới đấu nhưng chỉ khớp một phần tên.

### Ô chọn trong ngữ cảnh

Thứ tự: khớp nguyên tên, rồi dòng thuộc ngữ cảnh, rồi độ khớp, rồi ngày hoạt động.

| Ô chọn                                                     | Ngữ cảnh                 | Xếp trước                                                                                |
| ---------------------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------- |
| Đội trong một giải (thêm đội tham dự, đội A/B của trận)    | `tournamentId`           | Đội có trận, đội hình, thứ hạng hoặc đăng ký trong giải                                  |
| Tuyển thủ của đội trong giải (đội hình, ván)               | `teamId`, `tournamentId` | Đội hình của đội trong giải này, rồi người từng ở đội này, rồi người khác trong giải này |
| Giải của một đội hoặc tuyển thủ (xem đội hình, thành tích) | `teamId` hoặc `playerId` | Giải họ đã tham gia                                                                      |
| Thành viên của hồ sơ đội                                   | `relatedPageId`          | Hồ sơ có mốc lịch sử gắn với đội này                                                     |

Dòng hiển thị lý do xếp hạng: ngữ cảnh ("Trong giải này", "Từng ở đội này") và ngày hoạt động. Giải đấu hiển thị ngày cùng thời gian còn lại, ví dụ "Còn 8 ngày", "Kết thúc 6 ngày trước". Vẫn chọn được cách xếp khác ở từng danh sách: giải theo trạng thái hoặc tên; đội, tuyển thủ theo số giải, chức vô địch, tiền thưởng, tên; ban huấn luyện, broadcast, tổ chức, hệ thống giải theo nhiều giải nhất hoặc tên. Khi chọn cách xếp khác thì thứ tự đó được giữ nguyên, kể cả khi có từ khóa.

Trận trong một giải vẫn theo lịch thi đấu, trận không có ngày xếp cuối. Trận tìm xuyên giải theo độ khớp tên rồi mới nhất. Không đổi thứ tự public trên Stream: các endpoint công khai không dùng chung truy vấn với danh sách admin.

## Giải chính và các phần của giải (13/11/2026)

Lần nhập 06/11/2026 tạo một giải cho mỗi trang Liquipedia có infobox giải, kể cả các trang con mà Liquipedia chỉ hiện
thành tab của một giải: vòng loại, wildcard, tuần đấu, chặng thành phố, vòng thăng hạng, showmatch. Vì vậy danh sách
giải lặp lại một giải nhiều lần. Người dùng yêu cầu bỏ cách hiển thị này ngày 13/11/2026.

### Mô hình

- Giải có thêm `parentTournamentId` tùy chọn. Giải không có trường này là **giải chính**; giải có trường này là **một
  phần** của giải chính đó.
- Một phần vẫn là một giải đầy đủ: có đội tham dự, đội hình, thể thức, lịch, kết quả, thứ hạng chung cuộc và bản công
  bố riêng. Không gộp trận của vòng loại vào giải chính, vì đội dự vòng loại không phải đội dự giải chính, còn hạng
  giải, thời gian và tiền thưởng của mỗi phần cũng khác.
- Phần khác giai đoạn. Giai đoạn (vòng bảng, playoffs) nằm trong thể thức của một giải và dùng chung danh sách đội.
  Phần là một cuộc đấu riêng diễn ra vì giải chính.
- Chỉ có một cấp: giải chính không là phần của giải khác và phần không có phần riêng. Trang con nhiều tầng của
  Liquipedia được gắn thẳng vào giải chính; tên của phần vẫn giữ đủ ngữ cảnh.
- Giải chính có thể không có trận của riêng mình khi nó chỉ gom các phần ngang hàng, ví dụ một mùa gồm nhiều chặng
  thành phố.

### Quy tắc lưu, xóa và khôi phục

- `parentTournamentId` phải trỏ tới một giải không ở thùng rác, khác chính nó và là giải chính. Giải đã có phần không
  nhận `parentTournamentId`; phần đang ở thùng rác cũng được tính vì còn khôi phục được. Vi phạm trả 400
  `TOURNAMENT_INVALID_CONTENT`; giải chính không tồn tại hoặc đã xóa trả 409 `TOURNAMENT_RECORD_DELETED`.
- Giải chính còn phần chưa xóa thì chưa xóa được: `deletion-impact` trả usage `TOURNAMENT_PART` và thao tác xóa trả 409
  `TOURNAMENT_RECORD_IN_USE`. Xóa hoặc tách các phần trước.
- Khôi phục một phần khi giải chính còn ở thùng rác trả 409 `TOURNAMENT_RESTORE_BLOCKED`, như mọi bản ghi phụ thuộc khác.
- Tách một phần là bỏ `parentTournamentId`; giải đó trở lại là giải chính.

### Danh sách và tìm kiếm

- `GET /admin/tournaments` nhận `level`: `ALL` (mặc định, như trước) hoặc `MAIN`. Với `MAIN`, danh sách chỉ gồm giải
  chính; từ khóa khớp tên giải chính hoặc tên một phần của nó; bộ lọc trạng thái, hạng, khu vực và năm xét trên giải
  chính.
- Thứ tự RECENT với `MAIN` xếp giải chính theo thành viên gần hôm nay nhất trong giải chính và các phần chưa xóa của nó:
  nhóm trước, rồi khoảng cách trong nhóm, đúng quy tắc của "Ưu tiên gần đây". Vòng loại đang diễn ra đưa giải chính lên
  nhóm đang diễn ra dù giải chính còn vài tháng nữa mới đấu.
- `GET /admin/tournaments/facets` nhận cùng `level`, từ khóa và bộ lọc với danh sách. Mỗi bộ lọc đếm theo từ khóa và các
  bộ lọc khác, không theo chính nó; giá trị không còn giải nào thì không có mặt, nên Admin không đưa ra lựa chọn rỗng.
  `total` đếm mọi giải của `level`.
- Trang Giải đấu của Admin có hai cách xem, xem "Trang danh sách giải". Ở "Danh sách" các mùa mặc định gom theo hệ
  thống giải của kế hoạch; giải đứng một mình trong hệ thống của nó và giải chưa có hệ thống nằm chung ở cuối.
- `GET /admin/tournaments/parts?parentId=` trả các phần chưa xóa của một giải chính; bỏ `parentId` thì trả mọi phần. Mỗi
  dòng gồm `{id,parentId,name,logoUrl,logoDarkUrl,competitionType,status,tier,region,startsOn,endsOn,expectedFrom,expectedUntil,division}`,
  xếp theo giải chính, rồi ngày bắt đầu hoặc tháng dự kiến, rồi tên.
- `GET /competitions?mainEventId=` trả giải chính đó cùng các phần chưa xóa đã công bố của nó, như mọi bộ lọc khác của
  danh sách công khai (nhận cả `detail=LIST`). Phần được đọc từ danh sách giải, nên phần gắn sau khi đã công bố vẫn có
  mặt. Stream dùng nó để trang giải chính và trang của từng phần cùng hiện hàng "Các phần" và mục "Các phần của giải".
- Ô chọn giải cho trận, đội hình và thành tích vẫn liệt kê cả các phần (`level=ALL`), vì trận và đội hình thuộc về
  từng phần. Ô chọn giải chính dùng `level=MAIN`.
- Mùa của một tổ chức hoặc hệ thống giải (`GET /admin/competitions` có lọc trang, `GET /admin/competitions/page-stats`):
  một phần chỉ được liệt kê và đếm khi giải chính của nó không thuộc cùng trang đó. Vòng loại do cùng đơn vị tổ chức đi
  theo giải chính; vòng loại do đơn vị khác tổ chức vẫn hiện ở trang của đơn vị đó. Thứ tự các mùa dùng cùng cách xếp
  theo thành viên gần hôm nay nhất.
- Số giải và số chức vô địch trong danh bạ đội, tuyển thủ chưa đổi: mỗi phần vẫn được đếm như một giải.

### Admin

- Trang Giải đấu chỉ hiện giải chính. Trong kết quả tìm, dưới ngày tháng của giải có tối đa bốn phần, mỗi phần là
  một liên kết mở thẳng phần đó. Phần được từ khóa gọi tên đứng trước, rồi phần đang hoặc sắp diễn ra (có chấm màu),
  rồi theo thứ tự thi đấu. Số còn lại hiện thành "và N phần khác" và mở giải chính.
- Đầu trang của một giải có "Giải chính" và từng phần ở cuối hàng tiêu đề (điện thoại: một hàng riêng). Mỗi link mở
  không gian bốn tab của giải đó. Nút về đầu trang của một phần mở giải chính.
- Tên rút gọn của phần là tên phần bỏ đi tên giải chính ở đầu ("… 2026 - Wildcard" thành "Wildcard"). Khi hai tên chỉ
  giống nhau phần mở đầu cho tới một dấu ngăn cách thì bỏ phần giống nhau đó. Phần có tên riêng ("Road to APL 2020 -
  GCS") giữ nguyên tên.
- Tab Thiết lập của giải chính có mục "Các phần của giải": loại, ngày, trạng thái, số đội và số trận của từng phần,
  cùng nút "Thêm phần" là nơi duy nhất tạo phần mới. Form mở sẵn giải chính, mã, tên, khu vực, năm, hạng và logo lấy từ
  giải chính.
- Trường "Thuộc giải chính" trong form sửa giải là nơi duy nhất gắn một giải có sẵn vào giải chính hoặc tách ra. Trường
  bị khóa khi giải đó đang có phần.

### Công khai

Chưa đổi. Snapshot công bố của một giải mang `parentTournamentId` như mọi trường khác của giải, để Stream gom các phần
thành tab ở bước sau. Hiện chưa có giải nào được công bố.

## Liên kết giữa các bản ghi thi đấu (19/11/2026)

Theo ADR-032, người dùng duyệt hướng làm ngày 19/11/2026. Lần nhập Liquipedia để lại nhiều quan hệ dạng chữ trong ghi chú
(MVP, bình luận viên) hoặc trong tiêu đề mục lịch sử (giải của huấn luyện viên). Mục này đổi các quan hệ đó thành liên
kết. Người vẫn là hồ sơ PERSON hoặc PLAYER, tổ chức là hồ sơ ORGANIZATION; không có loại bản ghi mới.

### Mô hình

| Bản ghi               | Trường                                          | Ý nghĩa                                                                                                                                       |
| --------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Giải                  | `broadcast[]` {`pageId`, `role`}                | Ê-kíp phát sóng của cả giải. `role`: HOST (MC), CASTER (bình luận viên), INTERVIEWER (phỏng vấn), GUEST_ANALYST (khách mời phân tích)         |
| Giải                  | `staff[]` {`teamId`, `pageId`, `role`, `title`} | Ban huấn luyện của một đội ở giải này. `role`: COACH, TEAM_ANALYST. `title` là chữ tùy chọn, hiển thị đúng như ghi ("Trợ lý huấn luyện viên") |
| Giải thưởng của giải  | `teamId`                                        | Đội của người nhận, cạnh `teamName`                                                                                                           |
| Trận                  | `broadcast[]`                                   | Người phát sóng riêng trận này, cùng dạng với giải                                                                                            |
| Trận                  | `mvpPlayerId`                                   | Tuyển thủ xuất sắc nhất cả trận: Player of the Match (POTM); ở trận chung kết của giải gọi là Finals MVP (FMVP)                               |
| Ván                   | `mvpPlayerId`                                   | MVP của ván                                                                                                                                   |
| Mục lịch sử của hồ sơ | `tournamentId`                                  | Giải của mốc này                                                                                                                              |
| Hồ sơ đội             | `organizationId`                                | Tổ chức chủ quản                                                                                                                              |

- Mọi trường mới đều không bắt buộc; bản ghi cũ không có thì đọc là rỗng. Chữ cũ (`recipientName`, `teamName`, ghi
  chú, tiêu đề lịch sử) được giữ.
- Một giải có tối đa 64 người trong `broadcast` và 256 dòng `staff`; một trận tối đa 16 người. Không lặp cùng người với
  cùng vai trò (ở `staff` là cùng đội, cùng người, cùng vai trò). `title` tối đa 100 ký tự.
- Vai trò ở đây độc lập với `personRoles` của hồ sơ: hồ sơ không cần ghi sẵn vai trò đó.
- MVP không bắt buộc ngồi ở một vị trí của ván, vì nhiều ván chưa ghi đủ tuyển thủ. Admin đưa tuyển thủ của ván và đội
  hình hai đội lên trước trong ô chọn.
- Từ 06/12/2026, người được ghi ở `mvpPlayerId` của trận gọi là Player of the Match, như Liquipedia, viết tắt POTM (từ
  14/12/2026; trước đó là POM); MVP chỉ dùng cho một ván. Trận chung kết của giải gọi là Finals MVP (FMVP). Không có
  trường riêng cho FMVP: trận chung kết là trận duy nhất kết thúc nhánh đấu của giai đoạn đấu sau cùng (giai đoạn xếp
  theo trận có giờ sớm nhất), không tính trận tranh hạng. Giai đoạn sau cùng là vòng tròn, các trận rời nhau, hay nhánh
  đấu có nhiều trận cuối (vòng loại lấy nhiều suất) thì giải không có trận chung kết; trận giao hữu (SHOWMATCH) cũng
  không. Stream và Admin cùng đọc quy tắc này từ `@aov/community-contracts/match-honours`.
- Thay người, nhà tài trợ, thành phố và máy chủ vẫn là chữ. Đội vô địch, á quân trong `result` vẫn là chữ; thứ hạng 1 và
  2 trong `placements` là nơi có liên kết.

### Kiểm tra khi lưu

| Liên kết                                                                   | Quy tắc                                                                          | Sai trả                                                     |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Đội ở `placements`, `awards`, `staff`; tuyển thủ ở `awards`, `mvpPlayerId` | Bản ghi có thật, không ở thùng rác (như giải chính của một phần)                 | 409 `TOURNAMENT_RECORD_DELETED`, kèm `usages`               |
| `pageId` ở `broadcast`, `staff`                                            | Hồ sơ PERSON hoặc PLAYER có thật                                                 | 400 `TOURNAMENT_INVALID_CONTENT`                            |
| `role`                                                                     | Mã trong danh sách trên                                                          | 400 `INVALID_REQUEST`                                       |
| `tournamentId` ở lịch sử và thành tích hồ sơ                               | Một giải có thật, kể cả ở thùng rác                                              | 422 `PAGE_INVALID_CONTENT`                                  |
| `relatedPageId` ở lịch sử hồ sơ                                            | Một hồ sơ có thật                                                                | 422 `PAGE_INVALID_CONTENT`                                  |
| `organizationId`                                                           | Chỉ hồ sơ TEAM; trỏ một ORGANIZATION có thật; công bố đội cần tổ chức đã công bố | 422 `PAGE_INVALID_CONTENT`; khi công bố 409 `PAGE_CONFLICT` |

### Xóa và khôi phục

- Đội hoặc tuyển thủ đang được nhắc ở thứ hạng, giải thưởng hay ban huấn luyện của một giải chưa xóa không xóa được:
  `deletion-impact` có usage `TOURNAMENT_RESULT` (thứ hạng, giải thưởng) hoặc `TOURNAMENT_STAFF` (ban huấn luyện).
  Tuyển thủ là MVP của trận hoặc ván chưa xóa có usage `SERIES` hoặc `GAME`. Xóa trả 409 `TOURNAMENT_RECORD_IN_USE`.
- Khôi phục một giải, trận hay ván cần các đội và tuyển thủ nó nhắc còn hoạt động: 409 `TOURNAMENT_RESTORE_BLOCKED`.
- Hồ sơ người có trong `broadcast` hay `staff` của giải hoặc `broadcast` của trận chưa xóa không xóa được bản nháp
  (409 `PAGE_CONFLICT`, như hồ sơ được kế hoạch giải tham chiếu). Tổ chức đang là chủ quản của một đội cũng vậy.
- Lịch sử và thành tích trên hồ sơ không chặn xóa giải: đó là bằng chứng sự nghiệp, vẫn đọc được bằng chữ.

### Bản công bố

- Snapshot của giải có thêm `people` {`pageId`: {`id`, `code`, `name`, `avatarUrl`, `published`}}, gồm mọi người ở
  `broadcast` và `staff` của giải và `broadcast` của các trận trong snapshot. Hồ sơ đã công bố cho tên, ảnh và mã theo
  bản công bố. Hồ sơ chưa công bố cho tên theo bản nháp, không có `code` và `avatarUrl`, và người đọc không có liên kết
  tới đó. Công bố giải không bị chặn vì người chưa công bố.
- MVP của các trận được thêm vào `players` của snapshot giải; MVP của ván được thêm vào `players` của snapshot ván.
- Snapshot chụp trước ngày này không có các trường trên; ứng dụng đọc như trước.

### Liên kết cần xem

`GET /admin/link-review?kind=&page=&size=` (`tournament:read`, size 1–100) liệt kê những chỗ còn chữ mà chưa có liên kết,
trong bản ghi và giải không ở thùng rác. `GET /admin/link-review/facets` trả [{`kind`, `count`}].

| kind             | Dòng được liệt kê                                                                                                                                                                                                                                                                                             | `text`                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| GAME_MVP         | Ghi chú ván có "MVP: " và ván chưa có `mvpPlayerId`                                                                                                                                                                                                                                                           | Phần ghi chú từ sau "MVP: " tới hết dòng |
| SERIES_MVP       | Ghi chú trận có dòng bắt đầu "MVP: " hoặc "MVP trận: " (có thể kèm ngoặc, như "MVP trận (MVP chung kết): "), hoặc có "Player of the Match: " / "Player of the Match - Finals MVP: " / "Finals MVP: " ở bất kỳ đâu trong dòng (từ 06/12/2026), và trận chưa có `mvpPlayerId`. Dòng "MVP từng ván: " không tính | Tên trước dấu "("                        |
| SERIES_BROADCAST | Ghi chú trận có dòng bắt đầu "Bình luận: " và trận chưa có `broadcast`                                                                                                                                                                                                                                        | Các tên sau "Bình luận: "                |
| AWARD_PLAYER     | Giải thưởng chưa có `playerId`                                                                                                                                                                                                                                                                                | `recipientName`                          |
| AWARD_TEAM       | Giải thưởng có `teamName` nhưng chưa có `teamId`                                                                                                                                                                                                                                                              | `teamName`                               |

Mỗi dòng: {`kind`, `recordId`, `tournamentId`, `tournamentName`, `seriesId`, `gameNumber`, `label`, `text`}. `recordId` là
ván, trận hoặc giải cần mở để sửa; `label` là tên trận hoặc tên giải thưởng. Xếp theo giải bắt đầu gần nhất, rồi tên giải,
rồi `recordId`.

Từ 24/11/2026 màn này liên kết ngay tại dòng. Dòng chỉ hiện tên được ghi (toàn văn ở chú giải khi rê chuột) và đề xuất
bản ghi khớp tên, không phân biệt dấu và hoa thường: tuyển thủ trong đội hình hai đội trước, rồi người từng ở hai đội,
rồi người ngoài (kèm quốc gia). Một lần bấm là liên kết, hoàn tác được trong 8 giây; "Chọn khác…" mở ô chọn. "Liên kết
gợi ý chắc chắn" làm nhiều dòng sau một xác nhận, chỉ với dòng có đúng một người khớp chính xác trong đội hình của trận;
người ngoài đội hình không bao giờ được liên kết hàng loạt. Dòng có nhiều bình luận viên liên kết đủ mọi người một lần,
vì dòng rời danh sách khi trận có `broadcast`. Liên kết ghi đúng như màn sửa của từng loại: ghi chú giữ nguyên, giải
thưởng lấy tên của bản ghi; chỗ vừa được người khác liên kết thì không ghi đè.

### Admin

- Thiết lập: mục "Ê-kíp phát sóng" vẽ ảnh, tên và vai trò từng người; thêm người bằng ô chọn hồ sơ PERSON/PLAYER có tìm
  kiếm và tạo nhanh hồ sơ PERSON với vai trò đã chọn, như ô chọn tổ chức.
- Đội: mỗi khối đội có dòng "Ban huấn luyện"; sửa trong bảng đội hình của đội đó.
- Chung cuộc: đội của thứ hạng và của giải thưởng chọn từ danh sách đội của giải; người nhận chọn từ tuyển thủ (đội hình
  của đội đã chọn trước) hoặc ghi chữ khi người đó chưa có bản ghi. Ghi chữ khác thì bỏ liên kết cũ. Không còn tự nối đội
  theo tên gõ.
- Tab Trận đấu: trận có Player of the Match (POTM), ở trận chung kết là Finals MVP (FMVP), chọn trong đội hình hai
  đội, và người phát sóng riêng trận.
- Màn ván: MVP, chọn từ tuyển thủ của ván rồi đội hình hai đội.
- Hồ sơ: mục lịch sử chọn được giải; hồ sơ đội chọn tổ chức chủ quản.
- Màn "Liên kết cần xem" có tab theo `kind` kèm số đếm; mỗi dòng mở đúng chỗ sửa.

### Stream

- Trang giải: mục "Ê-kíp phát sóng" nhóm theo vai trò; ban huấn luyện dưới đội hình từng đội; đội của giải thưởng thành
  liên kết khi đội có hồ sơ công bố.
- Trang trận và thẻ xem nhanh trận: tên đội dẫn tới hồ sơ đội; nhãn vàng POTM (FMVP ở trận chung kết) có chú giải khi rê
  chuột, chạm hoặc focus, và người phát sóng của trận. Hồ sơ tuyển thủ đếm số lần Player of the Match.
- Trang ván: MVP; tên tuyển thủ dẫn tới hồ sơ khi có hồ sơ công bố.
- Hồ sơ: mốc lịch sử có giải dẫn tới trang giải khi giải đã công bố; hồ sơ đội hiện tổ chức chủ quản; hồ sơ tổ chức liệt
  kê các đội chủ quản đã công bố (`GET /pages?kind=TEAM&organizationId=`).

### Điền ngược dữ liệu cũ

Script `research/community-links/` (ADR-032), chạy tay, không phải migration:

1. Xuất dữ liệu bằng một truy vấn chỉ đọc, rồi lập kế hoạch: chỉ đề xuất khi chữ khớp đúng một bản ghi, so tên theo
   cách của `tournament.normalize_reference_search` (không phân biệt hoa thường và dấu).
   - MVP của ván và trận: tên trong đội hình hai đội của trận ở giải đó (tên thi đấu hoặc tên gọi khác).
   - Bình luận viên của trận: tên trùng đúng một hồ sơ PERSON hoặc PLAYER.
   - Ê-kíp phát sóng của giải: hồ sơ PERSON có mục lịch sử với URL nguồn `<URL nguồn của giải>#Broadcast`; vai trò lấy
     từ chữ của mục ("MC", "Bình luận viên", "Phỏng vấn", "Khách mời phân tích").
   - Ban huấn luyện: mục lịch sử PERSON có hồ sơ đội và URL nguồn trùng đúng một giải; "Huấn luyện viên…" là COACH,
     "Chuyên viên phân tích đội tuyển" là TEAM_ANALYST, chữ gốc vào `title`.
   - `tournamentId` của mục lịch sử: URL nguồn (bỏ phần sau "#") trùng đúng một giải.
   - Đội của giải thưởng: `teamName` trùng tên đúng một đội có đội hình, thứ hạng hoặc đăng ký ở giải đó.
2. Ghi qua Admin API: đọc lại bản ghi, chỉ ghi khi trường còn trống, gửi kèm version; xung đột version thì đọc lại một
   lần. Mỗi lần ghi vào sổ để hoàn tác.
3. Chạy trên dữ liệu thật cần người dùng đồng ý riêng. Phần không khớp chắc chắn ở lại trong "Liên kết cần xem".

## Logo theo giao diện sáng và tối (24/11/2026)

Nhiều giải và đội có hai bản logo: một bản vẽ cho nền sáng, một bản cho nền tối (chữ trắng). Một ô logo không đủ: bản
nền sáng gần như biến mất trên nền tối, và ngược lại.

- Giải (`tournament`) và đội (`team`) có thêm `logoDarkUrl` bên cạnh `logoUrl`, không bắt buộc.
  `logoUrl` là bản nền sáng hoặc bản dùng chung; thiếu `logoDarkUrl` thì `logoUrl` dùng cho cả hai giao diện.
  Logo đọc tốt trên cả hai nền ghi cùng một địa chỉ vào hai ô: khi đó nó đứng thẳng trên nền tối, không cần ô nhạt.
- Kiểm tra khi lưu giống `logoUrl`: địa chỉ HTTP(S) không kèm thông tin đăng nhập, ảnh trong kho phải còn dùng được.
  Đếm ảnh đang dùng đọc toàn bộ nội dung bản ghi nên tính cả `logoDarkUrl`.
- Danh bạ (`TeamRef`, `TournamentRef`, dòng đội, các phần của giải) trả thêm `logoDarkUrl`. Công bố hồ sơ đội từ
  danh mục giữ nguyên `logoDarkUrl` đã có.
- Admin: bảng sửa giải và bảng sửa đội có ô "Logo nền tối" ngay dưới ô logo, xem trước trên nền tối, và nút "Dùng chung
  logo nền sáng".
- Stream: mọi logo của giải và đội đổi theo giao diện, cùng quy tắc với Admin: nền sáng dùng `logoUrl`, nền tối dùng
  `logoDarkUrl`, thiếu bản nào hoặc ảnh lỗi thì dùng bản còn lại trên ô màu của bản đó. Ô đặt logo cũng đổi theo giao diện. Trên sân khấu
  (tối ở cả hai giao diện) luôn dùng bản nền tối. Trang có cả hai ảnh, CSS ẩn ảnh không hợp (theo lựa chọn sáng/tối,
  hoặc theo hệ thống khi chưa chọn), nên trang dựng sẵn và lúc đổi giao diện không cần script.
- Nguồn: Liquipedia ghi `image`/`imagedark` trong infobox và đặt tên tệp `… lightmode`/`… darkmode`
  (`… allmode` là bản dùng chung). Tải ảnh và gắn vào dữ liệu thật cần người dùng đồng ý.

## Người không có ảnh (24/11/2026)

Máy chủ không giữ và không trả ảnh của tuyển thủ và nhân sự. `photoUrl` của tuyển thủ và `avatarUrl` của người trong
snapshot cũ hay trong yêu cầu được đọc rồi bỏ. Trang PLAYER và PERSON không có ảnh đại diện và ảnh bìa, trừ phần trình bày
do người đại diện đã xác minh tự chọn. Admin bỏ các ô ảnh đó; Stream vẽ huy hiệu từ tên. V026 gỡ các liên kết ảnh còn lại
trong hồ sơ, snapshot và lịch sử kế hoạch; xóa tệp trong kho ảnh là việc riêng.

Từ 28/12/2026, theo yêu cầu của chủ dự án, mục Bình luận và dẫn chương trình của Stream có ảnh bình luận viên và MC, cắt từ
lễ Valor Awards X. Ảnh nằm trong ứng dụng Stream (`voice-photos.ts`), máy chủ vẫn không giữ ảnh; trang Bản quyền và nguồn ghi
nơi lấy. Người chưa có ảnh vẫn dùng huy hiệu từ tên.

## Họ tên thật và ngày sinh ở lại Admin (24/11/2026)

Giải và ván đã công bố gọi tuyển thủ bằng biệt danh: `fullName` và `birthDate` luôn trống trong `players` của
`GET /competitions`, `/competitions/{id}`, `/games` và `/games/{id}`, kể cả khi snapshot cũ đã lưu hai trường này. Hồ sơ tuyển
thủ, danh bạ và tìm kiếm của Admin vẫn có đủ; cả hai chỉ dùng để biên tập và nhận ra hồ sơ trùng.

## Trang đội, tuyển thủ và nhân sự từ giải đã công bố (24/11/2026)

`GET /competitions/participants` liệt kê đội, tuyển thủ hoặc nhân sự (ê-kíp phát sóng, ban huấn luyện) có trong các giải đã
công bố, mỗi mục một lần, theo tên ở giải mới nhất, kèm số giải và giải đó. Tuyển thủ kèm đội trong danh sách đăng ký; nhân
sự kèm vai trò và đội, `id` là trang PERSON hoặc PLAYER của họ. Không có ảnh và họ tên thật. Stream dùng nó cho tìm kiếm
và ô tìm đội, tuyển thủ cũ ở cuối trang Đội tuyển; `/teams/{id}`, `/players/{id}` và `/people/{id}` dựng trang từ
`GET /competitions` lọc theo `teamId`, `playerId`, `personPageId`, và chuyển sang hồ sơ khi hồ sơ được công bố. Có `q`
thì tìm theo mục "Tìm kiếm công khai của Stream" bên dưới.

`GET /competitions/scene` trả các đội có thi đấu trong 365 ngày qua kèm đội hình và ban huấn luyện đăng ký gần nhất, và những
người bình luận, dẫn chương trình của các giải đó (ADR-074). Stream dùng nó cho trang Đội tuyển (`/teams`) và mục Bình luận và dẫn chương trình của trang Giải đấu, nơi khách mời phân tích không có mặt.
Từ 28/12/2026 mỗi người có `region`, khu vực của giải khu vực gần nhất họ làm (hệ thống giải có khu vực riêng); Stream vẽ
lá cờ cạnh tên theo đó. Giải quốc tế không tính, dù ghi nước chủ nhà, nên bình luận viên Thái Lan làm AIC ở Việt Nam vẫn mang
cờ Thái Lan; người chỉ làm giải quốc tế thì không có cờ.
Người có ảnh mà 365 ngày qua không làm giải nào (như GHot, bình luận viên GCS tới năm 2024) vẫn có trong mục: Stream đọc
tên, vai trò và nước từ hồ sơ đã công bố của họ (`GET /pages/{id}`). Mọi người đứng theo khu vực: Việt Nam, Thái Lan, Đài Loan.

## Tìm kiếm công khai của Stream (18/12/2026)

Ô tìm kiếm chung của Stream hỏi ba endpoint: `GET /competitions/participants?q=` (đội, tuyển thủ, nhân sự),
`GET /pages?q=` (hồ sơ đã công bố) và `GET /posts?q=` (bài đã đăng). Cả ba đọc từ khóa theo cùng một cách (V065):

- Từ khóa và tên được gấp bằng `tournament.search_key`: không phân biệt hoa thường, dấu (kể cả "đ") và dấu câu
  `- _ . · : / ( ) |` giữa các từ. "gau" tìm thấy "Gấu", "lai bang" tìm thấy "Lai Bâng". `%` và `_` không còn là ký tự
  đại diện.
- Mọi từ của từ khóa phải có trong tên, theo thứ tự bất kỳ: "phantom saigon" tìm thấy "Saigon Phantom", còn "flash
  saigon" không tìm thấy "Saigon Phantom".
- Hạng khớp (`tournament.word_match_rank`, `tournament.search_rank`): 0 trùng nguyên tên; 1 tên bắt đầu bằng từ khóa; 2
  một từ trong tên bắt đầu bằng từ khóa; 3 mọi từ là đầu một từ trong tên; 4 mọi từ nằm đâu đó trong tên, hoặc từ khóa
  viết liền hay tách khác tên ("laibang", "sai gon phantom"); 5 viết gần đúng: từ khóa từ 4 ký tự, mỗi từ nằm trong tên
  hoặc (từ 4 ký tự) có `word_similarity` của pg_trgm từ 0,5 ("saigon fantom", "talen"); 6 không khớp, không trả về. Từ
  khóa một hoặc hai ký tự chỉ khớp nguyên tên hoặc đầu tên, nên "và" hay "va" không trả về mọi tên có chữ đó. Bài
  không xét viết gần đúng (không có hạng 5), vì nội dung dài thì từ nào cũng gần một chữ nào đó.
- Mỗi tên gọi khác, tên ngắn và mã tính là một tên. Đội, tuyển thủ, nhân sự: tên ở giải mới nhất, biệt danh, tên ngắn,
  mã và tên gọi khác. Hồ sơ: tên, mã và tên ngắn của bản công bố (cột sinh `community.page.published_search_names`).
  Bài: tiêu đề và nội dung (cột sinh `community.post.search_names`).
- Thứ tự: hạng khớp, rồi tên ít từ hơn (đội, tuyển thủ, nhân sự, hồ sơ: gõ "flash" thì "Team Flash" trước "Wanin Flash
  Wolves" dù đội sau đấu gần đây hơn), rồi độ gần đây (giải mới nhất, ngày sửa hồ sơ, ngày đăng bài).

Tên viết tắt của hệ thống giải (ĐTDV, AIC, AWC, APL, RPL), "A vs B" và các từ dẫn tới một trang (lịch thi đấu, kết quả,
trực tiếp, video, từ về trò chơi mở tìm kiếm của Wiki) do Stream xử lý trên máy người xem với danh mục giải đã tải, xem
README của aov-stream. Máy chủ không mở rộng tên viết tắt: hồ sơ hệ thống giải nên có tên ngắn (`shortName`) để tìm
được theo tên đó. Danh sách và ô chọn của Admin không đổi (mục "Tìm kiếm" ở trên).

## Tham chiếu trong văn bản (24/11/2026)

Giới thiệu, lịch sử, bài viết và bình luận là chữ thuần. Khi hiển thị, Stream tự nhận ra tên đầy đủ, tên viết tắt, tên gọi
khác và địa chỉ trang của hệ thống giải, tổ chức, giải, đội, tuyển thủ, nhân sự và nội dung Wiki (tướng, trang bị, phù hiệu,
ngọc, phụ trợ, chế độ chơi), rồi biến thành liên kết có thẻ xem trước. Không lưu liên kết vào dữ liệu: sửa tên hay thu hồi
trang là văn bản cũ đổi theo. Nhận diện nằm ở bộ phân tích dùng chung (ADR-011), Admin và Wiki không đổi cách nhận diện.
Admin thử được cách Stream nhận tên ở tab Thử hiển thị của Thuật ngữ & tham chiếu, loại Văn bản Stream; cả hai dựng và đọc tên
bằng `packages/ui/src/lib/running-text.ts`.

### Danh sách công khai

`GET /references` trả hệ thống giải và tổ chức đã công bố, giải đã công bố và đội của các giải đó; `GET /references/people`
trả tuyển thủ và nhân sự. Mỗi mục là `{id,kind,name,shortName?,aliases?,path,circuitId?,teamIds?}`, trường rỗng thì bỏ.

- `path` là địa chỉ trong Stream: trang đã công bố nếu có (`/pages/{code}`), nếu không thì trang dựng từ giải
  (`/teams|players|people|competitions/{id}`). `id` của đội và tuyển thủ là danh tính thi đấu, của nhân sự là trang của họ.
- Mỗi bản ghi đứng một lần, theo tên trên trang đã công bố, nếu không thì theo giải mới nhất; tên cũ thành `aliases`.
  Người vừa thi đấu vừa bình luận chỉ đứng ở PLAYER.
- Không có ảnh và họ tên thật. `aliases` của tuyển thủ bỏ mọi tên mà các từ đều nằm trong họ tên thật (có hoặc không dấu);
  họ tên thật đọc từ hồ sơ tuyển thủ, vì giải đã công bố không mang theo, và chỉ để loại các tên đó.
- Đội mang tên hoặc tên viết tắt của một hệ thống giải là suất giữ cho đại diện của hệ thống giải đó, không có trong danh
  sách. Tên viết tắt trùng biệt danh của ai đó thì bỏ khỏi danh sách vì không cho biết văn bản nói ai.
- `GET /references/{kind}/{id}` trả thẻ xem trước: tên, logo, quốc gia, đoạn đầu giới thiệu (trang không phải của một
  người), số giải, ngày và hạng của giải, giải mới nhất cùng đội và vai trò. Không có mục đó thì 404
  `TOURNAMENT_RECORD_NOT_FOUND`.
- Cả ba trả `Cache-Control: max-age=300, public` và `ETag`. Service giữ bản đọc gần nhất trong bộ nhớ và đọc lại khi công
  bố, thu hồi hoặc sửa hồ sơ có họ tên thật làm đổi dấu hiệu phiên bản (ba truy vấn nhỏ mỗi lần gọi). Đo trên bản sao dữ
  liệu thật ngày 24/11/2026 (201 giải, 917 đội, 3.188 người): `/references` 200 KB (52 KB nén), `/references/people` 672 KB
  (162 KB nén); lần đọc đầu 0,3 giây, các lần sau 25–45 ms, chưa đổi (304) 10 ms. Trình duyệt dựng chỉ mục trong 10–30 ms.

### Khi nào một tên thành liên kết

Liên kết sai tệ hơn thiếu liên kết, nên tên càng ngắn và càng giống chữ thường ngày thì càng cần bằng chứng:

1. Tên dài nhất thắng. "RoV Pro League 2026 Summer" là giải, không phải hệ thống giải cộng chữ. Tên của mùa cũng nhận dạng
   theo tên viết tắt của hệ thống giải: "AIC 2026" là giải năm 2026, "AIC" đứng riêng là hệ thống giải.
2. Tên phải đứng trọn từ; chữ có dấu cũng là chữ. Dấu phải đúng ("Bâng" khác "Bang"); cách mã hóa dấu, dấu nháy và gạch nối
   khác kiểu thì không sao.
3. Chữ hoa: tên hệ thống giải, tổ chức, giải và nội dung game từ ba từ trở lên nhận mọi kiểu hoa thường; tên hai từ và tên
   đội phải như bản ghi hoặc viết hoa toàn bộ; tên gọi khác của đội phải viết hoa đầu mỗi từ.
4. Tên viết tắt phải viết hoa như bản ghi, từ ba ký tự, không nằm trong câu viết hoa toàn bộ và không là từ viết hoa quen
   dùng (MVP, KDA, TOP…).
5. Tên dùng chung cho hai bản ghi thì để chữ thường. Một từ chỉ loại đứng ngay trước ("đội", "tuyển thủ", "tướng", "phù
   hiệu"…) quyết định khi tên trùng giữa các loại.
6. Tên đội một từ giống chữ thường ("Friends"), tên đội toàn từ thông dụng ("First Blood"), tên địa danh ("Hà Nội") và nội
   dung game hai từ ("Sân nhà") chỉ nhận khi có từ chỉ loại đứng trước.
7. Tên người chỉ nhận khi có từ chỉ người đứng ngay trước, hoặc khi cùng đoạn có đội của họ (trang của đội thì luôn có).
   Biệt danh là từ thông dụng ("Top", "Nam") vẫn cần từ chỉ người; biệt danh nằm trong một tên dài hơn ("Việt Nam") thì không
   nhận.
8. Tên của chính game ("Liên Quân Mobile", "AOV", "RoV") không mở tổ chức lấy nó làm tên viết tắt.
9. Mỗi đoạn (cách nhau một dòng trống) chỉ liên kết lần đầu, dù nhắc bằng tên nào. Trang không liên kết tới chính nó; phần
   giới thiệu không liên kết tới chính thứ nó giới thiệu.
10. Không nhận gì bên trong liên kết có sẵn, địa chỉ web hay email. Địa chỉ một trang của Stream hoặc Wiki hiển thị thành tên
    trang đó; địa chỉ khác giữ nguyên chữ.
11. Thuật ngữ Wiki không nhận trong văn bản của Stream: "giáp" hay "choáng" trong một bài viết là chữ.

Quy tắc viết trong `packages/ui/src/lib/reference-names.ts`, danh sách từ trong `reference-words.ts`, mỗi quy tắc một test.

### Hiển thị và nhập

- `ReferenceText` của Stream là một nơi duy nhất cho giới thiệu, lịch sử, bài viết, bình luận và trò chuyện sau này. Chỉ đọc
  danh sách người khi văn bản có thể nhắc tới người.
- Đoạn trích bị cắt còn hai dòng trên thẻ hệ thống giải không có liên kết, vì phần bị cắt vẫn nhận tiêu điểm bàn phím. Văn bản
  thu gọn được (giới thiệu dài trên điện thoại, bài viết dài) tự mở ra khi tiêu điểm tới liên kết trong phần đang ẩn.
- Trong câu, tên có gạch chân màu nhấn và không có mũi tên của `GoLink`, vì mũi tên sẽ chen giữa tên và dấu câu. Rê chuột hiện
  thẻ (logo, loại, một dòng); chạm lần đầu hiện thẻ ngay cạnh tên, chạm tiếp mở trang. Người không có ảnh.
- Nhắc tên có chủ ý lưu là `<ref=kind:id>tên</ref>` trong chữ thuần; `kind` thêm `circuit`, `organization`, `competition`,
  `person`, `mode`. Mục không còn công bố thì đọc như chữ. Ô nhập `MentionInput` (gõ @) dựng trên `EntityReferenceInput`, mới
  dùng ở ô thử của Admin; trên Stream chưa gắn vào màn hình nào, vì bài viết, bình luận và trò chuyện công khai chưa được mở
  trong đợt này.

## Thống kê tướng của giải (25/11/2026)

`GET /competitions/{id}/statistics` đếm các ván đã công bố của một giải cho Stream: số ván và bên thắng, thời lượng, lượt
chọn và cấm của từng tướng, tuyển thủ được MVP nhiều nhất. Không nhận tham số. Giải chưa công bố hoặc đã thu hồi thì 404
`TOURNAMENT_RECORD_NOT_FOUND`.

Chỉ đếm ván đã công bố, vì người xem phải mở được từng ván đứng sau con số, còn bản nháp có thể thiếu hoặc sai. Ván thuộc
giải theo snapshot lúc công bố, đúng như bộ lọc `tournamentId` của `GET /games`; ván đã thu hồi không tính, và ván đang
công bố không đưa vào thùng rác được. Thống kê trong Admin đếm bản nháp nên có thể khác.

- `games` là số ván, `decided` là số ván có bên thắng, `blueWins` là số ván bên xanh thắng trong đó. `withBans` là số ván có
  ghi lượt cấm: tỷ lệ cấm của một tướng chia cho số này, không chia cho mọi ván, vì ván không ghi lượt cấm nào là chưa rõ
  chứ không phải không cấm.
- `averageSeconds` là trung bình làm tròn của các thời lượng đã biết; `longest` và `shortest` là `{id,seconds}` của ván dài
  nhất và ngắn nhất, bằng nhau thì lấy ván công bố sau. Để trống hoặc 0 giây là chưa biết; không ván nào biết thì bỏ cả ba.
- Tướng gộp theo `id`. Tướng chỉ ghi tên thì gộp theo tên (không phân biệt hoa thường); nếu trong giải đúng một tướng có
  `id` mang tên đó thì ghép vào, như Admin, còn lại đứng riêng và không có `id`. Tên lấy ở ván công bố mới nhất có tướng
  đó: tên trong danh mục chụp cùng ván, không có thì tên đã ghi. `code` và `iconUrl` lấy từ danh mục chụp cùng ván.
- `picks` là lượt chọn, `bluePicks` là phần ở bên xanh, `wins` là lượt chọn ở bên thắng. `bans` tính một lần cho mỗi bên của
  một ván, kể cả khi ghi hai lần; ô cấm trống bỏ qua.
- Tướng xếp theo chọn cộng cấm giảm dần, rồi lượt chọn giảm dần, rồi tên. `mvps` lấy từ MVP của từng ván, nhiều ván trước
  rồi theo `id` tuyển thủ, tối đa 10 người.
- `sourceCorrections` là các ván có điểm nguồn ghi sai, xem mục "Điểm nguồn ghi sai".

Trả `Cache-Control: max-age=300, public` và `ETag` như `/references`. Ván thuộc giải nào chỉ snapshot của ván mới nói, nên
tìm ván của một giải phải mở mọi snapshot. Service giữ bản đếm gần nhất của 64 giải trong bộ nhớ; mỗi lần gọi, một truy vấn
không mở snapshot nào (số ván đang công bố và lần công bố mới nhất) cho biết có ván vừa công bố hoặc thu hồi hay không, có
thì đếm lại giải đang được hỏi. `ETag` tính từ các ván của chính giải đó, nên ván của giải khác không làm đổi. Đo trên dữ
liệu giả (3.000 ván, mỗi snapshot 50 KB, giải có 330 ván): truy vấn kiểm tra dưới 1 ms. Thời gian đọc lại xem cuối mục "Bộ
trang bị của một tướng trong giải", vì cả ba câu trả lời đi cùng một lần đọc. Những yêu cầu cùng chờ một lần đọc dùng chung
lần đọc bắt đầu sau khi chúng tới, nên công bố hàng loạt không làm hàng chờ dài ra.

Trên Stream, thống kê là một tab của trang giải và chỉ hiện khi `games` lớn hơn 0; tab Tổng quan nêu mười tướng có mặt nhiều
nhất, hoặc được chọn nhiều nhất khi `withBans` nhỏ hơn `games`. Tab là một trang gồm ba nhóm Tướng, Ván đấu, Đội và
tuyển thủ; danh sách mọi tướng, mọi tuyển thủ, mọi MVP, phần tìm ván và trang riêng của một tướng, một đội mở trong bảng bên
phải (trên điện thoại là một trang phủ lên). Tab đếm cả giải, một giai đoạn hoặc một bản cập nhật trong giai đoạn. Số liệu
tuyển thủ và trang tướng dùng số liệu cuối ván (ADR-061, xem "Số liệu cuối ván trên Stream"). Con số trong tab được tính
trên máy người xem từ "Đội hình của mọi ván" và "Bộ trang bị của một tướng trong giải" bên dưới, và dẫn tới các ván nó đếm.
Trang liệt kê mọi ván (`/games`) bỏ, vì ván đã nằm trong trận của nó và trong thống kê; địa chỉ cũ chuyển hướng.

`GET /games` nhận thêm `heroId`: chỉ ván có người chọn tướng đó, bị cấm không tính. Kết hợp được với `tournamentId` và
`seriesId`; phân trang giữ nguyên. Tướng chỉ ghi tên thì không lọc được. Ván của trận diễn ra sau đứng trước, trong một trận
thì ván sau đứng trước, trận chưa rõ ngày đứng cuối; trước đây xếp theo lúc công bố, nên công bố hàng loạt làm lộn thứ tự.

### Đội hình của mọi ván

`GET /competitions/{id}/lineups` trả mọi ván đã công bố của một giải ở dạng gọn, để Stream tự tính thống kê theo giai đoạn,
bản cập nhật, đội, bên và tìm ván ngay trên máy người xem: một câu trả lời giữ cả mùa giải (đo trên 327 ván: 314 KB, khoảng
41 KB khi nén). Không nhận tham số; giải chưa công bố thì 404 như trên.

- `heroes` và `players` là hai danh sách; ván gọi tướng và tuyển thủ bằng vị trí trong danh sách. Tướng gộp như ở
  `statistics`; tướng không có `id` là tướng chỉ ghi tên. Mỗi `players` là `{id,name?}`: `name` là nickname trong ván công bố
  mới nhất có ghi, vì đội hình của giải không kể đủ người đã đấu.
- Mỗi ván: `{id,seriesId,number,winner?,seconds?,mvp?,blue?,red?}`. Mỗi bên: `{teamId?,picks,bans,stats?}`. `picks` là
  `{hero,lane?,player?,turn?,stats?}` xếp theo đường, `bans` là `{hero,turn?}` xếp theo lượt, một tướng cấm hai lần ở một bên
  tính một lần. `turn` là thứ tự trong mọi lượt của ván, chỉ có khi ván ghi thứ tự cấm chọn. Điều chưa biết thì bỏ trống, không
  suy ra. Ván mà hai bên đều không có `bans` nào là ván chưa ghi lượt cấm.
- `stats` là số liệu cuối ván (ADR-061): của tuyển thủ `{kills?,deaths?,assists?,gold?,damageDealt?,damageTaken?}`, của đội
  `{kills?,deaths?,assists?,gold?,towers?,dragons?,slayers?,bosses?}`. Chỉ có số đã đọc; không đọc được số nào thì bỏ cả
  `stats`. Từ 15/12/2026 câu trả lời có hình mới nên `ETag` đổi một lần.
- Giai đoạn, vòng, ngày và đối thủ lấy từ snapshot giải qua `seriesId`.

### Bộ trang bị của một tướng trong giải

`GET /competitions/{id}/heroes/{heroId}/builds` trả mọi lần tướng đó được chơi ở giải mà nguồn cho thấy phụ trợ, phù hiệu hay
trang bị: `{spells,enchantments,items,builds}`. Ba danh sách đầu là `{id?,name,iconUrl?,tier?}`; mỗi `builds` là
`{gameId,spell?,enchantment?,items,protective?,sold?}` gọi chúng bằng vị trí.

- `enchantment` là phù hiệu chính: ô của nhánh chính có cấp cao nhất đã ghi.
- `items` là trang bị chính, `protective` là trang bị bảo hộ, mỗi món giữ đến cuối ván hoặc đã bán, trừ món đã ghép lên món
  khác; `sold` là các món của cả hai loại đã bán trước khi hết ván (xem "Trang bị đã lên"). Ván chưa ghi `build` thì `items` là
  các ô đã thấy ở ảnh chụp trang bị cuối cùng, chỉ khi ảnh đó nằm trong một phút cuối ván; ảnh giữa ván không nói gì về cuối
  ván. Ảnh chụp có thể có món cấp 1 và một món hai lần.
- Tướng không ai chơi trả danh sách rỗng, không phải 404. Tên và ảnh lấy ở ván công bố mới nhất có phần đó.

Ba câu trả lời của một giải đi cùng một lần đọc: `Cache-Control`, cách giữ trong bộ nhớ và `ETag` như `statistics`, mỗi loại
một `ETag` riêng. Đo trên laptop với 2.007 ván đã công bố: lần đọc đầu của một giải 0,8 giây, các lần sau 13 ms.

### Số liệu của một tuyển thủ (15/12/2026)

Chủ dự án muốn dùng số liệu cuối ván để có thống kê và KDA của tuyển thủ, sát thương trung bình theo tướng. Trong một giải,
Stream tính từ "Đội hình của mọi ván". Qua mọi giải thì cần một câu trả lời riêng:

`GET /players/{id}/statistics` trả `{total,heroes,competitions,peers?}` cộng mọi ván đã công bố của các giải đã công bố có tuyển thủ
ngồi ở một vị trí. Không nhận tham số. Tuyển thủ chưa có ván nào trả các số 0 và hai danh sách rỗng, không phải 404.

- Mỗi bộ số là `{games,wins,scored,kills,deaths,assists,dealtGames,damageDealt,takenGames,damageTaken}`. `games` và `wins`
  đếm mọi ván; `scored` là số ván biết đủ hạ gục, chết và hỗ trợ, ba tổng đó chỉ cộng những ván này; `dealtGames`,
  `takenGames` là số ván biết sát thương gây ra, nhận vào. Trung bình mỗi ván chia cho đúng số ván của nó, không chia cho
  `games`.
- `heroes` là `{id?,code?,name,iconUrl?,numbers}`, chơi nhiều trước; tướng gộp như ở `statistics`. `competitions` là
  `{id,name?,numbers}`, giải có trận cuối cùng tuyển thủ đấu muộn hơn đứng trước (trận chưa có giờ thì tính lúc ván công bố).
- `peers` (22/12/2026) nói số của tuyển thủ đang ở mức nào: `{lane,players,kills,deaths,assists,kda}`, mỗi số là
  `{below,above,middle}`, tức bao nhiêu người thấp hơn, bao nhiêu người cao hơn và số đứng giữa. Chỉ so với người đi cùng
  đường, vì người chơi hỗ trợ hạ gục ít hơn hẳn người đi rừng. Mỗi tuyển thủ thuộc đường họ chơi nhiều nhất trong các ván
  biết đủ hạ gục, chết và hỗ trợ, tính trên mọi giải đã công bố. Tuyển thủ có dưới 5 ván như vậy không được so và không được
  đếm; đường có dưới 10 người thì không so. Khi không so được thì câu trả lời không có `peers`. (`LaneField`)
- Ván tìm bằng `published_facts.playerIds` (V055), nên chỉ mở snapshot của ván có tuyển thủ đó. Giải bị thu hồi thì ván của
  nó không còn được tính. Service giữ bản đếm của 256 tuyển thủ gần nhất; bản đếm đổi khi có ván hoặc giải được công bố, thu
  hồi. Số trung bình của mọi tuyển thủ (`LaneField`) phải mở mọi ván, nên các lượt hỏi cùng lúc chờ chung một lần đọc.
  `Cache-Control` và `ETag` như `statistics`; `ETag` tính từ các ván được đếm và từ `peers`.

### Số liệu cuối ván trên Stream (15/12/2026)

- Trang ván, và trang trận có video dưới khung video cho ván đang xem: phần "Số liệu cuối ván" khi ván có số liệu. Hai đội đặt
  cạnh nhau theo từng số (hạ gục, vàng, trụ, Rồng, Tà thần, BOSS), mỗi số một thanh hai màu; dưới là thẻ của từng đội với
  từng tuyển thủ: tướng, K/D/A, KDA, thanh sát thương gây ra và nhận vào so với người cao nhất ván.
- Thống kê giải, nhóm "Đội và tuyển thủ": ba thẻ dẫn đầu (KDA, sát thương gây ra mỗi ván, chịu đòn mỗi ván), chỉ hiện khi có
  ván đã đọc số liệu. "Cả N tuyển thủ" mở bảng mọi tuyển thủ (`view=players`): số ván, KDA, K/D/A mỗi ván, tham gia hạ gục, sát thương gây ra mỗi ván, phần sát thương của đội, sát thương nhận vào mỗi ván.
  Xếp theo một trong các số đó. Tuyển thủ có ít ván có số liệu hơn ngưỡng (1 ván; 3 ván khi giải có từ 10 ván; 5 ván khi
  từ 40 ván) đứng sau.
- KDA là (tổng hạ gục + tổng hỗ trợ) / tổng chết, tổng chết bằng 0 thì chia cho 1. Từ 22/12/2026, vì chủ dự án thấy "K/D/A"
  và "KDA" đứng cạnh nhau khó hiểu, trang tuyển thủ và thẻ tuyển thủ trong giải tách hạ gục, chết, hỗ trợ thành ba số có tên,
  và trang tuyển thủ ghi công thức ngay cạnh chữ KDA. Rê chuột hay chạm vào một số KDA bất kỳ thì thấy nghĩa của nó và phép tính bằng
  chính số của tuyển thủ đó (`score-words.ts`, `Kda`, `KdaWord`). Tham gia hạ gục chỉ tính ván biết hạ gục
  của đội. Phần sát thương của đội chỉ tính ván biết sát thương của đủ năm người.
- Từ 22/12/2026, vì chủ dự án thấy số đứng một mình không biết cao hay thấp, dưới hạ gục, chết, hỗ trợ và KDA của tuyển thủ có
  năm nấc và một chữ (`StatLevel`, `standing.ts`): rất thấp, thấp, trung bình, cao, rất cao. Mỗi nấc là một phần năm số
  người cùng đường mà tuyển thủ hơn; càng nhiều nấc sáng càng tốt, nên chết ít thì nhiều nấc và chữ là "ít", "rất ít". Rê
  chuột hay chạm vào thì thấy hơn bao nhiêu người, bao nhiêu phần trăm và mức giữa. Trang tuyển thủ so với mọi giải
  (`peers`); thẻ của tuyển thủ trong giải so với người cùng đường của giải đó, Stream tự tính từ "Đội hình của mọi
  ván", cùng ngưỡng 5 ván và 10 người.
- Chủ dự án muốn rê chuột vào mục nào cũng thấy mục đó tính ra sao. Từ 22/12/2026, mọi con số tính từ số cuối ván ở trang
  tuyển thủ, thẻ và bảng tuyển thủ của giải, ba thẻ dẫn đầu và trang tướng của giải đều nói hai dòng: dòng đầu là nghĩa
  ("Trung bình hạ gục 1,7 lần mỗi ván"), dòng sau là phép tính bằng chính số đã cộng ("78 hạ gục ÷ 47 ván có số cuối ván").
  Tỉ lệ thắng, tham gia hạ gục, phần sát thương và các số đếm cũng vậy. Ở trang tuyển thủ, rê vào tên của số hay vào số đều
  được. Chữ viết ở một chỗ (`score-words.ts`), giao diện dùng `Explained`, `ScorePerGame`, `DamagePerGame`, `WonShare`, `Kda`.
  Số có lời giải thích thì có gạch đứt mờ bên dưới để người xem biết (`hub-told`), chỉ dưới con số hay chữ chỉ mức, không
  dưới tên của số; chữ viết tắt vẫn không có gạch khi chưa rê vào.
- Trang riêng của một tướng: các số trung bình mỗi ván của tướng và năm tuyển thủ chơi tướng nhiều nhất cùng số của họ.
- Trang tuyển thủ (và trang công khai của tuyển thủ): "Thống kê thi đấu" từ `GET /players/{id}/statistics`: số ván đã ra sân,
  tỉ lệ thắng, KDA, K/D/A và sát thương mỗi ván, tướng đã chơi, theo giải. Khác danh sách đăng ký, đây là ván tuyển thủ đã
  thật sự ra sân. Từ 22/12/2026: có ván đã đọc số cuối ván thì hạ gục, chết, hỗ trợ mỗi ván và KDA đứng đầu, ở cả Tổng quan lẫn Thi đấu,
  kèm số ván dùng để tính khi ít hơn số ván đã ra sân; mỗi tướng và mỗi giải cũng ghi KDA. Số nào mới đọc được
  ở quá ít ván so với số ván đã chơi (cùng ngưỡng với bảng tuyển thủ của giải: 1, 3 hoặc 5 ván) thì không hiện; rê chuột hay
  chạm vào số thì thấy số ván dùng để tính. Thẻ của tuyển thủ mở trong tab Thống kê của giải ghi K/D/A mỗi ván của giải đó và K/D/A của từng ván.

## Trang bị đã lên (25/11/2026, sửa 28/11/2026)

Người dùng muốn ghi những trang bị một tuyển thủ đã lên, không bó theo sáu ô và không đặt nặng thời gian. Mỗi người của ván
có `build`, danh sách theo thứ tự lên. Ngày 28/11/2026 người dùng thấy ba chỗ "giữ đến cuối / đã đổi / tình huống" chưa đúng:
món có kích hoạt vẫn có thể là đồ chính (Giáp thống khổ, Liềm đoạt mệnh), Quả cầu băng sương trên tướng vật lý là đồ bảo hộ,
một món cấp 2 có thể được giữ lấy chỉ số đến cuối trận rồi mới lên cấp 3, và cuối trận tuyển thủ có thể bán món cộng dồn để lấy
món tốt hơn. Từ đó vai trò của món tách khỏi số phận của nó:

| Trường      | Ý nghĩa                                                                                                                                                                                                                                  |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `item`      | Trang bị, bắt buộc                                                                                                                                                                                                                       |
| `from`      | Các trang bị cấp thấp hơn đã ghép vào, cùng cấp chỉ khi công thức có món đó. Nhiều nhất 3, mỗi món ghi một lần, kể cả khi công thức cần hai. Món cấp 2 đã là một bước trước đó thì ghép vào món này lúc này, dù tuyển thủ giữ nó bao lâu |
| `replaces`  | Các bước trước đó đã bán để lấy món này, nhiều nhất 2. Mỗi món phải đã lên và còn giữ đến lúc đó; không thay chính nó. Không có trong JSON khi trống                                                                                     |
| `role`      | `CORE` đồ chính (mặc định) hoặc `PROTECTIVE` đồ bảo hộ, như hồi sinh hay món cứu người giữ nó trong một lúc. Món có kích hoạt không tự là bảo hộ                                                                                         |
| `sold`      | Món đã bán mà không ghi lấy món nào; chỉ có trong JSON khi `true`                                                                                                                                                                        |
| `atSeconds` | Giây trong ván khi đã có món đó, chỉ ghi khi biết; các bước có giờ không đi lùi                                                                                                                                                          |

- Không ai ghi số phận của món; nó đọc ra từ các bước sau (`BuildPath`): món có bước sau ghép từ nó là đã nâng lên, món có bước
  sau thay nó hoặc có `sold` là đã bán, còn lại giữ đến cuối ván. Sáu ô cuối ván là các món giữ đến cuối, nên không quá 6
  (`build.held.maximum`).
- Chỉ ghi trang bị cấp 2 và 3; mua lại đúng món đã ghi thì không ghi thêm. Nhiều nhất 24 bước; một món không ghép từ chính nó.
  Cấp của trang bị, cấp của món ghép so với trang bị và việc có trong patch của ván được kiểm tra khi công bố.
- Danh sách trống là chưa ai ghi và không có trong JSON. Khi đó bộ trang bị của tướng đọc ảnh chụp lúc kết thúc ván, còn trang
  của ván hiện ảnh chụp kèm mốc của nó. Ảnh chụp sáu ô và giao dịch mua bán theo giây vẫn giữ nguyên cho nguồn có chúng.
- Danh sách ghi trước 28/11/2026 có `place` thay cho `role`; dịch vụ đọc `KEPT` là `CORE`, `SITUATIONAL` là `PROTECTIVE`, còn
  `REPLACED` là đã nâng lên khi một bước sau ghép từ nó, ngoài ra là đã bán. Lần lưu sau ghi theo kiểu mới, không có `place`.
  Lúc đổi, 0 trong 2.007 ván đã công bố có `build`, nên không có migration.
- Mục của danh mục trang bị (`Reference`) có `components`: các món ghép thành nó theo công thức Wiki đã xác minh, để Admin gợi
  ý "lên từ" và "nâng lên". Món không có công thức thì bỏ trường. Snapshot của ván không giữ `components`. Từ 28/11/2026 mục còn
  có `active` khi Wiki ghi món có hiệu ứng kích hoạt (`effects[].activation = ACTIVE`), để Admin và Stream gắn dấu ⚡; snapshot
  giữ trường này, và không có trong JSON khi `false`.
- Từ 29/11/2026 mục trang bị còn có `shop {category, row, column, variant?}`: nhóm của shop trong game (mã nhóm trang bị của
  Wiki như `cong`, `phep`) và ô của nó theo `shopPositions` của Wiki, ưu tiên ô thuộc chính nhóm của món; món chưa có ô chỉ
  có `category`. Danh mục có thêm `itemCategories [{code, name, iconUrl?}]` theo thứ tự của Wiki, đọc từ
  `/api/wiki/v1/item-categories` theo locale của ván. Admin dùng hai trường này để chọn món theo nhóm như shop trong game.
  Snapshot của ván không giữ hai trường này.
- Mục ngọc của danh mục (`Reference`) có `statKeys` (mã các chỉ số ngọc cho, để xếp ngọc giống nhau cạnh nhau) và từ
  11/12/2026 có `stats [{key, value, unit?}]`: mỗi viên cho bao nhiêu của từng chỉ số, đọc từ `content.stats` của Wiki, để
  Admin (ghi trận) và Stream cộng tổng chỉ số của bảng ngọc như game. Snapshot của ván giữ cả hai; snapshot cũ hơn không có
  `stats` thì chỉ hiện cấp bảng ngọc (tính từ `tier`), không hiện tổng. Mục khác không có hai trường này.
- `GET /admin/build-roles?heroId=` (`tournament:read`) trả `{items: {itemId: role}}`: vai trò ghi gần nhất của mỗi món, cho
  tướng này trước, không có thì cho tướng bất kỳ, trong mọi ván chưa xóa. Admin lấy nó làm vai trò mặc định khi thêm món;
  món chưa ai ghi là `CORE`.
- `build` nằm trong jsonb của ván nên không cần migration; ván cũ đọc là danh sách trống.
- Chỉ khi chưa ván nào có `build` mới quay lui được về bản phát hành chưa biết trường này, vì bản đó từ chối trường lạ và trả
  500 cho ván có `build`; đã có thì sửa bằng một commit mới. Bản trước 28/11/2026 không biết `role`, `replaces`, `sold` và
  `active`, nên cũng không quay lui về đó được khi đã có ván ghi theo kiểu mới.

## Gợi ý build khi ghi ván (01/12/2026, ADR-043)

Trình ghi gợi ý phụ trợ, phù hiệu, bảng ngọc và trang bị cho tướng của tuyển thủ đang mở, để chọn bằng một lần bấm thay vì
tìm trong cả danh mục.

- Nguồn, mỗi phần tự lùi: các ván đã ghi của chính tướng đó (`HERO`), không có thì tướng giống nó theo lớp, đặc điểm bộ kỹ
  năng và đường của Wiki (`RELATED`), không có nữa thì tướng cùng lớp hoặc cùng đường (`NATURE`). Món được nhiều ván lấy nhất
  đứng đầu, bằng nhau thì món của ván gần nhất.
- Chỉ gợi ý món có trong danh mục của ván; bảng ngọc và trang bị chỉ cấp 3. Ván đang ghi không tính.
- Trang bị đọc từ `build`, ván chưa có `build` thì từ các ô đã biết của ảnh chụp.
- Admin hiện dải "Gợi ý" ở mỗi phần, với dòng nguồn ("4 trận của Valhein", "Tướng giống: …", "Theo vai trò: …"). Phù hiệu có
  nút "Cả bộ", bảng ngọc có nút "Cả bảng"; cả hai hỏi trước khi thay cái đã ghi. Danh mục trang bị có nhóm "Gợi ý".
- `GET /admin/build-suggestions` (`tournament:read`, bảng API dưới) trả từng phần `{basis, games, heroes, picks, combos?}`.
  Chỉ đọc, không cần migration.

## Bảng build khi ghi ván (01/12/2026)

Người dùng yêu cầu ngày 01/12/2026: gộp phần ghi phụ trợ, phù hiệu, bảng ngọc và trang bị thành một giao diện, mỗi thứ ở
đúng chỗ của nó, không bày hết ảnh ra; bỏ phần ghi trang bị cuối ván, gộp vào trang bị đã lên và không cần mốc thời gian.

- **Admin:** một bảng build cho tuyển thủ đang mở (phụ trợ, năm ô phù hiệu, vòng ngọc, trang bị đã lên). Bấm một chỗ thì
  phần đó mở bên dưới; mỗi ô chỉ mở lựa chọn hợp với nó, thành khung nổi trên máy tính và tấm kéo lên trên điện thoại.
- Từ 10/12/2026 các phụ trợ bày sẵn trên máy tính, bấm một lần là ghi; trên điện thoại vẫn là một ô mở tấm kéo lên.
- Bỏ chế độ "Đủ năm ô" và nút chọn nhánh chính: năm ô luôn hiện, nhánh chính theo phù hiệu đã ghi.
- Bỏ khối "Cuối ván" và phần gập "Mốc trang bị theo thời gian" khỏi trình ghi. Món của ảnh chụp phút cuối đứng trong
  "Trang bị đã lên" như đã lên khi chưa có `build`, và tính là đã ghi trong tiến độ. Không đổi dữ liệu hay API: ảnh chụp và
  giao dịch cũ vẫn giữ nguyên, Stream vẫn đọc như trước.

### Hai ô phù hiệu phụ (02/12/2026)

Người dùng báo ngày 02/12/2026: ô phụ cho chọn cấp II ngay khi chưa có cấp I. Chủ dự án chốt theo luật trong game (17/149
bộ "Đề cử Pro" chụp từ game trên Wiki dùng cấp I của hai nhánh khác nhau, ví dụ Arduin: Siêu hồi máu + Hấp huyết).

- **Admin:** hai ô phụ có thứ tự. Phụ I chỉ nhận cấp I của nhánh khác nhánh chính. Phụ II khóa với dòng "Chọn Phụ I
  trước" cho tới khi có Phụ I, rồi chỉ mở cấp II cùng nhánh với Phụ I và cấp I của các nhánh khác. Không có hai cấp II
  hay hai cấp I cùng nhánh. Đổi Phụ I sang nhánh khác hoặc bỏ Phụ I hỏi trước khi bỏ cấp II đi cùng nó. Phù hiệu lộ qua
  biểu tượng theo cùng luật. "Cả bộ" ở dải gợi ý bỏ qua bộ sai luật. Mục cũ không vừa hai ô hiện riêng với nhãn "sai
  luật" để bỏ.
- **Dịch vụ:** `GameRules` đã giữ đúng luật này (cùng nhánh là cấp I và II, khác nhánh là hai cấp I), không đổi.
  Dữ liệu thật ngày 02/12/2026: 6 tuyển thủ trong 19.539 ván có phù hiệu phụ, đều là một cấp I, không ván nào sai luật.

## Trang danh sách giải (11/12/2026, làm lại 22/12/2026)

Chủ dự án yêu cầu ngày 11/12/2026: sửa trang danh sách giải của Admin cho dễ ghi, dễ hiểu, dễ theo dõi và dễ thao tác, như
đã làm với phần ghi ván. Ngày 22/12/2026 trang gộp hai cách xem và năm bộ lọc thành một trang. Không có migration.

- **Đang làm** đứng đầu: giải đang diễn ra với số trận đã có kết quả, nút "Ghi ván tiếp theo" (ván đầu tiên còn thiếu, như
  "Ghi tiếp" của tab Ghi ván) và nút Lịch; rồi giải có trạng thái sai lịch, sửa bằng một lần bấm và có Hoàn tác; rồi giải
  sắp tới.
- **Giải sắp tới** (28/12/2026) xếp theo tháng bắt đầu, mỗi tháng có giải là một cột, tháng gần nhất đứng đầu và ghi còn bao
  lâu. Mỗi giải một dòng: biểu tượng, tên hệ thống giải (tên dài thì dùng tên viết tắt), cờ khu vực, và ngày bắt đầu khi đã
  có ngày. Trong một tháng, hạng cao đứng trước. Phần chưa diễn ra của một giải có dòng riêng ngay dưới giải chính. Điện
  thoại xếp các tháng cạnh nhau để vuốt ngang.
- **Giải của Honor of Kings** trong lộ trình (KWS, KWC, KIC) cũng có mặt ở các tháng ấy, đứng sau mọi giải của trang và kèm
  chữ "HoK" (chủ dự án yêu cầu 28/12/2026). Đây không phải bản ghi, nên trỏ hoặc bấm chỉ hiện thẻ ghi trò chơi, thời gian và
  "Chưa có trang"; bảng các mùa không có chúng. Qua tháng của giải thì dòng tự biến mất.
- **Mọi mùa giải** trong một bảng: mỗi hệ thống giải một hàng, mỗi năm một cột, trong ô là các mùa của năm đó. Mỗi mùa ghi
  tên ngắn ("Đông", "Hè", "Mùa 4"; tên tiếng Anh Winter, Summer, Spring đọc là Đông, Hè, Xuân) và phần trăm đã ghi: đủ từ
  85%, dở từ 60%, dưới đó còn nhiều. Giải không thuộc hệ thống nào có hàng riêng. Từ
  28/12/2026 các hàng xếp theo khu vực, giải quốc tế đứng đầu; các mùa trong một năm luôn xếp mới nhất trước; mùa chưa diễn
  ra ghi lúc bắt đầu ("T2", hoặc "20/2" khi đã có ngày) thay cho phần trăm.
- Trỏ vào một mùa thì hiện trạng thái, nhà vô địch, phần trăm từng phần (bấm vào là mở các ván thiếu phần đó), ván chờ
  xuất bản lại và menu của giải. Bấm thì mở giải. Điện thoại không trỏ được nên chạm mở phần đó trong tấm trượt, trong có
  "Mở giải".
- **Ô tìm** thay các bộ lọc: mỗi từ khớp với tên, mã, hệ thống giải, khu vực, năm, hạng, trạng thái hoặc tên một phần
  (`?q=`). Đang tìm thì bảng đổi thành danh sách, chọn được nhiều giải để sửa hàng loạt.
- **Ô "Đang xem"**: phần trăm của mọi phần hay của một phần (`?measure=`; lúc đó bấm một mùa mở thẳng các ván thiếu phần
  ấy), hoặc chỉ các giải còn một loại việc (`?work=`): có ván sửa sau khi xuất bản, thiếu ván so với tỷ số, trạng thái sai
  lịch, chưa công khai. Loại không còn giải nào thì không hiện.
- Thể thức, Nhập dữ liệu và Thùng rác nằm trong menu ⋯.

**Cách tính.** `GET /admin/tournaments/recording` đếm cho mỗi giải số ván đã ghi, số ván mà tỷ số của các trận đếm nhưng
chưa ai ghi (`missing`), và với từng phần là ván đã có bao nhiêu phần đó. Chủ dự án hỏi ngày 23/12/2026 vì sao rất ít giải
gần 100%: trước đó một phần chỉ được tính khi đủ cả mười ghế, nên ván thiếu một tuyển thủ cũng tính 0. Từ V053 mỗi ván
góp từ 0 đến 1:

- **Tuyển thủ, phụ trợ, phù hiệu, bảng ngọc, trang bị:** số ghế đã có chia mười; chín người có tuyển thủ là 0,9 ván.
- **Cấm chọn:** mười tướng cộng các lượt cấm mà ván phải có, mỗi thứ một phần bằng nhau. Từ 2019 mỗi bên cấm bốn tướng.
  Trước 2019 mỗi bên cấm bằng số lượt nhiều nhất mà một ván của cùng trận đã ghi (tối đa bốn), vì năm 2018 có giai đoạn
  cấm 2, 3 hay 4 tướng, còn nguồn của 2017 hầu như không ghi lượt cấm (xem "Giải thể thức cũ và giải mất video"); trận
  không ván nào ghi lượt cấm thì chỉ cần mười tướng. Bảng Ghi ván và màn ghi trận đếm lượt cấm theo cùng cách này.
- **Kết quả:** đội thắng và thời lượng, mỗi thứ nửa ván. **MVP:** có hay không.
- **Trận không còn video:** ván không có video riêng không bị đòi phần chỉ video mới cho thấy (cấm chọn, tuyển thủ, phụ
  trợ, phù hiệu, bảng ngọc, trang bị). Phần nào ván đã có, kể cả mới có một ít, thì được tính đúng bằng phần đó, nên chỗ
  trống không ai điền được không bao giờ kéo phần trăm xuống. Ván chỉ có trong tỷ số của trận đó cũng chỉ bị đòi kết quả
  và MVP. Trận nào thuộc loại này: xem "Trận không còn video (26/12/2026)".

`due` cho biết mỗi phần được tính trên bao nhiêu ván: các ván đã ghi và các ván chỉ có trong tỷ số, trừ những ván không bị
đòi phần đó. Phần trăm của một phần là tổng đã có chia `due`; phần không còn ván nào phải ghi thì không có phần trăm. "Tất
cả" là trung bình các phần còn được tính. Giải trước 2021 không tính phụ trợ, phù hiệu, bảng ngọc và trang bị; giải
2021–2025 không tính bảng ngọc. Chủ dự án lưu ý ngày 23/12/2026 rằng phát sóng chỉ hiện chi tiết bảng ngọc từ 2026 và
chỉ ở một số giải (AIC 2026, ĐTDV Mùa Đông 2026, trong đó vài trận có thể không hiện), và giải sau này có thể có. Nên từ
2026 bảng ngọc chỉ được đòi ở giải có ít nhất một ván đã đọc được bảng ngọc (`PARTIAL` hay `KNOWN`, V054); giải khác
không có phần trăm bảng ngọc thay vì 0%. Ghế ghi `NOT_SHOWN` (phát sóng không hiện) vẫn tính là đã ghi. Ghế chỉ có phù
hiệu chính cấp 3 (`PARTIAL`) đã tính đủ, vì đa số phát sóng chỉ hiện phù hiệu chính. Trang bị tính từ 2021. `changed` là
ván ghi lại sau khi xuất bản hơn 2 giây. Những gì mỗi ván đã có được lưu sẵn trong cột sinh ra `recorded_seats` (V053,
thay `recorded_parts` của V050), nên máy chủ đếm mà không mở nội dung ván nào. Admin vẫn đọc riêng và không chờ nó mới
hiện bảng.

## Theo dõi và ghi ván (10/12/2026)

Chủ dự án yêu cầu ngày 10/12/2026: Admin khó ghi, khó hiểu, khó theo dõi và khó thao tác. Thay đổi chỉ ở giao diện Admin,
không thêm endpoint hay migration.

**Theo dõi: tab "Ghi ván".**

- Bảng có một hàng cho mỗi ván, gom theo trận, trận đấu trước đứng trước; trận chưa tới giờ và chưa có tỷ số không hiện.
  Số ván mà tỷ số đếm nhưng chưa ai ghi có hàng "Chưa ghi ván n".
- Mỗi cột là một phần: video, cấm chọn, thứ tự chọn, tuyển thủ, phụ trợ, phù hiệu, bảng ngọc, trang bị, diễn biến, MVP,
  kết quả. Ô xanh là đã có, ô vàng là có một phần (ghi rõ `9/10`), ô nét đứt là chưa ghi. Phần mà giai đoạn của giải không
  ghi (xem quy ước theo năm) không có cột.
- Đầu cột ghi số ván đã có trên tổng số; bấm vào thì chỉ còn các ván thiếu phần đó. Lọc thêm theo đội, còn thiếu, chờ xuất
  bản, đã sửa sau khi xuất bản. Bấm một ô mở đúng ván và đúng chỗ ghi phần đó.
- "Ghi tiếp" mở ván thiếu đầu tiên của danh sách đang xem. Tab này thay bộ lọc "ván thiếu tuyển thủ" của lịch.
- Điện thoại: mỗi trận một khối, mỗi ván nêu bằng chữ các phần còn thiếu.

**Ghi: màn ghi trận.**

- Dưới các thẻ ván là dải "Còn thiếu": các phần ván đang mở còn thiếu và số đã có; bấm một phần thì mở công cụ ghi nó. Phần
  bắt buộc có màu cảnh báo. Trước khi biết mười tướng, dải chỉ nêu cấm chọn.
- Khung ghi từ 740px để bảng hai đội và trình ghi một tuyển thủ cạnh nhau; hẹp hơn thì trình ghi thay chỗ bảng. Kéo mép khung
  ghi để đổi bề ngang, trình duyệt nhớ bề ngang đó; bấm đúp trở về mặc định.
- Dải mười tuyển thủ cho thấy hình của phần đang ghi ở từng người. Ô trống của phụ trợ và phù hiệu có biểu tượng mờ.
- Thẻ ván đã sửa sau khi xuất bản mang biểu tượng bút; tam giác cảnh báo chỉ còn dùng khi mốc video có vấn đề.

**Thao tác.**

- Ghi xong phụ trợ, phù hiệu hoặc bảng ngọc của một người thì mở người kế còn thiếu phần đó (có thể tắt, trình duyệt nhớ);
  hết người thì nút chuyển sang phần kế. Trang bị không có điểm dừng nên chỉ có nút "Người kế". Sửa một phần đã đủ thì ở lại.
- "Ván kế" mở ván kế còn thiếu của giải, ở trận này hoặc trận sau; vào từ bảng đang lọc một phần thì tìm ván thiếu phần đó.
- Đường dẫn của màn ghi nhận `part` (mã bước ghi, ví dụ `spells`) để mở sẵn phần đó.

## Lấy thông tin từ ảnh khi ghi ván (03/12/2026, ADR-045)

Chủ dự án yêu cầu ngày 03/12/2026: trong trình ghi, bấm "Lấy thông tin" để chụp khung video (mặc định cả khung, kéo gọn
được), lấy nhanh tướng, trang bị, phù hiệu, phụ trợ có trong ảnh rồi kéo thả vào đúng chỗ; bảng ngọc chỉ khi màn hình có
tên ngọc. Không dùng AI bên ngoài, không gắn với bố cục màn hình nào, để sau này đọc được cả ảnh người dùng tải lên.

- **Dịch vụ:** `image-reader` (`infra/image-reader`) tìm biểu tượng của danh mục ở bất kỳ chỗ và cỡ nào trong ảnh (từ 18 điểm
  ảnh hoặc 1,65% cạnh dài), so cả trang phục của tướng; tên bảng ngọc đọc bằng Indra OCR khi có `text`. Mỗi thứ có `score`,
  `sure` và `alternatives` (thứ vẽ giống hệt, như các bậc của một phụ trợ).
- `POST /admin/image-readings` (`tournament:write`, bảng API dưới) nhận ảnh PNG, JPEG hoặc WebP tối đa 8 MB với tham số danh
  mục của ván, trả tham chiếu của danh mục. Chỉ đọc, không lưu ảnh, không cần migration.
- **Admin:** nút "Lấy thông tin" ở trình ghi. Trên Chrome máy tính nó chia sẻ chính tab, cắt theo khung video và giữ luồng
  tới khi rời trận; ở đâu cũng dán hoặc chọn được ảnh. Ảnh mở với vùng là cả khung và đọc ngay; kéo một vùng nhỏ hơn thì đọc
  lại vùng đó. Kết quả nhóm theo loại, thứ chưa chắc có viền nét đứt; kéo thả (hoặc chạm rồi chạm chỗ đặt trên điện thoại)
  vào ô cấm/chọn, trang bị đã lên, phù hiệu, phụ trợ, bảng ngọc của tuyển thủ đang mở. Thả vào chỗ đã có thì hỏi trước khi
  thay; thả sai loại thì không nhận.
- `IMAGE_READER_URL` trống thì nút báo dịch vụ đang tắt (503 `TOURNAMENT_IMAGE_READER_UNAVAILABLE`).

## Công bố ván còn thiếu dữ liệu (25/11/2026)

Trước đây ván phải đủ tuyển thủ, phụ trợ và bốn lượt cấm mỗi bên mới công bố được, nên 1.281 trong 2.007 ván có đủ mười tướng
của năm 2026 không lên được trang công khai. Người dùng muốn công bố trước, bổ sung sau. Từ nay:

- **Chặn công bố:** thiếu trận, số ván, thị trường, ngôn ngữ, hai bên có đội, năm người mỗi bên có tướng và đường; phù hiệu hay
  ngọc đánh dấu đã rõ mà chưa đủ; ảnh chụp trang bị chưa đủ sáu ô; mọi dữ liệu sai (trùng tướng, trùng người, tướng đã bị
  cấm, đội không thuộc trận, mục không có trong patch kể cả ở phù hiệu và ngọc mới thấy một phần, thời điểm ngoài ván…). Tướng
  bị cấm ở một lượt cấm chọn phải có trong các tướng bị cấm của bên đó, vì thống kê đếm ở đó.
- **Không chặn:** tuyển thủ, phụ trợ, lượt cấm mà nguồn không cho thấy. `missingFields` không báo các mục này nữa; mục đã ghi
  thì vẫn phải đúng, ví dụ phụ trợ phải có trong patch.
- **Admin:** ván đủ để công bố nhưng chưa đủ dữ liệu là nhóm riêng "công bố được, còn thiếu", có nút xuất bản riêng và nói rõ
  thiếu gì. Riêng Admin còn giữ lại ván chưa ghi bên thắng; API không chặn. Sau khi công bố, trận vẫn liệt kê phần còn
  thiếu để bổ sung rồi xuất bản lại.
- **Stream:** phần thiếu hiện là chưa rõ, không suy ra.

## Giải thể thức cũ và giải mất video (18/12/2026)

Người dùng chọn cách này ngày 18/12/2026, sau khi xem dữ liệu thật: nhiều giải cũ không đấu theo cấm chọn toàn cục bốn
tướng cấm mỗi bên, và một số kênh chính thức đã ẩn hoặc xóa video phát sóng, nên không ghi được tướng, KDA hay trang bị.

- **Mốc của dữ liệu thật:** 2017 hầu như không ghi lượt cấm; 2018 có giải 2, 3 hoặc 4 lượt cấm mỗi bên tùy giai đoạn; từ
  2019 là 4. Cấm chọn toàn cục bắt đầu từ ĐTDV Mùa Xuân 2019, GCS Summer 2019 và AIC 2019. Vẫn có giải sau đó cho chọn
  lại tướng, như APL 2020 và các trận giao hữu trước mùa của GCS.
- **Luật của giải:** `draftRule` của từng giai đoạn (xem "Luật và phiên bản của giai đoạn") được ghi cho mọi giải đọc được
  từ dữ liệu: `STANDARD` cho giải trước 2019 và giải có đội chọn lại tướng trong loạt ngoài ván cuối; `GLOBAL` cho giải
  từ 2019 không có lần chọn lại nào; giải không đủ dữ liệu để biết thì để trống. `repeatPicksAllowed` của từng loạt được
  sửa cho khớp với luật của giải.
- **Thống kê:** giải mà mọi giai đoạn là `STANDARD` không có tab thống kê trên Stream; phần thể thức nói lý do. Kết quả,
  lịch đấu và đội hình từng ván vẫn hiện như cũ.
- **Mất video:** giải có thêm `videosLost` (chỉ giữ `true`): video phát sóng không còn trên kênh. Với ván không có video
  riêng của giải đó, Admin không đòi những gì chỉ video mới cho thấy (lượt cấm chọn, tướng, tuyển thủ, phụ trợ, phù hiệu,
  ngọc, trang bị, diễn biến). Ván còn thiếu tướng vẫn không công bố được như trước, nhưng được đếm riêng là "ván không
  còn video" thay vì "chưa xuất bản được", không tính vào tiến độ xuất bản và không làm giải bị coi là thiếu tướng trong
  danh sách giải. Admin sửa trường này trong thông tin giải ("Video phát sóng").
- **Máy đọc video:** video của 2017–2019 và của các giải cho chọn lại tướng được rút khỏi hàng đợi.

## Trận không còn video (26/12/2026)

Chủ dự án quyết định ngày 26/12/2026: thiếu link video ở các giải trước 2023 là chấp nhận được và không tính vào phần
trăm, và cần chỗ ghi một trận không có video vì kênh có thể đã ẩn hoặc xóa. Trước đó chỉ đánh dấu được cả giải
(`videosLost`), nên một trận mất video trong giải còn video vẫn bị đòi mãi.

- **Trận được miễn video** khi có một trong các điều sau:
  1. giải có `videosLost`;
  2. trận có `videoLost` (chỉ giữ `true`) và chưa có video;
  3. giải trước 2023 và trận chưa có video. Không cần đánh dấu gì.

  "Chưa có video" là `sourceUrl` của trận không phải link YouTube; trang nguồn như Liquipedia không phải video. Năm là năm
  của giải, chưa có năm thì lấy ngày bắt đầu. Trận gắn lại video thì dấu `videoLost` hết tác dụng, và Admin bỏ dấu khi lưu.
- **Ván của trận đó** mà không có video riêng thì không bị đòi những gì chỉ video mới cho thấy, như ở "Giải mất video". Ván
  có video riêng vẫn được đòi đủ. Ván còn thiếu tướng vẫn không công bố được, và được đếm riêng là "ván không có video".
- **Admin:** mục Video của trận có ô "Không còn video: kênh đã ẩn hoặc xóa". Đánh dấu thì link video đã hỏng được gỡ, còn
  link trang nguồn giữ nguyên. Bảng nhập nhanh có nút cùng việc ở cuối mỗi dòng, để đánh dấu nhiều trận trong một lần lưu.
  Bộ lọc "Chưa có video" của lịch bỏ qua trận đã đánh dấu và trận mà mọi ván đã có video riêng; trận như vậy cũng không
  có chỗ đánh dấu, vì vẫn còn video. Màn ghi trận ghi "Trận không còn video".
- **Không đổi:** cấp giải vẫn tính số ván còn video để xem lại như trước (ADR-078), và Stream không hiện dấu này.

## Ván đang cấm chọn của trận đang đấu (07/12/2026)

Người xem muốn thấy từng lượt cấm chọn ngay khi Admin ghi, không phải chờ cả mười tướng. Từ nay:

- **Công bố được khi còn cấm chọn:** trận đang đấu (`MatchPlay.inPlay`: từ 1 giờ trước giờ đấu tới 12 giờ sau, khi tỷ số
  chưa chốt BO; cùng khung với `@aov/ui/lib/match-in-play` của Admin và Stream) và ván đã ghi ít nhất một lượt thì tướng
  còn trống của đội hình (`GameRules.openPick`) không chặn công bố. Mọi lỗi khác vẫn chặn như trước: mỗi bên vẫn phải có
  năm người, mỗi người một đường.
- **Đánh dấu:** snapshot của lần công bố đó có `drafting: true`. Lần công bố sau khi đủ mười tướng là ván thường
  (`drafting` false). Trận đã chốt tỷ số hoặc ngoài khung giờ thì luật cũ: thiếu tướng là chặn.
- **Ai thấy:** chỉ `GET /games?seriesId=` (trang trận) trả ván đang cấm chọn. Danh sách ván không có `seriesId`, tổng quan
  giải và trận (`PublishedOverviewRepository`), `GET /competitions/{id}/statistics` và `/lineups` bỏ qua nó, nên thống kê
  chỉ đếm ván khi đủ mười tướng, và chỉ đếm thắng thua khi ván đã có bên thắng.
- **Stream:** trang trận hiện các lượt đã ghi; lượt cấm chưa tới là ô trống "Chưa tới lượt cấm". Admin tự công bố lần lưu
  sau 3 giây khi trận đang đấu, Stream đọc lại mỗi 5 giây.

## Mốc chốt không có mốc bắt đầu (13/12/2026, ADR-059)

Ván đọc từ video trước 2026 chỉ có mốc chốt đội hình (`draft.lockedSecond`), không có mốc bắt đầu cấm chọn
(`draft.startSecond`). Từ nay mốc chốt đứng một mình được:

- Backend chỉ bắt mốc chốt sau mốc bắt đầu khi có cả hai (`draft.lockedSecond.range`); mỗi mốc vẫn phải trước lúc vào
  trận (`draft.startSecond.afterGameStart`, `draft.lockedSecond.afterGameStart`).
- Admin cho đặt mốc chốt khi chưa có mốc bắt đầu và cho bỏ mốc bắt đầu khi đã có mốc chốt.
- Stream chỉ dựng đoạn cấm chọn khi ván có mốc bắt đầu.

## Thống kê cuối ván (15/12/2026, ADR-061)

Bảng thống kê cuối trận của buổi phát được ghi vào ván:

| Chỗ                            | Trường                         | Ý nghĩa                                                 |
| ------------------------------ | ------------------------------ | ------------------------------------------------------- |
| `sides[].participants[].stats` | `kills`, `deaths`, `assists`   | K/D/A của tuyển thủ                                     |
|                                | `gold`                         | Vàng của tuyển thủ, khi bảng có (TEPL)                  |
|                                | `damageDealt`, `damageTaken`   | Sát thương gây ra và nhận vào                           |
| `sides[].stats`                | `kills`, `deaths`, `assists`   | K/D/A của đội                                           |
|                                | `gold`                         | Vàng của đội                                            |
|                                | `towers`                       | Số trụ đội đã phá                                       |
|                                | `dragons`, `slayers`, `bosses` | Số Rồng, Tà thần và mục tiêu bảng gọi BOSS mà đội đã hạ |

- Số ghi như bảng chiếu: `43.3k` là 43300, `27k` là 27000. Số không có hoặc không đọc chắc là `null`; `stats`
  vắng khi chưa có số nào.
- Mỗi số không âm. Đếm tối đa 200, vàng tối đa 1.000.000, sát thương tối đa 10.000.000; số vượt báo
  `….stats.<trường>.range`. Thống kê không bắt buộc khi công bố.
- Admin và Stream chưa hiện các số này. Admin giữ chúng khi lưu ván vì nó chép nội dung ván khi sửa.

## Tuyển thủ trùng tên và gộp hồ sơ (20/11/2026)

Lần nhập Liquipedia ngày 05/11 tạo một hồ sơ cho mỗi cách viết tên mà trang giải dùng: "Kiral" và "KiraL", "Anh Duy"
và "AnhDuy", "01.30" và "01:30". Khi mã đã có, script thêm hậu tố quốc gia (`kiral-vn`) thay vì dùng hồ sơ có sẵn,
nên một người có hai hồ sơ, đội hình và ghế chia ra hai nơi. Ngày 20/11 còn 49 cặp như vậy trên dữ liệu thật; không
cặp nào cùng ngồi trong một ván.

### Tên trùng khi tạo

- Hai tên là một khi `tournament.name_key` (V023) giống nhau: gấp như `normalize_reference_search` rồi bỏ mọi ký tự
  không phải chữ hay số. "Anh Duy", "AnhDuy" và "anh-duy" là một tên; "7K²" và "7K2" thì không.
- `POST /admin/players` từ chối (409 `TOURNAMENT_PLAYER_SAME_NAME`) khi tên thi đấu hoặc một tên gọi khác của hồ sơ
  mới trùng tên thi đấu hoặc tên gọi khác của một tuyển thủ chưa xóa cùng quốc gia. Lỗi kèm `players`
  [{id,code,nickname,country}], tối đa 5 hồ sơ.
- Người trùng tên thật thì gửi lại với `?allowSameName=true`. Hồ sơ không có quốc gia không bị kiểm tra.
- Sửa hồ sơ không kiểm tra; hồ sơ do page cộng đồng tạo cũng không, vì page đã chọn hồ sơ của mình.
- Trang cá nhân đã công bố trả thêm `historyTeams`: đội đứng sau từng trang đội mà bước sự nghiệp nối tới. Phần lớn trang
  đội chưa công bố nên `/pages/{id}` của chúng trả 404; Stream mở đội theo địa chỉ trong danh sách tên công khai
  (`/teams/{id}`), và để chữ thường khi không có đội đó ở giải nào.
- Script nhập phải tra hồ sơ có sẵn theo tên và quốc gia trước, và coi 409 là "đã có", không thêm hậu tố để tạo mới.

### Gộp hai hồ sơ của một người

`POST /admin/players/{id}/merge {version,intoId,intoVersion}` gộp hồ sơ `{id}` vào `intoId` trong một giao dịch:

1. Từ chối khi hai hồ sơ cùng ngồi trong một ván (400, đó là hai người) hoặc khi version lệch. Từ 24/12/2026 hồ sơ
   đã có trong ván đã công bố, lịch sử công bố hay bản công bố kế hoạch giải vẫn gộp được (xem "Tên ở giải").
2. Dòng đội hình: dòng của hồ sơ bị gộp ở cùng giải và đội với một dòng chưa xóa của hồ sơ giữ lại thì vào thùng
   rác; các dòng khác chuyển sang hồ sơ giữ lại và ghi tên thi đấu của hồ sơ bị gộp vào `shownName`, trừ khi dòng đã
   có tên ở giải hoặc hai tên thi đấu là một tên theo `name_key`.
3. Ghế và MVP của ván, MVP của trận, giải thưởng của giải: id của hồ sơ bị gộp được thay bằng id hồ sơ giữ lại, kể cả
   trong bản ghi đã ở thùng rác. Kế hoạch giải và lịch sử sửa kế hoạch cũng đổi theo, vì lịch sử đó vẫn chặn việc
   xóa hồ sơ và vẫn nói về cùng một người.
4. Hồ sơ giữ lại thêm tên thi đấu và tên gọi khác của hồ sơ bị gộp vào tên gọi khác (tối đa 20). Trường nào còn
   trống (họ tên, ảnh, ngày sinh, vị trí, trạng thái, tướng tủ) thì lấy từ hồ sơ bị gộp.
5. Hồ sơ bị gộp vào thùng rác theo quy tắc xóa thường, trừ một điều: ván đã công bố, lịch sử công bố của ván và bản
   công bố kế hoạch giải không giữ nó lại, vì bản công bố không đổi. Nếu nó còn được dùng ở chỗ khác (page đã sửa,
   dòng đội hình mà hồ sơ giữ lại đã có ở thùng rác) thì cả lần gộp bị hủy với 409 `TOURNAMENT_RECORD_IN_USE` và danh
   sách nơi dùng.

Trả `{player, moved:{rosterLines,repeatedRosterLines,tournaments,series,games,plans,planRevisions}}`. Khôi phục hồ sơ bị gộp không trả
lại các liên kết đã chuyển.

Địa chỉ cũ của hồ sơ bị gộp (27/12/2026, người dùng đồng ý): hồ sơ bị gộp nhớ hồ sơ giữ lại ở cột `merged_into`
(V068, điền sẵn cho 52 hồ sơ gộp ngày 24 và 26/12/2026). Gộp tiếp hồ sơ giữ lại vào hồ sơ khác thì mọi hồ sơ gộp
trước đó trỏ thẳng tới hồ sơ cuối cùng; khôi phục hồ sơ bị gộp thì bỏ `merged_into`. `GET /players/{id}/address` trả
`{playerId}`: id của hồ sơ giữ lại, hoặc chính `{id}` khi hồ sơ chưa từng bị gộp hay không tồn tại. Trang tuyển thủ trên
Stream chỉ hỏi địa chỉ này khi không giải công bố nào có tuyển thủ đó, rồi chuyển sang trang của hồ sơ giữ lại.

### Tên ở giải (24/12/2026)

Người dùng yêu cầu ngày 24/12/2026: gộp các hồ sơ của cùng một người, nhưng giải nào ghi người đó bằng tên gì thì vẫn
hiện tên đó; trang tuyển thủ hiện tên dùng ở giải gần nhất (cùng ngày người dùng đổi từ "tên dùng nhiều nhất").
Liquipedia ghi nhiều người bằng tên khác nhau qua các giải (KrataiA là JDust từ RPL 2026 Winter), và lần nhập 05/11 tạo
một hồ sơ cho mỗi tên.

- Dòng đội hình có thêm `shownName`: tên người đó dùng ở giải này khi khác tên thi đấu của hồ sơ. Bỏ khoảng trắng hai
  đầu, rỗng là không có, tối đa 100 ký tự như tên gọi khác. Admin sửa ở ô "Tên ở giải" trong nút thông tin của dòng
  (bảng đội hình của đội); dòng có tên này ghi thêm "thi đấu với tên …" dưới trạng thái.
- Công bố: bản công bố kế hoạch chép dòng đội hình nên có `shownName`. Bản công bố ván có thêm `shownNames`
  {playerId: tên}, lấy từ dòng đội hình của đội mà người đó ngồi ở giải của ván; không có tên ở giải thì không có mục.
  Bản chép hồ sơ trong `players` vẫn là hồ sơ, tên thi đấu giữ nguyên. Ván và kế hoạch công bố trước khi đổi tên ở giải
  hiện tên cũ cho tới lần công bố sau. Riêng các ván đã công bố trước 25/12/2026 nhận tên ở giải một lần qua
  V067, không cần công bố lại; lịch sử công bố giữ tên đã hiện lúc đó.
- Stream: trong một giải (trang giải, trận, ván, đội hình của đội theo mùa) người chơi mang tên ở giải; thống kê theo
  ván (`/competitions/{id}/lineups`, thống kê của một tuyển thủ) cũng vậy. Trang tuyển thủ mang tên ở giải của giải gần
  nhất người đó tham dự (không có thì tên thi đấu của hồ sơ); mỗi dòng giải mang tên khác tên đó thì ghi "Thi đấu với
  tên …" ("Played as …"). Danh sách người tham gia và tham chiếu trong văn bản giữ tên thi đấu của hồ sơ.
- Tên thi đấu của hồ sơ là tên người đó dùng ở giải gần nhất. Khi gộp, giữ hồ sơ mang tên đó (không có thì hồ sơ có
  nhiều giải nhất và đổi tên thi đấu sang tên đó); các tên khác thành tên gọi khác để tìm và để đọc ảnh.
- Gộp hồ sơ đã công bố: ván và kế hoạch còn gọi hồ sơ bị gộp tới khi công bố lại. Trang của hồ sơ bị gộp trên Stream
  vẫn mở được tới lúc đó; công bố lại các ván và kế hoạch đã đổi thì mọi giải đứng ở trang của hồ sơ giữ lại, và địa
  chỉ cũ chuyển sang trang đó.

## Đội bị tách làm nhiều trang (24/12/2026)

Trang giải của Liquipedia gọi một đội bằng nhiều tên: tên thường ở nhánh đấu, tên kèm nhà tài trợ ("dtac Talon Esports")
hoặc kèm mã quốc gia ("tpe mop") ở đội hình. Lần nhập ngày 05/11 tạo một đội mới cho mỗi cách viết không khớp tên gọi
khác nào, nên trận của một đội nằm ở trang này, đội hình ở trang kia và số lần vô địch bị đếm thiếu.

- Hàm `tournament.merge_team(duplicate, kept)` (V058) dồn trang trùng về trang giữ lại: trận, ván, dòng đội hình, thứ
  hạng, giải thưởng, ban huấn luyện, kế hoạch giải và lịch sử của nó, lượt theo dõi, chủ đề bài đăng. Khác với gộp
  tuyển thủ, bản đã công bố và lịch sử công bố của ván cũng đổi, vì hai id là một đội và mọi đội đều có ván đã công bố.
- Tên, tên ngắn và tên gọi khác của trang trùng thành tên gọi khác của trang giữ lại. Trang trùng vào thùng rác.
- Hai đội từng gặp nhau trong một trận là hai đội: hàm báo lỗi và không đổi gì. Thiếu một trong hai đội thì hàm trả
  null.
- Bảng xếp hạng trong bản công bố của giải được tính lại khi công bố giải lần sau, nên sau khi gộp phải công bố lại
  những giải có trang trùng.
- V058 gộp sáu đội người dùng đã duyệt: Talon Esports, MAD Team, Most Outstanding Player, Buriram United Esports, Dewa
  United và Overclock Esports (AWC 2021, RPL 2021 Winter, AIC 2021).
- Bước sự nghiệp trên trang của tuyển thủ và ban huấn luyện (`community.page`, bản nháp và `history` đã công bố) cũng
  trỏ tới trang đội. V058 bỏ sót chỗ này, nên các bước đó vẫn dẫn tới trang đã trống. Từ V062, `merge_team` chuyển cả
  bước sự nghiệp bằng `community.hand_over_careers`, và V062 sửa các bước V058 để lại. Trang giữ lại còn nhận tên ngắn,
  quốc gia, khu vực và logo mà nó chưa có.
- Một trang có thể giữ phần của hai đội khác nhau (cùng tên viết tắt, khác quốc gia). Gộp cả trang là sai: hàm
  `tournament.hand_over_events(events, source, target)` chỉ chuyển phần của những giải được nêu, và cũng báo lỗi nếu hai
  đội gặp nhau ở các giải đó.
- V062 gộp thêm 40 đội (44 trang trùng) và sửa năm chỗ gán nhầm, người dùng duyệt ngày 24/12/2026: trang "Yugen Dynasty
  Esports" là đội Winters; Wolves Esports và WOLF ESPORTS (Việt Nam) có trang riêng, tách khỏi Z9 Gaming (Nhật Bản) và
  Yuwan Gaming (Trung Quốc); đội hình của EVOS Esports TH ở Road to AWC 2021 rời trang EVOS Indonesia; TT Gaming của AWC
  2019 là đội Trung Quốc.
- V062 ghi tên gọi khác và logo cũ của hai đội vừa tạo thành chữ `"[]"` thay vì danh sách rỗng, nên mọi trang có hai đội
  này trả lỗi 500; V063 sửa cả các bản chụp. Trong `jsonb_build_object`, danh sách rỗng là `jsonb_build_array()`, và test
  của migration tạo hồ sơ phải đọc lại hồ sơ bằng `TournamentContent`.
- V058 và V062 đổi `updated_at` của các ván được viết lại, nên Admin báo nhầm "Đã sửa sau khi xuất bản" ở 3.914 ván dù bản
  nháp và bản đã xuất bản được đổi cùng lúc. V066 trả thời điểm sửa về lúc xuất bản cho ván có bản nháp giống bản đã xuất
  bản (trừ mùa và phiên bản, do lúc xuất bản điền vào), và `hand_over_events` không còn đổi thời điểm sửa của ván.
- V070 gộp 11 trang trùng còn lại sau khi rà cả 189 giải (MVP, ONEFORALL, Extreme Gaming, BOOM Esports và Rex Regum Qeon
  Việt Nam, sáu trang trống chỉ có tên trong bảng thứ hạng), trả hạng tư Road to APL 2020 Thái Lan cho EVOS Esports TH
  và bỏ mã trang còn sót trong tên gọi khác.
- Script nhập phải tra đội theo tên gọi khác trước khi tạo đội mới.

## Kênh phát sóng của giải (26/11/2026, mở rộng 15/12/2026)

`organizerPageId` của một giải trỏ tới hồ sơ ORGANIZATION của kênh YouTube đã phát sóng giải, không phải công ty phát
hành game hay công ty đứng ra tổ chức. Giao diện gọi trường này là "Kênh phát sóng" (Stream tiếng Anh: "Broadcast
channel"); trên hồ sơ kênh, danh sách giải là "Giải đã phát sóng". API và dữ liệu giữ tên `organizerPageId`,
`organizer` để không đổi hợp đồng. Hồ sơ ORGANIZATION vẫn dùng cho đơn vị chủ quản của đội tuyển ("Tổ chức chủ quản").

Mục "Organizers" của Liquipedia không dùng cho trường này. Lần nhập 06/11/2026 gắn các giải "Organizer: Garena" vào một
hồ sơ chung "Garena" (người dùng bỏ ngày 26/11/2026); các giải cũ nhập sau đó lại lấy công ty trong mục này (Tencent
Games, Level Infinite, OnGameNet, CJ ENM, Japan Competitive Gaming…), người dùng chỉ ra ngày 15/12/2026.

- Giải quốc tế (AIC, APL, AWC) được nhiều kênh khu vực phát cùng lúc, mỗi kênh một thứ tiếng. Kênh phát sóng của giải
  là kênh có nhiều người đăng ký nhất trong các kênh đã phát (người dùng chọn ngày 15/12/2026); phần còn lại của giải
  (wild card, 1v1, show-match, bootcamp) theo kênh của giải chính. Link phát của từng khu vực lưu vào `links` của giải,
  nhãn là tên kênh như YouTube ghi (đọc được ở cả hai thứ tiếng): danh sách phát của giải trên kênh đó; kênh không có
  danh sách phát thì link tìm kiếm của kênh theo tên giải (`/@<handle>/search?query=AIC+2024`). Chỉ thêm khu vực khi kênh
  có video phát giải đó; video tin tức hay phân tích không tính. Số người đăng ký đếm ngày 15/12/2026: Liên Quân Mobile
  eSports-Garena 5,64 triệu, Garena RoV Thailand 3,92 triệu, Garena 傳說對決 819 nghìn, Arena of Valor 368 nghìn,
  Garena AOV Indonesia 358 nghìn; các giải quốc tế từ 2017 đến 2026 vì vậy đều về kênh Việt Nam, trừ AWC 2022 chưa có
  kênh nào có video phát.
- Giải khác chọn kênh theo thứ tự: (1) nguồn của giải nêu đúng một kênh YouTube (phần Links của Liquipedia) thì lấy kênh
  đó; (2) không có hoặc nêu nhiều kênh thì lấy kênh đã đăng phần lớn video ván đấu mà dự án dùng, bằng nhau thì ưu tiên
  kênh esports Việt Nam như video chính; (3) giải phụ không có video và phát chung với giải chính (show-match, giải 1v1)
  lấy kênh của giải chính (`parentTournamentId`). Vòng loại khu vực không có bằng chứng nào thì để trống, không đoán theo
  giải chính, vì kênh khu vực phát riêng.
- Kênh chưa có hồ sơ thì tạo hồ sơ cho kênh: tên như YouTube ghi, link kênh, nguồn là trang kênh. Không tạo hồ sơ cho
  công ty. Các lần nhập sau theo cùng quy tắc.
- Giải Việt Nam phát trên kênh "Liên Quân Mobile eSports-Garena" (`@LienQuanMobileSportsGarena`,
  `channel/UCpnQwjzvDm1MOMtZV2zkVpA`), không phải kênh game "Garena Liên Quân Mobile". Liquipedia ghi mã kênh này với chữ
  P hoa (`UCPnQ…`) nên link đó báo "kênh không tồn tại"; so mã kênh không phân biệt hoa thường như quy tắc dưới đây.
- Hai địa chỉ là một kênh khi phần sau `youtube.com/` trùng nhau ở dạng `channel/<id>`, `@<tên>`, `c/<tên>` hoặc
  `user/<tên>`, không phân biệt hoa thường, bỏ qua tab (`/live`, `/videos`), dấu `/` cuối và query. Địa chỉ video không
  chỉ kênh nào. `@<tên>` và `channel/<id>` của cùng một kênh không so được với nhau, nên link của hồ sơ kênh dùng dạng mà
  link của giải dùng.
- Dữ liệu đã nhập được đổi một lần bằng V027 (xem "Cơ sở dữ liệu"). Đây là ngoại lệ có chủ ý của hai quy tắc: snapshot
  và lịch sử kế hoạch được viết lại theo tổ chức mới, và hồ sơ "Garena" đã công bố bị xóa thay vì thu hồi, vì nó chưa
  từng là một kênh. Nguồn ảnh của Wiki trỏ `ownerPageId` tới hồ sơ này, nếu có, đọc như tham chiếu hỏng và giữ tên ghi
  công.

## Kênh YouTube trong trang (26/11/2026)

Bấm icon của một link kênh YouTube trên hồ sơ thì Stream mở khung kênh thay vì sang youtube.com (ADR-034): bảng trượt từ
phải trên màn hình rộng, cả màn hình trên điện thoại. Khung có ảnh bìa, ảnh đại diện, tên, handle, số người đăng ký và số
video, nút Đăng ký và Mở YouTube, video mới nhất làm thẻ lớn, hàng Shorts vuốt ngang và lưới video. Bấm video thì phát ngay
ở đầu khung. Cuộn tới cuối thì tải video cũ hơn.

- Link là kênh khi có dạng `youtube.com/@<handle>`, `channel/<id>`, `c/<tên>`, `user/<tên>` hoặc `/<tên>` cũ. Link
  video, playlist và trang khác giữ thẻ nhỏ "Mở liên kết" như cũ.
- Hồ sơ chỉ lưu link. Nên ghi link kênh dạng `@<handle>` hoặc `channel/<id>`; chỉ dạng `channel/<id>` hiện được khi Data
  API tắt.
- Service chỉ đọc kênh mà hồ sơ đã công bố đang link tới, và giữ câu trả lời trong bộ nhớ (thông tin kênh 24 giờ, video
  30 phút).

## Dịch bài đăng (28/11/2026)

Bài đăng trên Stream có nút Dịch khi `community-service` có khóa Claude API (ADR-037). Bản dịch thay tiêu đề và nội dung
tại chỗ, nút "Xem bản gốc" đưa về bài gốc; ảnh có chữ thì có thêm một dòng dịch dưới ảnh nói ảnh ghi gì. Người dùng bật
"Tự dịch bài đăng" trong tài khoản (khách thì lưu trên trình duyệt) để Stream tự dịch các bài đang hiện sang ngôn ngữ giao
diện.

- Model Claude Haiku 5.5. Prompt có bảng thuật ngữ của riêng bài, lấy từ bảng thuật ngữ dùng chung và danh mục tướng,
  trang bị, phép bổ trợ, ngọc, phù hiệu của wiki-service, nên "Trừng trị" thành "Punish", "bùa xanh" thành "blue buff".
- Mỗi bài dịch một lần cho mỗi ngôn ngữ rồi lưu; sửa bài thì lần đọc sau dịch lại. Bài đã đúng ngôn ngữ người đọc và không
  có ảnh không cần gọi model.
- Giới hạn: 30 bản dịch mới mỗi giờ cho một tài khoản hoặc địa chỉ, và ngân sách mỗi tháng (mặc định 5 USD). Hết ngân sách
  thì nút Dịch ẩn tới tháng sau.

## Chat trực tiếp (04/12/2026, ADR-046)

Khi một buổi phát đang live, Stream có khung chat cạnh video: tin của người xem trên Stream và tin của chat YouTube trong
cùng một dòng, mỗi tin có dấu nguồn. Người đã đăng nhập gõ được khi buổi phát còn live; khách chỉ đọc. Bật dịch thì tin
khác ngôn ngữ giao diện hiện bản dịch, theo thiết lập "Tự dịch".

- Một phòng là một video YouTube, dùng chung cho mọi chỗ chiếu video đó. Chỉ video của page đang phát trực tiếp hoặc video
  mà giải đã công bố có liên kết mới có phòng.
- Tin của site lưu trong DB; tin của YouTube chỉ đọc khi có người xem, một lần cho mọi người, không lưu. Quota chat YouTube
  riêng: máy chủ 8000 đơn vị một ngày, đọc 20 giây một lần, khoảng 9 giờ một buổi phát (chạy ở máy cá nhân mặc định 3000,
  12 giây một lần, khoảng 2 giờ); hết thì chat YouTube tạm dừng, chat của site vẫn chạy.
- Giới hạn gõ: 200 ký tự, cách nhau 2 giây, 12 tin một phút, không lặp lại cùng tin trong 1 phút.
- Người viết gỡ được tin của mình. Người có `tournament:publish` ẩn tin và cấm một tài khoản gõ trong một số giờ.
- Admin có phần "Chat trực tiếp" (trang Cộng đồng): các phòng đang có người xem hoặc có tin trong 12 giờ qua, mỗi phòng
  kèm tên buổi phát; dán link YouTube để mở phòng khác. Tin của site trong 12 giờ qua (mới trước): ẩn hoặc hiện lại một
  tin, khóa chat người viết 1 giờ, 1 ngày, 7 ngày hoặc 30 ngày, bỏ khóa. Khóa chat làm ngay và có Hoàn tác.

## Biểu cảm (28/11/2026)

Thích một bài hoặc một bình luận là chọn một trong sáu biểu cảm: `LIKE` 👍 Thích, `LOVE` ❤️ Yêu thích, `HAHA` 😆 Haha,
`WOW` 😮 Wow, `SAD` 😢 Buồn, `ANGRY` 😡 Phẫn nộ. Mỗi người giữ một biểu cảm cho mỗi bài hoặc bình luận; chọn biểu cảm
khác thì thay cái cũ, bỏ thích thì xóa.

- Bấm "Thích" là thả 👍, hoặc gỡ biểu cảm đang có. Trên máy tính, rê chuột lên nút một lúc thì hiện thanh sáu biểu cảm phía
  trên nút. Trên điện thoại, nhấn giữ nút thì hiện thanh đó; chạm một biểu cảm để chọn, chạm ra ngoài để đóng. Bàn phím:
  phím mũi tên lên mở thanh, mũi tên trái phải chuyển, Enter chọn, Esc đóng.
- Nút hiện biểu cảm người xem đã chọn, bằng hình và chữ của nó. Cạnh số lượt là tối đa ba biểu cảm nhiều nhất của bài hoặc
  bình luận.
- `likes` vẫn là tổng số biểu cảm và `liked` là người xem đã thả biểu cảm nào chưa, nên ứng dụng cũ vẫn đọc được.

## Bài của thành viên (29/11/2026)

Bài của thành viên đứng riêng, không thuộc page nào: thành viên đăng ở bảng tin hoặc trang thành viên của mình, bài hiện ở
trang thành viên và bảng tin chung, không hiện trong danh sách bài của page. Bài trên page chỉ là bài page viết với tư
cách page; gửi `asPage` false vào đường dẫn bài của page trả 422.

- Chỉ người viết sửa bài của mình. Bản nháp chỉ người viết thấy, ở trang thành viên của chính họ.
- Bài thành viên không có người kiểm duyệt page. Báo cáo bài hoặc bình luận dưới bài đi vào hàng chờ của quản trị viên
  (`pageId` null); quản trị viên xử lý kèm ẩn thì bài hoặc bình luận bị ẩn, người viết không đăng lại được.
- Không bình luận với tư cách page dưới bài thành viên, không ghim bài thành viên.
- Bài của tuyển thủ: page PLAYER đăng bài thì thẻ page kèm `team` {id,code,name,logoUrl}, đội công khai có tuyển thủ trong
  đội hình chính hoặc dự bị lúc đọc. Stream hiện logo đội cạnh tên tuyển thủ. Bài của đội là bài của page TEAM như mọi page.
- Thẻ page trong bảng tin kèm `country` (khu vực page ghi, như trong hồ sơ). Đầu bài trên Stream: dòng trên là tên người
  viết, sau tên là dấu xác minh, logo đội (với tuyển thủ) và cuối cùng là cờ khu vực (của page, hoặc khu vực thành viên
  chọn); dòng dưới là thời gian đăng. Không ghi vai trò như "Tuyển thủ" hay "Thành viên cộng đồng".

## Bài viết gắn với tướng, đội, tuyển thủ, giải (13/12/2026, ADR-058)

Một bài trên Stream nói về một hoặc vài thứ: tướng, trang bị, hệ thống giải, tổ chức, giải đấu, đội, tuyển thủ,
nhân sự. Bài lưu những thứ đó thành **thẻ** để từ chính thứ đó tìm ngược ra bài.

- Mỗi bài có tối đa 8 thẻ, theo thứ tự người viết chọn, mỗi thẻ một lần. Thẻ viết `kind:id` như tham chiếu trong văn bản
  (`hero`, `item`, `enchantment`, `arcana`, `spell` với id của Wiki; `circuit`, `organization`, `person` với id
  page; `competition` với id giải; `team`, `player` với id trong danh mục).
- Bài của page vốn nói về page đó và nằm ở tab "Bài viết" của page: bài của page đội hoặc tuyển thủ thuộc về đội, tuyển
  thủ mà page đứng tên; bài của page hệ thống giải, tổ chức, nhân sự thuộc về chính page. Không cần thẻ cho điều này.
- Khi viết hoặc sửa, gửi `subjects` để đặt lại cả danh sách; không gửi thì giữ nguyên, gửi mảng rỗng thì xoá hết. Thẻ mới
  của danh mục hoặc page phải đang hiển thị (giải đã công bố, đội và tuyển thủ không ở thùng rác, page đã đăng đúng loại);
  thẻ đã có từ trước thì giữ dù sau đó thứ được gắn bị rút. Thẻ Wiki được nhận như gửi vì Wiki có cơ sở dữ liệu riêng.
- Thẻ trỏ tới thứ không còn hiển thị vẫn nằm trong bài; Stream chỉ hiện thẻ nó đọc được tên.
- Tìm ngược: `GET /posts?about=kind:id` trả bài người khác viết về thứ đó: bài đã đăng có thẻ đó, trừ bài của page đứng
  cho nó (bài đó ở tab của page), mới nhất trước, như bảng tin chung (lọc thêm được `kind`, `q`). Chủ sở hữu yêu cầu
  13/12/2026: bài page tự viết và bài người khác viết về họ hiện tách riêng, mỗi phần một cách trình bày. `GET /me/feed?about=` cho cùng danh sách kèm biểu cảm của người
  đọc; không đi cùng `following=true`.
- Admin có bàn bài viết: xem bài của page và của thành viên (không có nháp), lọc Chưa gắn (đang hiện, chưa có thẻ) / Tất
  cả / Đã ẩn, tìm theo tiêu đề, nội dung, tên người viết; đặt lại thẻ (cần quyền ghi) và ẩn hoặc hiện lại bài (cần quyền
  duyệt). Thẻ người viết chọn mà Admin giữ lại vẫn ghi là của người viết; thẻ Admin thêm ghi là của Admin. Đặt thẻ không
  đổi `version` của bài nên người viết vẫn lưu được; khi người viết gửi lại danh sách của mình thì danh sách đó thay tất cả.
- Tên có trong tiêu đề và bài được chọn sẵn làm thẻ, nên một bài thường chỉ cần một lần bấm; chọn nhiều bài thì gắn theo
  gợi ý một lượt. Bài không nói về thứ gì thì "Không gắn" (V052, `subjects_settled_at`): bài rời Chưa gắn mà không cần
  thẻ (22/12/2026).

## Cộng đồng trong Admin (22/12/2026)

Mọi việc chờ trả lời của người dùng nằm trong một hộp ở trang Cộng đồng: yêu cầu nhận page, báo cáo, góp ý từ Wiki. Người
đang bị chặn bởi câu trả lời đứng trước (nhận page, báo cáo), chờ lâu nhất ở trên; góp ý ở dưới.

- **Báo cáo gom theo thứ bị báo cáo:** nhiều người báo cáo một bài hoặc một bình luận là một mục, trả lời một lần cho tất
  cả. Báo cáo về page vẫn từng mục vì cách xử lý là sửa hồ sơ.
- **Trả lời bằng lý do có sẵn.** Chọn một lý do là chọn luôn kết quả (Cấp quyền hoặc Từ chối, Ẩn hoặc Giữ lại). Với yêu cầu
  nhận page, lời gửi cho người xin hiện ra để sửa trước khi gửi; lý do của báo cáo chỉ người quản trị đọc. "Khác…" để tự
  viết. Không lý do nào được chọn sẵn.
- **Nhận page** hiện các kênh của page và đánh dấu kênh có trong minh chứng. Page đã có đại diện thì chỉ còn Từ chối.
- **Góp ý** gửi từ nút góp ý của Wiki được đọc thành mục và từng chỗ đề nghị sửa, kèm "Sửa mục này" mở đúng trang sửa;
  thư tự viết giữ nguyên văn. "Trả lời" mở thư tới người gửi. "Đã xử lý" có Hoàn tác.
- **Lượt xem và lượt thích** (27/12/2026, ADR-093) nằm trong phần Bài viết, mục Tất cả: xếp bài theo mới nhất, xem nhiều hoặc
  thích nhiều trong 7, 30 hoặc 90 ngày. Dòng đầu là mọi bài gộp lại với biểu đồ theo ngày và người đăng đứng đầu; mở một bài
  thấy số của riêng nó, ẩn hoặc gắn thẻ ngay tại đó. Phần Bài viết mở ở Chưa gắn khi còn bài chờ gắn, hết thì mở ở Tất cả.

## Trang thành viên (28/11/2026)

Tên và ảnh người viết bài hoặc bình luận trên Stream bấm được: bài và bình luận đăng thay mặt page mở page đó, của
thành viên thì mở trang thành viên `/members/{id}`. Trang thành viên có tên, tháng bắt đầu hoạt động, số bài và số
bình luận đang hiển thị, rồi các bài thành viên đó đã đăng (không gồm bài đăng thay mặt page), mới nhất trước.

- Mã thành viên do `community-service` cấp ở lần đầu tài khoản đăng bài hoặc bình luận với tư cách cá nhân. Mã là UUID
  ngẫu nhiên, không suy ra được danh tính Keycloak. Tên là tên tài khoản dùng ở lần viết gần nhất, cùng nguồn với tên
  người viết đã lưu trên bài và bình luận. Ảnh đại diện, lời giới thiệu và ảnh bìa thuộc module `user` của wiki-service
  (ADR-008) và hiện qua thẻ hồ sơ công khai (ADR-042, mục dưới).
- Trang công khai mặc định. Cài đặt tài khoản có công tắc "Ẩn trang thành viên của tôi": khi bật, trang trả 404, bài và
  bình luận không mang mã thành viên nên tên không bấm được; tên vẫn hiện như cũ. Tắt công tắc thì trang hiện lại với
  cùng mã.
- Thích không tạo mã thành viên.
- Theo dõi thành viên (29/11/2026): tài khoản đã đăng nhập theo dõi một thành viên như theo dõi page, không tự theo dõi
  mình. Theo dõi thì người theo dõi cũng có mã thành viên, để danh sách người theo dõi gọi được tên họ. Đầu trang thành
  viên có nút Theo dõi, số "Đang theo dõi" (thành viên và page họ theo dõi) và số "Người theo dõi"; bấm mỗi số mở danh
  sách, mỗi dòng có nút theo dõi. Danh sách và số đếm bỏ qua thành viên đang ẩn trang. Bảng tin "Đang theo dõi" gồm bài
  của page và thành viên đang theo dõi. Theo dõi thành viên không tạo thông báo.
- Trang thành viên (29/11/2026) có ba mục: "Bài viết" (bài của chính thành viên), "Bình luận" (bình luận đang hiện của họ
  dưới bài đã đăng, mới nhất trước, mỗi bình luận kèm một dòng về bài) và "Yêu thích" (bài đã đăng mà họ thả biểu cảm,
  mới thả trước). Đầu trang có số bài, số bình luận và số lượt được thích (biểu cảm nhận được ở bài và bình luận của họ).
  Mục Yêu thích công khai như các mục khác; ẩn trang thành viên thì ẩn cả ba.
- Trên các mục có hàng "Trang đang theo dõi" (22/12/2026): những page thành viên đó theo dõi, cùng dữ liệu với danh sách
  Đang theo dõi, không theo dõi page nào thì không có hàng này. Trang mở ở Bài viết; chưa có bài mà có bình luận thì mở ở
  Bình luận.
- Mỗi bài đã đăng có trang riêng `/posts/{id}` trên Stream, mở từ mục Bình luận, đọc được khi chưa đăng nhập.
- Khu vực: thành viên chọn quốc gia của mình (mã ISO 3166 hai chữ, như `VN`, `TH`) trong Cài đặt, hoặc bỏ trống. Có khu
  vực thì cờ hiện sau tên ở đầu bài và trong bình luận, và ở đầu trang thành viên kèm tên nước.
  Trang đang ẩn thì khu vực cũng không hiện.
- Thẻ hồ sơ (29/11/2026, ADR-042): trang thành viên đang hiện trả `profileKey`, bài và bình luận viết với tư cách cá nhân
  trả `authorProfileKey`, mỗi dòng danh sách theo dõi trả `profileKey`. Khóa là UUID phiên bản 8 tính từ SHA-256 của khóa
  tài khoản (issuer, xuống dòng, subject), cùng cách wiki-service tính, nên không lộ subject và không cần gọi wiki-service.
  Stream đọc `GET /api/wiki/v1/profile-cards?keys=` để có lời giới thiệu, ảnh đại diện và ảnh bìa. Đầu trang thành viên
  theo kiểu mạng cộng đồng game: ảnh bìa trải ngang (ảnh minh họa trang phục người đó chọn ở Tài khoản, không chọn thì nền
  mặc định), ảnh đại diện tròn đè lên mép dưới ảnh bìa, tên kèm cờ, một dòng giới thiệu, nút Theo dõi và ⋯ bên phải, rồi
  dải số liệu. Bài, bình luận và danh sách theo dõi hiện ảnh đại diện thay chữ cái đầu khi có. Trang ẩn thì không có khóa.

## Bộ sưu tập của thành viên (02/01/2027)

Chủ sở hữu yêu cầu 02/01/2027: người dùng gom bài đăng, video được link và ảnh thành nhóm. Lý do và các lựa chọn ở ADR-107.

- Một bộ sưu tập có tên (tối đa 80 ký tự), mô tả (500), và tối đa 200 mục theo thứ tự chủ của nó xếp. Mỗi mục là một bài của
  chính mình (viết với tư cách cá nhân, kể cả bản nháp), một link video hoặc một link ảnh; link có ghi chú tối đa 200 ký tự. Mỗi
  tài khoản tối đa 50 bộ. Tạo bộ đầu tiên thì có mã thành viên nếu chưa có.
- Ai xem được: "Mọi người" hoặc "Chỉ mình tôi". Bộ công khai hiện ở mục "Bộ sưu tập" của trang thành viên, cập nhật gần nhất
  trước, và có trang riêng `/collections/{id}`. Khách không thấy mục này khi thành viên chưa có bộ nào có gì để xem. Ẩn trang
  thành viên thì các bộ cũng trả 404, trừ với chủ.
- Bài trong bộ hiện đúng bản hiện tại. Bài bị ẩn thì vắng mặt, bản nháp chỉ chủ thấy; số đếm và ảnh bìa tính trên những gì người
  xem thấy.
- Trang của bộ: bấm bài thì mở bài; ảnh mở trong khung xem ảnh, lướt qua các ảnh của bộ; video YouTube phát ngay trên trang, có
  nút sang video kế; video nền tảng khác mở ở tab mới.
- Chủ thêm bằng cách dán link (dạng ô hoặc dạng chữ mỗi dòng một link, dán nhiều link thì tự tách), chọn bài đã đăng, menu "Thêm vào bộ sưu tập" của bài,
  hoặc chọn bộ khi viết bài. Đổi chỗ bằng kéo thả trên máy tính hoặc menu của từng mục trên mọi máy.
- Người đã đăng nhập báo cáo được bộ của người khác. Admin → Cộng đồng xếp các báo cáo về một bộ làm một; "Ẩn" gỡ bộ đó xuống, chủ
  thấy dấu "Đã bị gỡ" và không tự mở lại được.

## Bảng tin một dòng và màn xem video (24/12/2026)

Chủ sở hữu yêu cầu 24/12/2026: Bảng tin bỏ hết hàng tab ở trên; bấm video thì mở màn xem để lướt hoặc xem tiếp; tỷ số và
phần giải đấu chuyển hẳn sang trang Giải đấu. Lý do và các lựa chọn ở ADR-073.

- Một danh sách duy nhất. Bài viết đi trước, cứ bốn bài thì chen một phần video: video chính thức mới nhất, hàng Shorts,
  "Nhà sáng tạo vừa đăng" (mỗi người một video, tối đa bốn), rồi từng video còn lại. Hết bài thì video nối tiếp.
- Thứ tự bài: bài page chính thức đăng trong 24 giờ đứng đầu; sau đó mới trước. Với tài khoản đã đăng nhập, bài của chính
  họ, của page, thành viên và thứ họ theo dõi (thẻ của bài) được tính mới hơn một ngày. "Page chính thức" là page của một
  kênh trong thư viện video (ADR-047), không phải mọi page có người đại diện.
- Video lấy từ thư viện kênh chính thức và kênh YouTube của các page nhà sáng tạo. Trên bảng tin, hai video dài của cùng một
  kênh cách nhau ít nhất một ngày, để một kênh đăng dồn không chiếm cả trang.
- Trên đầu là hàng hình tròn của các trang vừa đăng: trang đang theo dõi đứng trước, viền sáng khi có bài hoặc video trong
  24 giờ. Mục cuối "Tất cả trang" mở `/pages` (tổ chức, hệ thống giải, lối sang Nhà sáng tạo).
- Dưới hàng hình tròn là hai hàng thẻ kéo ngang (yêu cầu 26/12/2026, ADR-089): "Đang trực tiếp" (tối đa 12 kênh, khu vực
  của người xem đứng trước, hai kênh phát cùng một buổi thì kênh thứ hai xuống cuối) và "Kênh chính thức" (8 video mới của
  kênh khu vực ấy). "Xem thêm" mở `/live` và `/official`. Video đã có trong hàng thì danh sách bên dưới bỏ qua.
- Khu vực của người xem là khu vực chọn trong tài khoản; chưa chọn thì đoán theo ngôn ngữ trình duyệt rồi múi giờ. Khu vực
  không có kênh riêng thì lấy khu vực cùng đấu (Hồng Kông, Ma Cao với Đài Loan), rồi kênh toàn cầu.
- Bấm thẻ tướng của một bài hay video thì bảng tin chỉ giữ những gì về tướng đó (`/?about=hero:<id>`), có nút Theo dõi
  tướng. Phần "Đang được nói tới" (các tướng được nhắc nhiều trong tuần) bỏ ngày 28/12/2026 theo yêu cầu của chủ sở hữu.
- Bấm video dài mở `/videos/{id}`: trình phát, kênh, nút theo dõi, Shorts cùng nói về tướng của video và danh sách "Xem
  tiếp" (cùng chương trình, rồi cùng tướng, rồi cùng kênh), tự phát được bật tắt. Bấm Shorts mở `/shorts/{id}`: mỗi
  Shorts một màn hình, vuốt, cuộn hoặc phím mũi tên để sang cái kế tiếp. Back luôn về đúng chỗ trong bảng tin.
- Địa chỉ cũ: `/?tab=pages` sang `/channels`, `/?tab=results` sang kết quả ở Giải đấu, các tab khác về trang chủ.

### Bảng tin và Cộng đồng thành Khám phá (28/12/2026)

Chủ sở hữu yêu cầu 28/12/2026: gộp trang Cộng đồng (các kênh) vào Bảng tin, đổi tên thành **Khám phá**, chọn biểu tượng hợp
và sắp lại phần nào hiện ở đâu. Menu còn hai mục: Khám phá (`/`, biểu tượng la bàn) và Giải đấu. Không phần nào hiện hai lần.

- Cột chính: hàng hình tròn của các kênh vừa đăng (cuối hàng là "Tất cả kênh"), Đang trực tiếp, Kênh chính thức của khu vực
  người xem, ô viết bài, rồi danh sách bài viết. Hàng "Nhà sáng tạo" (mỗi người một video, tối đa 12) đứng sau mục thứ hai của
  danh sách trên mọi màn hình, hàng "Tuyển thủ" cùng kiểu đứng sau mục thứ sáu (ADR-108).
- Cột phụ của máy tính: giờ các khu vực, ngay dưới là "Kênh khu vực khác", rồi Shorts và Gợi ý theo dõi. "Kênh khu vực khác"
  chỉ có kênh chính thức của các khu vực chính, tức bốn khu vực có giờ ở trên trừ khu vực người xem, xếp theo thứ tự ấy. Mỗi kênh có tên, số người
  đăng ký, video mới nhất và nút "Xem kênh" mở trang của kênh; "Xem thêm" mở `/official`, nơi có cả Nhật Bản và kênh quốc
  tế. Trên điện thoại hai phần giữa nằm xen trong danh sách ở chỗ cố định.
- Hàng hình tròn xếp theo người xem, tối đa 24 kênh: kênh đang theo dõi, kênh chính thức của khu vực người xem, nhà sáng tạo
  cùng khu vực, kênh khu vực khác, cuối cùng là kênh đã xem hết bài mới. Trong mỗi nhóm kênh đang phát đứng đầu và có nhãn
  "Trực tiếp", rồi tới kênh đăng gần nhất. Viền sáng chỉ có ở kênh đăng trong 24 giờ mà người xem chưa xem. Đã xem nghĩa là đã
  mở trang của kênh, hoặc đã mở video mới nhất của kênh; trình duyệt nhớ 200 kênh gần nhất và quên khi tài khoản đăng xuất.
- `/channels` là trang con "Tất cả kênh" của Khám phá. Mỗi kênh là một thẻ có hình, tên, cờ khu vực cạnh tên, số người đăng
  ký, con số dùng để xếp, ba video và nút "Xem kênh"; kênh của tuyển thủ có chữ "Tuyển thủ" trước số người đăng ký. Chip Tất cả, Nhà sáng tạo, Tuyển
  thủ (`?of=creators`, `?of=players`) chọn xem kênh của ai. Trang không lọc theo khu vực (chủ sở hữu, 29/12/2026) mà có ba cách xếp,
  chữ "i" cạnh đó nói cách tính:
  - **Hot nhất** (mở sẵn): tổng lượt xem của các video đăng trong 7 ngày qua. Thẻ cho thấy ba video được xem nhiều nhất của
    tuần.
  - **Mới nhất** (`?sort=new`): kênh đang phát trực tiếp, rồi tới kênh đăng gần nhất. Thẻ cho thấy ba video mới nhất.
  - **Uy tín** (`?sort=trusted`): kênh chính thức trước, rồi số người đăng ký nhân với lượt xem thường có của một video. Lượt
    xem thường có là số ở giữa khi xếp các video đăng đã quá một ngày, nên một video nổi bất thường không kéo kênh lên, và kênh
    đông người đăng ký mà ít người xem đứng sau. Thẻ cho thấy ba video được xem nhiều nhất.

  Cả ba cách đều tính trên 15 video mới nhất của kênh. Kênh đang theo dõi đứng thành nhóm riêng ở trên, theo cùng cách xếp;
  kênh lâu chưa đăng đứng riêng ở dưới (xem "Kênh còn đăng hay đã nghỉ"), người chưa có video thành một hàng tên ở cuối. Địa chỉ cũ `/pages` và `/creators` vẫn mở trang này.
- Mỗi phần giữ đúng chiều cao trong lúc đọc, và lần vào sau hiện ngay câu trả lời của lần trước (ADR-098).

### Trang của một kênh (28/12/2026)

Trang của kênh chính thức và của nhà sáng tạo trước đó xếp video cuối trang, lấy từ 15 bài mới nhất gộp chung. Kênh nay chủ
yếu đăng Shorts, nên trang Garena RoV Thailand chỉ hiện được 2 video. Chủ sở hữu yêu cầu 28/12/2026 có lối mở trang kênh và
trang ấy hiện nội dung cho hợp:

- Tổng quan, từ trên xuống: đang trực tiếp, sắp phát, Video mới (một video lớn, năm video cạnh nó), Shorts, Xem lại (buổi phát
  đã xong), bài viết của kênh khi page có chủ nhận, rồi trận đấu và giải. Kênh có Shorts mới hơn video dài gần nhất quá ba tuần
  thì Shorts đứng trước.
- Video, Shorts và Xem lại mỗi loại có một thẻ với toàn bộ danh sách, tải thêm khi cuộn. Kênh không có loại nào thì không có
  thẻ đó. Mở một Short từ đây thì vuốt tiếp trong Shorts của kênh ấy (`/shorts/{id}?channel=<mã page>`).
- Đầu trang có số người đăng ký và số video của kênh trước các con số khác.
- Biểu tượng YouTube trên trang này mở thẻ link như mọi mạng xã hội, vì khung kênh chỉ lặp lại chính trang. Trang đội và tuyển
  thủ vẫn mở khung kênh.
- Không hỏi được YouTube thì trang dùng 15 bài mới nhất, chia theo loại (ADR-034, bổ sung 28/12/2026).

### Kênh còn đăng hay đã nghỉ (02/01/2027)

Chủ sở hữu yêu cầu 02/01/2027: trang của tuyển thủ phải cho thấy kênh YouTube của họ còn hoạt động hay không, với mốc 6 tháng
và 1 năm, và gợi ý nội dung cho hợp hơn (ADR-108). Áp dụng cho mọi page có link kênh YouTube.

| Tình trạng             | Khi nào                                                                | Trên trang                                                                                   |
| ---------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Còn đăng               | Có video trong 180 ngày qua                                            | Như trước                                                                                    |
| Im lâu                 | Video gần nhất từ 180 ngày tới dưới 365 ngày trước                     | Ghi chú, các video gần nhất, rồi kênh khác cùng khu vực                                      |
| Đã dừng                | Video gần nhất từ 365 ngày trước trở lên                               | Ghi chú, ba video được xem nhiều nhất trong 15 video gần nhất, rồi kênh khác cùng khu vực    |
| Chuyển sang trò chơi khác | Còn đăng, nhưng 180 ngày qua không có video nào về Liên Quân        | Ghi chú và ngày của video Liên Quân gần nhất nếu biết, rồi kênh khác cùng khu vực            |

- Ghi chú nói kênh im bao lâu ("7 tháng nay kênh chưa đăng video", "Hơn 1 năm nay...") và ngày của video gần nhất. Đầu trang có
  cùng con số cạnh số người đăng ký, và nút YouTube mang hình trăng thay cho dấu chính thức. Khung kênh cũng nói như vậy.
- "Kênh khác ở {khu vực} vừa đăng": tối đa 10 kênh, mỗi kênh một video. Trang của tuyển thủ và đội có tuyển thủ đứng trước; trang
  khác có nhà sáng tạo đứng trước.
- `/channels` có phần "Lâu chưa đăng video" ở cuối, chia Từ 6 tháng, Hơn 1 năm, Đang làm về trò chơi khác; kênh im gần đây nhất đứng
  trước. Kênh chính thức đã dừng bị ẩn như trước.
- Video về trò chơi khác nhận ra từ tiêu đề và không lên trang, bảng tin, hàng trực tiếp hay gợi ý; khung kênh vẫn có đủ.
- Kênh đăng lại thì các dấu hiệu tự mất và video mới vào Khám phá, chậm nhất khoảng một giờ sau.

### Góp ý kênh và đề cử người làm nội dung (02/01/2027)

Chủ sở hữu yêu cầu 02/01/2027: người xem biết kênh khác của một tuyển thủ thì góp ý được, và đề cử được người làm nội dung mà web
chưa có (ADR-109). Cả hai cần đăng nhập và chỉ nhận link kênh YouTube.

| Ở đâu                                     | Có gì                                                                                          |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Ghi chú của kênh đã nghỉ trên trang       | "Họ có kênh khác?"                                                                             |
| Trang tuyển thủ, nhà sáng tạo chưa có kênh | "Chưa có kênh YouTube" với nút góp ý                                                          |
| Menu ⋯ của tuyển thủ, đội, nhân sự        | "Góp ý kênh YouTube"                                                                           |
| `/channels`                               | "Đề cử kênh" ở đầu trang và cuối danh sách; khi tìm không thấy thì đề cử luôn tên vừa tìm      |
| Tài khoản                                 | Các kênh đã góp ý, trạng thái và câu trả lời                                                   |
| Admin → Cộng đồng → Chờ trả lời           | Kênh, video mới nhất, kênh trang đang có; "Gắn kênh", "Tạo trang" hoặc "Từ chối" kèm lý do     |

- Đề cử hỏi tên, là nhà sáng tạo hay tuyển thủ, khu vực và kênh. Gõ tên đã có trang thì hiện trang đó để góp ý vào đúng chỗ.
- Dán link là biểu mẫu kiểm tra ngay: kênh mới thì hiện hình, tên và số người đăng ký; kênh đã có thì nói ở trang nào và không gửi được;
  YouTube không có kênh ấy thì báo để chép lại link. Kênh đang ở trang của người khác vẫn góp ý được cho trang này, vì có thể trang kia
  ghi nhầm.
- Duyệt góp ý: kênh mới đứng đầu, trang dùng nó cho khung kênh và phần video. Kênh cũ được giữ trừ khi người duyệt bỏ.
- Duyệt đề cử: người duyệt xem lại tên, đường dẫn, khu vực rồi trang được công bố ngay.

## Theo dõi giải đấu, đội, tuyển thủ, nhân sự, tướng (29/11/2026)

Page cộng đồng (tổ chức, hệ thống giải, page đã đăng của đội, tuyển thủ, nhân sự) và thành viên được theo dõi như trước.
Giải đấu đã công bố, đội và tuyển thủ trong danh mục, và nhân sự (theo page của họ) chưa có page đã đăng cũng theo dõi
được: tài khoản đã đăng nhập bấm Theo dõi trên trang giải, đội, tuyển thủ, nhân sự; theo dõi lại không đổi gì. Tướng
(24/12/2026) được theo dõi trên bảng tin về tướng đó; bài gắn thẻ tướng đang theo dõi đứng cao hơn trong bảng tin. Đầu trang
đó có số người theo dõi. Tài khoản → Đang theo dõi liệt kê thêm những gì đang theo dõi theo cách này, mới nhất trước.
Khi page của đội, tuyển thủ hoặc nhân sự được đăng, mọi người đang theo dõi chuyển thành người theo dõi page (không trùng
nếu đã theo dõi page). Theo dõi giải, đội hay tướng chưa tạo thông báo; thông báo trận đấu là việc sau.

## Đầu trang của page trên Stream (29/11/2026)

Trang tổ chức, hệ thống giải, đội, tuyển thủ và nhân sự (page cộng đồng lẫn trang lấy từ dữ liệu giải) dùng cùng kiểu đầu
trang với trang thành viên: ảnh bìa (của page, không có thì nền theo màu logo), mạng xã hội ở góc dưới bên phải ảnh bìa,
logo hoặc áo đấu đè lên mép dưới ảnh bìa, loại trang, tên với cờ khu vực ở cuối (rê chuột hiện tên nước), các dòng dưới tên (đội đang thi đấu, phong độ), nút Theo dõi
và ⋯ ở bên phải, rồi dải số liệu. Trên điện thoại đầu trang trải hết chiều ngang, trang có thanh riêng (Trở lại, loại
trang, ⋯) và Theo dõi là nút + nhỏ.

Thẻ của page cộng đồng: Tổng quan; Bài viết chỉ khi page đã có chủ nhận và có bài đã đăng (người OWNER, EDITOR của page
vẫn thấy thẻ này để đăng bài đầu); các thẻ hồ sơ như trước (Giải đấu hoặc Thi đấu, Đội tuyển, Thành tích, Sự nghiệp hoặc
Lịch sử). Không có thẻ Giới thiệu hay cột tham khảo: lời giới thiệu nằm ngay dưới tên ở đầu trang như trang thành viên, dài
thì gọn ba dòng với "Xem thêm"; nguồn mở từ ⋯ ("Nguồn thông tin"); hệ thống giải ghi tổ chức dùng chung kênh ngay dưới tên.

Tổng quan của tuyển thủ (22/12/2026) có trận đấu, thống kê thi đấu với các tướng chơi nhiều, đồng đội, sự nghiệp theo đội
và thành tích; mỗi khối dẫn sang tab có đủ dữ liệu. Đội đang thi đấu lấy từ giải gần nhất theo ngày thi đấu; tuyển thủ đã
rời đội thì không có khối đồng đội. Thẻ Thành tích cũng hiện khi trang chỉ có giải cá nhân;
các giải trong thẻ này gom theo năm, giải cá nhân đứng dưới giải đấu nơi nó được trao.

## Kiểm chứng dữ liệu giải (28/11/2026)

Phần lớn dữ liệu giải được nhập hoặc do AI đọc từ nguồn, chưa được chủ dự án tự đối chiếu. Admin cho người có quyền
`tournament:publish` đánh dấu từng phần của một giải là đã tự kiểm chứng. Dấu chỉ hiện trong Admin: Wiki, Stream, API công
khai và bản công bố không đọc nó. Trường `verification` của đội hình, kết quả trận và kết quả giải (PRIMARY, SECONDARY_*,
UNVERIFIED) là độ tin của nguồn, khác với dấu này.

Một giải chia thành các phần theo bước của không gian giải:

| Phần                      | Gồm                                                                                                                                                                                                       | Đánh dấu ở                             |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `INFO`                    | Tên, khu vực, năm, ngày, nguồn, ghi chú, logo, hạng ghim, thể loại, hình thức, tiền tệ, giải chính, tổ sản xuất; trong kế hoạch: hệ thống giải, đơn vị tổ chức, múi giờ, giải thưởng, nguồn, ghi chú, địa điểm | Tổng quan, thẻ "Thông tin giải"        |
| `TEAM:<id đội>`           | Dòng tham dự (hạt giống, trạng thái, ghi chú), mọi dòng đội hình của đội ở giải, nhân sự của đội                                                                                                          | Đội & đội hình, dòng của đội           |
| `FORMAT`                  | Các giai đoạn và hạt giống playoff                                                                                                                                                                        | Thể thức                               |
| `SCHEDULE:<mã giai đoạn>` | Các trận của giai đoạn trong kế hoạch, kèm trận thật đã nối: đội, BO, giờ, nguồn, ghi chú, tỷ số, MVP                                                                                                     | Lịch & kết quả, theo giai đoạn đang mở |
| `FINAL`                   | Kết quả, thứ hạng, giải cá nhân, liên kết                                                                                                                                                                 | Chung cuộc                             |

Giai đoạn chưa có trận và giải chưa có gì ở chung cuộc không có phần để kiểm chứng. Trạng thái giải (sắp diễn ra, đang
diễn ra…) không thuộc phần nào vì nó đi theo ngày.

**Phiên bản.** Admin lấy dữ liệu đã lưu của phần, bỏ giá trị rỗng (chuỗi rỗng, null, false, danh sách rỗng), xếp khóa theo
thứ tự chữ cái, chuẩn hóa chữ về NFC và băm thành token `fp1:` cộng 32 chữ số hex. Dấu ghi phần, token, nhãn, người và lúc
đánh dấu. Một phần là "Đã kiểm chứng" khi có dấu với token hiện tại, "Đã đổi" khi chỉ có dấu của token cũ, còn lại là chưa
kiểm chứng. Sửa bất kỳ dữ liệu nào trong phần cho token mới, nên phần hiện "Đã đổi" tới khi có người kiểm chứng lại; sửa
ngược về bản cũ thì dấu cũ có hiệu lực lại. Khi bản nháp kế hoạch có thay đổi chưa lưu, Admin vẫn đọc trạng thái theo bản
đã lưu nhưng không cho đánh dấu. Bỏ dấu xóa mọi dấu của phần đó.

**Admin.** Tấm "Xuất bản" có mục "Kiểm chứng của bạn": số phần đã kiểm chứng trên tổng, các phần đã đổi rồi tới phần chưa
kiểm chứng (sáu dòng đầu, "Xem cả N phần" để mở hết), mỗi dòng mở đúng tab và đội hoặc giai đoạn. Trang Giải đấu ghi "Kiểm
chứng N phần" khi trỏ vào một mùa có dấu, đếm phần có dấu của bất kỳ phiên bản nào.

## Thể thức dùng chung (29/11/2026)

Chủ dự án chọn cách "Chép và nhớ mẫu" ngày 29/11/2026 (ADR-041). Nhiều giải dùng lại cùng một thể thức qua các mùa
(AOG, GCS, RPL…), nên thể thức được lưu một lần trong thư viện của Admin (Giải đấu › Thể thức) và các giải chép từ đó.

**Mẫu giữ gì.** Một thể thức (`tournament.format_template`) có tên (duy nhất, không phân biệt hoa thường), ghi chú và
danh sách giai đoạn. Mỗi giai đoạn giữ luật: mã, tên, cách đấu, BO, số lượt, điểm thắng/thua, số đội đi tiếp, luật khi
bằng điểm, cấm chọn, chọn bên và luật khác, theo đúng giới hạn của giai đoạn trong kế hoạch. Mẫu không giữ đội, ngày,
phiên bản (patch) hay nguồn: những thứ đó thuộc từng giải.

**Giải nhớ mẫu.** Chọn một thể thức ở tab "Thiết lập" chép luật của nó vào bản nháp và ghi
`formatTemplate {id, version, name}` vào kế hoạch: mẫu nào, ở phiên bản nào lúc chép. Mỗi giai đoạn của giải giữ đội,
phiên bản và nguồn của nó (tìm theo mã rồi theo vị trí). Giải đã có trận giữ mã và tên giai đoạn vì trận được xếp theo
mã, và chỉ nhận mẫu có cùng số giai đoạn. Như mọi thay đổi khác, việc chép chỉ có hiệu lực khi lưu bản nháp.

**Sửa mẫu không đổi giải.** Sửa hay bỏ một thể thức không viết lại giải nào; giải đã bỏ mẫu vẫn giữ luật và tên mẫu.
So với mẫu, một giải là "Giống mẫu" khi từng giai đoạn theo thứ tự có cùng luật (không xét tên và mã), "Khác mẫu" khi
luật của giải đã được sửa (Admin ghi điểm khác, ví dụ "Vòng bảng: BO5 → BO3", và có nút "Đưa về như mẫu"), "Mẫu đã đổi"
khi luật khác và mẫu đã có phiên bản mới hơn bản đã chép (nút "Áp bản mới"), "Mẫu đã bỏ" khi mẫu không còn trong thư
viện. Thư viện ghi mỗi thể thức đang được giải nào dùng (bản nháp kế hoạch của giải chưa xóa) và giải đó đứng thế nào.

**Admin.** Trang Thể thức liệt kê các mẫu theo tên, mỗi mẫu có chuỗi giai đoạn ngắn ("Vòng tròn 2 lượt · BO5 → Nhánh
thắng / thua · BO7") và số giải đang dùng; chi tiết có các giai đoạn, giải dùng mẫu và nút Sửa, Nhân đôi, Bỏ. Mẫu mới
bắt đầu từ một khung dựng sẵn. Bước "Thể thức" của giải có dòng mẫu ở đầu: chọn hoặc đổi mẫu, đưa về như mẫu, và "Lưu
thành mẫu" để tạo mẫu từ luật của giải (giải nhớ ngay mẫu vừa tạo). Khung dựng sẵn vẫn dùng được cho giải chưa có trận
nhưng không ghi mẫu. "Chép từ giải khác" chép cả mẫu mà giải nguồn nhớ.

Stream và API công khai không đọc thư viện. `formatTemplate` nằm trong kế hoạch nên có trong bản công bố, nhưng Stream
không cần nó để hiển thị thể thức.

## Lượt đi và lượt về (29/11/2026)

Một giai đoạn vòng tròn có `legs` lượt: mỗi cặp đội gặp nhau `legs` lần. Trận sinh từ kế hoạch ghi lượt trong
`title.leg`; trận nhập từ Liquipedia không có `title` và đều ở vòng 1. Khi đó lượt của trận là lần gặp thứ mấy giữa hai
đội, đếm theo thứ tự đấu (vòng, giờ, mã trận): lần gặp đầu là lượt đi. Cách đếm này (`stageLegs` trong
community-contracts) khớp 36/36 trận với Liquipedia ở AOG Mùa Đông 2026. Giai đoạn mà các cặp gặp nhau nhiều lần hơn
`legs` được đọc với số lượt bằng số lần gặp, vì kế hoạch đã ghi thiếu.

Dữ liệu cũ (migration V032): giai đoạn vòng tròn một lượt mà mọi cặp đội (ít nhất 3 đội, đủ mọi cặp) gặp nhau đúng hai
lần được đặt `legs: 2`, ở bản nháp (version tăng 1) và bản công bố. Ngày 29/11/2026 đó là 58 giai đoạn của 53 kế
hoạch, chạy thử có ROLLBACK trên laptop và VPS cho cùng kết quả. Lịch sử kế hoạch giữ nguyên. Giai đoạn các cặp gặp ba
lần (GCS Spring 2018, Spring 2020, Summer 2020, RPL 2020 Winter), thiếu một cặp (ĐTDV Mùa Đông 2019) hay gộp nhiều bảng
trong một giai đoạn (APL 2020, 2022) được để nguyên và cần sửa tay nếu muốn.

Cách hiển thị. Vòng của một trận là vòng, tuần hay ngày thi đấu mà nhãn của mọi trận cùng ghi ("Vòng 12 · …"), nếu
không thì `round` của kế hoạch, nếu không nữa thì ngày đấu (`planSteps` trong community-contracts). Stream: lịch giải có
kiểu xem "Theo vòng", mỗi lượt một phần; bảng xếp hạng có nút "Hết lượt đi"/"Hết lượt về" và vạch giữa hai lượt trên
biểu đồ. Admin, tab Trận đấu: kiểu xem "Gọn" là mặc định khi giai đoạn chia được vòng (mỗi vòng một ô, dòng đã
quá giờ mà chưa có tỷ số có vạch vàng, bấm một dòng mở trận ở tấm bên); bộ lọc "Cả hai lượt / Lượt đi / Lượt về" nằm
trong địa chỉ (`leg`) và áp dụng cho cả "Nhập kết quả" và "Xếp lịch".

## Video chính và video khác của trận (01/12/2026)

Một trận hay một ván có thể có nhiều video, ví dụ bản phát lại có bình luận viên tiếng Việt của một giải Thái hay Đài
Loan. `sourceUrl` vẫn là **video chính**: bản phát của kênh chính thức (kênh của giải, của giải chính hoặc của nhà tổ
chức). Mọi giây ghi theo video (`sourceTimestampSeconds`, `draft.startSecond`, `draft.lockedSecond`,
`draft.turns[].atSecond`) là giây của video chính, không bao giờ của video khác. Các video còn lại nằm ở
`otherVideos`, chỉ để xem.

- Mô hình: `Series.otherVideos` và `Game.otherVideos` là danh sách `{url, label}`; `label` tùy chọn, như tên kênh,
  bình luận viên hay ngôn ngữ. Tối đa 10 link, mỗi link là URL http/https, không trùng nhau và không trùng
  `sourceUrl`; `label` tối đa 120 ký tự. Backend chặn khi lưu với mã `otherVideos.maximum`, `otherVideos.url`,
  `otherVideos.label`, `otherVideos.duplicate`. Bản công bố của ván giữ `otherVideos` như mọi trường khác.
- Kênh chính thức: link kênh YouTube trong `links` của giải, của giải chính và trong hồ sơ nhà tổ chức
  (`organizerPageId`). Admin hỏi `GET /admin/youtube/origins` để biết kênh đăng video chính rồi so với các kênh đó.
  Kênh gắn vào giải là kênh của nơi phát giải. Kênh Garena của khu vực khác phát lại giải thì không phải kênh chính
  thức, và không có kênh "Garena" chung cho mọi giải (người dùng chốt 02/12/2026). Khi kênh đó không có video của
  trận, video chính lấy từ kênh esports Việt Nam (Liên Quân Mobile eSports-Garena) trước, rồi tới các kênh khu vực
  khác.
- Admin, bộ ghi ván (dòng "Video") và tấm của trận ở tab Trận đấu: dưới video chính ghi tên kênh đăng nó, có dấu
  "kênh của giải" khi trùng; khi không trùng thì báo vàng "… không phải kênh của giải". Giải chưa có link kênh nào thì
  chỉ ghi tên kênh. Dòng "Video khác" thêm, bỏ link (kèm tên) và "Làm video chính". Khi đổi video chính sang video
  khác, video cũ được giữ ở "Video khác" với tên kênh của nó, trừ khi bỏ chọn "Giữ video cũ ở Video khác". Đổi video
  chính không dời mốc đã ghi: hộp xác nhận nhắc xem lại mốc trên video mới.
- Stream: trang trận có dòng "Video khác" ở cuối phần Các ván đấu, gộp video khác của trận và các ván, mỗi video một
  lần và không lặp video chính nào.

Dữ liệu cũ (migration V040). Lần rà ngày 01/12/2026 trên mọi giải: 6183 trận, 19539 ván, 3094 video YouTube. 63 trận
và 65 ván dùng video của kênh khác, không phải kênh của giải; 106 trận và 560 ván thuộc giải mà nhà
tổ chức không có kênh (OGN, CJ ENM, Tencent, Level Infinite, JCG). Không dòng nào trong số đó có mốc theo video. 82
dòng (43 trận, 39 ván) tìm được bản phát cả buổi của kênh chính thức đúng ngày đấu: video mà các ván khác của trận
đang dùng, video mà các trận khác cùng ngày của giải đang dùng, hoặc video tìm trên kênh mà giải liên kết (giờ bắt đầu
phát khớp ngày đấu; AIC 2019 không liên kết kênh nào nên dùng kênh toàn cầu Arena of Valor). V040 đặt video đó làm
video chính, đưa video cũ lên đầu `otherVideos` với tên kênh, tăng version, và sửa cả bản công bố của ván, bản trận đi
kèm ván đã công bố và trận trong bản công bố của kế hoạch. Dòng chỉ đổi khi `sourceUrl` vẫn đúng link lúc rà, nên dòng
đã được sửa tay sau đó giữ nguyên. Dòng AIC 2023 VCF vs FW (video cùng ngày lại là bán kết ngày 23/12) không đổi. Các
dòng còn lại (đều là bản nháp, phần lớn 2017–2021) chưa tìm được bản phát của kênh mà giải liên kết; Admin báo chúng khi
mở trận. Lần rà này chưa xét video của các kênh Garena; theo quy tắc ở trên, video của kênh Garena khu vực khác phát lại
giải không phải video chính thức, nên Admin cũng báo chúng.

Lần 2 (migration V041, 02/12/2026): với các dòng còn lại, đọc lại hộp "Links" trên Liquipedia của từng giải, và bảng
kênh phát khi giải không có. 5 giải được gắn kênh của nơi phát giải, một lần và chỉ khi chưa có link nào tới kênh đó,
cả ở giải và ở giải trong bản công bố của kế hoạch: Throne of Glory 2017 (kênh Liên Quân Mobile eSports-Garena, giải ở
Việt Nam), AIC: Asia 2017 (kênh toàn cầu Arena of Valor), Road to APL 2020 - ASL (Garena AOV Indonesia, vòng loại
Indonesia), AWC 2018 Bootcamp (AoV Esports, kênh esports của AWC và AIC) và RoV Major League 2017 (Garena LIVE Thailand,
kênh thứ hai trên Liquipedia). 7 trận và ván đổi sang bản phát của kênh đó, video cũ lên đầu `otherVideos`; 5 ván
Throne of Glory 2017 chưa có video nhận video ván đó của kênh. Điều kiện và các bản công bố được sửa như V040.

Lần 3 (migration V042, 02/12/2026): lần rà 01/12 đã bỏ qua video của các kênh Garena. 447 dòng (1 trận, 446 ván)
đổi sang video mà chính trận đó đang dùng (ở trận hoặc ở một ván khác): bản phát của kênh Liên Quân Mobile
eSports-Garena mà giải liên kết (AIC 2023–2025, APL 2026). Người dùng chọn kênh esports VN làm video chính (lượt theo dõi
tốt) và giữ video kênh Arena of Valor trong `otherVideos` cho người xem khu vực khác, nên các dòng chuyển sang kênh khu
vực khác và AIC 2020–2022 để lần sau. Ván không nhận video mà tiêu đề ghi số ván khác. Video cũ lên đầu `otherVideos`
(tối đa 10 link). Dòng có ghi giây trên video (`sourceTimestampSeconds`, giây của lượt cấm chọn) giữ nguyên; điều kiện
và các bản công bố còn lại như V040.

Lần 4 (migration V043, 02/12/2026): với các giải do chính Arena of Valor phát (AIC 2017–2022, AWC 2018–2021, APL
2020–2022), video chính là bản phát của kênh Liên Quân Mobile eSports-Garena, và bản phát của kênh Arena of Valor nằm
trong `otherVideos` cho người xem khu vực khác. Video được tìm trong danh sách video của hai kênh theo giải, hai đội,
ngày và giờ phát. 1.149 dòng (244 trận, 905 ván) đổi:

- 787 dòng sang video của kênh VN: video riêng của trận hoặc ván nếu có, không thì buổi phát của ngày đó. Dòng đang dùng
  buổi phát của kênh Arena of Valor có giây bắt đầu ván thì nhận đúng thời điểm đó trên buổi phát của kênh VN, tính từ
  giờ bắt đầu của hai buổi phát.
- 30 dòng kênh VN không có video thì sang buổi phát trong ngày của kênh Arena of Valor.
- 332 dòng đã dùng video kênh VN giữ nguyên và thêm buổi phát của kênh Arena of Valor.

Video cũ lên đầu `otherVideos` dưới tên kênh của nó, buổi phát Arena of Valor đứng sau (trừ khi danh sách đã có video
đó), tối đa 10 link. Dòng có ghi giây trên video giữ video chính và chỉ thêm buổi phát Arena of Valor. Điều kiện và các
bản công bố như V040. Các giải do nơi khác tổ chức và phát (APL 2023–2025, GCS, RPL...) chưa đổi.

Lần 5 (migration V044, 02/12/2026): người dùng chọn kênh Liên Quân Mobile eSports-Garena làm video chính cho mọi giải
mà kênh có video, cả giải do khu vực khác tổ chức và phát, và giữ video của nơi phát trong `otherVideos`. Video được tìm
trong danh sách video của kênh theo giải, hai đội, ngày và giờ phát. 1.110 dòng (17 trận, 1.093 ván) đổi:

- APL 2020–2026, AIC 2017, AIC 2023–2025, AWC 2018: video riêng của trận hoặc ván nếu có, không thì buổi phát của ngày đó.
  Ván của trận đã dùng video trận của kênh VN thì nhận video đó.
- GCS Xuân 2018, Hè 2018, Xuân 2019, Xuân 2020, Xuân 2022, RPL mùa 3 và RPL Hè 2022: buổi tường thuật tiếng Việt của
  kênh, tiêu đề ghi các trận trong buổi. Có buổi phát sau trận tới 4 ngày; một buổi chỉ thuộc trận gần nhất trước nó
  của hai đội đó.

Video cũ lên đầu `otherVideos` dưới tên kênh của nó, tối đa 10 link. Dòng có ghi giây trên video giữ nguyên. Điều kiện
và các bản công bố như V040. Các mùa GCS, RPL, ASL khác không có trên kênh VN nên không đổi.

Lần 6 (migration V045, 03/12/2026): người dùng chỉ ra kênh Liên Quân Mobile eSports-Garena có livestream cả ngày của
các giải quốc tế còn thiếu video, và muốn có mốc giây của từng trận, từng ván trong buổi phát. 550 dòng (239 trận, 311
ván) của AWC 2018 và Bootcamp, AWC 2019, AWC 2021, AIC 2017–2025, APL 2020–2026 đổi sang video kênh VN:

- 506 dòng chưa có video: 268 ván không có link và 238 trận chỉ có link trang Liquipedia (kết quả vẫn giữ link này làm
  nguồn nên nó không vào `otherVideos`). 44 dòng đang dùng video kênh khác: video đó lên đầu `otherVideos`.
- 286 dòng nằm trong livestream cả ngày, 196 trong video riêng của trận, 68 ván vòng bảng Bootcamp AWC 2018 dùng video
  riêng của ván.
- Mốc giây đọc từ ảnh xem trước (storyboard) của video: khung hình trong trận phần lớn là màu xanh của bản đồ; các
  đoạn của một ván bị tạm dừng được nối lại; các ván trong ngày được xếp theo thứ tự, độ dài ván và lịch thi đấu. Mô tả
  video có mục lục giờ cấm chọn từng ván (AIC 2021, AWC 2021) thì mốc giây khớp với mục lục đó.
- Ván mở từ lúc vào trận (giống link ván của Stream). Trận mở sớm hơn ván 1 bảy phút, nhưng không sớm hơn lúc ván trước
  đó kết thúc; video chỉ có một trận mà ván 1 bắt đầu trong 15 phút đầu thì mở từ đầu video.

Điều kiện đổi, dòng có ghi giây và các bản công bố như V040. 227 dòng còn lại kênh VN không phát (chủ yếu vòng bảng
Bootcamp AWC 2018 đấu song song, vòng loại Trung Quốc của AIC 2018 và AWC 2019, AIC Asia 2017, APL 2020 Fight For
Glory).

## Thư viện video kênh chính thức (04/12/2026, ADR-047)

Wiki tự hiện video và Shorts của hai kênh YouTube chính thức "Garena Liên Quân Mobile" và "Liên Quân Mobile
eSports-Garena". Chủ dự án chọn video mới lên Wiki ngay; Admin ẩn, đổi loại hoặc sửa tướng khi cần, không có hàng chờ duyệt.

- `community-service` đọc nền mỗi 10 phút khi có `YOUTUBE_API_KEY`: video mới từ feed của kênh, video cũ từ danh sách
  `UULF…` (video dài) và `UUSH…` (Shorts) từng trang tới hết, lượt xem của video 30 ngày gần nhất sau mỗi 12 giờ. Thư viện
  để lại 2.000 lượt Data API mỗi ngày cho khung kênh trên Stream. `COMMUNITY_VIDEO_LIBRARY_ENABLED=false` tắt việc đọc nền.
- Buổi phát trực tiếp dài hơn 30 phút lưu dạng `LIVE` và ẩn; biên tập viên hiện được một buổi, Wiki thấy nó như video dài.
- Loại (Highlight, Hướng dẫn, Tướng mới, Trang phục, Cập nhật, Giải đấu, Cốt truyện, Sự kiện, Khác) và tướng đọc từ tiêu đề
  theo từ khóa và tên tướng của Wiki. Thứ biên tập viên sửa được giữ khi đọc lại.
- Video góc nhìn tuyển thủ có nhiều ván, mỗi ván một tướng: các ván và mốc giờ đọc từ mô tả video, hoặc từ câu kể tướng
  khi mô tả không có danh sách ván (ADR-105, 02/01/2027). Video được gắn đủ các tướng đó. Kênh hay thêm danh sách ván sau
  khi đăng nên mô tả được đọc lại cùng lượt xem.
- Video góc nhìn có loại riêng "Góc nhìn tuyển thủ" và lấy thêm từ kênh Đài Loan và Thái Lan, hai kênh này chỉ lấy loại đó
  (`scope` là `PLAYER_VIEW`). Mỗi video được nối với tuyển thủ và trận đã ghi trong 12 ngày trước ngày đăng, nhờ tên trong
  tiêu đề, mô tả và tướng của từng ván; không chắc thì để trống (ADR-111, 02/01/2027). Ván mới công bố thì nối lại.
- Nhiều kênh đăng cùng một tuyển thủ trong cùng một trận thì gộp thành một thẻ, mở bản của kênh nói tiếng người đọc, chọn
  kênh khác dưới trình phát. Thẻ ghi "Góc nhìn KHOA: SGP gặp FW" theo ngôn ngữ người đọc, tiêu đề của kênh ở dưới.
- Stream hiện các video này ở trang tuyển thủ và trang trận (`GET /videos?playerId=` và `?seriesId=`).
- Kênh tắt "Tự hiện" thì video mới của nó thành nháp; kênh tắt "Đọc kênh" thì không đọc nữa, video đã có vẫn hiện.
- Wiki: mục "Video" (Tin tức), trình xem Shorts dọc; trang tướng gom video của kênh và của Wiki vào một mục "Video" chia tab,
  mỗi tab đếm mọi video cùng loại (06/12/2026). Tâm điểm và hướng dẫn đăng trước lần gần nhất tướng được
  làm lại, đổi chiêu hoặc đổi tên nằm ở tab "Nội dung cũ" và không lên thẻ Tâm điểm tướng (22/12/2026).
- Ở trang tướng và mục "Video" lọc theo tướng, video có nhiều ván mở ngay ván của tướng đó, thẻ ghi "Ván 3, từ 2:47". Trình
  phát có một hàng ván với mặt tướng và mốc giờ để nhảy tới.
- Admin: trang "Kênh chính thức" trong Quản lý game. Video góc nhìn ghi tuyển thủ và trận đã nối; "Bỏ nối" gỡ hẳn, "Theo
  tiêu đề" để máy nối lại.

## Tự cập nhật giải đang diễn ra (04/12/2026, ADR-049)

Giải đang đấu tự nhận cặp đấu, giờ và video từ kênh YouTube phát giải, để không phải chờ người nhập mới có link xem.

- `community-service` đọc mỗi 15 phút, khi có `YOUTUBE_API_KEY`, mọi giải có ngày thi đấu từ 1 ngày trước ngày đầu tới 3
  ngày sau ngày cuối. Kênh đọc: link kênh trong giải, giải chính, hồ sơ nhà tổ chức và hệ thống giải, cộng kênh Liên Quân
  Mobile eSports-Garena. `COMMUNITY_TOURNAMENT_UPDATES_ENABLED=false` tắt việc đọc nền.
- Video thuộc giải khi tiêu đề nhắc tên giải ("AIC 2026", tên ngắn của hệ thống giải với năm, tên giải, tên thêm tay).
  Cặp lấy từ `A vs B` trong tiêu đề, buổi phát thêm cặp và giờ từ mô tả (`⚡ 13:00 ▶ A vs B`, giờ Việt Nam), ngày từ
  `NGÀY dd/mm`.
- Chỉ điền chỗ trống: đội vào ô "Chưa xác định" của trận hợp nhất (giai đoạn cả hai đội đấu, ngày trong tên trận, lượt,
  thành tích "1-0" trong tên trận), giờ vào trận chưa có giờ. Trận đủ hai đội thì được tạo loạt trận. Trận chưa có
  video nhận buổi phát cả ngày mở tới giây của trận, rồi video riêng của trận khi kênh đăng (buổi phát sang "Video khác").
  Video do người chọn giữ nguyên.
- Bản nháp không có gì chưa công bố thì thay đổi được công bố luôn; có thì thay đổi nằm trong bản nháp và Admin báo. Bản
  nháp người vừa lưu trong 20 phút thì đọc nền để lại.
- Kênh không ghi tỷ số. Tỷ số lấy từ Liquipedia, đọc từ máy của chủ dự án (người chọn 04/12/2026), một yêu cầu cho cả
  trang, không đọc dồn. Cặp playoffs cần tỷ số trận trước nên chờ tới khi có tỷ số.
- Admin, tab Thiết lập của giải, mục "Tự cập nhật từ YouTube": trạng thái, lần đọc cuối, thay đổi gần đây theo trận
  (mở trận trong tab Trận đấu), cặp chưa xếp được (tên lạ kèm video, chờ tỷ số, không còn trận trống), kênh đã đọc và số
  video nhắc giải, tên giải trong tiêu đề (thêm, bỏ), công tắc "Tự đọc" và nút "Đọc ngay". "Đọc ngay" cần lưu bản nháp
  trước.

## Hạng giải tự tính (24/12/2026, ADR-078)

Hạng của một giải đã công bố là kết quả của điểm, chấm từ khi giải bắt đầu và có từ hai đội. Sáu mục cộng lại 100: `ROLE` 30,
`FIELD` 20, `PRIZE` 20, `DRAFT` 10, `VIDEO` 10, `YEAR` 10. S từ 85, A từ 58, B từ 38, C từ 20. Cách tính từng mục ở ADR-078.

- **Tính lại**: `TierWorker` xem mỗi 5 phút (`community.tournament-tiers`), chỉ chấm khi có giải, ván được công bố hoặc gỡ, hoặc
  sang ngày mới. Kết quả ở `tournament.tier_assessment`: hạng, điểm và số liệu đã đọc, hạng trước đó và lúc đổi. Hạng mới ghi vào
  `tier` của bản nháp lẫn bản đã công bố, không tăng `version` và `updatedAt`. Thẻ giải của `/competitions/cards` đọc lại theo
  `applied_at`.
- **Lưu giải**: máy chủ thay `tier` gửi lên bằng hạng ghim hoặc hạng đã chấm. Giải chưa có điểm giữ `tier` gửi lên: đó là hạng
  dự kiến.
- **`tierPin`** `{tier: S|A|B|C|D, reason}`: hạng ghim cho trường hợp đặc biệt. Thiếu lý do, lý do dài quá 300 ký tự hoặc hạng
  UNKNOWN thì bị từ chối. Người đọc thấy ghim sau khi giải được công bố lại.
- **`CANCELLED`** là trạng thái của giải bị hủy, trước hay giữa chừng. Kết quả đã đấu được giữ, trang không nêu nhà vô địch, thứ
  tự danh sách coi như giải đã xong. Điểm nhân với số trận đã đấu trên số trận dự kiến.
- **Giải solo 1v1** (loại giải `SOLO`) không có hạng: máy chủ luôn trả `tier` là `UNKNOWN`, bỏ `tierPin` và không chấm điểm. V061
  đặt loại này cho các giải 1v1 đã nhập. Máy dự đoán (ADR-077) cũng không học từ chúng.
- **Video tính là còn** khi link trỏ tới YouTube, Facebook, Twitch hoặc TikTok; trang Liquipedia ở `sourceUrl` không phải video.
  Trận có video cả trận thì mọi ván của nó tính là còn, không có thì đếm ván có video riêng.
- **`tierAssessment`** ở `GET /competitions/{id}` và `/admin/competitions/{id}`: `score {tier, points, parts [{criterion, points?,
  most}], facts}`. `points` rỗng là mục chưa rõ, không tính. Danh sách và thẻ giải không mang trường này.
- **Sổ luật** (ADR-080): `tournament.tier_rule` (V060) giữ mọi cách tính đã dùng: `SOURCE`, `ROUTE`, `POINTS`. Sau mỗi lần chấm,
  con số hay mốc so sánh khác dòng cuối thì thêm dòng mới kèm số giải đổi hạng. Admin đọc ở trang "Cách tính hạng giải"
  (`/tournaments/tiers`).
- **Admin**: tab Thiết lập có dòng "Hạng giải" mở bảng điểm, số liệu còn thiếu (video, tiền thưởng, luật cấm chọn) kèm nút tới
  chỗ ghi, và chỗ ghim. Form sửa giải không còn ô phân hạng; form tạo giải chọn
  hạng dự kiến. **Stream**: rê chuột vào icon hạng, ở đầu trang giải hay trong danh sách, để xem
  giải được điểm nhờ đâu, mất điểm vì đâu; trên điện thoại bấm vào hạng ở đầu trang giải.

## Giải chưa có ngày và lịch của năm (28/12/2026, ADR-096)

- **`expectedFrom`, `expectedUntil`** (`YYYY-MM`) của giải là những tháng ban tổ chức nói giải sẽ diễn ra, khi chưa công bố
  ngày. Sai dạng, tháng cuối trước tháng đầu, hoặc chỉ có tháng cuối thì trả 400 `TOURNAMENT_INVALID_CONTENT`. Bỏ trống
  `expectedUntil` là gói trong một tháng. Lưu giải có `startsOn` thì cả hai bị bỏ.
- Mọi ứng dụng đọc thời gian của giải bằng `@aov/community-contracts/event-dates`: `eventSpan` (ngày thật, không có thì trọn
  những tháng dự kiến, kèm `exact`), `monthsText`, `expectedMonthsText` ("Dự kiến tháng 2 – 4/2027").
- **Admin**: form tạo giải và phần Thông tin của tab Thiết lập có hai ô "Dự kiến từ tháng", "Dự kiến đến tháng"; hai ô ẩn đi khi đã
  ghi ngày bắt đầu.
- **Lịch năm** trên trang Giải đấu của Stream (`src/lib/year-plan.ts`), giữa "Sắp diễn ra" và "Hệ thống giải": có mặt khi năm
  đó còn giải đang hoặc chưa đấu; có nhiều năm như vậy thì có nút chọn năm, mở sẵn năm gần nhất còn giải chưa bắt đầu. Chỉ giải
  chính, các phần đi theo giải chính. Giải bị hủy và giải không có cả ngày lẫn tháng thì không có mặt.
  - Giải của Honor of Kings trong lộ trình (KWS, KWC, KIC) nằm ở `@aov/community-contracts/other-games`, không phải dữ liệu của máy chủ: có biểu
    tượng và tên trò chơi dưới tên giải (máy tính viết "HoK"), không bấm được vì không có trang.
  - Máy tính (`year-tracks.tsx`): mười hai tháng theo chiều ngang, mỗi khu vực một hàng, Quốc tế trên cùng. Giải trùng thời
    gian xuống làn dưới, hạng cao hơn ở trên. Vạch liền là giải có ngày, vạch chia theo tháng là giải mới biết tháng. Có vạch
    của hôm nay khi xem năm đang diễn ra. Rê chuột, đi tới bằng bàn phím hoặc nhấn giữ một giải thì các tháng của giải sáng lên
    trên hàng tháng và dọc cả lịch, kèm thẻ ghi tên đầy đủ và thời gian.
  - Điện thoại (`year-months.tsx`): từng tháng có giải bắt đầu, mỗi giải một dòng với dấu của giải và cờ khu vực; mở sẵn bốn
    tháng kể từ tháng còn giải chưa xong, "Xem cả năm" mở hết. Nhấn giữ một dòng thì hiện thẻ ghi thời gian với dải mười hai tháng
    (`month-strip.tsx`, chung với trang của giải chưa có ngày); chạm thì mở trang của giải, dòng không có trang thì chạm cũng
    hiện thẻ.
  - Dưới tên giải không viết tháng hay ngày: chỉ có trò chơi khác, giải nam hay nữ, nhà vô địch hoặc "Đang diễn ra".
  - Khu vực lấy từ hệ thống giải (`circuit.region`). Giải không có hệ thống giải thì lấy khu vực của giải; hạng S hoặc khu vực
    nhiều nước là Quốc tế.
  - **Nguồn của lịch** (`roadmap-source.tsx`): dưới lịch có ảnh lộ trình của ban tổ chức (bấm để phóng to), ngày đăng và link
    bài viết. Lộ trình khai trong `src/lib/roadmaps.ts` cùng địa chỉ của hai ảnh (bản lớn và bản nhỏ, WebP) trên
    img.athahub.com; ảnh nằm ở Media, không nằm trong mã. Giải thuộc về lộ trình khi `sourceUrl` của giải đúng bằng link
    bài viết. Chỗ ảnh và bài viết ghi khác tháng thì nói ngay dưới tên nguồn (`differs`). Năm sau: tải hai ảnh lên Media và
    thêm một mục vào danh sách, rồi nhập giải với nguồn là link bài viết đó.
- "Sắp diễn ra" chỉ còn giải đã có ngày, vì thẻ ở đó đếm ngược.
- Trang của giải chưa có trận nào (`competition-waiting.tsx`): những tháng dự kiến trên dải mười hai tháng, và lộ trình mà những
  tháng ấy lấy từ đó. Không nêu đương kim vô địch (chủ dự án chọn, 28/12/2026).
- Bảng "Hệ thống giải" bỏ qua hệ thống giải chưa có mùa nào trong ba năm đang hiện, nên giải của năm sau không chiếm chỗ. Trang
  "Xem tất cả" chỉ cho giải không thuộc hệ thống nào một dòng riêng khi giải ấy đã bắt đầu.

## Giải và đội nam, nữ (28/12/2026, ADR-097)

- **`division`** của giải: `MEN`, `WOMEN` hoặc `OPEN` (mở rộng, đội nam và đội nữ đều dự được). Của đội: `MEN` hoặc `WOMEN`;
  `OPEN` trả 400 `TOURNAMENT_INVALID_CONTENT`. Bỏ trống là chưa ai nói, không phải là nam.
- Có mặt ở nội dung giải và đội (kể cả bản công bố), `GET /admin/tournaments/parts`, `GET /competitions/scene` và
  `GET /competitions/participants` (chỉ dòng của đội).
- **Admin**: ô "Giải nam hay nữ" ở form tạo giải và phần Thông tin của tab Thiết lập; ô "Đội nam hay nữ" ở hồ sơ đội và ở trang
  của đội. Tạo mùa mới từ mùa trước thì lấy theo mùa trước.
- **Stream** (`division-mark.tsx`, chữ ở `src/lib/divisions.ts`): ký hiệu kèm chữ. Trên lịch năm nằm dưới tên giải; giải chính đã ghi thì nêu thêm các phần dành cho nhóm khác, như AIC "Mở rộng" và "Nữ". Đầu trang giải và trang đội viết đủ
  "Giải nữ", "Đội tuyển nữ". Thẻ giải, thẻ đội, danh sách mùa và ô tìm kiếm viết gọn "Nam", "Nữ".

## Khu vực đội và suất dự giải quốc tế (06/12/2026, ADR-051)

Giải quốc tế (AIC, APL, AWC) lấy đội theo thứ hạng của các mùa giải nội địa trước đó. Chủ dự án chọn (06/12/2026) ghi cả
luật suất của giải lẫn nguồn của từng đội. Nghiên cứu lịch và nguồn suất 2017–2026: báo cáo "Khu vực đội và suất dự giải
quốc tế".

- **Khu vực của đội** (`team.region`): khu vực có giải quốc nội mà đội đang đá, cũng là khu vực đội đại diện ở giải quốc
  tế. Mã: `VN`, `TH`, `TW` (Đài Loan / Hồng Kông / Ma Cao), `ID`, `MSP` (Malaysia / Singapore / Philippines), `JP`, `KR`,
  `CN`, `SAS` (Nam Á), `EU`, `NA`, `LATAM`, `TR`, `MENA`. `country` vẫn là nơi đội đến từ. Bỏ trống khi chưa ai ghi.
- **Khu vực của hệ thống giải** đọc từ quốc gia của hồ sơ hệ thống giải (HK, MO thành `TW`; MY, SG, PH thành `MSP`).
  Hồ sơ không có quốc gia, hay ghi `GLOBAL`, là hệ thống giải quốc tế. Bản công bố của giải đọc lại khu vực này mỗi lần
  đọc, như tên ngắn.
- **Suất tham dự** (`plan.berths`) nằm ở giải nhận đội: mỗi suất là một dải hạng của một giải khác
  `{tournamentId, place, placeTo, stageCode, label}`, như hạng 1–4 AOG Mùa Đông 2026 vào vòng Thụy Sĩ của AIC 2026, hay
  hạng 5–6 vào AIC Wildcard. `placeTo` bỏ trống khi chỉ một hạng; `stageCode` là giai đoạn đội bắt đầu, bỏ trống khi từ
  đầu. Hạng từ 1 đến 128; hai suất của cùng một giải không được trùng hạng; giai đoạn phải có trong kế hoạch.
- **Nguồn của từng đội** (`entrant.source`): `{tournamentId, place, placeTo}`, như hạng 1 AOG Mùa Đông 2026; `placeTo`
  cho hạng đồng hạng như "5-6". `via` vẫn là chữ ngắn để nhóm đội (AOG, Wildcard), `note` vẫn là ghi chú tự do.
- **Khi lưu**: giải được nêu ở suất hay nguồn phải có thật, không nằm trong thùng rác và không phải chính giải đang lưu.
  Giải nguồn không cần đã công bố. Giải đang được nêu không xóa được (đếm như mọi tham chiếu trong kế hoạch).
- **Khi đọc một giải** (`GET /competitions/{id}`, `GET /admin/competitions/{id}`), câu trả lời có thêm `qualification`:
  - `sources`: các giải mà suất và nguồn nêu, theo id: tên, ngày, đã công bố chưa (chưa thì Stream không mở link) và hệ
    thống giải khi hồ sơ đã công bố (mã, tên, tên ngắn, logo, khu vực).
  - `onward`: các giải lấy đội từ thứ hạng của giải này, sớm trước: giải đó, các suất của nó cho giải này, tên giai đoạn
    các suất nêu, các đội nó đã nhận kèm hạng. Người đọc chỉ thấy giải đã công bố; Admin thấy cả bản nháp.
  - Danh sách giải không có `qualification`. Phần này tính lúc đọc, nên đổi tên giải nguồn hay công bố giải sau không cần
    công bố lại giải này.
- **Stream**: giải quốc tế ghi bên mỗi đội "Hạng 1 · AOG Mùa Đông 2026" dẫn tới giải đó, nhóm đội theo khu vực đại diện
  (khu vực hệ thống giải của nguồn; nguồn quốc tế như Wildcard thì theo khu vực của đội). Giải nội địa đã xong ghi cạnh
  thứ hạng "Đi tiếp → AIC 2026" như cột "Qualifies To" của Liquipedia.
- **Admin**: ô "Khu vực" của đội (gợi ý từ giải nội địa gần nhất), mục "Suất tham dự" ở tab Thiết lập của giải, ô "Vào
  giải nhờ" (giải và hạng) cho từng đội, nút điền đội theo thứ hạng đã có của giải nguồn.

## Logo cũ của đội (18/12/2026)

Nhiều đội đã đổi logo, như Saigon Phantom trước 03/10/2018. Hồ sơ đội chỉ giữ logo đang dùng (`logoUrl`, `logoDarkUrl`),
nên logo cũ cần chỗ riêng. Phần lớn đội chưa có trang công bố, nên logo cũ nằm ở bản ghi đội chứ không ở trang.

- Đội (`team`) có thêm `formerLogos`, không bắt buộc: danh sách logo đội từng dùng, cũ trước. Mỗi logo
  `{url, label?, usedFrom?, usedUntil?, sourceUrl?}`: `label` là tên đội hồi đó khi khác tên bây giờ (như Monori Bacon
  của Bacon Time); `usedFrom`, `usedUntil` là ngày bắt đầu và thôi dùng, ghi được `2018`, `2018-10` hay `2018-10-03`
  vì nguồn thường chỉ biết năm hay tháng; `sourceUrl` là trang nguồn của ảnh.
- Kiểm tra khi lưu: tối đa 12 logo; `url` như `logoUrl` (HTTP(S) không kèm thông tin đăng nhập, ảnh trong kho phải còn
  dùng được) và không lặp; `label` tối đa 100 ký tự; `sourceUrl` là địa chỉ HTTP(S); ngày phải là ngày có thật và
  `usedFrom` không sau `usedUntil`. Sai trả 400. Đếm ảnh đang dùng đọc toàn bộ nội dung bản ghi nên tính cả logo cũ.
- Mọi đường lưu đội của Admin (bảng sửa đội, nhập danh mục) giữ nguyên trường Admin không vẽ, nên sửa đội ở Admin không
  làm mất logo cũ. Công bố hồ sơ đội từ danh mục cũng giữ nguyên. Admin chưa có ô sửa logo cũ.
- Bản công bố của giải và của ván chép đội vào snapshot nhưng bỏ `formerLogos`: logo cũ thuộc trang đội, không thuộc
  giải. Snapshot cũ có trường này cũng đọc như không có.
- `GET /teams/{id}/former-logos` trả `{items}` cho mọi người đọc, theo thứ tự đã lưu. Đội không có hoặc đã xóa trả 404.
  Câu trả lời có `ETag` theo phiên bản bản ghi và giữ 5 phút.
- Stream: trang đội (`/teams/{id}` và hồ sơ đội `/pages/{code}`) có mục "Logo cũ" khi đội có: ảnh, tên đội hồi đó (hoặc
  tên bây giờ), khoảng thời gian ("10/2018 – 2020", "Đến 3/10/2018") và dòng "Nguồn: …" dẫn tới trang nguồn. Đội không có
  logo cũ thì không có mục này.
- Nguồn: thư viện logo trên trang đội của Liquipedia (mục Gallery > Logos), chú thích như "Logo used prior to October
  3rd, 2018". Liquipedia ghi logo là nhãn hiệu, dùng theo fair use: chỉ dùng để nhận ra đội và ghi nguồn. Logo trùng với
  logo đang dùng thì không đưa vào.

## Điểm nguồn ghi sai (19/12/2026, ADR-063)

Trang mà ván được lấy về có lúc ghi sai: gán đội hình cho nhầm đội, ghi một tướng bị cấm thành tướng được chọn, thiếu một lượt
cấm. Ván trong hệ thống ghi theo điều đúng (thường xem từ video); `Game.sourceCorrections` ghi lại trang nào sai, sai điều gì,
để người xem mở trang nguồn ra đối chiếu biết vì sao hai bên khác nhau.

- Mô hình: danh sách `{sourceUrl, fault, teamId?, written?, correct?, evidenceUrl?, evidenceSecond?, checkedOn?, note?,
unsettled?}`.
  `sourceUrl` là trang ghi sai. `fault` là `TEAMS_SWAPPED` (ngược đội hình của hai đội), `PICK` (lượt chọn), `BAN` (lượt cấm) hoặc
  `OTHER` (nói trong `note`). `written` là tướng trang ghi, `correct` là tướng đúng, cả hai là `{id, name}`. Chỉ có `correct` là
  trang bỏ sót lượt đó; chỉ có `written` là trang ghi thừa, hoặc chưa rõ tướng đúng. `evidenceUrl` và `evidenceSecond` là video và
  giây cho thấy điều đúng. `checkedOn` là ngày đối chiếu.
- Điểm nguồn ghi sai chỉ là lời ghi bên cạnh. Nó không sửa đội hình của ván và không thống kê nào đếm theo nó; đội hình phải được sửa
  ở chính ván. Ngoại lệ duy nhất là lượt chưa xác minh được.
- **Lượt chưa xác minh được** (`unsettled: true`, người dùng yêu cầu ngày 19/12/2026): nguồn ghi một lượt trái luật của trận, nhưng
  không còn video để biết điều đúng. Ví dụ hai ván của một loạt cấm chọn toàn cục đều ghi một đội chọn cùng một tướng. Ván giữ
  nguyên như nguồn ghi, và điểm này nói lượt nào đáng ngờ, vì sao (`note`):
  - Không thống kê nào của giải đếm tướng của lượt đó: lượt chọn, lượt cấm, tỉ lệ thắng, đội hình, lên đồ. Ván vẫn được tính.
  - Luật không chọn lại tướng trong loạt bỏ qua tướng đó của đội đó, nên ván vẫn lưu và công bố lại được mà không phải bật cho
    chọn lại cả trận.
  - Loạt có hai ván đáng ngờ thì ghi ở cả hai ván, vì chưa biết ván nào sai.
  - Khi có video: sửa ván sai, đổi điểm đó thành điểm nguồn ghi sai kèm video, và bỏ điểm ở ván còn lại.
- Kiểm tra khi lưu: tối đa 20 điểm (`sourceCorrections.maximum`). Với điểm thứ `i`: `sourceUrl` là link http/https
  (`sourceCorrections[i].sourceUrl`); có `fault` (`.fault`); `note` tối đa 300 ký tự và bắt buộc khi `fault` là `OTHER` (`.note`);
  `PICK` và `BAN` cần một trong hai đội của ván (`.teamId`) và ít nhất một trong hai tướng, không trùng nhau (`.hero`); giây cần link
  video đi kèm (`.evidence`). `unsettled` chỉ dùng cho `PICK` và `BAN`, cần `written`, không có `correct` (`.unsettled`), và bắt
  buộc có `note`.
- Bản công bố giữ `sourceCorrections` như mọi trường khác, và danh mục chụp cùng ván có cả tướng nhắc trong đó. Sửa ván đã công bố thì
  phải công bố lại mới hiện.
- `GET /competitions/{id}/statistics` trả thêm `sourceCorrections`: các ván đã công bố có điểm nguồn ghi sai, mỗi ván
  `{id, seriesId, number?, corrections}`. Trang giải đã gọi câu này nên không thêm lần gọi nào.
- Stream: ô "Liquipedia ghi sai ở trận này" đứng ngay dưới link "Nguồn trận đấu" của trang trận, mỗi điểm một dòng kèm số ván và
  link mở video đúng giây. Trang ván có ô tương tự. Thẻ Thông tin của giải có mục mở ra được dưới các liên kết, mỗi dòng dẫn tới
  trận. Trang nguồn khác Liquipedia được gọi bằng tên miền. Lượt chưa xác minh được nằm trong ô riêng, "Liquipedia có chỗ chưa
  xác minh được ở trận này", sau ô ghi sai.
- Admin, bộ ghi ván: dòng "Nguồn ghi sai" liệt kê, thêm, bỏ từng điểm. Link trang điền sẵn từ nguồn kết quả của trận; mốc video lấy từ
  lúc chốt đội hình (hoặc lúc bắt đầu cấm chọn) của ván, bỏ chọn được. Lượt chọn và lượt cấm có ô "Chưa xác minh được"; chọn ô này
  thì không có tướng đúng và phải viết lý do.
- **Màn cấm chọn trên video của giải cũng có thể hiện sai**, và trang nguồn chép theo. Ví dụ FL vs BRU, AWC 2021, ván 1: màn hình hiện
  Team Flash cấm Iggy trong khi Buriram chọn và chơi Iggy. Lượt chọn ghi theo tướng trong trận, lượt cấm đó để trống vì không biết
  tướng nào bị cấm, và `note` nói rõ màn hình hiện sai.

Câu chữ của từng loại sai nằm một chỗ ở `correctionWords` của community-contracts, Stream và Admin cùng dùng.

### Lưu ý cho người làm sau

Người dùng yêu cầu ghi lại ngày 19/12/2026 để sau này không hiểu lầm:

- **Trang nguồn không phải chuẩn.** Liquipedia là nơi lấy dữ liệu, và có ván ghi sai. Ván của hệ thống khác trang nguồn thì xem
  `sourceCorrections` của ván trước, đừng coi ngay là lỗi của hệ thống.
- **Không chép đè.** Lần nhập lại hay công cụ nào cũng không được lấy đội hình, lượt cấm từ trang nguồn ghi đè lên ván có
  `sourceCorrections`. Trang nguồn được sửa sau thì chỉ bỏ điểm đã cũ, đội hình giữ nguyên.
- **Điều gì đáng tin hơn:** màn cấm chọn và tên tuyển thủ trong video, rồi tới luật của giải, sau cùng là trang nguồn. Sửa theo luật mà
  không có video thì nói rõ trong `note`. Không đủ căn cứ thì để nguyên và hỏi người dùng, không đoán. Người
  dùng cũng không tìm ra video thì ghi là lượt chưa xác minh được.
- **Dấu hiệu trang nguồn ghi sai:** một tướng vừa được chọn vừa bị cấm, một tướng ở cả hai đội, hoặc một đội chọn lại tướng trong loạt ở
  giải cấm chọn toàn cục (trừ ván 7 của BO7). Giải cũ và vài giải giao hữu cho phép những điều này, nên xem `draftRule` của giai
  đoạn trước.
- **Một bên thiếu lượt cấm** thường do lần nhập đã bỏ lượt cấm trùng với tướng được chọn. Khi đó lượt cấm thường đúng, còn lượt chọn
  mới là chỗ sai.
- **Ngược đội hình của hai đội:** đổi ván này hay đổi mọi ván còn lại của loạt đều hết tướng trùng, nên luật không cho biết ván nào sai.
  Phải xem tên tuyển thủ trong video. `winner` là bên (xanh hay đỏ), không phải đội: nếu sửa bằng cách đổi đội của hai bên thì đổi cả
  `winner`.
- **Sửa ván và ghi điểm sai trong cùng một lần lưu**, rồi công bố lại ván đó.

## Máy dự đoán trận (24/12/2026, ADR-077)

- Máy tính cơ hội thắng từ các ván đã công bố trước trận đó: thành tích của đội và khu vực, phong độ khoảng 30 ngày, kinh nghiệm
  của đội hình chính, và sau cấm chọn thêm sức mạnh và tier của từng tướng ở giải. Không lưu vào database; tính lại khi có giải
  hoặc ván được công bố và giữ trong bộ nhớ.
- Kinh nghiệm đếm số ván của các tuyển thủ `ACTIVE` trong danh sách đăng ký của giải, kể cả ở đội cũ; giải không có danh sách thì
  lấy đội hình của ván gần nhất. Vì vậy danh sách đăng ký và tên tuyển thủ trong ván điền đủ thì dự đoán tốt hơn.
- `GET /competitions/{id}/forecasts` trả mọi trận đoán được của giải. `chance` là cơ hội của đội A trước trận; `now` là cơ hội
  lúc này khi trận đã có ván hoặc ván đang chờ đã đủ mười tướng, và chưa có đội thắng.
- `GET /competitions/{id}/matches/{matchKey}/forecast` thêm cơ hội từng tỷ số (`before`, `now`) và từng ván: `chance` trước cấm
  chọn, `drafted` sau cấm chọn, `heroesA`/`heroesB` là phần mỗi tướng thêm cho đội mình. Ván cuối danh sách chưa có `winnerId`
  là ván đang chờ. `factors` cho biết từng yếu tố (`RESULTS`, `FORM`, `EXPERIENCE`) đổi cơ hội thắng trận của đội A bao nhiêu,
  số âm là nghiêng về đội B.
- `titles` của `/forecasts` là cơ hội vô địch (`title`) và cơ hội vào chung kết (`finalist`) của các đội còn lại, đội nhiều cơ hội
  nhất đứng đầu. Có khi mọi chỗ trống của nhánh đấu đã nối với một trận trước đó (`WINNER`, `LOSER`); rỗng khi còn vòng bảng, còn
  chỗ `TBD`, ở vòng loại, và khi giải đã xong hay đã hủy. Muốn có mục này sớm thì nối nhánh đấu trong Admin ngay khi biết các đội.
- `certainties` là ba mức chắc của máy (`EVEN` dưới 55%, `SLIGHT` tới 70%, `CLEAR` từ 70%), mỗi mức có `from` là cơ hội thấp nhất
  của đội được đoán thắng, và số trận đoán đúng ở mức đó trong 365 ngày qua.
- `record` là số trận đoán đúng ở giải này, `recent` là trong 365 ngày qua. Trận chẵn ván, đội chưa đấu ván nào, chỗ chưa có đội
  và showmatch không có dự đoán.
- Sau khi khởi động 30 giây máy chủ tính sẵn một lần (`COMMUNITY_MATCH_FORECASTS_PREPARE=false` để tắt) nên người đầu tiên
  không phải chờ.
- Dự đoán sau cấm chọn chỉ kịp lúc khi người ghi ván điền đủ mười tướng trước khi ván xong.

## Cơ sở dữ liệu

V006 tạo schema community và các bảng page, page_audit, page_member, page_claim, page_invitation,
post, comment, follow, report, notification. Page code unique;
unique(kind,entity_id); member unique(page_id,actor), partial unique OWNER/page; claim partial unique
PENDING/actor/page; invitation token hash unique; follow unique(actor,page). Page/claim/invitation/post
có optimistic version. Khóa page tuần tự hóa thay đổi quyền và đăng nội dung thay mặt page.

V007 tạo tournament.competition_plan (PK/FK tournament UUID, version, content JSONB, published_snapshot
JSONB, published_at, updated_at, edited_by), tournament.plan_revision (UUID, tournament_id, snapshot
JSONB, action, actor, created_at). Kế hoạch dùng khóa ghi thi đấu, khóa row và version. Thay đổi tham
chiếu ảnh page dùng cùng khóa với retire để không ghi lại ảnh vừa bị thu hồi.

V008 tạo community.post_like (UUID, post_id FK post, actor, created_at, unique(post_id,actor)). Thích
dùng INSERT ... ON CONFLICT DO NOTHING nên không cần khóa page.

V009 thêm index cho bảng tin: post(created_at DESC, id) chỉ với bài PUBLISHED, comment(post_id, created_at)
chỉ với bình luận chưa ẩn, follow(actor, page_id) để tra page đang theo dõi. Không đổi dữ liệu.

V010 thêm vào post: kind varchar(20) mặc định TEXT, title, video_url, image_urls jsonb mặc định [] và
pinned_at, kèm unique một bài ghim mỗi page. Bảng page_live (page_id PK/FK page, url, title, started_at) giữ
trạng thái trực tiếp riêng để bật/tắt không đổi version bản nháp của page.

V011 thêm cột sinh tournament.series.tournament_id (lấy từ content) và index (tournament_id, deleted_at) để lọc
trận theo giải mà không đọc toàn bộ.

V012 tạo schema currency và bảng currency.exchange_rate (currency, rate_date là khóa chính; units_per_usd, source,
fetched_at). Mỗi đơn vị một dòng mỗi ngày, giữ vĩnh viễn để đọc lại tiền thưởng theo tỷ giá của ngày đó (ADR-020).

V013 phục vụ "Ưu tiên gần đây": thêm cột sinh từ nội dung để không phải mở tài liệu khi xếp hạng (tournament: starts_on,
ends_on, season_year, status, placement_team_ids; series: scheduled_at, team_a_id, team_b_id, decided; game: started_at;
roster_membership: status, lane; competition_plan: entrant_team_ids, organizer_page_id, circuit_page_id; page:
history_last_on; search_names cho team, player, tournament, series, page), các index theo lịch trận, đội và giải, cùng
hàm và view tính khi đọc (tournament_window, tournament_team, team_tournament_activity, team_activity,
player_tournament_activity, player_activity, page_activity). `tournament.page_activity` và view `tournament.trashed_identity`
của V022 là hai phần duy nhất module community được đọc từ schema tournament; hàm `search_names`, `search_key`,
`name_match_rank` dùng chung.

Migration `V014` đưa tên thật (`fullName`) vào phần tìm kiếm của tuyển thủ: ô tìm trong danh bạ và ô chọn tuyển thủ đều tìm được
theo tên thi đấu, tên thật, biệt danh hoặc mã.

V016 phục vụ "Giải chính và các phần của giải": cột sinh `tournament.tournament.parent_id` (đọc từ `parentTournamentId`),
index theo cột đó cho các giải là phần, và view `tournament.event_window`: mỗi giải chính một dòng với `recency_rank`,
`recency_distance` của thành viên gần hôm nay nhất trong giải chính và các phần chưa xóa.

Mọi cột lưu tài khoản (`edited_by`, `deleted_by`, `actor`) dùng một dạng khóa: issuer và subject của JWT, cách nhau bằng
một dấu xuống dòng; chỉ `CommunityActor` ghép khóa này. V017 đổi các khóa cũ ghép bằng dấu `|` trong schema tournament
(team, player, tournament, series, game, roster_membership, game_publication, competition_plan, plan_revision) sang dạng đó;
khóa đã đúng dạng giữ nguyên.

V018 phục vụ "Nội dung thông báo": thêm vào `community.notification` cột `kind` (mã loại) và `parameters` (jsonb, mặc
định `{}`), bỏ ràng buộc bắt buộc của `message` và thêm ràng buộc mỗi dòng có `kind` hoặc `message`. Dòng cũ giữ
nguyên `message` và không có `kind`; dòng mới không lưu `message`.

V019 phục vụ "Tên trận theo mã", chạy một lần trên dữ liệu đã lưu. Trong bản nháp kế hoạch (`competition_plan.content`),
nhãn trận trùng đúng một mẫu đã sinh ("Lượt N · Vòng M", "Bán kết nhánh thắng N", "Vòng N nhánh thua · M", "Chung kết
nhánh thắng", "Bán kết nhánh thua", "Chung kết nhánh thua", "Chung kết tổng", "Trận bổ sung") đổi thành `title` và bỏ
`label`; nhãn "Đội A", "Đội B" của suất TBD bị bỏ. Loạt trận có `content.name` trùng các mẫu đó cũng đổi thành `title`,
cột `name` theo đó để trống. Nhãn khác, lịch sử kế hoạch (`plan_revision`), snapshot công bố của giải và snapshot ván
giữ nguyên.

V020 phục vụ "Vị trí và trạng thái theo mã", chạy một lần trên bản nháp và bản công bố của mọi page TEAM. Mã chỉ được
điền khi chữ nói rõ, theo đúng các cách đọc Admin đã dùng: phần đầu của `role` là tên một vị trí ("Đi rừng", "Đường
giữa", "Jungle", "Support"…) thì có `lane`; là huấn luyện viên hoặc phân tích đội tuyển thì `standing` STAFF. Phần đầu
của `status` "Đã rời đội"/"Inactive" thì LEFT, "Ban huấn luyện" thì STAFF, "Dự bị"/"Substitute" thì SUBSTITUTE, "Đội
hình chính"/"Chính thức"/"Active" thì ACTIVE. Khi chữ không nói gì: `lane` lấy theo vị trí của tuyển thủ mà page
PLAYER liên kết đại diện; `standing` (chỉ khi `status` để trống) lấy theo dòng đội hình giải gần nhất của tuyển thủ đó
với chính đội này (ACTIVE, SUBSTITUTE, INACTIVE thành LEFT). Chữ khác ("Cho mượn", "Thử việc", vai trò tự ghi) không
được đoán; `role` và `status` giữ nguyên.

V021 phục vụ "Đội trưởng", chạy một lần trên bản nháp và bản công bố của mọi page TEAM: thành viên có `role` chứa
"Đội trưởng" hoặc "Captain" như một từ riêng (đầu chữ, sau dấu cách, "·" hoặc "|", không phân biệt hoa thường và dấu)
được ghi `captain: true`; `role` giữ nguyên, thành viên khác không đổi.

V022 phục vụ "Đưa danh tính vào thùng rác": view `tournament.trashed_identity` (kind TEAM hoặc PLAYER, id) liệt kê đội
và tuyển thủ đang ở thùng rác. Danh sách, ô chọn hồ sơ và danh sách đội của thành viên bỏ qua page có `entity_id` nằm
trong view; view đọc sổ đăng ký lúc truy vấn nên khôi phục danh tính là đủ để page hiện lại. Không đổi dữ liệu.

V029 phục vụ "Kiểm chứng dữ liệu giải": bảng `tournament.content_verification` (id, version, tournament_id FK giải,
part, content_token, label, note, verified_at, verified_by, verified_by_name), unique(tournament_id, part, content_token),
index (tournament_id, verified_at DESC). CHECK giữ dạng của `part` và token. Không đổi dữ liệu.

V030 phục vụ "Dịch bài đăng": bảng `community.post_translation` (id, post_id FK bài, xóa theo bài, locale, source_hash,
source_language, title, body, images jsonb, model, input_tokens, output_tokens, cost_micros, failed_checks jsonb,
created_at), unique(post_id, locale); bảng `community.translation_usage` (month là ngày đầu tháng UTC, calls,
input_tokens, output_tokens, cost_micros, updated_at) cộng dồn mỗi lời gọi Claude API. Không đổi dữ liệu.

V031 phục vụ "Thể thức dùng chung": bảng `tournament.format_template` (id, version, name ≤ 200 và không rỗng, note ≤
2000, stages jsonb là mảng không rỗng, created_at, updated_at, edited_by, edited_by_name), unique(lower(name)). Kế hoạch
nhớ mẫu trong `content.formatTemplate`, không có khóa ngoại: bỏ mẫu không đổi giải. Không đổi dữ liệu.

V032 đặt `legs: 2` cho giai đoạn vòng tròn một lượt mà mọi cặp đội gặp nhau đúng hai lần, ở bản nháp (version + 1) và
bản công bố; xem "Lượt đi và lượt về". Hàm tạm `pg_temp` chỉ sống trong phiên chạy migration.

V033 phục vụ "Thích và trả lời bình luận": cột `community.comment.parent_id` (FK bình luận, null với bình luận gốc) kèm
index một phần cho câu trả lời; bảng `community.comment_like` (id, comment_id FK bình luận, actor, created_at),
unique(comment_id, actor). Thích dùng INSERT ... ON CONFLICT DO NOTHING như `post_like`. Bình luận cũ là bình luận gốc,
không đổi dữ liệu.

V034 phục vụ "Trang thành viên": bảng `community.member` (id, actor unique, name, hidden mặc định false, created_at).
Điền một dòng cho mỗi tài khoản đã đăng bài hoặc bình luận không thay mặt page, `created_at` là lần viết đầu tiên và
`name` là tên ở lần viết gần nhất. Viết bài hoặc bình luận cá nhân dùng INSERT ... ON CONFLICT (actor) DO UPDATE tên.

V035 phục vụ "Biểu cảm": cột `reaction` varchar(16) NOT NULL mặc định `LIKE` cho `community.post_like` và
`community.comment_like`, CHECK trong sáu giá trị. Lượt thích cũ thành 👍. Chọn biểu cảm dùng INSERT ... ON CONFLICT DO
UPDATE reaction.

V036 thêm `community.member.region` varchar(2), null khi chưa chọn, CHECK hai chữ hoa. Không đổi dữ liệu.

V037 phục vụ "Bài của thành viên": `community.post.page_id` cho phép null, bài thành viên cũ bỏ page và bỏ ghim, CHECK
bài có page khi và chỉ khi viết với tư cách page, index (actor, created_at DESC) cho bài thành viên;
`community.report.page_id` cho phép null.

V038 tạo `community.member_follow` (id, member_id FK thành viên, actor, created_at), unique(member_id, actor), index (actor,
created_at DESC). Theo dõi dùng INSERT ... ON CONFLICT DO NOTHING.

V039 tạo `community.entity_follow` (id, kind COMPETITION|TEAM|PLAYER|PERSON, entity_id, actor, created_at),
unique(kind, entity_id, actor), index (actor, created_at): theo dõi thứ chưa có page. Đăng page của đội, tuyển thủ (theo
`entity_id`) hoặc nhân sự (theo id page) chép các dòng đó sang `community.follow` rồi xoá chúng.

V051 phục vụ "Bài viết gắn với tướng, đội, tuyển thủ, giải" (ADR-058): `community.post_subject` (id, post_id FK post ON
DELETE CASCADE, kind HERO|ITEM|ENCHANTMENT|ARCANA|SPELL|CIRCUIT|ORGANIZATION|COMPETITION|TEAM|PLAYER|PERSON,
entity_id, origin AUTHOR|STAFF, position), unique(post_id, kind, entity_id), index (kind, entity_id) cho tìm ngược.

V052 thêm `community.post.subjects_settled_at` (null): lúc Admin quyết xong thẻ của bài. Bài không có thẻ mà cột này có giá
trị thì không còn ở "Chưa gắn".

V056 phục vụ "Bảng tin một dòng" (ADR-073): `community.entity_follow.kind` nhận thêm HERO, `entity_id` là id tướng ở
wiki-service nên không có khóa ngoại. Video của nhà sáng tạo trên bảng tin nằm trong bộ nhớ, bản đọc gần nhất ở bảng của V072.

V072 phục vụ "Giữ dữ liệu đọc từ YouTube qua lần khởi động lại" (ADR-098): `community.kept_youtube_answer` (name khóa chính, answer
là JSON của câu trả lời, read_at), mỗi câu trả lời một dòng, bản đọc sau ghi đè bản trước. Không điền dữ liệu cũ.

V047 phục vụ "Thư viện video kênh chính thức" (ADR-047). `community.video_channel` (id, version, channel_id unique dạng
`UC…`, page_id FK page null khi không có, title, handle, avatar_url, locale, enabled, auto_publish, display_order,
videos_page_token/videos_done và shorts_page_token/shorts_done là chỗ dừng của danh sách cũ, facts_checked_at, checked_at,
last_error, created_at, updated_at). `community.library_video` (id, version, channel_id FK, youtube_id unique, form
VIDEO|SHORT|LIVE, title, published_at, duration_seconds, view_count, category, category_by_editor, hero_ids jsonb mảng,
heroes_by_editor, status PUBLISHED|DRAFT|HIDDEN, gone_at khi YouTube không còn video, facts_checked_at, created_at,
updated_at); index một phần theo dạng và theo loại cho video đang hiện, GIN trên hero_ids. Thêm sẵn hai kênh chính thức,
bật và tự hiện, nối với page Stream của kênh khi có.

V073 phục vụ "Tướng của từng ván trong video góc nhìn" (ADR-105): `community.library_video` thêm `games` (mảng jsonb {number,
seconds, pick là chữ kênh viết, heroId hoặc null}, mặc định rỗng) và `player_words` (các câu của mô tả khi không có danh
sách ván, chỉ với video góc nhìn). Không điền dữ liệu cũ: video 30 ngày gần nhất có dữ liệu ở lần đọc lại lượt xem.

V074 phục vụ "Nối video góc nhìn với tuyển thủ và trận" (ADR-111): `community.library_video` thêm `player_view`,
`player_match` (jsonb {playerId, playerName, match null khi chưa chắc, hoặc {seriesId, competitionId, competitionName,
playedAt, teams, games}}) và `match_by_editor`, loại `PLAYER_VIEW` cùng ba index một phần theo tuyển thủ, theo trận và theo
ngày; video có "góc nhìn" trong tiêu đề được chuyển sang loại đó trừ khi biên tập viên đã chọn. `community.video_channel`
thêm `scope` (ALL | PLAYER_VIEW) và hai kênh Đài Loan, Thái Lan.

V077 phục vụ "Bộ sưu tập của thành viên" (ADR-107). `community.collection` (id, version, actor, title, description, status
PUBLIC|PRIVATE|HIDDEN, created_at, updated_at), index (actor, updated_at DESC, id). `community.collection_item` (id,
collection_id và post_id đều xóa theo, kind POST|VIDEO|IMAGE, url, caption, position, added_at): bài có post_id, video và ảnh có
url, không bao giờ cả hai; unique(collection_id, post_id) và unique(collection_id, md5(url)). `community.report.collection_id`
xóa theo bộ sưu tập. Không điền dữ liệu cũ.

"Liên kết giữa các bản ghi thi đấu" (19/11/2026) không thêm migration: các trường mới nằm trong tài liệu jsonb, và dữ liệu
cũ được điền bằng script chạy tay thay vì migration (ADR-032).

V065 phục vụ "Tìm kiếm công khai của Stream": hàm `tournament.word_match_rank(search_key, search_names)` (hạng 0–4
theo chữ, 6 khi không khớp), `tournament.search_rank` (thêm hạng 5 viết gần đúng bằng `public.word_similarity` của
pg_trgm) và `tournament.name_words(name)` (số từ của tên), đều IMMUTABLE; hai cột sinh `community.page.published_search_names`
(tên, mã và tên ngắn của bản công bố) và `community.post.search_names` (tiêu đề và nội dung), gấp bằng
`tournament.search_names`. Không đổi dữ liệu và không thêm index: tìm kiếm vẫn quét như trước, hạng tính trên cột đã
gấp sẵn.

V071 phục vụ "Giải chưa có ngày" (ADR-096): hàm `tournament.month_start(text)` và hai cột sinh `expected_from` (ngày đầu của
tháng đầu), `expected_until` (ngày cuối của tháng cuối) của `tournament.tournament`; view `tournament_window` dùng chúng thay cho
ngày khi giải chưa có ngày. Không đổi dữ liệu.

V069 phục vụ "Lượt xem bài viết và mục Đã xem" (ADR-093). `community.post_view_count` (post_id khóa chính và FK post, views):
tổng lượt xem của bài, bài chưa có lượt thì không có dòng, cộng bằng INSERT ... ON CONFLICT DO UPDATE.
`community.post_view_day` (post_id, day, views; khóa chính (post_id, day), index (day)): cùng những lượt ấy theo ngày của lịch
Việt Nam, ghi trong cùng một câu lệnh, cho phần Bài viết của Admin.
`community.history_entry` (id, actor, kind POST|VIDEO, subject là id bài hoặc id YouTube, seen_at; với video thêm second,
left_at, done và video jsonb là thẻ video lúc xem gần nhất, để dòng ấy còn hiện khi bảng tin không còn giữ video),
unique(actor, kind, subject), index (actor, seen_at DESC, id). Không điền dữ liệu cũ.

V053 phục vụ "Trang danh sách giải": cột sinh ra `tournament.game.recorded_seats` (smallint[]) ghi ván đã có bao nhiêu
của từng phần, theo thứ tự: số ghế có tướng, số lượt cấm của bên thứ nhất và bên thứ hai, số ghế có tuyển thủ, phụ trợ,
phù hiệu, bảng ngọc, trang bị, rồi 1 hay 0 cho đội thắng, thời lượng, MVP và video riêng của ván. Hàm
`tournament.game_recorded_seats(content)` tính mỗi khi ván được ghi. `GET /admin/tournaments/recording` đếm theo cột này
thay vì mở nội dung jsonb của mọi ván; số lượt cấm phải có tùy năm của giải và trận nên câu truy vấn mới tính. V053 bỏ cột
`recorded_parts` và hàm `game_recorded_parts` của V050 (chỉ ghi phần đã đủ, không còn gì đọc). Đổi cách tính một phần thì
đổi hàm và tính lại cột bằng `ALTER TABLE ... ALTER COLUMN recorded_seats SET EXPRESSION` trong một migration mới.

V055 phục vụ các danh sách ván đã công bố: cột sinh ra `tournament.game.published_facts` (jsonb) giữ những gì các câu đọc
dùng để lọc, gộp và xếp, lấy từ `published_snapshot`: `tournamentId`, `seriesId`, `scheduledAt`, `number`, `drafting`,
`heroIds` (tướng được chọn, không tính cấm) và `playerIds`. Ván chưa công bố thì cột trống. Hàm
`tournament.game_published_facts(snapshot)` tính lại mỗi khi snapshot đổi. `GET /tournaments`, `/series`, `/games`,
`/competitions/{id}/statistics` và `/players/{id}/statistics` tìm ván theo cột này rồi chỉ mở snapshot của ván cần trả; trước đó
mỗi lượt đọc mở snapshot của mọi ván đã công bố. Đo trên Postgres 17.6 với 19.500 ván giả lập, mỗi snapshot khoảng 55 KB:
gộp theo giải từ 1,5 giây còn 0,04 giây, xếp theo ngày từ 3,7 giây còn 0,02 giây; migration viết lại bảng trong khoảng 5 giây
và khóa bảng trong lúc đó. Thêm một điều kiện lọc mới thì thêm vào hàm và tính lại cột như V054.

V054 thêm số thứ mười ba vào `recorded_seats`: số ghế có bảng ngọc mà phát sóng đã hiện (`PARTIAL` hay `KNOWN`), để
`GET /admin/tournaments/recording` chỉ đòi bảng ngọc ở giải có ván như vậy (`due.arcana` là 0 ở giải khác). Hàm được
thay và cột được tính lại cho mọi ván.

V049 phục vụ "Khu vực đội và suất dự giải quốc tế" (ADR-051): hai cột sinh ra của `tournament.competition_plan`,
`source_ids` (bản nháp) và `published_source_ids` (bản công bố), kiểu uuid[], là các giải mà `berths` và
`entrants[].source` nêu; mỗi cột có index GIN. Câu đọc `onward` tìm giải nhận đội qua hai cột này thay vì mở mọi kế
hoạch. `team.region`, `plan.berths` và `entrant.source` nằm trong tài liệu jsonb, không cần cột.

V048 phục vụ "Tự cập nhật giải đang diễn ra" (ADR-049): `tournament.broadcast_follow` (tournament_id PK/FK
tournament.tournament ON DELETE CASCADE, version, enabled mặc định true, tags jsonb mặc định [], checked_at, changed_at,
report jsonb, updated_at). Giải chưa có dòng thì vẫn được đọc; `report` giữ kênh đã đọc, thay đổi của 80 lần gần nhất và
việc còn mở của lần cuối, dưới dạng mã.

V046 phục vụ "Chat trực tiếp": bảng `community.live_chat_message` (id UUID, room `youtube:<mã video>` có CHECK, actor,
author_name, body 1–200 ký tự, created_at, hidden_at, hidden_by), index (room, created_at DESC, id) và (actor, created_at
DESC); bảng `community.live_chat_mute` (actor PK, muted_until, reason, created_at, created_by). Tin của YouTube không lưu.

V027 phục vụ "Kênh phát sóng của giải", chạy một lần. Xét mọi giải (kể cả ở thùng rác) mà bản nháp kế hoạch, snapshot
công bố hoặc lịch sử kế hoạch còn ghi hồ sơ ORGANIZATION mã `garena`. Khi link YouTube của giải trong sổ đăng ký chỉ
đúng một hồ sơ ORGANIZATION khác theo quy tắc so kênh ở trên, giải đổi sang hồ sơ đó: bản nháp (`organizerPageId`,
`organizer` lấy tên nháp, `version` tăng một), snapshot công bố và các snapshot trong `plan_revision` (`organizer`,
`plan.organizerPageId`, `plan.organizer`, tên và logo theo bản công bố của hồ sơ kênh). Snapshot công bố chỉ đổi khi hồ
sơ kênh đã công bố. Kênh Arena of Valor toàn cầu (`channel/UCgYkGvtBuY4onYm2Eh61zwQ`) chưa có hồ sơ nên được tạo hồ sơ
nháp mã `arena-of-valor` khi có giải của Garena trỏ tới nó. Sau đó hồ sơ `garena` bị xóa cùng nhật ký của nó nếu không còn
kế hoạch, lịch sử, giải, loạt trận hay page nào nhắc tới và không có thành viên, yêu cầu, lời mời, bài viết, người theo
dõi, báo cáo, thông báo hay phát trực tiếp; còn thì giữ nguyên và ghi NOTICE. Trên dữ liệu ngày 26/11/2026: 11 giải về
"Liên Quân Mobile eSports-Garena", 4 giải về "Garena RoV Thailand", 2 giải về hồ sơ mới "Arena of Valor".

## API

Tiền tố /api/community/v1. Danh sách trả {items,totalElements,page,size}, size 1–100 (riêng danh sách đội, tuyển
thủ, giải, trận, ván, đội hình ở /admin là 1–500). Thứ tự theo "Ưu tiên gần đây". /admin cần
tournament:read; ghi cần thêm tournament:write; công bố/duyệt cần tournament:publish. /me cần tài khoản
người dùng và kiểm tra quyền page tại thời điểm thao tác. Body sửa có version để chống ghi đè.

| Endpoint                                                                                                             | Dữ liệu / hành vi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET /pages?kind=&q=&organizationId=&channel=&page=&size=                                                                      | Chỉ bản công bố; `q` tìm theo tên, mã và tên ngắn của bản công bố, không phân biệt dấu, mọi từ theo thứ tự bất kỳ, khớp sát nhất trước ("Tìm kiếm công khai của Stream"). `organizationId` chỉ giữ hồ sơ đội có tổ chức chủ quản đó. `channel=true` chỉ giữ hồ sơ có link YouTube (ADR-108) |
| GET /pages/{id}, /pages/by-code/{code}, /pages/by-entity/{kind}/{id}                                                 | Hồ sơ công khai                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| GET /pages/{id}/youtube-channel?url=                                                                                 | Kênh YouTube sau một link của hồ sơ đã công bố (`url` đúng như hồ sơ ghi): {id,title,handle,description,avatarUrl,bannerUrl,subscriberCount,videoCount,url,videos,more}; `videos` là video mới nhất. 404 `CHANNEL_NOT_FOUND` khi hồ sơ không có link đó hoặc link không phải kênh, 503 `CHANNEL_UNAVAILABLE` khi chưa đọc được YouTube (ADR-034). Mỗi video có `otherGame`: tiêu đề nói tới trò chơi khác mà không nói tới Liên Quân (ADR-108) |
| GET /pages/youtube-channels?ids=                                                                                     | Kênh YouTube của nhiều hồ sơ trong một lần gọi (tối đa 100 id, cách nhau bằng dấu phẩy hoặc lặp tham số): {items:[{pageId,url,channel}]}, theo thứ tự đã hỏi. `url` là link kênh YouTube đầu tiên của hồ sơ, `channel` như lời đáp một kênh, null khi chưa đọc được hoặc YouTube không có kênh đó. Hồ sơ chưa công bố hoặc không có link kênh bị bỏ qua. Dùng cho danh sách Nhà sáng tạo (ADR-034, bổ sung 14/12/2026)                                                                                                          |
| GET /pages/{id}/youtube-channel/videos?url=&form=&pageToken= | Video của kênh đó, 24 video một lần, mới trước: {videos,nextPageToken}. `form` là `VIDEO` (video dài), `SHORT` hoặc `LIVE` (buổi phát, không gồm buổi chưa phát); bỏ trống thì gộp mọi loại. Không có `pageToken` thì bắt đầu từ video mới nhất. Kênh không có loại đó trả danh sách rỗng. Mỗi video có `streamed`: đã phát trực tiếp hay không |
| GET /admin/youtube/origins?ids=&channels=                                                                            | Kênh đăng từng video và kênh mà từng link kênh trỏ tới, để Admin biết video chính có phải của kênh chính thức (xem "Video chính và video khác của trận"): {videos:[{id,title,channelId,channelTitle}],channels:[{url,id,title}]}. `ids` tối đa 50 mã video YouTube, `channels` tối đa 10 link kênh; video hay link YouTube không biết thì bị bỏ khỏi kết quả. Mỗi câu trả lời được giữ một ngày (video không thấy: một giờ). 400 khi mã hay link sai, 503 `CHANNEL_UNAVAILABLE` khi chưa đọc được YouTube                       |
| GET /translation                                                                                                     | {enabled,locales}: có dịch được không (có khóa và còn ngân sách tháng) và các ngôn ngữ dịch sang (ADR-037)                                                                                                                                                                                                                                                                                                                                                                                                                      |
| GET /posts/{id}/translation?locale=                                                                                  | Bài đã công bố trên page công khai, dịch sang `locale`: {postId,locale,sourceLanguage,sameLanguage,title,body,images,model}; `images` mỗi ảnh {index,hasText,language,text}. `Cache-Control: no-store`. 400 `TRANSLATION_UNSUPPORTED_LOCALE`, 429 `TRANSLATION_RATE_LIMITED`, 502 `TRANSLATION_FAILED`, 503 `TRANSLATION_UNAVAILABLE` (`reason` disabled hoặc budget)                                                                                                                                                           |
| GET /live-chats/{platform}/{videoId}                                                                                 | Phòng chat của một buổi phát (`platform` hiện chỉ `youtube`): {platform,videoId,open,youtube ON \| OFF \| PAUSED \| ENDED,messages}; `messages` là tin mới nhất của cả hai nguồn, cũ trước, mỗi tin {id,source SITE \| YOUTUBE,authorName,authorAvatarUrl,authorId,authorProfileKey,badges,text,at,paid}. 404 `LIVE_CHAT_NOT_FOUND` khi site không chiếu video đó (xem "Chat trực tiếp", ADR-046)                                                                                                                               |
| GET /live-chats/{platform}/{videoId}/events                                                                          | Server-Sent Events của phòng: `state` {open,youtube}, `messages` {messages,spreadMillis}, `hidden` {ids}, và ping. Sự kiện đầu là `state` rồi `messages` tin mới nhất. Tin giữ nguyên như người viết gõ, không dịch (bỏ từ 13/12/2026); trang cũ còn gửi `translate` thì bị bỏ qua. 503 `LIVE_CHAT_FULL`                                                                                                                                                                                                                        |
| POST /me/live-chats/{platform}/{videoId}/messages                                                                    | {text}: gõ một tin, trả tin đã lưu. 400 `LIVE_CHAT_INVALID`, 403 `LIVE_CHAT_MUTED` (`until`), 409 `LIVE_CHAT_CLOSED` khi buổi phát không live, 429 `LIVE_CHAT_TOO_FAST` (`retryAfterSeconds`)                                                                                                                                                                                                                                                                                                                                   |
| POST /me/live-chat-messages/{id}/remove                                                                              | Gỡ tin của chính mình, trả 204; tin của người khác trả 404                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| GET /admin/live-chats                                                                                                | Cần thêm tournament:publish. [{platform,videoId,title,viewers,messages,lastAt}]: phòng đang có người theo dõi trên tiến trình này hoặc có tin của site trong 12 giờ qua, đông người xem trước; `title` là tên buổi phát trên YouTube, null khi không đọc được                                                                                                                                                                                                                                                                   |
| GET /admin/live-chats/{platform}/{videoId}/messages                                                                  | Cần thêm tournament:publish. Tin của site trong 12 giờ qua, kể cả tin đã ẩn: [{message,hiddenAt,authorMutedUntil}]                                                                                                                                                                                                                                                                                                                                                                                                              |
| POST /admin/live-chat-messages/{id}/moderate                                                                         | Cần thêm tournament:publish. {hidden}: ẩn hoặc hiện lại tin, trả 204                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| POST /admin/live-chat-messages/{id}/mute                                                                             | Cần thêm tournament:publish. {hours,reason?}: cấm người viết tin này gõ ở mọi phòng trong `hours` giờ (0 là bỏ cấm, tối đa 8760), trả {until}                                                                                                                                                                                                                                                                                                                                                                                   |
| GET /admin/tournaments?q=&alsoRegions=&status=&tier=&region=&year=&sort=&level=&teamId=&playerId=&state=&page=&size= | `level` ALL (mặc định) hoặc MAIN: chỉ giải chính, tìm cả theo tên các phần, xếp theo thành viên gần hôm nay nhất. Mặc định sort RECENT; còn STATUS, NAME, UPDATED. `alsoRegions` là các khu vực mà từ khóa gọi tên, để gõ tên nơi vẫn ra giải. teamId/playerId đưa giải họ tham gia lên trước, dòng có `context` PARTICIPANT. state khác ACTIVE thì theo updatedAt                                                                                                                                                              |
| GET /admin/tournaments/facets?q=&alsoRegions=&status=&tier=&region=&year=&level=                                     | {total,statuses,tiers,regions,years}: số giải mỗi giá trị lọc còn lại theo từ khóa và các bộ lọc khác; `level=MAIN` đếm theo giải chính                                                                                                                                                                                                                                                                                                                                                                                         |
| GET /admin/tournament-tiers/rules                                                                                    | Mọi luật tính hạng đã dùng, luật đang dùng trước: [{method,appliedAt?,moved?,rules?}]; `method` SOURCE, ROUTE, POINTS, chỉ POINTS có `rules` {criteria,roles,floors,measure,usual,events} (xem "Hạng giải tự tính")                                                                                                                                                                                                                                                                                                             |
| GET /admin/tournaments/{id}/game-patches                                                                             | Mùa và patch của từng ván: tự ghi (`GAME`), theo dòng phiên bản của giai đoạn (`STAGE`) hoặc không có (`NONE`)                                                                                                                                                                                                                                                                                                                                                                                                                  |
| GET /admin/tournaments/parts?parentId=                                                                               | Các phần chưa xóa của một giải chính, hoặc mọi phần khi bỏ `parentId`: [{id,parentId,name,logoUrl,logoDarkUrl,competitionType,status,tier,region,startsOn,endsOn,expectedFrom,expectedUntil,division}]                                                                                                                                                                                                                                                                                                                                                     |
| GET /admin/teams?q=&sort=&tournamentId=&state=&page=&size=                                                           | sort RECENT (mặc định), NAME, UPDATED. Dòng có thêm `lastActiveOn`, `context` TOURNAMENT khi thuộc giải; hai trường này không có khi không áp dụng                                                                                                                                                                                                                                                                                                                                                                              |
| GET /admin/players?q=&sort=&teamId=&tournamentId=&state=&page=&size=                                                 | Như trên; `context` là TEAM_IN_TOURNAMENT, TEAM hoặc TOURNAMENT                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| POST /admin/players?allowSameName=                                                                                   | Tạo tuyển thủ; 409 `TOURNAMENT_PLAYER_SAME_NAME` khi trùng tên cùng quốc gia (xem "Tuyển thủ trùng tên và gộp hồ sơ")                                                                                                                                                                                                                                                                                                                                                                                                           |
| POST /admin/players/{id}/merge                                                                                       | {version,intoId,intoVersion}: gộp hồ sơ vào `intoId` rồi đưa nó vào thùng rác                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| GET /admin/reference-catalog?q=&kind=                                                                                | Khớp tên rồi hoạt động gần nhất; tra theo `ids` không xếp hạng                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| GET /admin/build-roles?heroId=                                                                                       | {items: {itemId: CORE \| PROTECTIVE}}: vai trò ghi gần nhất của mỗi món, cho tướng này trước rồi tướng bất kỳ (xem "Trang bị đã lên")                                                                                                                                                                                                                                                                                                                                                                                           |
| GET /admin/build-suggestions?heroId=&lane=&gameId=&region=&locale=&seasonId=&patchVariantId=&includeUnscoped=        | {heroId,lane,roles,spells,enchantments,arcana,items}: mỗi phần `{basis HERO \| RELATED \| NATURE \| NONE, games, heroes, picks [{id,games,primary?,tier?,color?,count?}], combos?}`; trang bị và ngọc chỉ cấp 3, bỏ ván `gameId` (xem "Gợi ý build khi ghi ván", ADR-043)                                                                                                                                                                                                                                                       |
| POST /admin/image-readings?region=&locale=&seasonId=&patchVariantId=&includeUnscoped=&text=                          | Thân là ảnh (`image/png`, `image/jpeg`, `image/webp`, tối đa 8 MB). {width,height,found [{kind HERO \| ITEM \| ENCHANTMENT \| SPELL \| ARCANA, id, box {x,y,width,height}, score, sure, alternatives [{kind,id}], source ICON \| TEXT, text?, count?}], missingIcons}; 400 `TOURNAMENT_IMAGE_UNREADABLE`, 503 `TOURNAMENT_IMAGE_READER_UNAVAILABLE` (xem "Lấy thông tin từ ảnh khi ghi ván", ADR-045)                                                                                                                           |
| GET /admin/series?q=&tournamentId=, /admin/games?tournamentId=                                                       | Trận/ván; trong một giải theo lịch, xuyên giải theo độ khớp rồi mới nhất                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| GET /admin/tournaments/stats                                                                                         | [{tournamentId,teams,matches,played}], không tải từng trận                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| GET /admin/tournaments/recording                                                                                     | [{tournamentId,games,missing,published,changed,result,picks,players,mvp,spells,enchantments,arcana,items,due{…}}]: mỗi phần là tổng phần ván đã có (0 đến 1 mỗi ván), `due` là số ván phần đó được tính trên (xem "Trang danh sách giải")                                                                                                                                                                                                                                                                                       |
| GET /admin/link-review?kind=&page=&size=, /admin/link-review/facets                                                  | Chỗ còn chữ chưa có liên kết / số đếm theo `kind` (xem "Liên kết cần xem")                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| GET /admin/teams/directory?q=&country=&missing=&ids=&sort=&page=&size=                                                             | Danh bạ đội: số giải, trận, thắng-thua, chức vô địch, tiền thưởng, giải gần nhất, `lastActiveOn` và đội hình gần nhất có trên hồ sơ. sort: RECENT, TOURNAMENTS, TITLES, PRIZE, NAME. missing=LOGO: chỉ đội chưa có logo nào. ids: tối đa 100 đội                                                                                                                                                                                                                                                                                                                                             |
| GET /admin/players/directory?q=&country=&lane=&status=&ids=&sort=&page=&size=                                             | Danh bạ tuyển thủ: vị trí, đội và giải của dòng đội hình gần nhất, `lastActiveOn`, số giải, chức vô địch, tướng tủ. sort: RECENT, TOURNAMENTS, TITLES, NAME. ids: tối đa 100 tuyển thủ                                                                                                                                                                                                                                                                                                                                                                     |
| GET /admin/teams/directory/facets?q=, /admin/players/directory/facets?q=&country=&lane=&status=                      | {countries} / {countries,lanes,statuses}: số hồ sơ mỗi giá trị lọc còn lại                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| GET /admin/competitions/index                                                                                        | [{id,entrants,matches,publishedAt,circuit,circuitPageId}] của mọi kế hoạch, đếm trong cơ sở dữ liệu, không tải nội dung kế hoạch                                                                                                                                                                                                                                                                                                                                                                                                |
| GET /admin/competitions/page-stats                                                                                   | [{pageId,tournaments,firstYear,lastYear,tiers,latestTournament}] theo trang tổ chức và hệ thống giải                                                                                                                                                                                                                                                                                                                                                                                                                            |
| GET /admin/pages, /admin/pages/{id}                                                                                  | Bản nháp. Danh sách nhận thêm country, entityIds (tối đa 100 định danh), organizationId (như danh sách công khai, theo bản nháp), missing=LINKS (chỉ hồ sơ chưa có liên kết mạng xã hội) và sort: RECENT (mới sửa), NAME, ACTIVITY (nhiều mục lịch sử nhất), ACTIVE (theo "Ưu tiên gần đây", dòng có thêm `lastActiveOn`). relatedPageId đưa hồ sơ có lịch sử gắn với trang đó lên trước, dòng có `related`; chỉ dùng với ACTIVE                                                                                                                                                        |
| POST /admin/pages                                                                                                    | {kind,code,entityId?,content}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| PUT /admin/pages/{id}                                                                                                | {version,content}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| POST /admin/pages/{id}/publish hoặc /withdraw                                                                        | {version}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| POST /admin/pages/{id}/delete                                                                                        | {version}; xóa bản nháp chưa từng công bố (xem bên dưới)                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| GET /admin/pages/{id}/handover                                                                                       | {pending,expiresAt}; mã bàn giao còn hiệu lực                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| POST /admin/pages/{id}/handover hoặc /handover/cancel                                                                | Tạo mã OWNER, trả {token,expiresAt} một lần / hủy mã                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| GET /me, /me/pages, /me/pages/{id}, /me/pages/{id}/profile                                                           | Danh tính, page quản lý, vai trò/theo dõi/version, nội dung công bố cho người quản lý kể cả khi thu hồi                                                                                                                                                                                                                                                                                                                                                                                                                         |
| PUT /me/pages/{id}/presentation                                                                                      | {version,content:{biography,avatarUrl,coverUrl,links}}                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| POST /me/pages/{id}/claims; GET /me/claims                                                                           | {evidence}; yêu cầu của chính mình                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| GET /admin/page-claims; POST /admin/page-claims/{id}/decision                                                        | Hàng chờ; {version,approve,resolution}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| GET /me/channel-check?url= | Kênh mà link dẫn tới, xem trước khi gửi (ADR-109): {exists,channel{id,title,handle,avatarUrl,subscriberCount},listedOn[{pageId,code,kind,name}]}. `listedOn` là các page đã công bố đang có kênh ấy, dù link viết kiểu nào; khi có thì `channel` là null. `exists` là false khi YouTube không có kênh, null khi chưa hỏi được YouTube hoặc tài khoản đã tra 60 link trong ngày. 422 `CHANNEL_SUGGESTION_NO_CHANNEL` khi link không phải kênh |
| POST /me/pages/{id}/channel-suggestions | {url,note}: góp ý kênh YouTube cho một page đã công bố (ADR-109). 422 `CHANNEL_SUGGESTION_NO_CHANNEL` khi link không phải kênh, 409 `CHANNEL_SUGGESTION_LISTED` (kèm pageCode, pageKind, pageName) khi page đã có kênh ấy, 409 `CHANNEL_SUGGESTION_WAITING` khi đã gửi và đang chờ, 429 `CHANNEL_SUGGESTION_TOO_MANY` khi có 10 góp ý đang chờ |
| POST /me/channel-nominations | {name,person CREATOR\|PLAYER,country,url,note}: đề cử người web chưa có; lỗi như trên, `CHANNEL_SUGGESTION_LISTED` khi bất kỳ page đã công bố nào có kênh ấy |
| GET /me/channel-suggestions | Góp ý và đề cử của chính mình, mới trước, có trạng thái và câu trả lời |
| GET /admin/channel-suggestions?page=&size= | Hàng chờ, cũ trước |
| GET /admin/channel-suggestions/{id}/channel | {channel,listedOn}: kênh đọc từ YouTube (null khi chưa đọc được) và các page đang ghi kênh ấy |
| POST /admin/channel-suggestions/{id}/decision | {approve,resolution,replace,page{name,code,country}}. Duyệt góp ý thì kênh đứng đầu link YouTube của page, `replace=true` bỏ các kênh cũ; duyệt đề cử thì tạo và công bố page theo `page`. Trả lời luôn mọi người đang chờ cùng kênh và cùng page. 409 `CHANNEL_SUGGESTION_ANSWERED` khi đã trả lời |
| GET /me/pages/{id}/members                                                                                           | Người quản lý page                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| POST /me/pages/{id}/invitations; /me/invitations/accept                                                              | {role} trả token; {token} nhận lời mời hoặc mã bàn giao                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| POST /me/pages/{id}/members/{memberId}/revoke hoặc /transfer                                                         | Thu hồi / chuyển owner                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| GET /pages/{id}/posts?kind=, /me/pages/{id}/posts, /me/pages/{id}/feed                                               | Công khai (bài ghim đứng đầu) / quản lý / công khai cùng nháp của chính mình                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| GET /posts?kind=&q=&about=&page=&size=                                                                               | Bảng tin công khai: bài đã đăng của mọi page công khai và của thành viên, bài page chính thức đăng trong 24 giờ đứng đầu rồi mới trước, mỗi mục {post,page} (`page` null với bài thành viên); `liked` luôn false. `q` tìm mọi từ trong tiêu đề và nội dung, không phân biệt dấu, khớp sát nhất rồi mới nhất; cùng `about` thì `q` lọc theo chuỗi con, mới trước. `about` (`kind:id`) chỉ giữ bài nói về thứ đó: bài có thẻ đó và bài của page đứng cho nó; `about` sai dạng trả 400 `INVALID_QUERY_PARAMETER`                   |
| GET /me/feed?following=&kind=&page=&size=                                                                            | Bảng tin của người xem, cùng dạng {post,page}, thứ tự như trên nhưng bài của mình và của những gì đang theo dõi tính mới hơn một ngày; `following=true` chỉ lấy bài của page và thành viên đang theo dõi                                                                                                                                                                                                                                                                                                                                                                                                                |
| POST /me/pages/{id}/posts/{postId}/pin                                                                               | {pinned}; ghim/bỏ ghim bài đã đăng với tư cách page                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| PUT /me/pages/{id}/live; POST /me/pages/{id}/live/end                                                                | {url,title} bật hoặc cập nhật trực tiếp / tắt                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| PUT /admin/pages/{id}/live; POST /admin/pages/{id}/live/end                                                          | Như trên cho người có tournament:write                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| GET /live?page=&size=                                                                                                | Page công khai đang phát trực tiếp, mỗi mục là hồ sơ công khai có `live`                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| GET /me/follows?page=&size=; GET /me/suggestions?page=&size=                                                         | Page đang theo dõi (theo tên) / gợi ý page để theo dõi                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| POST /me/pages/{id}/posts; PUT /me/pages/{id}/posts/{postId}                                                         | Bài của page: {version?,kind?,title?,body,videoUrl?,imageUrls?,asPage,publish,subjects?}; `asPage` phải là true. `subjects` là thẻ `kind:id` (tối đa 8); không gửi thì giữ, mảng rỗng thì xoá; thẻ mới không hiển thị hoặc sai dạng trả 422. Mọi bài trả kèm `subjects`                                                                                                                                                                                                                                                         |
| POST /me/posts; PUT /me/posts/{id}                                                                                   | Bài của chính mình: {version?,kind?,title?,body,videoUrl?,imageUrls?,publish,subjects?}; bài không có `pageId`. Chỉ người viết sửa; `subjects` như bài của page                                                                                                                                                                                                                                                                                                                                                                 |
| GET /admin/posts?state=&q=&by=&days=&page=&size=; GET /admin/posts/counts?q=                                         | Bàn bài viết (tournament:read): bài của page đã đăng và của thành viên, không có nháp, mỗi mục {post,page,amount}. Mới nhất trước; `by` VIEWS hoặc LIKES thì xếp theo lượt xem hoặc lượt thích trong `days` ngày gần nhất (1–90, mặc định 7, ADR-093), `amount` là số ấy, không có `by` thì null. `state` ALL (mặc định) / UNTAGGED (đang hiện, chưa có thẻ, chưa ai xem là không cần) / HIDDEN; `q` tìm tiêu đề, nội dung, tên người viết. `counts` trả {all,untagged,hidden}                                                  |
| PUT /admin/posts/{id}/subjects; POST /admin/posts/{id}/visibility                                                    | {subjects,settled?} đặt lại thẻ (tournament:write), không đổi `version` của bài; gửi rỗng là đã xem, bài không cần thẻ và rời UNTAGGED, `settled` false đưa nó về lại; {hidden} ẩn hoặc hiện lại (tournament:publish), bài của page qua phần duyệt của page. Trả {post,page}; bài nháp là 404                                                                                                                                                                                                                                   |
| GET /admin/posts/figures?days=; GET /admin/posts/{id}/figures?days=                                                  | Lượt xem và lượt thích của mọi bài / của một bài theo ngày (tournament:read, ADR-093): {views,viewsBefore,likes,likesBefore,viewsSince,days:[{day,views,likes}]} của `days` ngày gần nhất tính cả hôm nay; `…Before` là cùng số ngày ngay trước đó, `viewsSince` là ngày đầu tiên trang có đếm lượt xem, trước ngày ấy là chưa biết chứ không phải 0. Lượt thích là cảm xúc đang còn, tính vào ngày bày tỏ. Bài nháp là 404                                                                                                     |
| GET /admin/posts/writers?by=&days=                                                                                   | Tối đa sáu page hoặc thành viên có bài được xem (`by` VIEWS, mặc định) hoặc được thích (LIKES) nhiều nhất trong kỳ: {name,page,memberId,posts,amount}                                                                                                                                                                                                                                                                                                                                                                           |
| POST /me/posts/{id}/reports                                                                                          | {commentId?,reason}; báo cáo bài thành viên hoặc bình luận dưới bài, vào hàng chờ quản trị                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| GET /posts/{id}/comments; GET /me/posts/{id}/comments; POST /me/posts/{id}/comments                                  | Bình luận công khai / cùng `liked` của người xem; {body,asPage,parentId?}. Mỗi bình luận có `parentId` (null với bình luận gốc), `likes` và `liked` (luôn false ở danh sách công khai). Trả lời chỉ một tầng: `parentId` là một bình luận gốc của cùng bài; trả lời vào một câu trả lời thì gửi `parentId` của bình luận gốc. Bình luận gốc bị ẩn thì các câu trả lời của nó cũng không hiện                                                                                                                                    |
| POST /me/comments/{id}/like                                                                                          | {liked,reaction?}; trả {liked,likes,reaction,reactions}. Mỗi người giữ một biểu cảm cho một bình luận; mỗi bình luận có `reaction` của người xem (null khi chưa thả hoặc ở danh sách công khai) và `reactions` (số theo từng biểu cảm, chỉ loại có lượt)                                                                                                                                                                                                                                                                        |
| GET /members/{id}                                                                                                    | Trang thành viên {id,name,region,profileKey,activeSince,posts,comments,likesReceived,following,followers,followed}; 404 khi không có hoặc đang ẩn. Mọi bài và bình luận có `authorId`, `authorRegion` và `authorProfileKey`: mã, khu vực và khóa thẻ hồ sơ của thành viên khi viết với tư cách cá nhân và trang không ẩn, còn lại null                                                                                                                                                                                          |
| GET /members/{id}/posts?page=&size=; GET /me/members/{id}/posts                                                      | Bài của chính thành viên, dạng {post,page} với `page` null; `liked` luôn false ở danh sách công khai. Thành viên xem trang của mình thì thấy cả bản nháp                                                                                                                                                                                                                                                                                                                                                                        |
| GET /members/{id}/comments?page=&size=                                                                               | Bình luận của thành viên, mỗi mục {comment, post}; `post` là {id,title,body,authorName,pageId,pageName}                                                                                                                                                                                                                                                                                                                                                                                                                         |
| GET /members/{id}/likes?page=&size=; GET /me/members/{id}/likes                                                      | Bài đã đăng mà thành viên thả biểu cảm, mới thả trước, dạng {post,page}                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| GET /posts/{id}; GET /me/posts/{id}                                                                                  | Một bài đã đăng, dạng {post,page} (`page` null với bài thành viên); bản `/me` kèm `reaction` của người xem                                                                                                                                                                                                                                                                                                                                                                                                                      |
| GET /me/members/{id}; POST /me/members/{id}/follow                                                                   | Trang thành viên kèm `followed` của người xem; {following} trả {following,followers}. Tự theo dõi trả 422                                                                                                                                                                                                                                                                                                                                                                                                                       |
| GET /members/{id}/followers; GET /members/{id}/following/members; GET /members/{id}/following/pages                  | Người theo dõi, thành viên đang theo dõi (mỗi dòng {id,name,region,profileKey,followed}, mới nhất trước; bản `/me` của hai danh sách đầu có `followed` của người xem) và page đang theo dõi (hồ sơ công khai, theo tên)                                                                                                                                                                                                                                                                                                         |
| GET /follows/{kind}/{id}; GET /me/follows/{kind}/{id}; POST /me/follows/{kind}/{id}                                  | Theo dõi thứ chưa có page: `kind` là `competitions`, `teams`, `players`, `people` hoặc `heroes`; `id` là giải đấu, đội hoặc tuyển thủ trong danh mục, page của nhân sự, hoặc tướng của Wiki. Trả {following,followers}, `following` null ở bản công khai; POST {following}. Giải chưa công bố, đội hoặc tuyển thủ đã vào thùng rác, hay `kind` khác thì 404 `PAGE_NOT_FOUND`                                                                                                                                                                              |
| GET /me/follows/entities?page=&size=                                                                                 | Những gì tài khoản theo dõi không qua page, mới nhất trước: {kind,id,name,imageUrl,code,followedAt}; thứ không còn hiển thị có `name` null; `code` là page đã đăng của nhân sự                                                                                                                                                                                                                                                                                                                                                  |
| GET /me/member; PUT /me/member                                                                                       | {id,hidden,region} của chính mình, `id` null khi chưa viết gì; PUT {hidden,region} đặt lại cả hai (`region` null là bỏ trống), tạo mã nếu chưa có. Mã khu vực không phải quốc gia ISO thì 422                                                                                                                                                                                                                                                                                                                                   |
| POST /me/posts/{id}/like                                                                                             | {liked,reaction?}; `reaction` mặc định `LIKE`, gửi loại khác thì thay biểu cảm cũ; trả {liked,likes,reaction,reactions}. Mọi bài trả kèm `comments` (số bình luận đang hiển thị), `reaction` của người xem và `reactions` như bình luận                                                                                                                                                                                                                                                                                         |
| POST /posts/{id}/views; POST /me/posts/{id}/views                                                                    | Báo một lượt đọc của khách / của tài khoản (ADR-093), trả {views}; bản `/me` còn đưa bài vào lịch sử, trừ người viết. Gửi lại trong 24 giờ không cộng thêm. 404 khi bài không hiển thị. Mọi bài trả kèm `views` |
| GET /me/history?kind=&page=&size=                                                                                    | Bài và video tài khoản đã xem, mới xem trước, mỗi mục {seenAt,post,video}: `post` dạng {post,page}, `video` như /feed/videos, luôn có đúng một thứ. `kind` là `posts` hoặc `videos`. Bài đang bị ẩn thì vắng mặt, nên một trang có thể ngắn hơn `size` |
| GET /me/history/videos                                                                                               | {items:[{id,second,leftAt,done,seenAt}]}: 300 video xem gần nhất đã tới đâu; `leftAt` là lúc rời một buổi đang phát |
| PUT /me/history/videos/{youtubeId}                                                                                   | {second,live,done}: ghi chỗ đang xem; `done` đã đúng thì giữ. 404 `LIBRARY_VIDEO_NOT_FOUND` khi bảng tin không có video này |
| POST /me/history/{kind}/{id}/remove; POST /me/history/clear                                                          | Bỏ một dòng (`kind` là `posts` hoặc `videos`) / xóa hết lịch sử; lượt xem của bài giữ nguyên |
| GET /members/{id}/collections?page=&size=; GET /me/members/{id}/collections | Bộ sưu tập của thành viên (ADR-107), cập nhật gần nhất trước: {id,version,title,description,status,own,owner,counts:{posts,videos,images},cover,createdAt,updatedAt}; `cover` là tối đa bốn mục đầu {kind,imageUrl,videoUrl,words}. Chủ đọc bản `/me` thì thấy cả bộ riêng tư và bị gỡ, kể cả khi trang đang ẩn |
| GET /collections/{id}; GET /me/collections/{id} | Một bộ sưu tập; 404 khi không có, riêng tư hoặc bị gỡ mà người đọc không phải chủ |
| GET /collections/{id}/items?kind=&page=&size=; GET /me/collections/{id}/items | Các mục theo thứ tự của chủ: {id,kind,post,url,caption,addedAt}, `post` dạng {post,page}. `kind` là `posts`, `videos` hoặc `images` |
| GET /me/collections?post= | {items:[{id,title,status,items,holds}]}: các bộ của mình để chọn; `holds` là bộ đã có bài `post` |
| POST /me/collections; PUT /me/collections/{id}; POST /me/collections/{id}/remove | {title,description,open} (PUT thêm `version`); quá 50 bộ thì 409 `COLLECTION_FULL` |
| POST /me/collections/{id}/items | {postId} hoặc {kind:`VIDEO`\|`IMAGE`,url,caption}; thêm ở cuối, đã có thì trả mục cũ. Bài của người khác 403, đủ 200 mục thì 409 `COLLECTION_FULL` |
| PUT /me/collections/{id}/items/{itemId}; POST …/items/{itemId}/move; POST …/items/{itemId}/remove; POST /me/collections/{id}/posts/{postId}/remove | {caption} của một link / {before}: đứng trước mục này, null là cuối / gỡ một mục / gỡ một bài theo mã bài |
| POST /me/collections/{id}/reports | {reason}; vào hàng chờ `/admin/community-reports` với `collectionId` |
| POST /me/pages/{id}/follow                                                                                           | {following}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| POST /me/pages/{id}/reports                                                                                          | {postId?,commentId?,reason}; không có postId là góp ý hồ sơ                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| POST /me/pages/{id}/moderate                                                                                         | {postId,commentId?,hidden}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| GET /admin/community-reports; POST /admin/community-reports/{id}/resolve                                             | Hàng chờ, mỗi mục có tên page (`pageName`) hoặc người viết (`authorName`) của thứ bị báo cáo; {resolution,hide}                                                                                                                                                                                                                                                                                                                                                                                                                 |
| GET /me/notifications; POST /me/notifications/{id}/read                                                              | Hộp thông báo riêng, mỗi dòng {id,pageId,kind,parameters,message?,createdAt,read} (xem "Nội dung thông báo"); đánh dấu đọc                                                                                                                                                                                                                                                                                                                                                                                                      |
| GET /me/notifications/unread; POST /me/notifications/read-all                                                        | {unread} số chưa đọc / đánh dấu tất cả đã đọc                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| GET /competitions?teamId=&playerId=&personPageId=&organizerPageId=&detail=&page=&size=                               | Snapshot công bố với bộ lọc tham gia/tổ chức. Lọc theo một đội, tuyển thủ, nhân sự, đơn vị tổ chức hay hệ thống giải thì xếp theo ngày khởi tranh, mới nhất trước; không lọc thì theo lúc công bố. `detail=LIST` để trống `series`, `rosters`, `players`, `people` cho trang danh sách; mặc định FULL. Cache: xem "Cache đọc công khai"                                                                                                                                                                                         |
| GET /competitions/participants?kind=&q=&country=&page=&size=                                                         | Đội (`kind=TEAM`), tuyển thủ (`PLAYER`) hoặc nhân sự (`PERSON`) của các giải đã công bố: [{id,kind,name,shortName,country,imageUrl,imageDarkUrl,competitions,competitionId,competitionName,team,roles}]                                                                                                                                                                                                                                                                                                                         |
| GET /competitions/cards                                                                                              | Mọi giải đã công bố trong một câu trả lời: {items:[{id,version,publishedAt,entrantCount,content}]}. Giải đang, sắp hoặc mới xong trong 45 ngày giữ lịch và bảng; giải cũ hơn chỉ còn tên, ngày, hệ thống giải, bốn hạng đầu, hoặc nhánh đấu cuối khi chưa có bảng chung cuộc (ADR-074, ADR-095)                                                                                                                                                                                                                                 |
| GET /competitions/scene                                                                                              | Các đội thi đấu trong 365 ngày qua: {since,teams:[{id,name,shortName,country,region,logoUrl,logoDarkUrl,competitionId,place,rosterOf,players,staff}],voices:[{id,name,region,roles,competitionId}],resting,firstYear} (ADR-074)                                                                                                                                                                                                                                                                                                 |
| GET /competitions/{id}                                                                                               | Snapshot giải, cộng `qualification` {sources,onward} (xem "Khu vực đội và suất dự giải quốc tế") và `tierAssessment` {score,previousTier?,changedAt} (xem "Hạng giải tự tính")                                                                                                                                                                                                                                                                                                                                                                                                                                |
| GET /competitions/{id}/forecasts                                                                                     | Cơ hội thắng của các trận trong giải do máy tính: {record,recent,certainties,matches:[{key,teamAId,teamBId,chance,now,fewGames}],titles:[{teamId,title,finalist}]} (xem "Máy dự đoán trận")                                                                                                                                                                                                                                                                                                                                     |
| GET /competitions/{id}/matches/{matchKey}/forecast                                                                   | Dự đoán một trận: {record,recent,certainties,forecast:{key,teamAId,teamBId,gamesA,gamesB,fewGames,before,factors,now,games,winnerId}}; không đoán được thì không có `forecast`                                                                                                                                                                                                                                                                                                                                                         |
| GET /competitions/{id}/statistics                                                                                    | {games,decided,blueWins,withBans,averageSeconds?,longest?,shortest?,heroes:[{id?,code?,name,iconUrl?,picks,wins,bans,bluePicks}],mvps:[{playerId,games}]} đếm trên ván đã công bố (xem "Thống kê tướng của giải")                                                                                                                                                                                                                                                                                                               |
| GET /competitions/{id}/lineups                                                                                       | {heroes:[{id?,code?,name,iconUrl?}],players:[{id,name?}],games:[{id,seriesId,number,winner?,seconds?,mvp?,blue?,red?}]}: cấm chọn của mọi ván đã công bố (xem "Đội hình của mọi ván")                                                                                                                                                                                                                                                                                                                                           |
| GET /competitions/{id}/heroes/{heroId}/builds                                                                        | {spells,enchantments,items,builds:[{gameId,spell?,enchantment?,items,protective?,sold?}]} (xem "Bộ trang bị của một tướng trong giải")                                                                                                                                                                                                                                                                                                                                                                                          |
| GET /players/{id}/statistics                                                                                         | {total,heroes:[{id?,code?,name,iconUrl?,numbers}],competitions:[{id,name?,numbers}],peers?:{lane,players,kills,deaths,assists,kda}}: số liệu mọi ván đã công bố tuyển thủ ra sân (xem "Số liệu của một tuyển thủ")                                                                                                                                                                                                                                                                                                              |
| GET /games?tournamentId=&seriesId=&heroId=&page=&size=                                                               | Ván đã công bố, trận diễn ra sau đứng trước. `heroId` chỉ giữ ván có người chọn tướng đó. Ván đang cấm chọn (`drafting`) chỉ có khi hỏi theo `seriesId` (xem "Ván đang cấm chọn của trận đang đấu")                                                                                                                                                                                                                                                                                                                             |
| GET /teams/{id}/former-logos                                                                                         | {items:[{url,label?,usedFrom?,usedUntil?,sourceUrl?}]}: logo cũ của đội, cũ trước (xem "Logo cũ của đội"). Đội không có hay đã xóa trả 404. `ETag`, giữ 5 phút                                                                                                                                                                                                                                                                                                                                                                  |
| GET /references, /references/people                                                                                  | {items:[{id,kind,name,shortName?,aliases?,path,circuitId?,teamIds?}]}: mọi tên văn bản có thể nhắc, không phân trang (xem "Tham chiếu trong văn bản")                                                                                                                                                                                                                                                                                                                                                                           |
| GET /references/{kind}/{id}                                                                                          | Thẻ xem trước. `kind`: CIRCUIT, ORGANIZATION, COMPETITION, TEAM, PLAYER, PERSON                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| GET /exchange-rates?on=                                                                                              | Công khai. `on` là các ngày yyyy-mm-dd, tối đa 60; bỏ trống là hôm nay. Trả {base:"USD",days:[{on,rates:[{currency,unitsPerUsd,rateDate}]}]}: tỷ giá mới nhất vào hoặc trước từng ngày. Ngày cũ hơn lịch sử có rates rỗng. Ngày sai dạng hoặc quá 60 ngày trả 400 INVALID_QUERY_PARAMETER                                                                                                                                                                                                                                       |
| GET /admin/competitions?organizerPageId=&page=&size=, /admin/competitions/{id}                                       | Tóm tắt kế hoạch (kèm tournament và lọc tổ chức theo bản nháp, theo thứ tự danh sách giải) / kế hoạch cùng dữ liệu giải quyết và `qualification`, `onward` gồm cả bản nháp                                                                                                                                                                                                                                                                                                                                                      |
| PUT /admin/competitions/{id}                                                                                         | {version,content:CompetitionPlan}. Giải mà `berths` hay `entrants[].source` nêu phải có thật, ngoài thùng rác và khác giải này, sai trả 400                                                                                                                                                                                                                                                                                                                                                                                     |
| POST /admin/competitions/preview                                                                                     | {content,stageCode,opponent,teams?,thirdPlace?}; lịch xem trước, không ghi DB (xem "Mẫu nhánh")                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| GET /admin/competitions/{id}/revisions?page=&size=, /admin/competitions/{id}/revisions/{revisionId}                  | Lịch sử kế hoạch mới nhất trước: [{id,action,createdAt,entrants,stages,matches}] / kế hoạch của một bản                                                                                                                                                                                                                                                                                                                                                                                                                         |
| POST /admin/roster-memberships/batch                                                                                 | {create,update:[{id,version,content}],remove:[{id,version}]}, tối đa 500 dòng, ghi tất cả hoặc không dòng nào                                                                                                                                                                                                                                                                                                                                                                                                                   |
| POST /admin/competitions/{id}/materialize, /publish, /withdraw                                                       | {version}; tạo trận thật / chụp snapshot / ẩn công khai                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| GET /admin/competitions/{id}/verifications                                                                           | [{id,part,contentToken,label?,note?,verifiedAt,verifiedByName?}] mới nhất trước (xem "Kiểm chứng dữ liệu giải"). Giải không có trả 404                                                                                                                                                                                                                                                                                                                                                                                          |
| POST /admin/competitions/{id}/verifications                                                                          | {part,contentToken,label?,note?}; cần thêm tournament:publish. Ghi dấu, hoặc làm mới dấu đã có của cùng phần và token. Phần hoặc token sai dạng, nhãn quá 200 hay ghi chú quá 1000 ký tự trả 400                                                                                                                                                                                                                                                                                                                                |
| POST /admin/competitions/{id}/verifications/{verificationId}/remove                                                  | Cần thêm tournament:publish. Xóa một dấu, trả 204; dấu của giải khác trả 404                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| GET /admin/competitions/verifications                                                                                | [{tournamentId,parts,lastVerifiedAt}] của mọi giải có dấu: số phần có dấu (mọi phiên bản) và lần đánh dấu mới nhất                                                                                                                                                                                                                                                                                                                                                                                                              |
| GET /admin/competitions/{id}/broadcasts                                                                              | Tự cập nhật từ kênh phát (ADR-049): {tournamentId,enabled,tags,defaultTags,running,available,checkedAt?,changedAt?,report?}; `report` {checkedAt,channels[{id,title,preferred,videos,complete,error?}],events[{at,kind,matchKey?,matchLabel?,teamA?,teamB?,url?}],pending[{reason,teamA?,teamB?,day?,name?,videoId?}],error?}. `kind` FILLED, TIMED, OPENED, VIDEO_ADDED, VIDEO_UPGRADED, VIDEO_TIMED, VIDEO_OTHERS, PUBLISHED, HELD; `reason` NO_OPEN_MATCH, WAITS_FOR_RESULT, UNKNOWN_TEAM, DRAFT_BUSY. Giải không có trả 404 |
| PUT /admin/competitions/{id}/broadcasts                                                                              | {enabled,tags}; cần tournament:write. Tối đa 10 tên, mỗi tên 3–80 ký tự và ít nhất 3 chữ hoặc số, sai trả 400                                                                                                                                                                                                                                                                                                                                                                                                                   |
| POST /admin/competitions/{id}/broadcasts/run                                                                         | Cần tournament:write. Đọc kênh ngay, bất kể công tắc và ngày, ghi rồi trả như GET. Máy chủ không có khóa YouTube trả 400                                                                                                                                                                                                                                                                                                                                                                                                        |
| GET /admin/format-templates                                                                                          | [{id,version,name,note?,stages,createdAt,updatedAt,editedByName?,uses:[{tournamentId,templateVersion,same}]}] theo tên (xem "Thể thức dùng chung"); cần tournament:read                                                                                                                                                                                                                                                                                                                                                         |
| POST /admin/format-templates                                                                                         | {name,note?,stages}; cần thêm tournament:write. Tên rỗng hay quá 200 ký tự, ghi chú quá 2000, không có giai đoạn hoặc giai đoạn sai luật trả 400; tên đã có trả 409                                                                                                                                                                                                                                                                                                                                                             |
| PUT /admin/format-templates/{id}                                                                                     | {version,name,note?,stages}; cần thêm tournament:write. Sai version trả 409, mẫu không có trả 404. Không đổi giải nào                                                                                                                                                                                                                                                                                                                                                                                                           |
| POST /admin/format-templates/{id}/remove                                                                             | Cần thêm tournament:write. Bỏ mẫu, trả 204; giải đã chép giữ luật và tên mẫu                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| GET /feed/videos?form=&about=&official=&page=&size=                                                                  | Công khai (ADR-073). Video của bảng tin, mới trước, từ kênh chính thức và kênh của page nhà sáng tạo, tuyển thủ (bỏ video về trò chơi khác, ADR-108): {id (mã YouTube),form VIDEO\|SHORT,title,publishedAt,durationSeconds,viewCount,broadcast,subjects (`hero:id`),channel{id,name,avatarUrl,url,official,pageId,pageCode,pageKind,region}}. `region` là mã khu vực hai chữ đọc từ quốc gia của page, null khi page không thuộc một khu vực. Không có `about` thì hai video dài của một kênh cách nhau ít nhất một ngày; `about=hero:id` giữ mọi video có tên tướng trong tiêu đề, `about` loại khác thì danh sách rỗng. `official=true` chỉ lấy kênh chính thức, `official=false` chỉ lấy nhà sáng tạo và tuyển thủ. size 1–48, mặc định 24. Các đường dẫn /feed trả lời từ dữ liệu đã giữ, trình duyệt giữ một phút |
| GET /feed/picks?kind=&region=&size= | Công khai (ADR-108). {items}: mỗi kênh của nhà sáng tạo và tuyển thủ một video dài, mới trước, chỉ kênh đã đăng trong 180 ngày. Bản ghi từ một giờ trở lên không nói tướng nào thì nhường cho video có tên tướng trong 7 ngày qua. `kind` là `PERSON` hoặc `PLAYER`, `region` là mã hai chữ hoặc `GLOBAL`; bỏ trống thì lấy tất cả, sai trả 400. size 1–48, mặc định 12 |
| GET /feed/videos/{youtubeId}                                                                                         | Công khai. Một video của bảng tin, hoặc video cũ hơn của một kênh có page trên Stream (hỏi YouTube một lần, ADR-034); 404 `LIBRARY_VIDEO_NOT_FOUND` khi không kênh nào có |
| GET /feed/videos/{youtubeId}/next?size=                                                                              | Công khai. {items}: video dài nên xem tiếp: cùng chương trình, cùng tướng, cùng khu vực, cùng kênh rồi video mới; một kênh không chiếm quá nửa danh sách khi còn kênh khác. size 1–30, mặc định 12 |
| GET /feed/live                                                                                                       | Công khai (ADR-089). {live,upcoming,ended,checkedAt}: các kênh có page trên Stream đang phát gì, sắp phát gì (trong 7 ngày tới, tối đa 12) và vừa phát xong gì (bản ghi dài từ 30 phút trong 3 ngày, tối đa 36). `live` và `upcoming` là {id,title,startsAt,viewers,channel}, đông người xem trước, sớm trước; `id` null khi page tự bật trực tiếp với link ngoài YouTube. `ended` là video như /feed/videos. `checkedAt` null và không lưu đệm khi máy chủ chưa hỏi YouTube lần nào |
| GET /feed/official/videos?form=&region=&channel=&page=&size=                                                         | Công khai (ADR-089). Video của kênh chính thức mọi khu vực, mới trước, mỗi mục như /feed/videos. `region` là mã hai chữ hoặc `GLOBAL` cho kênh không thuộc khu vực nào; `channel` là mã kênh YouTube. size 1–48, mặc định 24 |
| GET /feed/official/channels                                                                                          | Công khai (ADR-089). {items:[{channel,subscribers,latestAt,newest}]}: kênh chính thức còn đăng trong một năm qua, nhiều người đăng ký trước; hai số là null khi chưa đọc được từ YouTube. `newest` là video dài mới nhất của kênh, dạng như /feed/videos, null khi bảng tin không giữ video nào của kênh |
| GET /feed/pages                                                                                                      | Công khai. {items:[{id,code,kind,name,avatarUrl,official,region,latestAt}]}: tối đa 48 page vừa đăng bài, đăng video hoặc đang phát, `region` là mã khu vực (null là không thuộc riêng khu vực nào), page chính thức có gì mới trong 24 giờ đứng trước, rồi mới trước |
| GET /videos?form=&category=&heroId=&channel=&q=&page=&size=                                                          | Công khai. Video đang hiện của thư viện kênh chính thức (ADR-047), mới trước: {id (mã YouTube),form VIDEO\|SHORT,category,title,publishedAt,durationSeconds,viewCount,heroIds,games[{number,seconds,pick,heroId}] (các ván của video góc nhìn, ADR-105; rỗng với video khác),channel{id,title,handle,avatarUrl,pageCode,url}}. size 1–48, mặc định 24                                                                                                                                                                                                                                                                          |
| GET /videos/overview                                                                                                 | Công khai. {channels,shortCount,shorts (12 mới nhất),categories:[{category,total,videos (8 mới nhất)}]}, giữ hai phút                                                                                                                                                                                                                                                                                                                                                                                                           |
| GET /videos/{youtubeId}                                                                                              | Công khai. Một video đang hiện; 404 `LIBRARY_VIDEO_NOT_FOUND` khi thư viện không hiện nó                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| GET /admin/videos?status=&form=&category=&heroId=&untagged=&channel=&q=&page=&size=                                  | Mọi video của thư viện cho biên tập viên: {id,version,youtubeId,form,category,categoryByEditor,heroIds,heroesByEditor,status,title,publishedAt,durationSeconds,viewCount,goneAt,channelId,channelTitle,createdAt}. Buổi phát (`LIVE`) chỉ khi `form=LIVE`; `untagged=true` giữ video chưa gắn tướng; `channel` là mã kênh YouTube                                                                                                                                                                                               |
| PUT /admin/videos/{id}                                                                                               | {expectedVersion,category?,heroIds?,status?,automatic}; cần thêm tournament:write, đổi `status` cần thêm tournament:publish. Loại, tướng đặt ở đây được giữ khi đọc lại tiêu đề; `automatic: true` trả cả hai về cách đọc từ tiêu đề. Tối đa 10 tướng, tướng phải có trên Wiki. Version cũ 409 `LIBRARY_CONFLICT`, sai 422 `LIBRARY_INVALID_EDIT`                                                                                                                                                                               |
| POST /admin/videos/bulk                                                                                              | {ids,status?,category?}; cần tournament:publish. Cùng trạng thái hoặc loại cho 1–200 video: {changed}                                                                                                                                                                                                                                                                                                                                                                                                                           |
| POST /admin/videos/retag                                                                                             | Cần tournament:publish. Đọc lại loại và tướng của mọi video biên tập viên chưa sửa: {read,changed}                                                                                                                                                                                                                                                                                                                                                                                                                              |
| GET /admin/video-channels                                                                                            | Các kênh thư viện đọc: {id,version,channelId,title,handle,avatarUrl,pageId,locale,enabled,autoPublish,videosDone,shortsDone,checkedAt,lastError,counts{videos,shorts,lives,hidden,drafts}}                                                                                                                                                                                                                                                                                                                                      |
| POST /admin/video-channels                                                                                           | {url}; cần tournament:publish. Đọc thêm một kênh theo bất kỳ link kênh nào của YouTube (link theo handle tốn một lượt Data API); video về ở lần đọc tới                                                                                                                                                                                                                                                                                                                                                                         |
| PUT /admin/video-channels/{id}                                                                                       | {enabled,autoPublish}; cần tournament:publish                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| POST /admin/video-channels/{id}/sync                                                                                 | Cần tournament:publish. Đọc kênh ngay như lần đọc nền: {channelId,added,pages,error}; 503 `LIBRARY_UNAVAILABLE` khi Data API tắt                                                                                                                                                                                                                                                                                                                                                                                                |

Lỗi page: PAGE_NOT_FOUND 404, PAGE_ACTION_FORBIDDEN 403, PAGE_CONFLICT 409, PAGE_INVALID_CONTENT 422.
Lỗi chat trực tiếp: LIVE_CHAT_NOT_FOUND 404, LIVE_CHAT_INVALID 400, LIVE_CHAT_MUTED 403, LIVE_CHAT_CLOSED 409,
LIVE_CHAT_TOO_FAST 429, LIVE_CHAT_FULL 503 (đủ 3000 người theo dõi, hoặc đủ 200 người từ một địa chỉ IP).
Thi đấu dùng bộ TOURNAMENT_* hiện có. Không tin vai trò hoặc tên tác giả do client gửi trong body.

Lỗi dùng chung một dạng với wiki-service: RFC 9457 kèm `code`, `requestId` (trùng header `X-Request-Id` của mọi câu trả lời) và
`errors[]` {path, code, message} khi lỗi gắn với một trường; ngữ cảnh của module (`usages`, `missingFields`, `references`) vẫn là
thành viên cấp trên của problem. Tham số truy vấn lạ, lặp lại, sai kiểu hoặc ngoài giới hạn trang trả 400 INVALID_QUERY_PARAMETER
(`on`, `ids`, `entityIds` được lặp). Field JSON lạ trong body bị từ chối: 400 INVALID_REQUEST, `errors[].code = UNKNOWN_FIELD`.
Hai lần ghi đồng thời vào cùng bản ghi trả 409 VERSION_CONFLICT; ràng buộc unique trả 409 DUPLICATE_RECORD,
ở mọi module của service. Thiếu hoặc sai token trả 401 UNAUTHENTICATED, thiếu quyền 403 FORBIDDEN. Lỗi không lường
trước được ghi log và trả 500 INTERNAL_ERROR.

## Vận hành dev

Client aov-stream là public client Code + PKCE S256, redirect chính xác localhost:5174/auth/callback,
logout /pages; không password grant, implicit flow hay service account. Không cấp quyền quản trị cho
người đăng ký. Access/refresh token giữ trong bộ nhớ; sessionStorage chỉ giữ state/verifier tạm. Sau
reload có thể cần bấm đăng nhập lại bằng phiên SSO hiện có. Thư mời dùng fragment URL.

Access token của aov-stream mang hai audience: community-service cho page/thi đấu và wiki-service cho
hồ sơ dùng chung (ADR-008). Trang Tài khoản (/account) gọi /api/wiki/v1/users/me để sửa tên hiển thị,
giới thiệu, ngôn ngữ, múi giờ và avatar; popup tài khoản trên header hiển thị tên từ hồ sơ này. Avatar là ảnh của
chính người dùng, không có nguồn hay chủ sở hữu ảnh. Tài khoản đã có role client của wiki-service hoặc
community-service vẫn mang các role đó trong token stream; aov-stream không gọi API admin và không cấp
role mới. Upload avatar PUT thẳng từ localhost:5174 lên bucket private nên CORS của bucket phải có origin
này: SeaweedFS local lấy từ wiki.storage.upload-origins; R2 áp dụng infra/cloudflare/upload-cors.json
trong dashboard vì ứng dụng không ghi cấu hình bucket cloud.

Realm đã tồn tại đồng bộ bằng backend/wiki-service/scripts/sync-community-client.ps1 (cả hai audience); thêm
-EnableRegistration để bật đăng ký realm. Máy chủ thực dùng -ServerUrl, -Realm, -Origin chính xác
và HTTPS. Script không cấp role. Khởi động lại community-service để Flyway áp dụng migration;
không chạy lại import realm, không xóa database.

Theme `aov-public` thay giao diện đăng nhập mặc định bằng thiết kế AOV cho cả Stream và Wiki, giữ nguyên
Code + PKCE. Compose mount `infra/local/keycloak-themes/aov-public` vào thư mục themes của Keycloak.
Đồng bộ Wiki bằng cùng script với `-ClientId aov-wiki` (mặc định origin localhost:5173, callback
`/auth/callback`, logout `/`, chỉ audience wiki-service). Script đặt theme ở từng client và bật
ngôn ngữ vi/en cho realm; không đổi theme đăng nhập admin. Menu icon tài khoản Stream chứa ngôn ngữ,
giao diện sáng/tối và đăng nhập; Wiki không có lựa chọn giao diện.

Flyway luôn dùng default-schema public, nơi lưu bảng lịch sử migration. Không để phụ thuộc
search_path của tài khoản database: khi schema community trùng tên user xuất hiện, PostgreSQL
có thể chọn schema này làm mặc định ở lần khởi động tiếp theo.

## Cache đọc công khai (26/11/2026)

`GET /competitions`, `/competitions/cards`, `/competitions/scene`, `/competitions/participants`, `/competitions/{id}`,
`/catalog`, `/tournaments`, `/series`, `/games` và `/games/{id}` trả `Cache-Control: max-age=60, must-revalidate, public` và `ETag` tính từ nội dung trả về; gửi lại
`If-None-Match` khi nội dung không đổi nhận 304 không thân. Các câu trả lời này giống nhau cho mọi người đọc, đăng nhập
hay không. Câu trả lời lỗi giữ `no-store` của handler. `/references` và `/competitions/{id}/statistics` giữ chính sách
riêng (`max-age=300`), `/competitions/{id}/forecasts` cũng vậy; `/competitions/{id}/matches/{matchKey}/forecast` luôn hỏi lại
máy chủ (`no-cache`) và nhận 304 khi chưa có gì mới. Hệ quả: sau khi công bố, trang đang mở có thể thấy bản cũ tối đa 60 giây.
