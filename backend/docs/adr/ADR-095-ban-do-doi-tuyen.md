# ADR-095 — Bản đồ đội tuyển: mỗi nước chia theo tầm ảnh hưởng của các đội

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-27

## Bối cảnh

Chủ dự án yêu cầu ngày 27/12/2026 một trang trong mục Cộng đồng, tên tạm thời là "Bản đồ đội tuyển": thao tác như bản đồ
thật, mỗi đội có một vùng, vùng rộng hay hẹp theo tầm ảnh hưởng (ví dụ thành tích), và biểu tượng của các đội ghép lại thành
đúng hình dạng đất nước.

Ngày 28/12/2026, sau khi xem bản đầu, chủ dự án yêu cầu thẻ của một đội có thêm đội hình chính ra sân ở giải gần nhất, và
gộp bản đồ với trang Đội và tuyển thủ thành một mục trong Giải đấu.

Dữ liệu có sẵn: đội thuộc nước nào, hạng của đội ở từng giải, hạng giải S tới D (ADR-078), logo của đội. Không có thành phố
hay tọa độ của đội.

## Quyết định

1. **Bản đồ là phần đầu của trang Đội tuyển `/teams`, một mục của Giải đấu.** Dưới bản đồ là từng đội với đội hình, đội giữ
   nhiều đất đứng trước; phần đất ở góc thẻ đội mở đội đó trên bản đồ. Trang Giải đấu có mục Đội tuyển: một hình bản đồ và
   tám đội đầu ở nước của người xem. Cộng đồng chỉ còn Kênh. Bốn nước được chia là bốn khu vực chính: Việt Nam, Thái Lan, Đài
   Loan, Indonesia. Trang mở ở khu vực của người xem; `region`, `year` và `team` nằm trong địa chỉ. Năm đã qua chỉ có bản đồ
   và bảng hạng, vì danh sách đội là của hiện tại.
2. **Tầm ảnh hưởng là tổng giá trị các hạng 1 tới 4** ở giải chính thức đã xong (`team-map/model/team-influence.ts`):
   - giải bậc S 150 điểm, A 60, B 25, C 10; bậc D, vòng loại và giao hữu không tính;
   - hạng nhất nhận đủ, hạng nhì 50%, hạng ba 30%, hạng tư 20%; hạng chung như "3–4" lấy trung bình;
   - cứ 8 tháng còn một nửa, sau ba năm thì hết.

   Bản đầu (S 100, các hạng 100/60/40/30%, mỗi năm một nửa) cho thành tích cũ quá nặng: Deep Cross Gaming vô địch APL 2026 và
   GCS mùa xuân 2026 vẫn đứng sau WANIN Flash Wolves, đội không có cúp nào trong năm. Chủ dự án hỏi lại tỉ lệ cùng ngày.

   Mỗi nước cần 120 điểm để kín đất, bằng một giải hàng đầu vừa đấu xong. Nước ít điểm hơn còn **đất trống**, nên một chức vô
   địch nhỏ không chiếm cả nước (Carnifex từng giữ 99% Indonesia nhờ một giải bậc B năm 2025, nay là 4%). Đội có ít nhất 1,2%
   nước mình để còn nhìn ra logo, và phần tối thiểu của mọi đội cộng lại không quá 25%, nên thêm nhiều đội chưa có thành tích
   không làm đội mạnh mất đất. Năm nay chia cho các đội đang thi đấu (`GET /competitions/scene`); một
   năm đã qua chia cho các đội có hạng trong 12 tháng trước đó. Đội tuyển quốc gia không có đất.

3. **Diện tích đúng với tỉ lệ.** Mỗi nước được chia bằng biểu đồ lũy thừa có ràng buộc diện tích trên lưới khoảng 14.000 ô
   (`model/territories.ts`): lần lượt mỗi đội nhận đúng số ô của mình giữa các đội bên cạnh, rồi dời về giữa đất của mình.
   Cách này không để đội nào mất hết đất; đã thử tới 100 đội một nước. Với dữ liệu hiện nay sai lệch dưới 0,5% diện tích
   nước. Biên giữa hai đội uốn theo một trường nhiễu cố định để trông như biên thật. Năm trước được chia từ năm sau nó,
   bắt đầu từ hiện tại, nên một đội giữ chỗ khi xem qua các năm.
4. **Vị trí trong nước chỉ là cách sắp xếp**, trang nói rõ điều này ở nút "i". Chỉ ba đội mang tên nơi mình ở có chỗ định sẵn:
   Buriram United, Saigon Phantom, FPT Polytechnic.
5. **Vẽ bằng Canvas 2D, không dùng thư viện bản đồ và không tải ô bản đồ từ dịch vụ ngoài.** Đường bờ biển lấy từ Natural
   Earth 1:10m (phạm vi công cộng), rút gọn một lần bằng `scripts/team-map-lands.mjs` thành tệp 47 KB nén, chỉ tải cùng
   trang này. Màu vùng đất lấy từ logo bằng chế độ hòa màu, không đọc điểm ảnh, vì ảnh ở `img.athahub.com` không cho đọc.
6. **Quần đảo Hoàng Sa và quần đảo Trường Sa luôn có trên bản đồ và luôn có tên**, biển ghi "Biển Đông". Bản đồ hiện ở Việt
   Nam bắt buộc như vậy (Nghị định 228/2026/NĐ-CP phạt việc thể hiện không đủ chủ quyền). Natural Earth ghi các đảo này dưới
   tên khác, nên script bỏ chúng khỏi dữ liệu và trang tự vẽ theo tọa độ. Không đội nào có đất ở hai quần đảo.
7. **Thẻ của đội nêu năm người đá chính và huấn luyện viên ở giải gần nhất có đội hình.** Đội đang thi đấu đọc từ
   `GET /competitions/scene` (`rosterOf`), không gọi thêm gì. Một năm đã qua đọc giải gần nhất đội có hạng tới lúc đó bằng
   `GET /competitions/{id}`, chỉ khi thẻ mở. Đây là đội hình đã đăng ký, không phải người chơi nhiều ván nhất. Giải cũ không
   ghi đường của từng người thì thẻ chỉ có tên.
8. **Thẻ của đội tự giải thích con số của nó.** Đội từng vô địch nhiều có thể đứng sau đội mới lên: cuối năm 2026 Saigon
   Phantom có 11 lần vô địch nhưng 8 lần đã quá ba năm, nên đứng sau FPT Polytechnic mới vô địch một lần. Chủ dự án thấy
   điều này dễ gây khó hiểu (28/12/2026). Vì vậy hạng gọi là "Hạng phong độ"; danh sách mang tên "Thành tích ba năm gần
   đây", mỗi giải ghi phần đất nó góp, cộng lại đúng bằng phần của đội; dòng cuối nói số lần vô địch cũ không còn tính.
   Nút "i" cạnh hai con số nói ngắn cách tính. Trên bản đồ, trong thẻ và ở các danh sách của trang, tên giải và
   tên đội viết tắt ở mọi cỡ màn hình; tên đầy đủ có khi rê chuột và ở trang của đội.
9. **`GET /competitions/cards` giữ hạng 1 tới 4 của giải cũ**, không chỉ hai hạng đầu, và giữ nhánh đấu cuối khi bảng chung
   cuộc mới có một dòng (`CompetitionCard`). Với dữ liệu ngày 27/12/2026 có 412 kết quả được tính, bằng đúng số tính từ bản
   đầy đủ; quy tắc cũ chỉ để lại 294. Câu trả lời tăng từ 116 lên 138 KB khi nén.

## Phương án đã cân nhắc

- **MapLibre hoặc Leaflet với ô bản đồ thật.** Có sẵn thao tác, nhưng phụ thuộc máy chủ ô bản đồ, riêng MapLibre thêm hơn
  200 KB khi nén, và ô bản đồ quốc tế thường ghi tên hai quần đảo sai với luật Việt Nam.
- **Chia theo tỉnh.** Tỉnh to nhỏ khác nhau nên diện tích không theo được tầm ảnh hưởng, và đội không có dữ liệu tỉnh.
- **Bong bóng logo trên bản đồ.** Dễ làm, nhưng không có vùng của từng đội như yêu cầu.
- **Tính ở máy chủ.** Chia một nước mất khoảng 0,1 giây trên máy người xem và chỉ dùng dữ liệu công khai đã tải sẵn cho các
  trang khác, nên không cần thêm endpoint.

## Đánh đổi

- Bản đồ chỉ biết giải có hạng đã nhập; giải thiếu hạng ba, tư thì các đội đó không được tính.
- Đội mạnh ở nước ít đội có phần đất lớn hơn đội mạnh ngang ở nước nhiều đội: diện tích chỉ so được trong một nước.
- Người dùng trình đọc màn hình đọc danh sách đội bên cạnh, không đọc được hình vẽ.

## Kiểm chứng

- `CompetitionCardTest`; Stream: `tests/team-influence.test.ts` (điểm, giảm theo năm, giải không tính),
  `tests/team-map.test.ts` (diện tích đúng tỉ lệ ở cả bốn nước, đất trống, 100 đội một nước, giữ chỗ qua các năm, logo nằm trong đất của đội, hai quần
  đảo, thao tác thu phóng), `tests/scene-model.test.ts` (đội hình ở một giải), `tests/stream-seo.test.ts` (trang tĩnh liệt kê đội theo nước).
