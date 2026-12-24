# ADR-078 — Tầm nhìn và thế đứng trên bản đồ 5v5

**Trạng thái:** Đề xuất (chờ chủ dự án chọn chỗ lưu thế đứng)  
**Ngày:** 2026-12-24

## Bối cảnh

Chủ dự án muốn (24/12/2026) bản đồ cho thấy phần sáng, phần tối: trụ và lính nhìn được tới đâu, đặt tượng tướng lên thì
vùng đó sáng ra sao, để ghi lại cách các đội giữ tầm nhìn trong giải.

Game không công bố bán kính tầm nhìn. Bán kính ở đây đo trên ảnh thao trường ngày 23/12/2026: so ảnh sáng với ảnh tối của
cùng một góc máy rồi lấy điểm giữa của mép sáng. Đơn vị là phần trăm cạnh bản đồ.

| Thứ nhìn được | Bán kính | Ghi chú |
|---|---|---|
| Tướng | 12,2 | đo trên một tướng (Nakroth) |
| Lính | 12 | cận chiến và đánh xa; lính siêu cấp cường hóa đo được 11,3 đến 11,5 |
| Trụ | 9,1 | |
| Nhà chính | 32 | một vòng tròn lớn phủ cả nhà |

## Quyết định

- **Luật nhìn là mã thuần ở `packages/ui/src/lib/map-sight.ts`**, không dính tới cách vẽ. Đầu vào là phe đang xem, công trình còn
  đứng, lính của mô phỏng và các tướng đã đặt; đầu ra là một lưới sáng tối 288×288. Hai kiểu xem 3D và bản vẽ phẳng dùng
  chung lưới đó.
- **Vách đá không chắn tầm nhìn**, đúng với ảnh đo: vòng sáng chạy tiếp sau vách.
- **Bụi cỏ giấu người.** Bụi không có ai của phe đang xem đứng trong thì chỉ còn sáng một phần, và tướng địch trong đó không bị
  thấy dù nằm trong bán kính.
- **Lính địch ngoài vùng sáng thì biến mất như trong game; tướng địch thì mờ đi với viền nét đứt**, vì người đọc vẫn cần kéo nó.
- **Mỗi phe đặt tối đa năm tướng, kèm một ghi chú 280 chữ. Tất cả nằm trong địa chỉ trang** (`?sight=`, `?blue=`, `?red=`, `?note=`).
  Chép liên kết là gửi được cả thế đứng; không cần tài khoản, không thêm bảng dữ liệu, không ai phải duyệt nội dung.
- **Đường và khu vực tự ẩn khi đang xem tầm nhìn** rồi hiện lại sau đó, để chỗ sáng chỗ tối dễ đọc.

## Hệ quả

- Con số là đo từ ảnh, sai khoảng 0,3 đơn vị. Game đổi tầm nhìn thì phải đo lại và sửa `REACH`.
- Chưa kiểm tra mọi tướng có nhìn xa như nhau không. Tạm coi là như nhau.
- Mắt tinh linh chưa được tính vì chưa đo được bán kính.
- Thế đứng chỉ sống trong liên kết. Muốn gắn vào một ván đấu của giải thì ván đó lưu chính chuỗi địa chỉ này, nên phần đã làm không
  phải bỏ.

## Phương án đã cân nhắc

- **Lưu thế đứng vào ván đấu ngay từ đầu:** cần bảng mới, quyền sửa và trang nhập trong Admin, trong khi chưa biết cách ghi nào hợp với
  người dùng.
- **Chỉ xem tầm nhìn, không đặt tướng:** không ghi lại được chiến lược giữ tầm nhìn, trái với mục tiêu ban đầu.
- **Cho vách đá chắn tầm nhìn:** không đúng với ảnh đo trong game.
