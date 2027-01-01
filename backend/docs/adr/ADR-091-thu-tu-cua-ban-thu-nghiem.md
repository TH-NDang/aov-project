# ADR-091 — Bản thử nghiệm luôn đứng sau các bản đã ra mắt

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-26

## Bối cảnh

Chủ dự án hỏi (26/12/2026) việc ghi bản máy chủ thử nghiệm có làm đổi số của bản chính không, và nếu có thì sửa.

Theo ADR-052, bản thử nghiệm là chính patch sắp tới, chỉ thêm ngày `test_opened_on`. Mọi trang chọn số theo một quy tắc:
lấy bản ghi mới nhất có `ruleset_ordinal` không vượt patch đang áp dụng. Quy tắc này đúng khi thứ tự ghi trùng thứ tự ra
mắt. Dữ liệu ngày 26/12/2026 đang như vậy, vì bản thử nghiệm thuộc mùa S1 2027 còn các bản vá mới thuộc mùa S4 2026 nên
được xếp trước nó: so từng trang bị, ngọc, phù hiệu, phụ trợ và tướng thì không có số thử nghiệm nào lọt sang bản chính.

Thứ tự đó vỡ khi máy chủ thử nghiệm mở một bản **giữa mùa** rồi game ra một bản vá chính thức trong cùng mùa trước nó. Bản
vá được ghi sau nên có ordinal lớn hơn. Lúc bản vá ra mắt:

- mọi số ghi cho bản thử nghiệm thành số đang áp dụng, dù chưa ai chơi bản đó;
- bản thử nghiệm biến khỏi trang Máy chủ thử nghiệm và hiện trong menu phiên bản như một bản đã ra;
- biên tập viên có thể lấy số thử nghiệm làm gốc cho dữ liệu của bản vá, còn bản thử nghiệm thì không đặt được lịch ra mắt
  nữa vì trái thứ tự.

Một test tích hợp dựng lại đúng tình huống này và thất bại trước khi sửa.

## Quyết định

- **Chỗ đứng khi đọc.** Variant có `test_opened_on` mà chưa thị trường đang mở nào có thì đứng sau mọi variant khác của
  ruleset, bất kể `ruleset_ordinal`. `PatchVariant.readingOrdinal` tính chỗ này; `GameplayContexts` trả nó cho mọi module,
  nên danh mục, trang chi tiết, tham chiếu, menu phiên bản và các kiểm tra khi viết dùng chung một thứ tự. Không module
  nào phải biết tới bản thử nghiệm. Các bản thử nghiệm với nhau vẫn theo thứ tự ghi.
- **"Đã ra" là đã có ở một thị trường đang mở.** Lịch của thị trường đóng không tính, vì Wiki không đọc số ở đó.
- **Danh sách bản đã ra** (`catalogPatches`) không bao giờ có bản thử nghiệm chưa ra.
- **Xếp lại khi có lịch phát hành.** Lúc đặt hoặc xác nhận lịch, bản chính thức được chuyển lên trước bản thử nghiệm chưa
  ra trong cùng mùa; bản thử nghiệm tới lượt ra mắt được chuyển xuống ngay sau bản cuối cùng thị trường đã có. Các ca trái
  thứ tự khác vẫn bị từ chối như trước. Không cần di chuyển dữ liệu cũ.
- **Không bỏ ngày thử nghiệm khi nó đang giữ số.** Nếu một bản ghi sau đã ra mắt, bỏ ngày sẽ biến số thử nghiệm thành số
  chính thức ngay lập tức, nên `PUT …/test-server` với `openedOn: null` trả 422 `PATCH_TEST_DAY_IN_USE`. Muốn ẩn khỏi Wiki
  thì đổi sang một ngày chưa tới.

## Các cách đã cân nhắc

- *Luôn giữ `ruleset_ordinal` đúng thứ tự ra mắt, không thêm chỗ đứng khi đọc.* Chỉ đúng khi mọi đường ghi đều nhớ xếp lại,
  và giữa lúc tạo bản vá với lúc nó ra mắt vẫn có thể lấy nhầm số thử nghiệm làm gốc.
- *Tách số thử nghiệm sang bảng riêng.* An toàn nhất nhưng bỏ lợi ích chính của ADR-052: khi ra mắt thì những gì đã ghi
  chính là dữ liệu chính thức. Mọi module kho và tướng phải đọc hai nơi.

## Hệ quả

- Bản thử nghiệm được ghi từ số tại lúc nó mở. Bản vá ra sau đó có đổi cùng một món thì phải xem lại món ấy ở bản thử
  nghiệm trước khi ra mắt; hệ thống không tự gộp hai bên. Từ 2/1/2027 điều này chỉ còn đúng với các mục của kho; tướng
  thì được gộp, xem ADR-101.
- Patch sắp tới **không** có ngày thử nghiệm vẫn theo thứ tự ghi như cũ. Đừng nhập số cho nó khi còn có thể có bản vá chen
  trước; đặt ngày thử nghiệm thì được bảo vệ.

## Kiểm chứng

- Test tích hợp với Postgres: bản vá cùng mùa ra sau bản thử nghiệm giữ nguyên số đang chơi, bản thử nghiệm vẫn đọc được
  khi gọi đích danh và vẫn ở trang thử nghiệm, menu phiên bản không có nó, không lấy số của nó làm gốc cho bản vá được; tới
  ngày ra mắt nó thành bản hiện hành và bản vá giữ số cũ.
- Test tích hợp: bản vá được xếp trước bản thử nghiệm đã hẹn giờ ra mắt; bỏ ngày bị từ chối khi đã có bản ghi sau ra mắt.
- Unit test: thứ tự các bản khi đọc, danh sách trang thử nghiệm, tổng quan Admin.
- Trang Patch của Admin có "So với bản chính" cho bản thử nghiệm: nó đọc danh sách công khai như người xem Wiki và báo mục
  nào của bản chính lấy số thử nghiệm, nên ai cũng kiểm tra lại được sau mỗi lần ghi.
