# ADR-090 — Chữ gốc của game và cách Wiki viết lại

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-26

## Bối cảnh

Chữ trên thẻ của bản đồ chiến trường chép nguyên từ "Bách khoa chiến trường" trong game. Nhiều câu khó đọc, ví dụ "di chuyển
theo đường giữa phe ta đồng thời trực chỉ nhà chính phe địch". Chủ dự án yêu cầu ngày 26/12/2026: giữ lại chữ gốc của game, cho
người đọc thấy chữ đã viết lại, và khi game đổi chữ thì phần viết lại phải đổi theo, không để nội dung lỗi thời.

Ghi đè câu gốc bằng câu mới thì mất chỗ đối chiếu: khi game cập nhật, không ai biết câu nào của Wiki ứng với câu nào của game.

## Quyết định

1. **Chữ trong tài liệu là chữ của game.** Người biên tập chép đúng như trong game, chỉ sửa lỗi gõ của game.
2. **Cách Wiki viết lại nằm trong `translations`, mã `vi-VN`**, cạnh các bản dịch của ADR-086: câu của game → `vi-VN` → câu của
   Wiki. Không thêm bảng, không migration. Bản dịch sang ngôn ngữ khác vẫn đi theo câu của game nên không phải dịch lại.
3. **Người đọc tiếng Việt thấy câu viết lại, không có thì thấy câu của game.** Ngôn ngữ khác: chữ của ngôn ngữ đó, tiếng Anh,
   câu viết lại, câu của game. API công khai chỉ trả câu đã chọn nên Wiki không phải đổi gì.
4. **Câu của game đổi thì câu viết lại hết hiệu lực ngay**, vì nó gắn với đúng câu cũ. Wiki hiện câu mới của game cho tới khi có câu
   viết lại mới.
5. **Bản đồ không xuất bản được khi còn câu đã đổi mà chưa viết lại.** Backend so bản nháp với bản đã xuất bản gần nhất và trả các
   câu đó trong `outdatedWordings`; đường dẫn của chúng cũng nằm trong `missingFields`. Người biên tập có ba cách: viết câu mới, lấy
   lại câu viết lại cũ khi nó vẫn đúng, hoặc dùng luôn chữ trong game (lưu câu viết lại bằng chính câu của game).
6. **Admin đặt hai bản cạnh nhau**: "Trong game" và "Wiki hiện". Ô thứ hai để trống nghĩa là Wiki hiện chữ trong game.

Việc so câu cũ với câu mới tìm theo đúng chỗ của câu trong vật thể mang mã đó, rồi tới loại chữ trong cùng vật thể (`OutdatedWordings`).
Đổi thứ tự các vật thể hay các đoạn không bị tính là đổi chữ.

## Phương án đã cân nhắc

- **Mỗi trường có thêm một trường chữ gốc** (`body`, `gameBody`). Đổi dạng của mọi trường và mọi bản đã lưu, mà câu viết lại vẫn
  đứng yên khi câu gốc đổi: phải tự so mới biết nó lỗi thời.
- **Ghi đè câu gốc, chữ của game để ở tệp riêng ngoài hệ thống.** Không ai mở tệp đó khi sửa trong Admin.
- **Câu viết lại theo vị trí** (`objects[3].sections[0].body`). Chèn một đoạn là các câu phía sau lệch chỗ (cùng lý do với ADR-086).
- **Chỉ cảnh báo, vẫn cho xuất bản.** Cảnh báo dễ bị bỏ qua, và yêu cầu là không để nội dung lỗi thời.

## Đánh đổi

- Hai chỗ có câu của game giống hệt nhau luôn có chung một câu viết lại. Câu viết lại phải đúng cho cả hai chỗ.
- Hệ thống không tự đọc được chữ trong game. Khi game cập nhật, người biên tập phải nhập câu mới vào ô "Trong game"; từ lúc đó các
  bước trên mới chạy.
- Sửa một dấu phẩy trong câu của game cũng đòi quyết định lại; bấm "Lấy lại bản cũ" là xong.
- Cẩm nang Cờ Liên quân và nội dung của chế độ cũng nhận `vi-VN`, nhưng Admin chưa có ô cho chúng và xuất bản chưa so câu cũ.

## Kiểm chứng

- Backend: `ModeTextsTest`, `OutdatedWordingsTest`; `GameModeIntegrationTest` đi hết một vòng: viết lại, xuất bản, game đổi chữ, bị
  chặn, viết lại, xuất bản.
- Admin: `map-wording.test.ts`, `map-editor.test.tsx`.
