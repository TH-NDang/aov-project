# ADR-039 — Đường dẫn Wiki theo ngôn ngữ

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-11-28

## Bối cảnh

- Mỗi trang Wiki có đúng một URL: `/hero/<code>`, `/warehouse/<tab>/<code>`, `/terms/<reference_key>`,
  `/modes/<code>`, `/map/<code>`, `/updates/<code>`. Ngôn ngữ chỉ đổi qua `?locale=` hoặc lựa chọn đã lưu ở trình duyệt.
- ADR-022 (mục "Ngôn ngữ và thị trường") chỉ dựng trang tĩnh, canonical và sitemap cho `vi-VN`, bỏ query khỏi canonical
  và không dùng `hreflang`. ADR đó hoãn URL riêng cho từng ngôn ngữ tới khi có nội dung tiếng Anh thật.
- Mã của các mục không dùng tốt cho cả hai ngôn ngữ. Mã tướng là tên quốc tế (`wukong`, ADR-010), nên URL tiếng Việt
  không có tên Việt. Mã kho trang bị, thuật ngữ và chế độ chơi là chữ Việt bỏ dấu (`cap-cuu`, `sat-thuong-vat-ly`,
  `co-lien-quan`), nên URL tiếng Anh mang chữ Việt.
- Tên theo ngôn ngữ đã có, nhưng không lưu slug cạnh tên được:
  - bản dịch của revision đã xuất bản bị trigger khóa;
  - tên có theo từng revision và từng ruleset;
  - mục thuật ngữ bị xóa rồi ghi lại với UUID mới mỗi lần lưu cấu hình tham chiếu.
- PostgreSQL của dự án không có `unaccent`. Bỏ dấu tiếng Việt phải làm trong Java.
- Khảo sát dữ liệu thật (laptop và VPS, chỉ đọc, 28/11/2026):
  - một ruleset (`aov-standard`); 129 tướng đã xuất bản không phải dạng, 2 dạng, không tướng nào chỉ có nháp;
  - 30 trang bị, 3 phù hiệu, 3 phụ trợ có tên `en-US` chép nguyên tên tiếng Việt, có chỗ còn cách viết cũ "hoả";
  - 6 tướng có mã cũ (`hero.hero_code_alias`) trùng tên tiếng Việt bỏ dấu của chính tướng (`ngo-khong` của `wukong`,
    `dieu-thuyen`, `lu-bo`, `trieu-van`, `richter`, `jinna`);
  - tên bỏ dấu không trùng nhau trong module nào.

## Các phương án

| Phương án | Ví dụ | Ưu | Nhược |
|---|---|---|---|
| A. Giữ nguyên | `/hero/wukong?locale=en-US` | Không phải làm gì | Trang tiếng Anh không vào chỉ mục được; link chia sẻ mất ngôn ngữ; không có `hreflang` |
| B. Chỉ thêm tiền tố ngôn ngữ | `/vi/hero/wukong`, `/en/warehouse/spells/cap-cuu` | Ít việc; có canonical theo ngôn ngữ và `hreflang` | Từ mục và slug chỉ một ngôn ngữ: URL tiếng Việt có chữ Anh, URL tiếng Anh có chữ Việt |
| C. Tiền tố + mã quốc tế | `/vi/hero/wukong`, `/en/hero/wukong` | Mỗi mục một slug cho mọi ngôn ngữ | Kho trang bị, thuật ngữ, chế độ chơi phải có mã quốc tế mới, tức là đổi mã vốn bất biến; URL tiếng Việt mất tên Việt |
| D. Tiền tố + từ mục và slug theo ngôn ngữ | `/vi/tuong/ngo-khong`, `/en/hero/wukong` | Mỗi ngôn ngữ đọc tự nhiên; mã giữ nguyên | Nhiều việc nhất: bảng slug, lịch sử slug, xử lý trùng, chuyển hướng |

## Quyết định của chủ dự án (28/11/2026)

Chọn phương án D, gồm cả tướng. Ví dụ: `/vi/tuong/ngo-khong`, `/en/hero/wukong`, `/vi/kho/phu-tro/cap-cuu`,
`/en/armory/spells/heal`.

## Quyết định

### Đường dẫn và từ mục

- Mỗi ngôn ngữ của Wiki có tiền tố riêng: `/vi/` cho `vi-VN`, `/en/` cho `en-US`. Danh sách ngôn ngữ là
  `CatalogLocales.WIKI_LOCALES` (`platform/CatalogLocales.java`). Thêm ngôn ngữ là thêm vào hằng này; lần khởi động
  sau tạo slug cho ngôn ngữ đó.
- Đường dẫn là `/<tiền tố>/<từ mục>/<slug>`. Từ mục:

| Trang | vi | en |
|---|---|---|
| Tướng | `tuong` | `hero` |
| Trang phục | `trang-phuc` | `skins` |
| Kho trang bị | `kho` | `armory` |
| Trang bị | `trang-bi` | `items` |
| Bảng ngọc | `ngoc` | `arcana` |
| Phụ trợ | `phu-tro` | `spells` |
| Phù hiệu | `phu-hieu` | `enchantments` |
| Thuật ngữ | `thuat-ngu` | `glossary` |
| Chế độ chơi | `che-do` | `modes` |
| Bản đồ | `ban-do` | `map` |
| Cập nhật | `cap-nhat` | `updates` |
| Liên hệ | `lien-he` | `contact` |
| Tài khoản | `tai-khoan` | `account` |

- Mục kho trang bị nằm dưới từ mục của kho: `/vi/kho/trang-bi/<slug>`, `/en/armory/items/<slug>`.
- `/auth/callback` giữ nguyên, không có tiền tố: Keycloak trả người dùng về địa chỉ này.
- Dạng tướng (ADR-024) không có slug riêng. Trang dạng là `<slug của tướng chứa dạng>/<form_key>`, ví dụ
  `/vi/tuong/flowborn/mid`, `/en/hero/flowborn/mid`. `form_key` không theo ngôn ngữ.
- Không có slug: patch (mã ngày giữ nguyên ở cả hai ngôn ngữ, `/vi/cap-nhat/2026-10-30`), trang phục (không có trang
  riêng), nhóm trang bị và nhánh phù hiệu (vẫn là `?group=`), video.
- Backend không dựng đường dẫn Wiki. Nó chỉ trả slug. Từ mục nằm ở frontend, trong một bảng dùng chung.

### Slug

- Slug là chữ thường và số, các từ nối bằng một dấu `-` (`^[a-z0-9]+(-[a-z0-9]+)*$`, như `CatalogCodes.PATTERN`), dài
  tối đa 120 ký tự và không giống UUID, vì Wiki cũng nhận UUID trong đường dẫn. Slug không có dấu `.`.
- Quy tắc nằm ở `platform/CatalogSlugs.java`, mã thuần theo ADR-031:
  - `fold(name)`: chữ thường (`Locale.ROOT`), `đ` thành `d`, tách dấu (NFD) rồi bỏ dấu, mỗi đoạn ký tự ngoài `[a-z0-9]`
    thành một `-`, bỏ `-` ở hai đầu, dài quá 120 thì cắt ở ranh giới từ. Còn chữ hoặc số ngoài ASCII (tên Thái, tên
    Trung), kết quả rỗng hoặc giống UUID thì không có slug. "Ngộ Không" → `ngo-khong`, "Điêu Thuyền" → `dieu-thuyen`,
    "Eland'orr" → `eland-orr`, "Liệt hoả hồi huyết" → `liet-hoa-hoi-huyet`.
  - `check(slug)`: trả `INVALID`, `TOO_LONG` hoặc `UUID_SHAPED`. Mỗi module đổi lỗi này thành mã lỗi của mình.
  - `withSuffix`, `firstFree`: thêm `-2`, `-3`, … khi trùng, cắt phần gốc để tổng không quá 120 ký tự.
- Một mục có tối đa một slug hiện tại cho mỗi ngôn ngữ. Ngôn ngữ chưa có slug thì client dùng mã.
- Slug là duy nhất trong một loại và một ngôn ngữ. Hai loại khác nhau có thể có cùng slug, vì từ mục phân biệt chúng.

### Lưu trữ

- Mỗi module giữ slug của mục mình trong schema của mình (V093): `hero.hero_slug`, `item.item_slug`,
  `arcana.arcana_slug`, `spell.spell_slug`, `enchantment.enchantment_slug`, `gamemode.game_mode_slug`,
  `terminology.term_slug`. Slug gắn với danh tính, không gắn với revision. Cột và ràng buộc: 02, mục `hero.hero_slug`.
- Không lưu trong bản dịch của revision: bản dịch đã xuất bản bị trigger khóa; tên có theo từng revision và từng
  ruleset, nên slug sẽ khác theo thị trường và revision; không ràng buộc được tính duy nhất và lịch sử.
- Không dùng một bảng đa hình `(kind, owner_id, locale, slug)` trong module mới: không có khóa ngoại sang schema khác,
  trái nguyên tắc module sở hữu dữ liệu và "không dùng `catalog_entity` đa hình" (02, mục 29).
- Thuật ngữ dùng `reference_key`, không có khóa ngoại, vì mục thuật ngữ được ghi lại với UUID mới mỗi lần lưu. Slug
  của thuật ngữ sống lâu hơn mục: thuật ngữ bị bỏ khỏi cấu hình vẫn giữ slug nhưng ra khỏi `/slugs`.
- Phần dùng chung chỉ là mã thuần và hợp đồng đọc trong `platform`: `CatalogSlugs` (quy tắc), `PublicSlugs` (dạng dữ
  liệu của `/slugs` và của Admin), `PublicSlugSource` (mỗi module triển khai, `query` ghép lại, như
  `CatalogChangeProvider`). Bảng, truy vấn, lỗi và audit thuộc từng module.

### Slug ban đầu

Service tự tạo slug còn thiếu cho mục công khai. Ứng viên theo loại:

| Loại | `vi-VN` | `en-US` |
|---|---|---|
| Tướng (không phải dạng) | Tên `vi-VN` bỏ dấu của hồ sơ đã xuất bản mới nhất có bản dịch `vi-VN` (publication sequence cao nhất, mọi ruleset; tướng đã công khai: chỉ revision người đọc thấy được); không có thì mã | Mã, tức tên quốc tế (ADR-010) |
| Trang bị, bảng ngọc, phụ trợ, phù hiệu | Mã; mã sai quy tắc slug thì tên `vi-VN` bỏ dấu | Tên `en-US` bỏ dấu của revision đã xuất bản mới nhất (phụ trợ: bản dịch có `target_key = ''`; mục đã công khai: chỉ revision người đọc thấy được); không có thì tên `en-US` mà cấu hình tham chiếu đặt cho mục (V088, ví dụ Cấp cứu → "Heal"), đọc qua `terminology.CatalogNameOverlays`; không có thì chưa có slug |
| Thuật ngữ | `reference_key` khi đúng quy tắc slug; không thì tên `vi-VN` bỏ dấu | Tên `en-US` bỏ dấu; không có thì chưa có slug |
| Chế độ chơi | Mã | Tên `en-US` bỏ dấu của revision đã xuất bản mới nhất; không có thì chưa có slug (từ ADR-086, 25/12/2026) |

- Tên `en-US` bỏ dấu giống tên `vi-VN` bỏ dấu là bản chép, không phải bản dịch: không tạo slug `en-US`. Ví dụ trang bị
  `bang-nhan-skadi` chưa có slug `en-US`.
- Trùng: ứng viên đã bị chiếm khi mục khác cùng loại giữ slug đó trong cùng ngôn ngữ (hiện tại hay đã thôi dùng), hoặc
  khi đó là mã của mục khác (tướng: cả mã cũ; thuật ngữ: `reference_key`). Khi đó thử `-2`, `-3`, … Mục luôn lấy được
  mã và mã cũ của chính nó. Mục tạo trước giữ slug không có số; thuật ngữ theo thứ tự biên tập.
- Mục có slug: tướng, mục kho và chế độ chơi có ít nhất một revision `PUBLISHED`; thuật ngữ `kind = 'term'` có
  `in_glossary = true`. Dạng tướng không có slug.
- Mục công khai, có mặt trong `/slugs`: thuật ngữ và chế độ chơi như trên; tướng và mục kho khi người đọc thấy được
  một revision `PUBLISHED` của chúng (ADR-016): revision của patch mà một khu vực đang mở của ruleset đã tới, hoặc
  revision không có patch (mục kho: chỉ baseline). Mục chỉ có revision của patch mà lịch phát hành còn chờ được tạo
  slug ngay khi xuất bản, từ tên nó được xuất bản, nên slug đã sẵn khi lịch phát hành tới hạn; tới lúc đó nó mới có
  mặt trong `/slugs`. Mục đã công khai chỉ lấy tên từ revision người đọc thấy được, nên tên của patch chưa phát hành
  không lọt ra sớm. Mục kho đã bị gỡ (`REMOVED`) vẫn có mặt: nó đã công khai, và slug của nó phải tiếp tục dẫn về.
- Thời điểm tạo:
  - Khi khởi động, sau Flyway: mỗi module nghe `ApplicationReadyEvent` (`*SlugStartupFill`) và gọi
    `ensureMissingForAll()` trong transaction riêng. Ghi một dòng INFO với số slug đã tạo. Lỗi chỉ ghi WARN, không dừng
    service.
  - Trong cùng transaction, ngay sau khi xuất bản: `HeroAuthoring.publish`, `SkinImagePublications.publish`, `publish`
    của `ItemCatalog`, `ArcanaCatalog`, `SpellCatalog`, `EnchantmentCatalog`, `GameModeCatalog.publish`, và
    `ReferenceCatalog.save` cho các thuật ngữ được lưu.
  - Chèn bằng `INSERT ... ON CONFLICT DO NOTHING`: hai lần tạo chạy cùng lúc không làm hỏng transaction; chạy lại không
    đổi gì.
  - Người tạo là tài khoản hệ thống: issuer `urn:wikiaov:system`, subject `public-slugs`.
- V093 không điền sẵn slug, vì cần Java để bỏ dấu. Nó chỉ tăng `platform.catalog_cache_epoch`.
- Đổi tên không đổi slug. Tên `en-US` được xuất bản sau sẽ tạo slug `en-US` ở lần tạo kế tiếp.

### Slug cũ, mã và bản nháp

- Slug đã thôi dùng (`retired_at` có giá trị) được giữ mãi và vẫn dẫn tới mục đó.
- `UNIQUE (locale, slug)` tính cả slug đã thôi dùng, nên một slug không bao giờ được giao cho mục khác. Link cũ không
  bao giờ dẫn tới mục khác.
- Trigger của mỗi bảng chặn DELETE và chặn UPDATE đổi cột nào khác ngoài `retired_at` (và `version`). Đổi slug là cho
  slug hiện tại thôi dùng rồi thêm slug mới, hoặc dùng lại một slug cũ của chính mục.
- `code` vẫn là định danh nội bộ, bất biến, và luôn là bí danh ở mọi ngôn ngữ. Mã cũ của tướng
  (`hero.hero_code_alias`) và UUID cũng vậy.
- Vì thế mã mới không được là slug mà mục khác cùng loại giữ, hiện tại hay đã thôi dùng, ở bất kỳ ngôn ngữ nào. Tạo mục
  bị từ chối bằng lỗi trùng mã sẵn có của module (`HERO_CODE_EXISTS`, `ITEM_CONFLICT`, `ARCANA_CONFLICT`,
  `SPELL_CONFLICT`, `ENCHANTMENT_CONFLICT`, `GAME_MODE_CODE_TAKEN`). Lưu cấu hình tham chiếu thêm thuật ngữ có
  `reference_key` là slug của thuật ngữ khác bị từ chối bằng `REFERENCE_INVALID_SETTINGS` (`context.referenceKey`,
  `context.takenBy`); thuật ngữ được thêm lại giữ slug của chính nó, và khóa cấu hình đã có không bị kiểm tra lại.
- Bản nháp không bao giờ có slug. `/slugs` chỉ có mục công khai, nên tên nháp không lọt ra ngoài. API quản trị
  từ chối đặt slug cho mục chưa xuất bản.

### Danh sách `/slugs` và API quản trị

- `GET /api/wiki/v1/slugs` (module `query`): mọi mục công khai, mỗi mục có `kind`, `id`, `code`, `slugs` (slug hiện tại
  theo ngôn ngữ), `retired` (slug cũ theo ngôn ngữ, cũ trước), `aliases` (mã cũ của tướng). Sắp theo loại rồi mã. Có
  ETag và cache read model theo epoch; khóa cache gồm patch đang hiệu lực ở mọi khu vực mở, nên lịch phát hành tới hạn
  được đọc lại ngay. Client tải một lần để dựng và phân giải đường dẫn.
- Admin đọc và đổi slug qua `GET .../slugs` và `PUT .../slugs/{locale}` dưới `/admin/heroes/{heroId}`,
  `/admin/items/{id}`, `/admin/arcana/{id}`, `/admin/spells/{id}`, `/admin/enchantments/{id}`, `/admin/game-modes/{id}`,
  `/admin/reference-terms/{referenceKey}`.
- Đọc cần `catalog:read`. Đổi cần quyền xuất bản của module: `hero:publish`, `item:publish`, `arcana:publish`,
  `spell:publish`, `enchantment:publish`, `gamemode:publish`. Thuật ngữ cần `hero:write`, như khi lưu cấu hình tham
  chiếu.
- Một lần đổi chạy trong transaction riêng. Lần tạo slug không khóa mục, nên khi lần ghi chạm ràng buộc unique vì một
  dòng vừa commit, service chạy lại một lần: lần đó thấy dòng mới, nên trả `*_SLUG_TAKEN` có `takenBy` hoặc cho slug
  lần tạo vừa giao cho chính mục thôi dùng. Chỉ khi lần chạy lại cũng chạm ràng buộc thì lỗi không có `takenBy`.
- Mỗi lần ghi slug (một lần đổi trong Admin, hoặc một lần tạo có thêm dòng) ghi một audit với aggregate
  `CatalogAggregates.PUBLIC_SLUG`. Loại này nằm trong `CatalogAggregates.CACHED`, nên epoch cache tăng và `/slugs` mới
  ngay.
- Chi tiết hợp đồng: 03, mục "Slug công khai theo ngôn ngữ".

### Kế hoạch ba PR

1. Backend (`wiki-service`): V093, quy tắc slug, tạo slug ban đầu, `/slugs`, API quản trị. Không thêm slug vào các câu
   trả lời công khai khác. Đường dẫn Wiki hiện tại vẫn chạy như cũ.
2. Wiki và Caddy: tiền tố ngôn ngữ, bảng từ mục dùng chung, dựng và phân giải đường dẫn từ `/slugs`, prerender và
   sitemap theo ngôn ngữ, chuyển hướng đường dẫn cũ. Xem mục "Wiki (PR 2)".
3. Admin và Stream: Admin hiện và đổi slug theo ngôn ngữ (thông báo cho mã lỗi mới, chủ của slug bị chiếm qua
   `context.takenBy`); Stream và chữ chạy trong bài dựng link Wiki từ bảng từ mục và slug. Xem mục "Admin và Stream
   (PR 3)".

## Đánh đổi

- Bảy bảng và bảy service gần giống nhau, thay cho một bảng chung. Đổi lại mỗi bảng có khóa ngoại tới danh tính (trừ
  thuật ngữ) và module giữ dữ liệu của mình (ADR-013, ADR-031).
- Slug đã dùng giữ mãi cho một mục. Không lấy lại được cho mục khác, kể cả khi biên tập viên muốn.
- Slug được tạo khi khởi động chứ không trong migration: phải chờ lần khởi động đầu sau V093. Mỗi lần khởi động đọc
  toàn bộ slug của từng module; với vài trăm mục, việc này nhỏ.
- `/slugs` là một câu trả lời lớn cho mọi mục công khai, không có API tra từng slug. Đổi lại Wiki và prerender chỉ gọi
  một lần, và câu trả lời nằm trong cache.
- Tên chỉ có chữ ngoài ASCII không có slug. Thêm ngôn ngữ như `th-TH` sau này cần quyết định riêng (slug ngoài ASCII
  hay dùng mã).

## Hệ quả

- `code` không đổi. Tham chiếu `<ref>`, build, video, community-service vẫn dùng UUID và mã như trước.
- Nhiều mục chưa có slug `en-US`: mục có tên `en-US` chép từ tiếng Việt, thuật ngữ chưa có tên tiếng Anh, mọi chế độ
  chơi. Ở `/en/`, Wiki dùng mã cho các mục đó tới khi có tên tiếng Anh được xuất bản.
- Slug chỉ đổi khi biên tập viên đặt slug khác. Slug cũ vẫn dẫn về mục, nên Wiki phải chuyển hướng nó về slug hiện tại.
- Trang của dạng tướng đổi theo slug của tướng chứa dạng.
- `GET` quản trị đọc được cả dạng và mục chưa xuất bản: mọi dòng `current` là `null`. Chỉ `PUT` từ chối chúng.

## Wiki (PR 2)

Cách dùng trong code nằm ở `frontend/apps/aov-wiki/docs/seo.md`, mục "Địa chỉ theo ngôn ngữ".

- Ứng dụng giữ một đường dẫn trong không có ngôn ngữ cho mỗi trang (`/hero/wukong`), và route khớp đường dẫn này.
  Router của Wiki đổi nó sang địa chỉ của ngôn ngữ trang khi tạo liên kết, và đổi ngược lại khi đọc địa chỉ.
- Canonical theo ngôn ngữ: mỗi bản trỏ về địa chỉ của chính nó với slug hiện tại. Trong ứng dụng, địa chỉ có mã, UUID,
  slug cũ, mã cũ hoặc slug và từ mục của ngôn ngữ khác được thay bằng địa chỉ canonical.
- `hreflang` chỉ liệt kê bản được đánh chỉ mục, ở cả hai chiều, với `x-default` là bản tiếng Việt. Trang tĩnh và
  sitemap (`xhtml:link`) ghi các thẻ này; ứng dụng giữ chúng trên trang đầu tiên.
- `noindex`, và không vào sitemap, cho trang mà nội dung rơi về ngôn ngữ khác, hoặc mục chưa có slug ở ngôn ngữ đó.
- Đường dẫn cũ không tiền tố, kể cả `?locale=`, UUID và mã cũ của dạng tướng: không dùng 302 của Caddy, vì Caddy không
  biết slug và ngôn ngữ người đọc đã chọn. Prerender ghi một trang chuyển tiếp ở mỗi địa chỉ cũ. Script
  `public/address-redirect.js` chọn ngôn ngữ theo `?locale=`, rồi ngôn ngữ đã lưu, rồi tiếng Việt, và giữ query còn lại
  cùng hash. Không có JavaScript thì `<noscript>` chuyển sang bản tiếng Việt. Canonical của trang chuyển tiếp là bản
  tiếng Việt. Vẫn một bước. Địa chỉ cũ chưa có trang tĩnh (mục mới trước lần prerender kế tiếp) do ứng dụng chuyển theo
  cùng thứ tự. Slug cũ có trang chuyển tiếp về slug hiện tại của cùng ngôn ngữ.
- `/` (chọn ngày 28/11/2026): đi theo ngôn ngữ người đọc đã chọn trước đó, nếu chưa chọn thì tới `/vi/`. Không đoán
  theo ngôn ngữ của trình duyệt. Từ 2/1/2027, liên kết mở từ ngoài vào và `/` khi chưa có lựa chọn nào đi theo khu vực của
  người đọc ([ADR-106](ADR-106-lien-ket-mo-theo-khu-vuc-nguoi-nhan.md)).
- `/auth/*` không có tiền tố.

## Admin và Stream (PR 3)

- Admin có ô "Đường dẫn trên Wiki" (`features/public-slugs`) ở trang tướng (tab lịch sử xuất bản), từng mục kho, chế
  độ chơi và thuật ngữ đã lưu. Mỗi ngôn ngữ một dòng: địa chỉ hiện tại mở được, ô đổi slug và các slug cũ. Đổi là có
  hiệu lực ngay, không qua bản nháp; bấm một slug cũ để dùng lại. Ô chỉ cho sửa khi tài khoản có quyền xuất bản của
  loại mục đó (thuật ngữ: `hero:write`). Lỗi của backend hiện ngay dưới ô theo mã lỗi, không theo câu chữ.
- Liên kết từ Stream và Admin tới Wiki dùng `wikiPageUrl` và `wikiEntryPath` của `packages/ui/src/lib/wiki-routes.ts`:
  tiền tố và từ mục theo ngôn ngữ người đọc, slug lấy từ `/slugs` (Stream giữ câu trả lời trong trình duyệt,
  `stream-wiki-slugs@1`). Chưa có bảng slug thì liên kết dùng mã, và Wiki chuyển người đọc tới địa chỉ canonical.
- Văn bản trên Stream dán địa chỉ Wiki ở bất kỳ dạng nào (hai ngôn ngữ, slug cũ, mã, địa chỉ không tiền tố) vẫn nhận
  ra mục đó.

## Kiểm chứng

- Unit test, không cần Docker: `CatalogSlugsTest` (bỏ dấu các tên ví dụ, tên Thái và Trung không có slug, cắt độ dài,
  hậu tố), `PublicSlugsTest`, `ItemSlugsTest` (cả mục chỉ có patch chưa phát hành và lần chạy lại sau khi chạm ràng
  buộc unique), `TermSlugsTest`, `SlugIndexQueriesTest`, `ReachedPatchesTest`, `SlugStartupFillsTest` (mọi listener
  khởi động), `SkinImagePublicationsTest`.
- Integration test với Testcontainers PostgreSQL, cần Docker và chạy trong CI: `HeroSlugsIntegrationTest`,
  `WarehouseSlugsIntegrationTest`, `GameModeSlugsIntegrationTest`, `TermSlugsIntegrationTest`,
  `SlugIndexIntegrationTest`. Chúng kiểm tra: tạo slug khi xuất bản và khi khởi động, chạy lại không đổi gì; nháp và
  dạng không có slug; tên `en-US` chép từ tiếng Việt không cho slug; tên của cấu hình tham chiếu cho slug `en-US`; hậu
  tố khi trùng; tướng lấy được mã cũ của chính nó; trigger chặn xóa và sửa slug; đổi, dùng lại, slug bị chiếm, slug sai
  quy tắc; `/slugs` có ETag và thấy slug mới ngay sau khi đổi; mục chỉ có patch chưa phát hành có slug nhưng chỉ vào
  `/slugs` khi lịch phát hành tới hạn; mã hay khóa thuật ngữ mới trùng slug của mục khác bị từ chối; mọi loại mục kho
  được xuất bản và đổi slug.

## Cập nhật đặc tả

- 02: `hero.hero_slug` (mục 4) và bảng slug ở các phần Kho trang bị, Thuật ngữ, Chế độ chơi.
- 03: mục "Slug công khai theo ngôn ngữ".
- ADR-022 (mục "Ngôn ngữ và thị trường") và ADR-024 (đường dẫn Wiki của dạng) có ghi chú trỏ về ADR này.
