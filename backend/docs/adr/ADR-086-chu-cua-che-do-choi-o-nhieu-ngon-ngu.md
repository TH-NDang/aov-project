# ADR-086 — Chữ của chế độ chơi ở nhiều ngôn ngữ

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-25

## Bối cảnh

ADR-084 mở Wiki bằng tiếng Trung, tiếng Thái và tiếng Indonesia. Tướng, chiêu và kho trang bị lưu chữ theo ngôn ngữ nên nhận
được ba ngôn ngữ mới ngay. Chế độ chơi thì không: ADR-023 lưu một thứ chữ, tiếng Việt, và trang tiếng Anh cũng hiện chữ Việt
trong khung tiếng Anh. Chủ dự án yêu cầu làm tiếp phần này ngày 25/12/2026.

Nội dung của một chế độ là tài liệu JSON trong revision: chính chế độ, cẩm nang Cờ Liên quân và bản đồ chiến trường. Tổng cộng
26 chế độ có hơn 1.200 câu khác nhau, và nhiều câu lặp lại trong cùng tài liệu ("Bùa lợi", "ST phép").

## Quyết định

1. **Bản dịch nằm trong chính tài liệu, theo câu tiếng Việt.** Mỗi tài liệu có thêm `translations`: câu tiếng Việt → ngôn ngữ →
   chữ. Không thêm bảng, không migration; bản lưu trước đây đọc như chưa có bản dịch nào.
   - Câu được tìm theo **chữ của nó**, không theo vị trí. Đổi chỗ, thêm hay bớt một mục không làm lệch bản dịch. Câu lặp lại chỉ
     dịch một lần.
   - Sửa chữ tiếng Việt thì bản dịch cũ hết khớp và người đọc thấy tiếng Anh, rồi tiếng Việt. Không bao giờ hiện bản dịch của
     một câu đã đổi nghĩa.
   - Câu không còn trong tài liệu thì bản dịch của nó bị bỏ khi lưu nháp, không phải là lỗi.
   - Từ 26/12/2026 mã `vi-VN` trong cùng chỗ này là cách Wiki viết lại câu chép từ game (ADR-090).
2. **Trường nào là chữ cho người đọc thì đánh dấu `@ReaderText`** ngay ở record. `ModeTexts` đọc dấu đó để thay chữ, để đếm và để
   kiểm tra, nên một trường mới chỉ cần đánh dấu ở một chỗ.
3. **API công khai nhận `?locale=`**, mặc định `vi-VN`. Chữ thay theo thứ tự ngôn ngữ được hỏi, tiếng Anh, tiếng Việt (ADR-052 và
   ADR-084 dùng cùng thứ tự). `contentLocale` là ngôn ngữ của câu giới thiệu: `summary`, không có thì tên. Trang có
   `contentLocale` khác ngôn ngữ của trang thì `noindex` như ADR-084.
4. **Trang Dịch có thêm loại "Chế độ chơi"** (ADR-048). Mỗi mục là một phần của tài liệu, như `rules[2]` hay
   `map/objects[5]`, để ô nhập không dài hàng trăm dòng. Lưu nhiều phần của một tài liệu tạo một revision.
5. **Địa chỉ tiếng Anh của chế độ lấy từ tên tiếng Anh** khi đã có tên đó, theo đúng luật slug của ADR-039. Địa chỉ cũ bằng mã
   vẫn mở được.
6. **Tên lấy của game.** Chế độ, boss, bùa, Phe/Nghề dùng tên trong bản game Đài Loan và Thái Lan (Thái Lan và Indonesia giữ tên
   tiếng Anh). Tên nào hai nơi chưa công bố thì Wiki tự đặt. Mô tả là bản dịch của Wiki từ chữ tiếng Việt của Wiki.

## Phương án đã cân nhắc

- **Bảng bản dịch riêng, một dòng mỗi câu.** Thêm bảng và truy vấn, mà revision không còn là ảnh chụp trọn vẹn: khôi phục một bản
  cũ sẽ mang chữ của bản mới.
- **Mỗi trường là một nhóm chữ theo ngôn ngữ** (`name: {vi, en, …}`). Đổi dạng của mọi trường ở bốn ứng dụng và mọi bản đã lưu.
- **Bản dịch theo vị trí** (`rules[2].title`). Kéo một mục lên đầu là mọi bản dịch phía sau lệch chỗ.

## Đánh đổi

- Hai câu tiếng Việt giống hệt nhau trong một tài liệu luôn có chung bản dịch. Khi cần hai nghĩa thì viết hai câu khác nhau.
- Sửa một dấu phẩy trong câu tiếng Việt cũng làm mất bản dịch của câu đó. Trang Dịch hiện nó là thiếu ngay sau khi xuất bản.
- Trang Dịch điền được chỗ còn thiếu, nhưng chưa có ô để sửa bản dịch đã có. Với cẩm nang và bản đồ thì sửa trong hộp JSON của
  trình sửa; với chính chế độ thì chưa có chỗ.
- Nội dung của một tài liệu lớn hơn khoảng bốn lần khi đủ bốn ngôn ngữ. API công khai chỉ trả một ngôn ngữ nên người đọc không
  tải thêm.
- Chữ trên bản đồ được tách dòng theo dấu câu (`map-prose.ts`): nhãn "Tên: nội dung" ở đầu dòng phải là đúng tên của vật thể trong
  ngôn ngữ đó. Tiếng Thái không có dấu chấm câu nên người dịch tự xuống dòng.

## Kiểm chứng

- Backend: `ModeTextsTest` (thay chữ, thứ tự ngôn ngữ, chia phần, bỏ bản dịch thừa, báo lỗi), `GameModeContentRulesTest`,
  `MapGuideContentRulesTest`, `AutoChessContentRulesTest`; `GameModeIntegrationTest`, `GameModeSlugsIntegrationTest`,
  `TranslationCoverageIntegrationTest` đọc API ở nhiều ngôn ngữ.
- Wiki: `map-prose.test.ts`, `seo-prerender.test.ts`. Admin: `translation-coverage.test.ts`, `typed-translations.test.ts`.
