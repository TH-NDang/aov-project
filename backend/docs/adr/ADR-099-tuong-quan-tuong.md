# ADR-099 — Trang Tương quan tướng: thứ hạng chung và khắc chế

**Trạng thái:** Đề xuất  
**Ngày:** 2026-12-28

## Bối cảnh

Chủ dự án muốn một trang của Wiki nói tướng nào khắc chế tướng nào, tướng nào đang mạnh theo từng đường, lên trang bị gì
khi gặp một tướng, tướng mạnh lúc nào của trận và hợp đường nào (27 và 28/12/2026). Trang dành cho người chơi, và là nền
cho trang cấm chọn của huấn luyện viên sau này. Trang đứng riêng, không đụng tới giao diện Meta tướng.

Wiki đã có thống kê đấu hạng (ADR-068), Stream có trận, lượt cấm chọn và trang bị từng ván. Chưa nơi nào có quan hệ giữa
hai tướng. Chủ dự án gửi thêm 20 bảng khắc chế và một bảng xếp hạng của tuyển thủ và người chơi hạng cao ở Thái Lan (QZADD
tổng hợp, 7/11/2026), kèm dặn dò: bảng đã cũ nên phải chỉnh theo các bản cập nhật sau đó, và tướng còn thiếu phải được bổ
sung.

## Quyết định

### Thứ hạng

- Giải đấu 50%, đấu hạng 25%, tuyển thủ 25% (chủ dự án chọn). Viết `T0+` đến `T4−`, theo từng đường: một tướng có thể đứng
  khác nhau ở hai đường, nên không nơi nào của trang nói một bậc chung cho tướng đi nhiều đường.
- Giải đấu tính một năm, ván mới nặng hơn (giảm một nửa sau 60 ngày), giải mới nhất nặng gấp ba; ván đấu trước lần tướng
  bị chỉnh chỉ còn 0,2. Đấu hạng là trung bình bốn khu vực. Danh sách tuyển thủ được dời theo mức mạnh lên hay yếu đi đo
  được từ ngày 7/11.

### Khắc chế

- Chỉ xét từng cặp, không cộng điểm cho tướng đang mạnh hay được ưa chuộng. Lượt cấm chọn ở giải 50%: tướng được chọn để
  đáp lại, hoặc bị cấm khi mình đang giữ tướng kia, **nhiều hơn mức thường của chính nó**. Bảng của tuyển thủ 25%. Cột
  "thắng nhiều khi gặp" của game 25%, sau khi lọc nhiễu còn 238 trong 1.104 cặp.
- Một đến ba vạch là mức chắc. Thử lại trên các ván sau: một, hai, ba vạch được dùng để đáp lại nhiều gấp 1,25, 1,9 và 2,8
  lần mức thường.
- Tướng không nguồn nào nói tới có **dự đoán** suy từ tướng có bộ chiêu giống, khoảng ba phần mười là đúng (đoán bừa là
  8%). Trang ghi rõ đó là dự đoán.
- **Theo bộ chiêu** là một lý do riêng, đọc từ mô tả chiêu: tướng làm được một việc (sát thương chuẩn, giảm hồi máu, soi
  tàng hình, chặn đạn…) gặp tướng sống nhờ đúng việc đó. Những cặp này không có vạch, vì tự chúng chưa đoán được lượt chọn
  về sau.
- **Không hiện tỷ lệ thắng của tướng này khi gặp tướng kia ở giải**: số ván mỗi cặp quá ít, thử lại không thấy tín hiệu
  nào.

### Đồ khắc chế

- Có phần trăm khi các đội lên món ấy nhiều hơn hẳn lúc gặp tướng đó. Còn lại là gợi ý suy từ bộ chiêu và mô tả của trang
  bị, xếp theo mức tuyển thủ hay lên, và trang nói rõ đó là gợi ý.
- Luật của chủ dự án, có bài thử giữ: sát thương chuẩn xuyên cả giáp lẫn lá chắn nên không gợi ý trang bị cho lá chắn, và
  tướng gây phần lớn sát thương chuẩn thì không gợi ý cả giáp; "hồi máu" và "hút máu" là hai việc khác nhau, trang bị giảm
  hồi máu chỉ dành cho hồi máu; món được gợi ý phải hợp với tướng lên nó; trang bị bảo hộ mang dấu bảo hộ thay cho vai
  trò; mỗi trang bị được gọi theo việc nó làm đầu tiên.

### Lưu ở đâu

- Số liệu là **một tệp JSON trong mã của Wiki**, `frontend/apps/aov-wiki/src/features/matchups/matchups.json` (khoảng 50
  KB khi nén), chỉ tải khi mở trang. Kiểu của nó ở `model/matchup-file.ts`. Tệp chỉ có mã tướng, mã trang bị và con số;
  tên, ảnh, vai trò, chỉ số đọc từ danh mục đang công bố, nên tướng đổi tên hay đổi ảnh thì trang đổi theo. Mã không còn
  trong danh mục thì bị bỏ qua.
- Không có API, bảng hay migration mới. Số liệu là kết quả của một mô hình chạy trên máy, không phải thứ biên tập viên gõ.
- Đầu trang ghi số liệu đến ngày nào và đã tính bản cập nhật nào, theo nguồn đang xem. Khi có bản mới hơn số liệu, trang tự
  nói là chưa có bản ấy. "Cách tính" ghi ngày của từng nguồn, và ghi tên nguồn của tuyển thủ. Chỉ dùng dữ kiện của bảng ấy, không
  dùng ảnh.
- Trang của từng tướng chưa cho máy tìm kiếm lập chỉ mục, cho tới khi có cách cập nhật đều đặn.

## Làm mới số liệu

Các script nằm ngoài repo, trong thư mục tệp của dự án (`tuong-quan-tuong/mo-hinh`), vì chúng đọc bản xuất của trang và
ghi chép thử nghiệm chứ không chạy cùng sản phẩm. Thứ tự: `reply2`, `items`, `items2`, `when`, `edges2`, `suggest`,
`build2`, rồi `repo.mjs` ghi ra `matchups.json`. Cần chạy lại sau một giải lớn hoặc một bản cập nhật chỉnh nhiều tướng.
Tướng mới hay tướng làm lại cần thêm một dòng trong `kitcounter.py`, vì đặc điểm chiêu được đọc bằng tay.

`tests/matchups.test.ts` kiểm tra tệp: mã khớp nhau, hai tướng không cùng khắc chế nhau, luật về sát thương chuẩn và hút
máu.

## Phương án khác

- **Bảng trong cơ sở dữ liệu và API**: cập nhật được mà không phải dựng lại trang. Nhưng chưa có việc nào ghi vào đó ngoài
  một script, và mọi con số đổi cùng lúc. Chuyển sang khi trang cấm chọn cần đọc quan hệ này từ nơi khác, hoặc khi việc
  tính chạy tự động.
- **Tính ngay trên trình duyệt** từ các API sẵn có: phải tải hơn hai nghìn ván cho mỗi người đọc.
- **Dùng thẳng bảng của tuyển thủ**: nhanh, nhưng bảng cũ hơn hai bản cập nhật, thiếu tướng và không nói vì sao.
- **Dùng tỷ lệ thắng theo cặp**: dễ hiểu nhất, nhưng với số ván hiện có thì đó là nhiễu.

## Hệ quả

- Số liệu đứng yên cho tới lần chạy lại; trang nói rõ ngày để người đọc biết. Một bản cập nhật mới chưa có trong trang
  ngay.
- Trang cấm chọn của huấn luyện viên đọc cùng tệp và cùng `matchup-model.ts`.
