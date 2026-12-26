# ADR-082 — Tên tướng ở nhiều ngôn ngữ, để tìm được trên Google và trong Wiki

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-25

## Bối cảnh

Một tướng mang nhiều tên: tên ở bản game khác (Ngộ Không là Wukong ở bản quốc tế, 悟空 ở Đài Loan; Arthur là Mortos ở Thái
Lan), tên cũ (Kaine từng là Batman) và tên gọi tắt. Người chơi gõ bất kỳ tên nào trong số đó, còn trang tướng chỉ nói tên của
ngôn ngữ đang xem. Chủ dự án yêu cầu ngày 25/12/2026: giữ tên ở nhiều ngôn ngữ và viết mô tả phù hợp để sau này tìm trên Google
ra trang; làm tiếng Việt và tiếng Anh trước, rồi tới các ngôn ngữ khác.

Bộ thuật ngữ dùng chung (ADR-011) đã giữ được tên và tên gọi khác của tướng theo ngôn ngữ, nhưng chỉ sửa được từng tướng một, và
Wiki chỉ đọc phần của ngôn ngữ đang xem.

## Quyết định

1. **Tên nằm ở nơi đã có.** Tên `vi-VN` và `en-US` là của hồ sơ tướng. Tên ở Đài Loan, Thái Lan, Indonesia và mọi tên gọi khác
   nằm trong bộ thuật ngữ dùng chung, không thêm bảng mới. Tên trong bộ thuật ngữ không thay tên của hồ sơ.
2. **`GET /hero-names`** trả tên của mọi tướng trong một lần, vì trang tướng, ô tìm kiếm và bước dựng trang tĩnh đều cần.
3. **Mỗi tên chỉ nói một lần.** Wiki bỏ tên trùng với tên đang hiện, kể cả khi chỉ khác dấu hay chữ hoa (D'Arcy, D’Arcy). Phần
   lớn tướng giữ một tên ở mọi nơi nên không có dòng nào thừa.
4. **Trang tướng** hiện một dòng dưới danh hiệu: "Còn gọi là …", rồi cờ và tên ở từng khu vực. Người đọc thấy đúng những tên mà
   máy tìm kiếm đọc.
5. **Trên Google:** tên gọi khác đầu tiên của ngôn ngữ đang xem đứng trong ngoặc sau tên ở tiêu đề và mô tả, "Kaine (Batman)".
   Mọi tên còn lại nằm trong dữ liệu có cấu trúc (`about.alternateName`) và trong chữ của trang tĩnh, mỗi tên ghi đúng ngôn ngữ
   (`lang`). Tên khu vực khác không vào tiêu đề: tiêu đề nhiều hệ chữ khó đọc và bị cắt.
6. **Ô tìm kiếm của Wiki** tìm được tướng bằng mọi tên.
7. **Admin có trang "Tên tướng"** (`/hero-names`, thẻ của trang Ngôn ngữ): mỗi tướng một dòng, mỗi tên một ô, lưu mọi ô đã sửa
   một lần trên bản mới nhất của bộ thuật ngữ.

## Phương án đã cân nhắc

- **Thêm `zh-TW`, `th-TH`, `id-ID` vào hồ sơ tướng.** Hồ sơ là bản dịch cả tướng; chỉ có tên thì mục dịch sẽ báo sai là đã dịch,
  và mỗi tên phải qua một bản nháp.
- **Mở ngay trang tiếng Trung, tiếng Thái, tiếng Indonesia chỉ với tên đã dịch.** Google khuyên không làm trang chỉ dịch phần
  khung mà nội dung chính vẫn là tiếng khác. Các trang đó mở khi chiêu thức và trang bị đã dịch.
- **Thẻ `meta keywords`.** Google không đọc.

## Đánh đổi

- Lưu ở "Tên tướng" và ở "Thuật ngữ" ghi cùng một bộ thiết lập, nên hai người sửa cùng lúc thì người sau phải tải lại.
- Trang tướng đợi danh sách tên trước khi đặt tiêu đề; đọc lỗi thì tiêu đề không có tên khác.

## Kiểm chứng

- `HeroNamesTest`, `DomainCoreIntegrationTest` (`heroNamesJoinTheProfileWithTheStoredNamesOfOtherMarkets`); Wiki
  `hero-names.test.ts`, `seo-meta.test.ts`, `seo-prerender.test.ts`; Admin `hero-names-page.test.tsx`.
