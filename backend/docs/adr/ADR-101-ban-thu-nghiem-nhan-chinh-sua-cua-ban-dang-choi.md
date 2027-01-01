# ADR-101 — Bản ghi tướng của bản thử nghiệm nhận chỉnh sửa của bản đang chơi

**Trạng thái:** Chấp nhận  
**Ngày:** 2027-01-02

## Bối cảnh

Chủ dự án hỏi (1/1/2027) thông tin bản cập nhật mới có tự vào phần chính của Wiki không. Với trang bị, ngọc và trang ghi
chú thì có: số ghi cho bản thử nghiệm thành số chính khi bản đó ra mắt (ADR-052, ADR-091). Với mô tả chiêu của tướng thì
chưa: muốn mô tả đổi theo, tướng phải có một revision đăng sẵn ở patch thử nghiệm (ADR-016, bổ sung 2/12/2026).

Đăng sẵn như vậy gặp hai vấn đề:

- **Mất chỉnh sửa.** Revision của bản thử nghiệm là bản chép cả tướng tại lúc nó được tạo. Trong mấy tuần thử nghiệm, biên
  tập viên vẫn thêm trang phục, bản dịch, đặc điểm cho bản đang chơi, và game vẫn có thể ra bản vá. Tới ngày ra mắt, bản
  chép cũ thành bản chính và mọi thứ thêm sau đó biến mất. ADR-091 đã ghi hạn chế này và giao cho người biên tập xem lại.
- **Mô tả tiếng Trung, Thái và Indonesia giữ số cũ.** Bộ viết số vào mô tả chỉ đọc ngoặc nửa chiều rộng và tên chỉ số
  tiếng Việt, tiếng Anh. Bản tiếng Trung viết `（+100%物理攻擊）`, bản tiếng Thái viết `พลังโจมตี`, bản Indonesia viết
  `Attack Damage tambahan`, nên dòng có tỉ lệ chỉ đổi ở tiếng Việt và tiếng Anh mà vẫn báo `APPLIED`. Trang đọc ở patch cũ
  (suy ngược) cũng sai như vậy ở ba ngôn ngữ này.

## Quyết định

- Khi một revision của **bản đang chơi** được xuất bản (`HeroAuthoring.publish`, `SkinImagePublications.publish`), hệ thống
  đưa phần vừa đổi vào revision mới nhất của từng bản thử nghiệm chưa ra mắt mà tướng có, bằng một revision mới đăng ngay
  trong cùng transaction.
- **Gộp ba bên.** So revision gốc (nguồn của bản vừa đăng), revision của bản thử nghiệm và bản vừa đăng. Chỗ nào bản thử
  nghiệm còn giống gốc thì lấy giá trị mới; chỗ nào nó đã có giá trị riêng thì giữ giá trị đó. Phần được so nhỏ bằng
  phần người ta sửa: từng số của một chỉ số, từng ngôn ngữ của một chiêu, từng trang phục, từng ảnh theo vai trò. Section
  hai bên còn dùng chung thì chỉ gắn lại, không tạo thêm bản ghi.
- Phần thêm hoặc bỏ ở bản đang chơi cũng được thêm hoặc bỏ ở bản thử nghiệm, trừ khi bản thử nghiệm đã tự sửa phần đó.
- Áp dụng cho cả bản vá chính thức ra giữa kỳ thử nghiệm: số mà bản thử nghiệm không đụng tới thì theo bản vá.
- Bước "Tạo nháp theo bản mới" của mô tả chiêu (ADR-016) không coi revision của bản thử nghiệm chưa ra mắt là bản thay thế
  bản đang chơi. Bản vá ra giữa kỳ thử nghiệm vì vậy vẫn được viết số vào bản đang chơi rồi chuyển sang bản thử nghiệm; từ
  bản thử nghiệm mà tướng đã có revision trở đi thì revision đó lo.
- Revision của một patch cũ hơn bản đang chơi **không** được chuyển tiếp, vì chính bản đang chơi cũng không có chỉnh sửa
  đó.
- Revision mới giữ `cause` của bản vừa đăng, có audit `HERO_TEST_BUILD_UPDATED` ghi hai revision và các section đã đổi.
- Bộ viết số đọc ngoặc toàn chiều rộng và tên sáu chỉ số ở cả năm ngôn ngữ của Wiki, lấy đúng cách mô tả đang viết.

## Các cách đã cân nhắc

- *Chỉ đăng mô tả mới vào đúng ngày ra mắt.* Không mất chỉnh sửa nhưng phải có người làm ngay lúc đó cho hơn 20 tướng, trái
  với điều chủ dự án cần là tự cập nhật.
- *Ghép lúc đọc, không lưu.* Mỗi trang đọc phải dựng lại cả chuỗi revision, và mọi chỗ khác đang đọc thẳng revision (tìm
  kiếm, danh sách, tham chiếu) phải làm theo.
- *Bản thử nghiệm chỉ lưu phần khác.* Gọn nhất về dữ liệu nhưng đổi mô hình "revision là bản chép đủ" mà mọi module dựa vào.

## Hệ quả

- Đăng sẵn mô tả chiêu cho bản thử nghiệm là an toàn; ngày ra mắt không phải làm gì thêm với tướng.
- Nếu cả hai bên cùng sửa một mô tả trong cùng một ngôn ngữ thì bản thử nghiệm giữ mô tả của nó. Sửa chính tả ở một câu mà
  bản thử nghiệm đã viết lại thì phải sửa cả hai.
- Trang bị, ngọc, phù hiệu và phụ trợ chưa có bước này: mục đã có số thử nghiệm thì vẫn phải sửa ở cả hai bản, như ADR-091.
- Không có migration.

## Kiểm chứng

- Unit test của phép gộp: mô tả theo ngôn ngữ, chỉ số, trang phục mới ở cả hai bên, phần bị bỏ, ảnh và hồ sơ.
- Test tích hợp với Postgres: sửa tên chiêu ở bản đang chơi thì bản thử nghiệm có tên mới và giữ máu riêng của nó; bản vá
  đổi đúng số đó không đè lên; bản ghi của patch cũ không được chuyển tiếp; tới ngày ra mắt bản đã gộp thành bản chính.
- Unit test của bộ viết số với mô tả tiếng Trung, Thái và Indonesia.
