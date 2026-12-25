# ADR-084 — Wiki bằng tiếng Trung, tiếng Thái và tiếng Indonesia

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-25

## Bối cảnh

Chủ dự án yêu cầu ngày 25/12/2026: làm tiếng Việt và tiếng Anh trước, xong thì hoàn thành tiếp các ngôn ngữ của những khu vực
khác có game: Đài Loan, Thái Lan, Indonesia. ADR-082 đã đưa tên tướng của các nơi đó vào trang, nhưng cố ý chưa mở trang riêng,
vì trang chỉ dịch phần khung thì không giúp được người đọc.

Chữ giao diện của Wiki viết trong code, tiếng Việt cạnh tiếng Anh (ADR-048): khoảng 2.600 câu ở hơn 350 tệp. Nội dung danh mục
đã lưu theo ngôn ngữ trong cơ sở dữ liệu và nhận được ngôn ngữ mới mà không phải sửa bảng.

## Quyết định

1. **Sổ câu cho mỗi ngôn ngữ** (`frontend/apps/aov-wiki/src/locales/<ngôn ngữ>.ts`). Code vẫn viết hai thứ tiếng cạnh nhau;
   sổ ghi chữ của ngôn ngữ thứ ba theo **câu tiếng Anh**: `"Max HP": "最大生命"`. `localeText(locale)(vi, en)` tra sổ, không có
   thì hiện tiếng Anh. Chỗ gọi không phải sửa.
   - Câu có giá trị viết một lần với `{0}`, `{1}` theo thứ tự tiếng Anh, nên bản dịch đổi được trật tự từ.
   - Hai nghĩa của một câu tiếng Anh tách bằng câu tiếng Việt sau `@@`: `"Level@@Cấp"`.
   - Mỗi sổ là một tệp tải riêng, chỉ người đọc ngôn ngữ đó tải.
2. **Lint giữ sổ đủ câu.** `lint/phrase-keys.ts` đọc mọi câu mà trang Wiki có thể hiện. Sổ thiếu một câu, thừa một câu không
   còn ai nói, hay bỏ sót `{0}` thì `pnpm lint` hỏng.
3. **Địa chỉ dùng tiếng Anh dưới tiền tố riêng**: `/zh-tw/hero/wukong`, `/th-th/…`, `/id-id/…`. Slug chỉ có chữ ASCII (ADR-039),
   và tên trong bản game Indonesia, Thái Lan vốn là tên tiếng Anh.
4. **Google chỉ thấy trang đã dịch.** Trang mà nội dung chính chưa có chữ của ngôn ngữ đó thì `noindex` và không có trong
   sitemap hay `hreflang`. Người đọc vẫn mở được, với phần chưa dịch bằng tiếng Anh.
5. **Tên và chữ.**
   - Tên tướng, chiêu, trang bị, phù hiệu tiếng Trung là tên của Garena Đài Loan. Bản Thái Lan và Indonesia của game giữ tên
     tiếng Anh, nên Wiki cũng giữ; chỉ mô tả được dịch.
   - Mô tả là bản dịch của chính Wiki từ chữ tiếng Việt của Wiki, không chép mô tả của Garena.
   - Tiếng Thái gọi game là RoV, tiếng Trung là 傳說對決. Ngày tiếng Thái ghi năm dương lịch, vì mọi mốc bản cập nhật trên Wiki
     và trong game đều vậy; mặc định của trình duyệt là Phật lịch.
6. **Code đọc được mô tả của cả năm ngôn ngữ.** Trang trang bị và phép bổ trợ tách chỉ số, nội tại, hồi chiêu, số lần tích từ
   chữ của mô tả. Dấu hiệu tiếng Trung và tiếng Thái đứng cạnh dấu hiệu tiếng Việt và tiếng Anh trong `item-description.ts`,
   `spell-text.ts`. Tên trong chữ viết liền (tiếng Trung, tiếng Thái) được nhận ra mà không cần khoảng trắng hai bên.
7. **Nội dung đi qua tệp.** Trang Dịch của Admin có "Xuất tệp" và "Nhập tệp": tệp JSON gồm mọi ô còn thiếu của một ngôn ngữ.
   Nhập chỉ điền vào ô trên trang; người dùng xem rồi mới lưu, mỗi mục một revision chỉ đổi chữ như khi gõ tay (ADR-048). Chữ
   gốc đã đổi từ lúc xuất thì ô đó bị bỏ qua và trang nói rõ.

## Phương án đã cân nhắc

- **Chuyển cả giao diện sang khóa (`t("hero.title")`).** Phải sửa hơn 350 tệp và mất chỗ đọc hai ngôn ngữ cạnh nhau mà
  ADR-048 đã chọn.
- **Thêm tham số thứ ba, thứ tư vào `text(vi, en)`.** Mỗi câu thành năm dòng ngay trong giao diện.
- **Dịch bằng máy lúc đọc.** Thuật ngữ game sai và mỗi lần một khác, không ai xem lại được trước khi người đọc thấy.
- **Địa chỉ bằng chữ Trung, chữ Thái.** Khi chép liên kết, địa chỉ thành chuỗi `%E8%82…` dài và không đọc được.

## Đánh đổi

- Thêm hay sửa một câu của Wiki phải ghi luôn ở ba sổ, nếu không lint hỏng.
- Câu tiếng Anh là khóa: sửa tiếng Anh thì phải sửa khóa ở ba sổ.
- Dấu hiệu trong mô tả là quy ước viết: người dịch phải viết `唯一被動－`, `ติดตัวเฉพาะ –`, `冷卻時間：`… thì trang mới tách đúng.
- Bản dịch mới có một người đọc lại là Claude; người bản ngữ chưa đọc.
- Stream chưa có sổ câu; các trang của nó vẫn chỉ có tiếng Việt và tiếng Anh.
- Ảnh vẽ sẵn khi chia sẻ liên kết (`share-cards`, ADR-066, ADR-067) của ba ngôn ngữ là ảnh tiếng Anh (`cardLocale`): phông chữ
  của ảnh không có chữ Trung và chữ Thái. Tiêu đề và mô tả đi kèm vẫn bằng ngôn ngữ của trang.

## Kiểm chứng

- `packages/ui`: `phrasebook.test.mjs`, `wiki-routes.test.mjs`, `item-description.test.mjs`, `spell-text.test.mjs`,
  `time-zone.test.mjs`. Wiki: `seo-meta.test.ts`, `seo-prerender.test.ts`. Admin: `translation-file.test.ts`,
  `translations-page.test.tsx`, `entity-rich-text-core.test.ts`.
- 128 trang bị: mô tả của ba ngôn ngữ cho cùng chỉ số, nội tại, ghi chú như mô tả tiếng Việt.
