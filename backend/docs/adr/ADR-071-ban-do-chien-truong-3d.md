# ADR-071 — Bản đồ chiến trường 3D trên Wiki

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-23

## Bối cảnh

Trang bản đồ của Wiki vẽ địa hình phẳng từ các đa giác dò tay, không giống bản đồ thật. Chủ dự án muốn (23/12/2026) bản
đồ là điểm nổi bật của trang: 3D, giống bản đồ trong game tới từng chi tiết, có cả hai cách vẽ (ảnh trong game phủ lên
địa hình và mô hình vẽ rõ nét), và các đối tượng trên bản đồ cũng là 3D. Bấm một nơi trên bản đồ thì thông tin nổi lên
cạnh nó, trang không bị đẩy.

Tệp của game không được vào mã nguồn ([ADR-030](ADR-030-tep-nguon-va-dung-luong-r2.md)). Kho ảnh (`img.athahub.com`)
không gửi header CORS, nên WebGL không đọc được ảnh lấy thẳng từ đó.

## Quyết định

- **Tự viết phần vẽ bằng WebGL2, không thêm thư viện 3D.** Trang chỉ cần một máy quay, một ánh sáng có bóng đổ và một mẻ
  tam giác; mã nằm trong `apps/aov-wiki/src/features/modes/map/relief/` và chỉ tải khi mở trang bản đồ.
- **Mô hình 3D dựng hoàn toàn bằng mã** (`relief/model/`), từ chính dữ liệu bản đồ đã xuất bản: địa hình, đường, vị trí
  đối tượng. Không có mô hình hay ảnh nào của game. Đối tượng có hình riêng theo mã; mã lạ thì theo ký hiệu (`glyph`);
  không có cả hai thì giữ biểu tượng trên bản đồ. Việc dựng chạy trong Web Worker, khoảng một giây.
- **Ảnh phủ là nội dung, không phải mã.** Bản đồ có thêm `relief`: tối đa hai ảnh chụp trong game (mỗi ảnh kèm ma trận
  máy ảnh 12 số) và một lưới độ cao một byte mỗi điểm, nén base64. Admin chọn tệp địa hình rồi tải ảnh; script đo góc máy
  và độ cao chạy ngoài ứng dụng. Ảnh thứ hai chụp từ phía đối diện, tô những mặt ảnh đầu không thấy.
- **Ảnh phủ đi qua API của Wiki:** `GET /game-modes/{code}/map/relief-pictures/{assetId}` trả đúng tệp ảnh cùng nguồn gốc với
  trang. Chỉ ảnh nằm trong bản đồ đã xuất bản mới đọc được, nên đây không phải cổng đọc mọi tệp của Media. Module `media`
  mở hợp đồng `MediaFiles` cho việc này.
- **Người đọc đổi kiểu bằng công tắc** khi bản đồ có cả hai. Trình duyệt không vẽ được WebGL2 thì hiện bản vẽ phẳng, với
  cùng các nút, tên và thẻ.

## Đánh đổi

- Mô hình do mã vẽ nên giống về hình khối, vị trí và màu, không giống từng nét như tài nguyên gốc của game. Kiểu ảnh phủ bù
  phần đó nhưng mờ khi phóng rất gần và chỉ đẹp ở góc nhìn gần góc chụp.
- Vẽ hình một quái mới cần sửa mã. Trước khi có hình, quái đó vẫn hiện bằng biểu tượng.
- Lưới 320×320 làm nội dung bản đồ lớn thêm khoảng 137 KB trước khi nén. Lưới nằm trong nội dung chứ không thành tệp riêng để
  nháp, xuất bản và lịch sử luôn đi cùng nhau.
- Thêm cho Wiki một đường trả ảnh qua ứng dụng; ảnh được trình duyệt giữ một ngày và có ETag theo phiên bản của tệp.

## Kiểm chứng

- `MapGuideContentRulesTest`: giới hạn và lỗi của `relief`; ảnh phủ chưa tải lên thì chưa xuất bản được.
- `GameModeIntegrationTest`: không đọc được ảnh không thuộc bản đồ đã xuất bản.
- `apps/aov-wiki/tests/relief-view.test.ts`, `relief-ground.test.ts`, `map-model.test.ts`: máy quay, địa hình, hình của mọi
  đối tượng.
- `apps/admin-aov/tests/map-editor.test.tsx`, `map-edit-model.test.ts`: chọn tệp địa hình, tải ảnh, lưu nháp.
- Ảnh chụp trang ở 1864px, 1366px, 1024px, 910px, 390px, 320px bằng bộ vẽ phần mềm của Chromium (23/12/2026). Chưa đo tốc độ
  trên điện thoại thật.
