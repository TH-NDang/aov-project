# ADR-085 — Hình cũ của trang bị

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-25

## Bối cảnh

Game từng vẽ lại hình của một số trang bị vẫn đang bán, như Giáp hộ mệnh và dòng bảo thạch hỗ trợ. Người chơi lâu năm nhận
ra món đồ bằng hình cũ, nhưng Wiki chỉ có một hình cho mỗi trang bị: thay tệp mới là hình cũ mất khỏi trang.

Trang tướng đã có chỗ cho hình cũ trong mục "Lịch sử" (ADR-044), kèm ngày, tiêu đề và lời kể. Với trang bị thì không có
nguồn nào ghi ngày đổi hình, và cũng không có gì để kể ngoài chính tấm hình.

## Quyết định

- Hình cũ là dữ liệu biên tập nằm cạnh trang bị, không thuộc revision nào. Thêm hay bỏ có hiệu lực ngay, không qua bản
  nháp, và để lại dấu trong nhật ký (`ITEM_OLD_ICON_ADDED`, `ITEM_OLD_ICON_REMOVED`).
- Bảng `item.item_old_icon` (V131) chỉ giữ trang bị nào, ảnh nào, ai thêm lúc nào. Không có ngày đổi hình, tiêu đề hay mô
  tả, vì chưa có dữ liệu thật cho chúng. Thứ tự hiện là thứ tự thêm.
- Ảnh phải là ảnh `ITEM_ICON` đã tải lên. Ảnh đang làm hình cũ được tính là đang dùng, nên không bị dọn nhầm khỏi kho ảnh.
- Admin đọc bằng `catalog:read`, thêm và bỏ cần `item:publish`, như đường dẫn công khai (ADR-039), vì cả hai hiện ngay
  cho người đọc. Thêm lại ảnh đã có hoặc bỏ ảnh không có thì không đổi gì.
- Người đọc nhận mọi hình cũ trong một lần gọi `GET /items/old-icons`, vì chỉ vài trang bị có. Trang bị chưa xuất bản và ảnh
  không còn dùng được không có mặt.
- Wiki hiện mục "Hình cũ" trong chi tiết trang bị, sau phần ghép đồ. Mỗi hình có nút nguồn ảnh bên cạnh, nên hình vẽ lại
  bằng AI ghi rõ điều đó.

## Đánh đổi

- Không có ngày nên không xếp được hình cũ vào dòng thay đổi theo phiên bản. Khi tìm được ngày thật thì thêm cột cho nó.
- Phù hiệu, ngọc và phụ trợ chưa có hình cũ. Khi cần thì làm bảng riêng trong schema của từng module.

## Kiểm chứng

`WarehouseCatalogIntegrationTest` thêm, thêm lại, bỏ, thử ảnh sai loại và quyền thiếu, đọc danh sách công khai trước và sau
khi xuất bản, và kiểm tra ảnh được tính là đang dùng. `item-old-icons.test.tsx` của Admin thử bỏ một hình và mục còn trống.
