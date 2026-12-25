# ADR-048 — Trang Bản dịch: biết phần nào chưa dịch

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-04, sửa 2026-12-22 (gõ bản dịch ngay trong trang), sửa 2026-12-25 (dịch bản người đọc đang thấy)

## Bối cảnh

Chủ dự án hỏi (04/12/2026) cách quản lý các ngôn ngữ khác và biết rõ phần nào chưa dịch, vì bản dịch đang rời rạc và phần
lớn nằm trong code. Lúc đó có hai loại chữ:

- **Nội dung danh mục** (tướng, chiêu, trang phục, trang bị, bảng ngọc, phù hiệu, phụ trợ, thuật ngữ) lưu theo ngôn ngữ
  trong cơ sở dữ liệu. Mỗi trình sửa cho xem ngôn ngữ của một mục, nhưng không chỗ nào cho thấy cả danh mục còn thiếu gì
  ở một ngôn ngữ.
- **Chữ giao diện** của Wiki và Stream viết ngay trong code, tiếng Việt và tiếng Anh đặt cạnh nhau: `text("…", "…")`,
  bảng `[vi, en]`, `{ vi, en }`, `{ label, english }`. Giao diện chỉ có hai ngôn ngữ này. Luật lint cũ chỉ bắt chữ tiếng
  Việt viết thẳng trong JSX; chữ trong chuỗi, hằng số, bảng thì không ai đếm.

## Quyết định

- **Giữ chữ giao diện cạnh nhau trong code**, không chuyển sang tệp dịch kiểu khóa (`t("hero.title")`). Người sửa thấy hai
  ngôn ngữ cùng chỗ; không có khóa nào bị bỏ quên. Ngôn ngữ thứ ba có sổ câu riêng (ADR-084).
- **Một bộ đọc dùng chung** `frontend/packages/ui/lint/ui-text.ts` (TypeScript compiler API) tìm mọi cụm tiếng Việt của một
  tệp và tiếng Anh đặt cạnh nó, hoặc không có. Nó hiểu các kiểu cặp ở trên, phần giữ chỗ (`{count}`), tiếng Anh chọn theo
  số (`count === 1 ? … : …`), tiếng Anh trích một tên tiếng Việt trong `text()` hay `{ vi, en }`. Nó bỏ qua chữ dùng để so
  hay dò (`===`, `includes`, `RegExp`, khóa của bảng, kiểu). Code có chữ tiếng Việt không phải giao diện (tên bài hát,
  từ để dò trong chữ game) ghi `// vi-only: <lý do>` ngay trên.
- **Lint chặn chữ mới thiếu tiếng Anh** ở Wiki, Stream và `packages/ui` (`pnpm lint`): mỗi tệp không được có nhiều cụm thiếu
  hơn số ghi trong `lint/known-untranslated.ts` của gói đó. Danh sách chỉ giảm: số nào cao hơn thực tế cũng làm lint hỏng
  để phải hạ xuống. Admin viết tiếng Việt nên không tính.
- **Nội dung đếm ở backend**: `GET /admin/translation-coverage` (`catalog:read`, chi tiết ở `03-API-DU-AN.md`) trả mỗi mục
  đã xuất bản với từng trường chữ và các ngôn ngữ đã viết. Mỗi module danh mục cài `TranslationCoverageSource` trong
  `platform`, module `query` gộp lại, như `PublicSlugSource`. Chữ ở một ngôn ngữ khác mà giống hệt tiếng Việt và có dấu
  tiếng Việt là **chép**, vẫn tính là thiếu.
- **Trang Admin "Dịch"** (`/translations`, thẻ đầu của trang Ngôn ngữ) liệt kê nội dung còn thiếu của một ngôn ngữ theo
  từng phần danh mục, tiếng Việt bên trái và ô gõ bản dịch bên phải (xem phần sửa đổi).

## Sửa đổi 2026-12-22: gõ bản dịch ngay trong trang

Bản đầu chỉ kể mục còn thiếu rồi dẫn tới trình sửa của từng mục. Dịch một cái tên phải qua năm bước (mở mục, tạo bản nháp,
gõ, lưu, xuất bản), nên việc nhiều mà mỗi việc rất nhỏ. Khi Admin gom từ 26 còn 12 trang, chủ dự án chọn cho gõ ngay tại
chỗ.

- API trả thêm chữ tiếng Việt của từng trường (`source`), nên trang hiện được bản gốc mà không phải tải từng mục.
- Chữ đã gõ giữ ở trang và lưu một lần. Mỗi tướng hay mỗi mục kho đồ thành **một bản riêng chỉ đổi chữ** (nguyên nhân
  `TRANSLATION` của tướng, `TRANSLATION_UPDATE` của kho đồ), tạo từ bản đang xuất bản rồi xuất bản ngay. Lỗi giữa chừng
  thì bỏ bản nháp vừa tạo.
- Mục **đang có bản nháp** thì chữ vào bản nháp đó và không xuất bản: các thay đổi khác trong bản nháp là việc của người
  đang sửa.
- Bỏ phần **chữ giao diện** của trang: sửa nó là sửa code, Admin chỉ xem được, và lint đã chặn chữ mới thiếu tiếng Anh.
  Muốn biết còn thiếu bao nhiêu thì đọc `lint/known-untranslated.ts`.

## Sửa đổi 2026-12-25: dịch bản người đọc đang thấy

Từ ADR-052, một mục có thể đã xuất bản sẵn cho bản cập nhật còn trên máy chủ thử nghiệm. API và trang Dịch vẫn lấy bản xuất
bản **sau cùng**, nên ở 79 trang bị và 33 ngọc trang hiện chữ của bản chưa ra mắt, và bản dịch lưu ở đó cũng nằm trong bản
chưa ai đọc được.

- API chọn bản của bản cập nhật mới nhất mà khu vực đang mở đã tới (`ReachedPatches.current`); mục chỉ có trên máy chủ thử
  nghiệm thì lấy bản đó, để dịch trước được. Bảng trang phục của Admin (`GET /admin/skins`) chọn cùng cách.
- Admin tạo bản dịch từ đúng bản ấy (`standing` trong `version-writes.ts`), kể cả khi lưu từ bảng trang phục.
- Bản của máy chủ thử nghiệm **không** tự nhận bản dịch vừa lưu. Khi bản cập nhật ra mắt, mục đó hiện lại là thiếu ở những
  ngôn ngữ mà bản mới chưa có chữ; chữ hiệu ứng của nó thường cũng đã khác.

## Sửa đổi 2026-12-25: chế độ chơi có mặt trong trang

Chế độ chơi, cẩm nang Cờ Liên quân và bản đồ chiến trường có bản dịch từ ADR-086, nên trang đếm và nhận chữ của chúng ở loại
"Chế độ chơi". Một tài liệu dài được chia theo từng phần (một luật, một quân cờ, một vật thể trên bản đồ), và mọi phần lưu cùng
lúc của một tài liệu nằm trong một revision.

## Không chọn

- Tệp dịch kiểu khóa cho giao diện: phải đổi hàng nghìn chỗ, chữ xa chỗ dùng, mà chỉ có hai ngôn ngữ.
- Đếm trong trình duyệt bằng các API công khai: phải tải mọi mục ở mọi ngôn ngữ, và không thấy bản chép.
- Nháp bản dịch bằng Claude: có thể thêm sau, vì trang đã có sẵn ô để điền.
- Lưu nhiều mục trong một yêu cầu ở backend: mỗi mục có lịch sử, kiểm tra và xuất bản riêng, nên trang gọi lần lượt các API
  sẵn có.

## Hệ quả

- Nội dung chỉ tính khi đã xuất bản; chữ còn nằm trong bản nháp vẫn hiện là thiếu.
- Bảng tách rời tiếng Anh sang chỗ khác (ví dụ một bảng tiếng Anh theo mã) bị đọc là thiếu; chuyển chúng về dạng cạnh nhau
  khi động tới, như `hero-classifications.ts` (04/12/2026).
- Bộ đọc là phỏng đoán theo cú pháp: một cặp lạ có thể bị đếm sai. Sửa bộ đọc kèm test (`packages/ui/tests/ui-text.test.mjs`)
  thay vì nới danh sách.
