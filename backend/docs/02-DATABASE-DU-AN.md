# WikiAOV Backend — Database dự án

**Database:** PostgreSQL  
**Migration:** Flyway  
**Phạm vi:** logical + implementation-oriented schema cho backend hiện hành.  
**Tài liệu liên quan:** `01-BAN-DAC-TA-DU-AN.md`, `03-API-DU-AN.md`


### Migrations domain core đã triển khai

| Migration | Nội dung |
|---|---|
| V005 | ruleset, assignment, patch/translation/variant/release |
| V006 | Hero identity/external identity/composition revision |
| V007 | sáu section, translations, stat values, skill/skin identities và snapshots, effects, media bindings, source refs |
| V008 | Hero change set/summary và các typed STAT/SKILL/ROLE/VISUAL/MECHANIC/OTHER change tables |

V005 sử dụng extension PostgreSQL `btree_gist` để exclusion constraint chặn assignment overlap.
Tài khoản migration cần được phép tạo extension này hoặc DBA provision trước. Không cần extension
cho runtime request. Release có partial unique theo region/effective time; application kiểm tra thứ tự
ordinal không mâu thuẫn timeline trong transaction khóa region.

Section root/composition dùng FK ghép `(section_revision_id, hero_id)` để không compose nhầm Hero.
Published root, section và các row con được bảo vệ bằng trigger; source chỉ được ghi cho DRAFT section.
Change history append-only, không có normal API update/delete; ngoại lệ duy nhất là sửa tại chỗ một change set
tướng đã ghi (V078). Một draft cho mỗi hero/ruleset bằng
partial unique index. Application khóa Hero identity trước mutation/publish và kiểm tra expected version.

`hero.hero_overview_rating_revision` có thêm version/actor như các section khác. `hero.rating_scale`
seed `GAME_OVERVIEW_10` (0–10) là dictionary nội bộ, không phải seed chỉ số của tướng.
Media refs vẫn là logical ID, không có FK sang media; patch refs được xác minh qua `GameplayContexts`.
Persistence của domain core dùng `JdbcClient`, không tạo JPA relationship xuyên module.

Draft section bị thay bằng snapshot mới có thể thành row không còn composition tham chiếu; chưa purge.
External identity hiện chỉ có schema, chưa có admin API quản lý mapping provider.

---

## 1. Nguyên tắc database

1. Database `wiki` riêng cho `wiki-service`, nhiều PostgreSQL schema theo domain ownership. Có thể chung PostgreSQL instance với service khác (Keycloak, `community-service`) nhưng không chung database và không chung user DB.
2. Entity/repository chỉ thuộc module sở hữu schema đó.
3. Cross-module ID ưu tiên **logical reference**; không tạo cross-schema FK nếu làm module bị coupling sai ownership.
4. Trong cùng module/schema, dùng FK, unique constraint và check constraint mạnh.
5. Published revisions immutable.
6. Draft có optimistic version và concurrency control.
7. Flyway là cơ chế duy nhất thay đổi schema ở môi trường dùng chung.
8. Hibernate không tự `update` schema ở production.
9. UUID là technical ID; `code` là stable readable identifier.
10. `TIMESTAMPTZ` cho thời gian; lưu UTC.
11. Chữ lưu ở dạng Unicode NFC (dấu dựng sẵn). Mọi chuỗi trong JSON gửi tới `wiki-service`, kể cả trong danh sách và
    giá trị nhập tự do, được chuẩn hóa NFC trước khi lưu; khóa của object giữ nguyên. Chữ dạng tổ hợp (chữ cái kèm dấu
    rời) nhìn giống hệt nhưng tìm kiếm và so khớp không ra. Lệnh chỉ đọc `scripts/dev/find-non-nfc-text.ps1` liệt kê
    các cột còn chữ chưa ở dạng NFC.

---

## 2. PostgreSQL schemas

```text
hero          Hero identity/revisions/skills/skins/change sets
media         Media asset/version/rendition/upload state
patch         Region/Locale/Ruleset/GamePatch/Variant/Release/index
item          Item catalog/revisions/change sets
arcana        Arcana catalog/revisions/change sets
spell         Spell/phụ trợ catalog/revisions/change sets
enchantment   Enchantment/phù hiệu catalog/revisions/change sets
gamemode      Game mode/system catalog revisions
access        Audit support
user_profile  Hồ sơ dùng chung, module user (ADR-008)
build         Build đề cử theo tướng, trang ngọc và bộ phù hiệu dùng chung (ADR-026)
```

`query` module không cần schema riêng nếu read model được dựng động. Nếu sau này materialize projection, có thể tạo schema `projection`; dữ liệu ở đó rebuild được và không phải source of truth.

---

## 3. Shared value concepts

Không tạo `common_entity` table/library. Tuy nhiên các schema dùng chung convention:

### ID

```text
UUID
```

### Stable code

```text
VARCHAR(64/128)
```

quy tắc slug lowercase ASCII, unique theo domain.

### Actor

Các record audit/created-by có:

```text
created_by_issuer
created_by_subject
```

Hồ sơ hiển thị liên kết qua `user_profile.profile`; audit vẫn lưu issuer + subject gốc.

### Revision lifecycle

Thông thường:

```text
DRAFT
PUBLISHED
DISCARDED
```

Published revision không chỉnh content nữa.

---

# PHẦN A — HERO SCHEMA

## 4. `hero.hero`

Stable identity của tướng.

| Column | Type | Rule |
|---|---|---|
| id | UUID | PK |
| code | VARCHAR(64) | NOT NULL UNIQUE, immutable sau public |
| created_at | TIMESTAMPTZ | NOT NULL |
| created_by_issuer | TEXT | NOT NULL |
| created_by_subject | TEXT | NOT NULL |

Không lưu name/stats/ảnh trực tiếp tại đây.

### `hero.hero_form` — dạng của tướng (ADR-024)

Một tướng có thể chứa các dạng có thứ tự (Flowborn: xạ thủ, pháp sư). Mỗi dạng là một `hero.hero` đầy đủ với revision,
kỹ năng, chỉ số, change set riêng; bảng này chỉ ghi dạng thuộc tướng nào, khóa và vị trí.

| Column | Type | Rule |
|---|---|---|
| hero_id | UUID | PK, FK `hero.hero` — tướng nội bộ của dạng |
| parent_hero_id | UUID | NOT NULL, FK `hero.hero` — tướng chứa dạng |
| form_key | VARCHAR(32) | slug; UNIQUE(`parent_hero_id`, `form_key`) |
| display_order | INTEGER | 1–99; UNIQUE(`parent_hero_id`, `display_order`); 1 là dạng mặc định |
| created_at, created_by_issuer, created_by_subject | | như các bảng khác |

`CHECK(hero_id <> parent_hero_id)`. Trigger `trg_hero_form_guard` (`hero.guard_hero_form`) chặn dạng lồng nhau và yêu
cầu `code` của dạng bằng `<code tướng>-<form_key>`. Bảng không theo revision: đổi danh sách có hiệu lực ngay qua API quản
trị. Tướng chứa dạng giữ phần chung (bản dịch tên/danh hiệu/tiểu sử, trang phục chung, ảnh HEAD/PORTRAIT/SPLASH), các section
vai trò/vị trí, đánh giá, chỉ số, kỹ năng để rỗng; module `hero` kiểm tra khi lưu và xuất bản.

V060 tạo bảng. V061 tạo tướng `flowborn` (UUID `1bca4c6c-88a3-476c-a3aa-4bb206837745`) với revision baseline đã xuất bản
ở mọi ruleset mà `flowborn-ad` đã xuất bản (patch hiệu lực sớm nhất của `flowborn-ad`, tên/danh hiệu/tiểu sử và ảnh của
bản xuất bản mới nhất), gắn `flowborn-ad` (`ad`, 1) và `flowborn-mid` (`mid`, 2), ghi external identity và tăng
`platform.catalog_cache_epoch`. Revision, nháp, change set và ảnh của hai dạng giữ nguyên. Database không có
`flowborn-ad` hoặc đã có mã `flowborn` thì không đổi.

V111 (ADR-024, người dùng 11/12/2026) đổi khóa dạng sang vai trò: `flowborn-ad` → `flowborn-marksman` (`marksman`),
`flowborn-mid` → `flowborn-mage` (`mage`); mã cũ ghi vào `hero.hero_code_alias`, tăng `platform.catalog_cache_epoch`.
Database không có dạng `ad`/`mid` của `flowborn` thì không đổi.

V112 (người dùng 11/12/2026) xóa change set ra mắt trùng `660fa009` của tướng chứa dạng `flowborn` ở patch 2026-03-27
(bản ra mắt của dạng Xạ thủ `88ce1425` giữ nguyên), qua cơ chế viết lại của V078 nên các bảng lịch sử vẫn chỉ-thêm.
Database không có change set đó thì không đổi.

### `hero.hero_slug` — slug công khai theo ngôn ngữ (V093, ADR-039)

Mỗi tướng đã xuất bản, trừ dạng, có tối đa một slug hiện tại cho mỗi ngôn ngữ Wiki và giữ mọi slug cũ. Sáu bảng slug
khác của V093 (kho trang bị, thuật ngữ, chế độ chơi; xem các phần đó) có cùng cột, ràng buộc và trigger.

| Column | Type | Rule |
|---|---|---|
| id | UUID | PK |
| owner_id | UUID | NOT NULL, FK `hero.hero` |
| locale | VARCHAR(16) | NOT NULL, CHECK `^[a-z]{2,3}(-[A-Z]{2})?$`; hiện chỉ `vi-VN`, `en-US` (`CatalogLocales.WIKI_LOCALES`) |
| slug | VARCHAR(120) | NOT NULL, CHECK `^[a-z0-9]+(-[a-z0-9]+)*$` |
| retired_at | TIMESTAMPTZ | NULL là slug hiện tại; có giá trị là slug đã thôi dùng |
| created_at, created_by_issuer, created_by_subject | | như các bảng khác; slug do service tự tạo ghi `urn:wikiaov:system` / `public-slugs` |
| version | BIGINT | NOT NULL DEFAULT 0, `@Version` của JPA |

- `UNIQUE (locale, slug)` trên mọi dòng, kể cả slug đã thôi dùng: một slug trong một ngôn ngữ thuộc một tướng mãi mãi.
- `uq_hero_slug_current`: unique `(owner_id, locale) WHERE retired_at IS NULL`, tối đa một slug hiện tại.
  `ix_hero_slug_owner` trên `owner_id`.
- Trigger `trg_hero_slug_guard` (`hero.guard_hero_slug()`, BEFORE UPDATE OR DELETE, FOR EACH ROW): chặn DELETE; chặn
  UPDATE đổi cột nào khác ngoài `retired_at` và `version`. Đặt `retired_at` (thôi dùng) và xóa nó (dùng lại slug cũ
  của chính tướng) đều được.
- Dạng (`hero.hero_form`) không có dòng: trang dạng dùng slug của tướng chứa dạng và `form_key`. Application kiểm tra
  việc này, database không ràng buộc.
- Slug không trùng mã hay mã cũ (`hero.hero_code_alias`) của tướng khác, và mã của tướng mới không trùng slug đã lưu
  của tướng khác; application kiểm tra, vì đó là bảng khác.
- V093 không điền dữ liệu, vì bỏ dấu tiếng Việt cần Java (database không có `unaccent`), và tăng
  `platform.catalog_cache_epoch`. Service tạo slug còn thiếu khi khởi động và sau mỗi lần xuất bản; quy tắc ở ADR-039.

### External identity

`hero.hero_external_identity`

| Column | Type |
|---|---|
| hero_id | UUID |
| provider | VARCHAR(64) |
| namespace | VARCHAR(64) |
| external_value | VARCHAR(255) |

PK/unique phù hợp:

```text
UNIQUE(provider, namespace, external_value)
UNIQUE(hero_id, provider, namespace)
```

Dữ liệu hiện có (V061): `garena-vn`/`hoc-vien-tuong-skin` là slug trang Học viện tướng của Garena (`flowborn` →
`flowborn-ad`, `flowborn-2` → `flowborn-mid`); `liquipedia`/`honorofkings` là trang Liquipedia của từng dạng.

---

## 5. `hero.hero_revision`

Composition revision của hero.

| Column | Type | Ý nghĩa |
|---|---|---|
| id | UUID | PK |
| hero_id | UUID | FK hero.hero |
| ruleset_id | UUID | logical ref patch.gameplay_ruleset |
| revision_no | BIGINT | tăng trong `(hero_id,ruleset_id)` |
| state | VARCHAR(16) | DRAFT/PUBLISHED/DISCARDED |
| version | BIGINT | optimistic version của draft |
| publication_sequence | BIGINT NULL | tăng khi publish |
| published_at | TIMESTAMPTZ NULL | thời điểm WikiAOV publish revision |
| cause | VARCHAR(32) | GAME_PATCH / CONTENT_CORRECTION / TRANSLATION / IMPORT_CORRECTION / VISUAL_UPDATE / OTHER |
| source_revision_id | UUID NULL | revision được fork |
| effective_from_patch_variant_id | UUID NULL | logical ref patch.patch_variant |
| profile_revision_id | UUID | section ref |
| overview_rating_revision_id | UUID | section ref |
| combat_stats_revision_id | UUID | section ref |
| skills_revision_id | UUID | section ref |
| skins_revision_id | UUID | section ref |
| media_binding_revision_id | UUID | section ref |
| created_at | TIMESTAMPTZ | NOT NULL |
| updated_at | TIMESTAMPTZ | NOT NULL |
| created_by_issuer | TEXT | NOT NULL |
| created_by_subject | TEXT | NOT NULL |
| updated_by_issuer | TEXT | NOT NULL |
| updated_by_subject | TEXT | NOT NULL |

Constraints:

```text
UNIQUE(hero_id, ruleset_id, revision_no)
UNIQUE(hero_id, ruleset_id, publication_sequence) WHERE publication_sequence IS NOT NULL
```

Partial unique index:

```sql
CREATE UNIQUE INDEX uq_hero_one_draft_per_ruleset
ON hero.hero_revision(hero_id, ruleset_id)
WHERE state = 'DRAFT';
```

State check:

```text
PUBLISHED -> published_at/publication_sequence NOT NULL
DRAFT/DISCARDED -> publication_sequence NULL
```

### Resolution rule

Current revision cho `(hero, region, atTime)` không nhất thiết lưu bằng `hero_region.current_revision_id`.

Resolver:

1. resolve ruleset của region tại `atTime`;
2. resolve active PatchVariant của region/ruleset tại `atTime`;
3. chọn HeroRevision PUBLISHED:
   - cùng hero/ruleset;
   - `effective_from_patch_variant.ruleset_ordinal <= active ruleset ordinal`, hoặc effective-from null cho baseline;
   - `published_at <= atTime`;
4. lấy revision có gameplay applicability mới nhất, rồi publication sequence mới nhất trong applicability đó.

Content correction sau patch có thể trở thành current mà không tạo patch mới.

---

## 6. Profile section

### `hero.hero_profile_revision`

| Column | Type |
|---|---|
| id | UUID PK |
| hero_id | UUID FK |
| state | VARCHAR(16) |
| version | BIGINT |
| created_at | TIMESTAMPTZ |
| created_by_issuer | TEXT |
| created_by_subject | TEXT |

### `hero.hero_profile_position`

Vị trí đi của tướng, thuộc snapshot PROFILE như vai trò và bất biến khi snapshot đã xuất bản.

| Cột | Kiểu |
|---|---|
| profile_revision_id | UUID NOT NULL, FK `hero_profile_revision` |
| position_code | VARCHAR(16) NOT NULL, một trong `TOP`, `MID`, `JUNGLE`, `DRAGON`, `SUPPORT` |

Khóa chính là (profile_revision_id, position_code). Trigger `trg_hero_profile_position_immutable` dùng chung `hero.guard_section_child`.

### `hero.hero_profile_role`

```text
profile_revision_id
role_code
```

PK `(profile_revision_id, role_code)`.

Role dictionary ban đầu:

```text
TANK
WARRIOR
ASSASSIN
MAGE
MARKSMAN
SUPPORT
```

Không khẳng định taxonomy này là duy nhất của game; nó là canonical dictionary của WikiAOV và phải map nguồn có provenance.

### `hero.hero_profile_translation`

| Column | Type |
|---|---|
| profile_revision_id | UUID |
| locale | VARCHAR(16) |
| name | VARCHAR(120) |
| title | VARCHAR(200) NULL |
| summary | TEXT NULL |
| lore | TEXT NULL |
| strengths | VARCHAR(4000) NULL |
| weaknesses | VARCHAR(4000) NULL |
| counter_tips | VARCHAR(4000) NULL |

PK `(profile_revision_id, locale)`. `strengths`, `weaknesses`, `counter_tips` là nhận định của biên tập viên (V072,
ADR-029): null hoặc có chữ (`btrim <> ''`), mỗi ý một dòng.

Không tạo `name_vi`, `name_en` columns.

---

## 7. Overview ratings section

### `hero.hero_overview_rating_revision`

| Column | Type |
|---|---|
| id | UUID PK |
| hero_id | UUID |
| state | VARCHAR(16) |
| scale_code | VARCHAR(64) |
| survivability | NUMERIC NULL |
| attack_damage | NUMERIC NULL |
| skill_effects | NUMERIC NULL |
| difficulty | NUMERIC NULL |
| derived | BOOLEAN NOT NULL DEFAULT FALSE |
| created_at | TIMESTAMPTZ |

Nếu nguồn thật dùng scale 1..10 thì `scale_code` trỏ dictionary tương ứng. Nếu WikiAOV normalize từ thanh bar/ảnh, `derived=true` và provenance phải ghi nguồn/phương pháp.

### `hero.rating_scale`

```text
code PK
min_value
max_value
semantics
```

---

## 8. Combat stats section

### `hero.hero_combat_stats_revision`

```text
id UUID PK
hero_id UUID FK
state
created_at
...
```

### `hero.hero_combat_stat_value`

| Column | Type | Ghi chú |
|---|---|---|
| stats_revision_id | UUID | FK |
| stat_key | VARCHAR(64) | canonical key |
| base_value | NUMERIC NULL | |
| percent_value | NUMERIC NULL | phần trăm game hiển thị sau dấu `\|`, từ 0 đến 100; cần có `base_value` |
| growth_per_level | NUMERIC NULL | mức tăng mỗi cấp tướng, không âm (V086 thêm lại sau khi V075 bỏ nhầm) |
| unit_code | VARCHAR(32) | HP/POINT/PERCENT/... |
| metadata | JSONB NULL | chỉ metadata mở, không thay canonical columns |

PK `(stats_revision_id, stat_key)`.

`percent_value` chỉ dùng cho `ARMOR`, `MAGIC_DEFENSE`, `ARMOR_PIERCE` và `MAGIC_PIERCE`. `NULL` nghĩa là chưa ghi, khác
với `0`. Giá trị là số đọc từ game, không tính từ `base_value`.

`base_value` là giá trị ở cấp 1 như màn Thuộc tính; `growth_per_level` là mức tăng mỗi cấp, `NULL` khi chưa ghi.

### `hero.hero_trait_order` (V094, xóa ở V098)

Từng lưu thứ tự biên tập viên tự sắp các tướng trong mỗi đặc điểm (ADR-040). Chủ dự án bỏ phần hạng ngày 29/11/2026;
V098 xóa bảng cùng các thứ tự đã lưu, đặc điểm chỉ còn là nhãn (ADR-029).

### `hero.stat_rule` (V086)

Giá trị mọi tướng dùng chung cho một chỉ số, không theo patch. Thay `patch.stat_default` (V042, đã xóa).

| Column | Type | Ghi chú |
|---|---|---|
| id | UUID PK | |
| stat_key | VARCHAR(64) UNIQUE | cùng mã với `hero_combat_stat_value` |
| unit | VARCHAR(32) | `POINT` hoặc `PERCENT` |
| base_value | NUMERIC NULL | giá trị cấp 1 mọi tướng có |
| percent_value | NUMERIC NULL | phần trăm sau dấu `\|`, 0–100, cần `base_value` |
| growth_per_level | NUMERIC NULL | mức tăng mỗi cấp chung, không âm |
| cap_value | NUMERIC NULL | giới hạn trong trận, lớn hơn 0 |
| source_url | TEXT NULL | HTTP(S), tối đa 2.048 ký tự |
| version | BIGINT | khóa lạc quan, từ 1 |
| updated_at | TIMESTAMPTZ | |

Phải có ít nhất một trong `base_value`, `growth_per_level`, `cap_value`. V086 chép giá trị mới nhất của mỗi chỉ số từ
`patch.stat_default` (ưu tiên patch đã xuất bản, rồi `ruleset_ordinal` lớn nhất), thêm các giá trị cả 128 tướng giống
nhau ngày 28/11/2026 và giới hạn của Học viện Liên Quân (tốc đánh cộng thêm 200%, giảm hồi chiêu 40%, tốc chạy 800, tỷ lệ
chí mạng 100%). V141 thêm giới hạn đo trong Thao trường ngày 02/01/2027: hút máu 100%, hút máu phép 100%, kháng hiệu ứng
60% (ADR-112). Giá trị chung không được nhân bản vào các dòng chỉ số riêng của tướng (ADR-036).

Canonical stat dictionary table tùy chọn:

`hero.combat_stat_definition`

```text
stat_key PK
unit_code
data_type
sort_order
```

---

## 9. Skill identities và skill set revision

### `hero.hero_skill`

Stable identity trong hero:

```text
hero_id UUID
skill_key VARCHAR(64)
created_at
```

PK `(hero_id, skill_key)`.

### `hero.hero_skill_set_revision`

```text
id UUID PK
hero_id UUID
state
version
created_at
...
```

### `hero.hero_skill_snapshot`

| Column | Type |
|---|---|
| skill_set_revision_id | UUID |
| hero_id | UUID |
| skill_key | VARCHAR(64) |
| kind | VARCHAR(16) |
| form_key | VARCHAR(64) NULL |
| display_order | INTEGER |
| icon_asset_id | UUID NULL | logical media ref |

PK `(skill_set_revision_id, skill_key)`.

Unique `(skill_set_revision_id, display_order)`.

`kind`:

```text
PASSIVE
ACTIVE
OTHER
```

### `hero.hero_skill_translation`

```text
skill_set_revision_id
skill_key
locale
name
description
summary VARCHAR(300) NULL
```

PK `(skill_set_revision_id, skill_key, locale)`.

### Structured effects

`hero.hero_skill_effect`

```text
skill_set_revision_id
skill_key
effect_order
effect_type
metadata JSONB
```

Taxonomy:

```text
STUN
SLOW
KNOCK_UP
SILENCE
SHIELD
HEAL
IMMUNITY
DASH
TELEPORT
OTHER
```

### Numeric skill data

Không ép toàn bộ mechanic vào một bảng generic. Có thể lưu normalized common values (`cooldown`, `cost`, `damage series`) và giữ extension JSONB có schema/version nếu mechanic đặc biệt.

---

## 10. Skin identity và skin set revision

### `hero.hero_skin`

```text
hero_id
skin_key
created_at
```

PK `(hero_id, skin_key)`.

### `hero.hero_skin_set_revision`

```text
id UUID PK
hero_id
state
version
created_at
```

### `hero.hero_skin_snapshot`

```text
skin_set_revision_id
hero_id
skin_key
display_order
art_asset_id UUID NULL
head_asset_id UUID NULL
portrait_asset_id UUID NULL
rarity_code VARCHAR(64) NULL
```

### `hero.hero_skin_translation`

```text
skin_set_revision_id
skin_key
locale
name
description
acquisition_note
translated_from VARCHAR(120) NULL
```

`translated_from` (V126) chỉ có khi trang phục chưa từng ra ở thị trường nào dùng ngôn ngữ này nên tên do Wiki tự dịch: nó giữ
tên trong game đã dùng để dịch (ví dụ `陰影之手` cho "Bàn tay bóng tối"). Null nghĩa là tên của chính game.

Giá/cách sở hữu có cấu trúc nằm ở `hero.hero_shop_price` và `hero.hero_skin_acquisition` bên dưới; không nhét mọi thứ vào `acquisition_note` lâu dài.

### `hero.hero_shop_price` và `hero.hero_skin_acquisition`

Giá và cách nhận đi theo cửa hàng trong game, không đi theo patch, nên nằm ngoài snapshot có phiên bản: sửa là áp dụng ngay, không cần bản nháp. Mỗi thị trường có nhiều mốc theo ngày: một dòng nói cửa hàng hiển thị gì từ `captured_on` cho tới mốc kế tiếp, nên xem lại một thời điểm cũ vẫn biết giá lúc đó.

| Bảng | Cột |
|---|---|
| `hero_shop_price` | hero_id, region_code, captured_on (khóa chính); availability `ON_SALE`, `NOT_OPEN`, `COMING_SOON`, `NOT_RELEASED`, `UNKNOWN`; gold_price, voucher_price (quân huy; cả hai để trống khi `NOT_RELEASED`); needs_review; note; source_url; updated_at |
| `hero_skin_acquisition` | hero_id, skin_key, region_code, captured_on (khóa chính, FK `hero_skin`); method `VOUCHER`, `EVENT`, `NOT_OPEN`, `OTHER`, `NOT_RELEASED`, `UNKNOWN`; voucher_price (giá gốc, không tính giảm giá; chỉ có khi method là `VOUCHER`); event_name; needs_review; note; source_url; updated_at |

Dòng `needs_review = true` không hiện ra API public cho tới khi biên tập viên xác nhận. V052 nhập dữ liệu đọc từ ảnh cửa hàng ngày 2026-09-16.

`NOT_RELEASED` (V124, [ADR-072](adr/ADR-072-gia-va-trang-phuc-theo-khu-vuc.md)) nói thị trường chưa từng có tướng hay trang phục đó. `NOT_OPEN` là hiện không bán, còn không có dòng là chưa ai kiểm tra; ba điều này không thay nhau. Với trang phục, `UNKNOWN` nghĩa là có ở thị trường đó nhưng chưa rõ cách nhận. `source_url` là trang mà mốc dựa vào. V125 nhập giá niêm yết của Thái Lan, Đài Loan và Indonesia đọc trong cửa hàng của game ngày 24/12/2026 (nơi chỉ bán bằng một loại tiền thì cột kia để trống), 8 giá Việt Nam còn thiếu, và cách nhận trang phục của Dolia, Erin ở ba khu vực đó.

---

## 11. Hero media binding revision

### `hero.hero_media_binding_revision`

```text
id UUID PK
hero_id UUID
state
version
created_at
```

### `hero.hero_media_binding`

| Column | Type |
|---|---|
| media_binding_revision_id | UUID |
| media_role | VARCHAR(32) |
| asset_id | UUID |

PK `(media_binding_revision_id, media_role)`.

Hero roles bắt buộc hiện tại:

```text
HEAD
PORTRAIT
SPLASH
```

`asset_id` là logical ref tới `media.media_asset`, không FK cross-schema bắt buộc.

Skill icon/skin art có binding nằm trong skill/skin snapshot vì owner semantic nằm ở Hero section đó.

---

## 12. Hero provenance/source

Nên có source refs ở section/change level.

Ví dụ bảng generic trong hero schema:

`hero.hero_source_reference`

```text
id
owner_type
owner_revision_id
position
label
source_url NULL
observed_at NULL
verification_state
note NULL
```

`owner_type` chỉ nhận enum nội bộ của Hero domain, không dùng generic toàn database.

---

## 13. Hero patch change

### `hero.hero_patch_change_set`

| Column | Type |
|---|---|
| id | UUID PK |
| patch_variant_id | UUID | logical ref |
| hero_id | UUID |
| from_hero_revision_id | UUID NULL |
| to_hero_revision_id | UUID NULL — bắt buộc khi `source_kind = SNAPSHOT` |
| source_kind | VARCHAR(16): `SNAPSHOT`, `PATCH_NOTES`; mặc định `SNAPSHOT` |
| introduces_hero | BOOLEAN NOT NULL DEFAULT false — patch tướng ra mắt; tối đa một dòng `true` mỗi tướng (ADR-016) |
| changed_sections | TEXT[] hoặc join table |
| created_at | TIMESTAMPTZ |
| created_by_* | TEXT |

Unique đề xuất:

```text
UNIQUE(patch_variant_id, hero_id)
```

nếu mỗi hero chỉ có một aggregated change set cho variant.

### Summary translations

`hero.hero_patch_change_translation`

```text
change_set_id
locale
summary
```

### Typed change items

Không buộc một JSON shape cho tất cả.

Có thể dùng các bảng:

```text
hero.hero_stat_change
hero.hero_skill_change
hero.hero_role_change
hero.hero_visual_change
hero.hero_mechanic_change
hero.hero_other_change
```

Ví dụ `hero_stat_change`:

```text
id
change_set_id
stat_key
old_value
new_value
unit_code
change_kind
sort_order
```

`change_kind`:

```text
BUFF
NERF
ADJUSTMENT
REWORK
FIX
OTHER
```

### Mô tả trước khi đổi của dòng cơ chế

`hero.hero_mechanic_change_previous` (migration `V065`, ADR-016 bổ sung ngày 2026-11-12):

| Column | Type |
|---|---|
| mechanic_change_id | UUID PK, FK → `hero.hero_mechanic_change(id)` — tối đa một mô tả cho mỗi dòng cơ chế |
| description | TEXT NOT NULL, không rỗng, tối đa 4.000 ký tự — người biên tập tự viết |
| source_url | TEXT NOT NULL — link HTTP(S) của nguồn |
| created_at | TIMESTAMPTZ |
| created_by_issuer | TEXT |
| created_by_subject | TEXT |

Chỉ thêm như các bảng lịch sử khác (trigger `hero.guard_change_history`); dòng cơ chế gốc không đổi.

### Thư viện ảnh của tướng

`hero.hero_gallery_item` (migration `V066`, [ADR-027](adr/ADR-027-thu-vien-anh-tuong.md)): ảnh trong media được gắn
thẳng vào tướng, cho ảnh không bản nào dùng. Ảnh theo bản được tính khi đọc, không lưu ở đây.

| Column | Type |
|---|---|
| id | UUID PK |
| hero_id | UUID NOT NULL, FK → `hero.hero(id)` |
| asset_id | UUID NOT NULL — logical ref tới `media.media_asset` |
| kind | VARCHAR(16): `HERO_ART`, `SKIN`, `SKILL`, `STICKER`, `STATE` (từ `V114`, [ADR-056](adr/ADR-056-anh-nhieu-trang-thai.md)), `OTHER` |
| caption | TEXT NULL, tối đa 500 ký tự; với `STATE` là tên trạng thái, bắt buộc, tối đa 40 ký tự (kiểm ở ứng dụng) |
| part_key | VARCHAR(64) NULL — mã chiêu hoặc trang phục ảnh nói tới; với `STATE`, trống là vẻ ngoài của chính tướng |
| until_patch_variant_id | UUID NULL — ảnh của giai đoạn trước patch này |
| sort_order | INTEGER NOT NULL |
| lock_version | BIGINT NOT NULL — client thấy là `version` / `expectedVersion` |
| created_at, updated_at | TIMESTAMPTZ |
| created_by_issuer, created_by_subject | TEXT |

### Lịch sử đáng nhớ của tướng

`hero.hero_history_entry` (migration `V104`, [ADR-044](adr/ADR-044-lich-su-tuong.md)): dấu ấn biên tập của tướng mà
thay đổi theo patch không giữ, như tướng bị thay, tên cũ, ảnh cũ. Ra mắt và làm lại được tính từ thay đổi khi đọc, không
lưu ở đây.

| Column | Type |
|---|---|
| id | UUID PK |
| hero_id | UUID NOT NULL, FK → `hero.hero(id)` |
| kind | VARCHAR(16): `RELEASE`, `REPLACED`, `RENAMED`, `NEW_LOOK`, `MOMENT` |
| happened_on | DATE NULL — ngày 1 của tháng hoặc năm khi chỉ biết tới tháng, năm; chỉ `NEW_LOOK` được để trống (migration `V116`) |
| date_precision | VARCHAR(8) NULL: `DAY`, `MONTH`, `YEAR`; trống khi và chỉ khi `happened_on` trống |
| patch_variant_id | UUID NULL — patch của dấu ấn, logical ref |
| former_name | VARCHAR(80) NULL — bắt buộc với `REPLACED`, `RENAMED` và chỉ với hai loại này |
| source_url | TEXT NULL, tối đa 2048 ký tự |
| sort_order | INTEGER NOT NULL |
| lock_version | BIGINT NOT NULL — client thấy là `version` / `expectedVersion` |
| created_at, updated_at | TIMESTAMPTZ |
| created_by_issuer, created_by_subject | TEXT |

`hero.hero_history_text`: lời của dấu ấn, một dòng mỗi ngôn ngữ, PK `(entry_id, locale)`, `title` 1–120 ký tự, `body`
tối đa 2000 ký tự. `hero.hero_history_image`: ảnh của dấu ấn theo thứ tự `position`, `asset_id` (logical ref tới
`media.media_asset`, không trùng trong một dấu ấn), `label` tối đa 80 ký tự và `skin_key` tối đa 64 ký tự, là trang
phục của chính tướng mà ảnh thể hiện (ứng dụng kiểm tra với `hero.hero_skin`, `V117`). Hai bảng xóa theo dấu ấn
(`ON DELETE CASCADE`).

### Ngày ra mắt của tướng và trang phục

`hero.hero_release` (migration `V110`, [ADR-053](adr/ADR-053-ngay-ra-mat-tuong-va-trang-phuc.md)): tướng và từng trang
phục ra mắt khi nào ở một thị trường. Đây là dữ liệu biên tập như cửa hàng: sửa là có hiệu lực ngay, không đi theo patch.

| Column | Type |
|---|---|
| id | UUID PK |
| hero_id | UUID NOT NULL, FK → `hero.hero(id)` |
| skin_key | VARCHAR(64) NULL — null là ngày ra mắt của chính tướng; có giá trị thì FK `(hero_id, skin_key)` → `hero.hero_skin` |
| region_code | VARCHAR(16) NOT NULL — mã thị trường (`VN`, `TW`…), chữ in hoa |
| released_on | DATE NOT NULL — ngày 1 của tháng hoặc năm khi chỉ biết tới tháng, năm (CHECK) |
| date_precision | VARCHAR(8): `DAY`, `MONTH`, `YEAR` |
| note | VARCHAR(500) NULL — ghi chú nội bộ, không ra API công khai |
| reviewed_at | TIMESTAMPTZ NULL — lúc biên tập viên đã đối chiếu ngày với nguồn; null là còn chờ duyệt |
| reviewed_by_issuer, reviewed_by_subject | TEXT NULL — người duyệt, cùng có hoặc cùng null với `reviewed_at` (CHECK) |
| lock_version | BIGINT NOT NULL — client thấy là `version` / `expectedVersion` |
| created_at, updated_at | TIMESTAMPTZ |
| updated_by_issuer, updated_by_subject | TEXT |

Mỗi tướng, trang phục và thị trường có một dòng (`UNIQUE NULLS NOT DISTINCT (hero_id, skin_key, region_code)`), nên
dòng của chính tướng (`skin_key` null) cũng chỉ có một. Index `(region_code, hero_id)` phục vụ danh mục trang phục đọc
một thị trường. Sửa ghi audit `HERO_RELEASE` (một aggregate làm mới cache danh mục). Tướng nhiều dạng ghi ngày cho
từng dạng (`hero_id` của dạng), tướng chứa các dạng không có dòng riêng.

`hero.hero_release_source`: những nơi đọc được ngày, theo thứ tự biên tập viên xếp (nguồn chính trước, nguồn đối chiếu
sau).

| Column | Type |
|---|---|
| release_id | UUID NOT NULL, FK → `hero.hero_release(id)` ON DELETE CASCADE |
| position | INTEGER NOT NULL ≥ 0 |
| kind | VARCHAR(16): `PATCH_NOTE` (bài cập nhật), `OFFICIAL_POST` (bài viết chính thức khác), `OFFICIAL_VIDEO` (video kênh chính thức), `CROSS_CHECK` (khu vực khác, wiki người chơi: chỉ để đối chiếu), `OTHER` |
| url | TEXT NOT NULL — link http(s), tối đa 2048 ký tự |
| note | VARCHAR(200) NULL — nguồn cho thấy gì (tên video, mục trong bài) |

PK `(release_id, position)`. Wiki chỉ hiện nguồn đầu tiên không phải `CROSS_CHECK`.

`UNIQUE(hero_id, asset_id)`. Sửa và xóa được; xóa chỉ bỏ liên kết, ảnh vẫn ở media.

### Dòng hiệu ứng của trang phục

`hero.hero_skin_feature_list` (migration `V118`, [ADR-064](adr/ADR-064-dong-hieu-ung-trang-phuc.md)): các dòng mà bảng
chi tiết trang phục trong game liệt kê (hiệu ứng chiêu, âm thanh, lồng tiếng, bối cảnh, biến về, khung viền…), mỗi
trang phục một danh sách cho mỗi thị trường. Giống ngày ra mắt, đây là dữ liệu biên tập theo game: sửa là có hiệu lực
ngay, không đi theo patch.

| Column | Type |
|---|---|
| id | UUID PK |
| hero_id, skin_key | UUID, VARCHAR(64) NOT NULL — FK `(hero_id, skin_key)` → `hero.hero_skin` |
| region_code | VARCHAR(16) NOT NULL — mã thị trường (`VN`, `TW`…), chữ in hoa (CHECK) |
| almost_none | BOOLEAN NOT NULL mặc định false (`V122`) — Wiki hiện "Gần như không có hiệu ứng" phía trên các dòng |
| lock_version | BIGINT NOT NULL — client thấy là `version` / `expectedVersion` |
| created_at, updated_at | TIMESTAMPTZ |
| updated_by_issuer, updated_by_subject | TEXT |

`UNIQUE (hero_id, region_code, skin_key)`: một danh sách cho mỗi trang phục và thị trường; Wiki đọc mọi danh sách của
một tướng trong một thị trường qua chính ràng buộc này. Sửa ghi audit `HERO_SKIN_FEATURES_*` (aggregate
`HERO_SKIN_FEATURES`, làm mới cache danh mục).

Danh sách không có dòng nào nghĩa là đã xem trong game và trang phục không có mục hiệu ứng; trang phục chưa ai ghi thì
không có danh sách.

`hero.hero_skin_feature_line`: các dòng theo thứ tự game hiện, xóa theo danh sách (`ON DELETE CASCADE`).

| Column | Type |
|---|---|
| list_id | UUID NOT NULL, FK → `hero.hero_skin_feature_list(id)` |
| position | INTEGER NOT NULL ≥ 0 |
| kind | VARCHAR(16) NULL — icon trước dòng: `SKILL`, `SOUND`, `VOICE`, `SCENE`, `RECALL`, `FRAME`, `SPARKLE`, `DANCER`, `MASKS`, `LOOK`, `STAR`, `SHADES`, `BURST`, `POSE`, `ACE` (`V139`), `WINGS`, `MONSTER`; null là dòng tiêu đề game viết không kèm icon (tên trang phục Quán quân) |
| text | VARCHAR(200) NOT NULL — chữ của dòng, không rỗng (CHECK) |
| translated_from | VARCHAR(200) NULL (`V130`) — chữ gốc của game khi `text` là do Wiki tự dịch, không rỗng (CHECK); null là chữ của chính game |

PK `(list_id, position)`. `V119` nạp sẵn dòng của 327 trang phục Việt Nam đọc từ ảnh chụp game ngày 17/12/2026; chỉ
nạp cho trang phục có thật và chưa có danh sách.

---

# PHẦN B — MEDIA SCHEMA

## 14. `media.media_asset`

Logical/semantic identity. Migration: `V002__create_media_tables.sql`.

| Column | Type |
|---|---|
| id | UUID PK |
| semantic_type | VARCHAR(64) |
| lifecycle_state | VARCHAR(16): `ACTIVE`, `DEPRECATED`, `BLOCKED` |
| current_version_id | UUID NULL, FK `(current_version_id, id)` → `media_asset_version (id, asset_id)` |
| last_version_no | BIGINT — số version cuối đã cấp, không dùng lại |
| lock_version | BIGINT — optimistic lock, client thấy là `version` / `expectedVersion` |
| created_at | TIMESTAMPTZ |
| created_by_issuer | TEXT |
| created_by_subject | TEXT |
| updated_at | TIMESTAMPTZ |

FK ghép bảo đảm `current_version_id` luôn là version **của chính asset đó**.

`semantic_type` ví dụ:

```text
HERO_HEAD
HERO_PORTRAIT
HERO_SPLASH
HERO_SKILL_ICON
HERO_SKIN_ART
ITEM_ICON
ARCANA_ICON
SPELL_ICON
ENCHANTMENT_ICON
PATCH_ART
CHIBI_STICKER
TERM_CLIP
OTHER
```

`CHIBI_STICKER` là sticker chibi do AI tạo cho tướng hoặc trang phục; tướng, trang phục, biểu cảm và ảnh tham chiếu được ghi trong nguồn của ảnh.

`TERM_CLIP` là clip minh họa thuật ngữ hoặc ảnh đứng thay clip đó (ADR-070). Đây là loại duy nhất có version `video/mp4`;
version video không có bản thu nhỏ nên không vào hàng chờ `copy_*`.

Semantic type không chứa owner ID. Không đặt CHECK cho cột này: thêm loại mới chỉ cần sửa enum `MediaSemanticType`.

---

## 15. `media.media_asset_version`

Source bytes version.

| Column | Type |
|---|---|
| id | UUID PK |
| asset_id | UUID FK media_asset |
| version_no | BIGINT |
| state | VARCHAR(16): `READY`, `DEPRECATED`, `BLOCKED` |
| storage_alias | VARCHAR(64) — hiện chỉ có `primary` |
| object_key | TEXT — `assets/{assetId}/{versionId}.{ext}` |
| object_version | TEXT NULL |
| sha256 | VARCHAR(64), CHECK hex thường 64 ký tự |
| mime_type | VARCHAR(64) — MIME đã xác minh từ bytes |
| width | INTEGER |
| height | INTEGER |
| size_bytes | BIGINT |
| activated_at | TIMESTAMPTZ NULL |
| focal_x, focal_y | DOUBLE PRECISION NULL — điểm chính của ảnh (thường là khuôn mặt), tính theo tỉ lệ 0–1 từ góc trên trái; cùng có hoặc cùng trống |
| supersedes_version_id | UUID NULL — version đang dùng ngay trước lần activate gần nhất |
| lock_version | BIGINT |
| created_at | TIMESTAMPTZ |
| created_by_* | TEXT |
| copy_widths | VARCHAR(64) NULL — các bề rộng đã có bản thu nhỏ, tăng dần, cách nhau dấu phẩy (`128,256,384,768,1536`); NULL khi chưa làm (ADR-055, V113) |
| copy_bytes | BIGINT, mặc định 0 — tổng bytes các bản thu nhỏ |
| copy_tried_at | TIMESTAMPTZ NULL — lần làm hỏng gần nhất; worker chờ `retry-after` rồi thử lại |
| copy_failures | INTEGER, mặc định 0 — số lần hỏng liên tiếp; tới `max-failures` thì worker thôi thử |

Bốn cột `copy_*` chỉ do worker bản thu nhỏ ghi, bằng câu UPDATE riêng không tăng `lock_version`, nên không làm hỏng sửa
đổi đang diễn ra trên cùng version.

Constraints:

```text
UNIQUE(asset_id, version_no)
UNIQUE(asset_id, sha256)          cùng bytes chỉ lưu một lần mỗi asset
UNIQUE(storage_alias, object_key)
UNIQUE(id, asset_id)              đích của FK ghép từ media_asset
```

Không overwrite bytes của một version đã READY. "Đang dùng" là `media_asset.current_version_id`, không phải một state.

### Khi tạo version mới

Cùng semantic artwork nhưng source tốt hơn:

```text
512px -> 4K
PNG source -> WebP source tốt hơn
```

### Khi tạo asset mới

Semantic artwork thực sự khác:

```text
new official portrait
meaningful crop/framing khác
```

---

## 16. `media.media_rendition`

Delivery derivative. **Chưa tạo** (01 mục 13.5): hiện phục vụ ảnh gốc.

```text
id UUID PK
asset_version_id UUID FK
rendition_code VARCHAR(64)
object_key TEXT
mime_type
width
height
size_bytes
sha256
created_at
```

Ví dụ:

```text
ORIGINAL
THUMB_128_WEBP
CARD_512_WEBP
SPLASH_1920_AVIF
```

Resize/codec derivative không làm tăng MediaAssetVersion nếu source version không đổi.

---

## 17. Upload session

`media.media_upload_session`

| Column | Type |
|---|---|
| id | UUID PK (`uploadId`) |
| asset_id | UUID FK media_asset |
| state | VARCHAR(16) |
| object_key | TEXT UNIQUE — `incoming/{uploadId}` |
| file_name | VARCHAR(255) NULL — chỉ để hiển thị, đã bỏ phần đường dẫn |
| declared_mime_type | VARCHAR(64) — client khai báo, chỉ để lọc sớm |
| declared_size_bytes | BIGINT |
| expires_at | TIMESTAMPTZ — hạn gọi complete |
| validation_started_at | TIMESTAMPTZ NULL |
| completed_at | TIMESTAMPTZ NULL |
| error_code | VARCHAR(64) NULL — lý do từ chối, ví dụ `UNSUPPORTED_FORMAT` |
| version_id | UUID NULL FK media_asset_version — kết quả |
| lock_version | BIGINT |
| created_at, created_by_issuer, created_by_subject | |

State:

```text
REQUESTED --complete--> VALIDATING --hợp lệ--> READY
    |                       |--không hợp lệ--> REJECTED
    |                       '--lỗi tạm thời--> REQUESTED (thử lại được)
    '--quá expires_at--> EXPIRED
```

`EXPIRED` được ghi khi có request chạm vào session quá hạn; API đọc trạng thái cũng báo `EXPIRED` ngay khi quá hạn. Không có job quét.

Object upload xong chưa đồng nghĩa asset version READY.

---

## 18. Media provenance

`media.media_provenance`

```text
id
asset_id
asset_version_id NULL
source_type        OFFICIAL | GAME_CLIENT | COMMUNITY | OTHER
source_label
source_url NULL    chỉ http(s)
observed_at NULL
note NULL
created_at
```

Không tự fetch arbitrary source URL trong normal read flow.

---

## 19. Media usage projection

`media.media_usage_index` là **projection**, không source of truth. **Chưa tạo**: hiện media hỏi trực tiếp từng module qua `MediaUsageProvider` (01 mục 12.6); chỉ dựng bảng này khi việc hỏi trực tiếp quá chậm.

```text
asset_id
owner_domain
owner_type
owner_id
revision_id
property_role
usage_scope
updated_at
```

Ví dụ:

```text
A20 | HERO | HERO | nakroth-id | M5 | PORTRAIT | CURRENT
```

Scope:

```text
CURRENT
DRAFT
HISTORICAL
```

Projection rebuild bằng public reference query từ owner domain.

Không để Media module query trực tiếp toàn bộ internal hero/item tables như source of truth.

---

# PHẦN C — PATCH / REGION / RULESET

## 20. `patch.region`

```text
id UUID PK
code VARCHAR(16) UNIQUE
display_name VARCHAR(80)
product_name VARCHAR(80)
timezone VARCHAR(64)
default_locale VARCHAR(16)
lifecycle_state VARCHAR(16) — ACTIVE / LOCKED
unavailable_reason VARCHAR(255) NULL — bắt buộc có khi LOCKED
sort_order INTEGER
```

`default_locale` chỉ là default; không khóa locale của caller.

Migration `V004__create_regions.sql` tạo bảng và seed theo **01 mục 11.1.1**:
`VN` ACTIVE; `TH`, `TW`, `ID`, `GLOBAL` LOCKED, cùng locale và múi giờ tham chiếu trong bảng đó.
Seed region không tự tạo `region_ruleset_assignment` hay `patch_release` khi chưa xác minh dữ liệu.
`timezone` là múi giờ tham chiếu lịch phát hành của thị trường, không phải múi giờ hồ sơ người dùng.

---

## 21. `patch.locale`

Nếu muốn quản lý locale canonical trong DB:

```text
code VARCHAR(16) PK
language_code
fallback_locale NULL
lifecycle_state
```

Locale không chứa gameplay data.

---

## 22. `patch.gameplay_ruleset`

```text
id UUID PK
code VARCHAR(64) UNIQUE
description TEXT
lifecycle_state VARCHAR(16)
created_at
```

Ví dụ conceptual:

```text
AOV-GLOBAL
AOV-TW
AOV-TEST
```

---

## 23. `patch.region_ruleset_assignment`

```text
id UUID PK
region_id UUID FK
ruleset_id UUID FK
valid_from TIMESTAMPTZ
valid_to TIMESTAMPTZ NULL
```

Invariant:

> Một region tại một thời điểm chỉ resolve tới một primary ruleset trong scope mặc định.

Exclusion constraint/range constraint có thể dùng để ngăn overlapping assignments.

Mọi thị trường dùng chung bộ quy tắc mặc định cho toàn bộ lịch sử; Admin không hiển thị lựa chọn bộ quy tắc khi chỉ có
một bộ. Assignment đầu tiên của mỗi thị trường bắt đầu từ `2000-01-01T00:00:00Z`, nên lịch phát hành của patch cũ
không bị từ chối vì thị trường được thiết lập muộn hơn patch. Thị trường thiết lập trước quy ước này được kéo mốc bắt
đầu của assignment đầu tiên về `2000-01-01` (V063).

---

## 24. `patch.game_patch`

Canonical patch family.

```text
id UUID PK
code VARCHAR(64) UNIQUE
sequence BIGINT
status VARCHAR(16)
created_at
created_by_*
```

Status ví dụ:

```text
DRAFT
PUBLISHED
ARCHIVED
```

---

## 25. `patch.game_patch_translation`

```text
patch_id
locale
title
summary
description NULL
```

PK `(patch_id, locale)`.

---

## 26. `patch.patch_variant`

Ruleset-specific patch variant.

```text
id UUID PK
patch_id UUID FK
ruleset_id UUID FK
variant_code VARCHAR(64)
ruleset_ordinal BIGINT
status VARCHAR(16)
published_at TIMESTAMPTZ NULL
created_at
```

Constraints:

```text
UNIQUE(patch_id, ruleset_id)
UNIQUE(ruleset_id, ruleset_ordinal)
```

Nếu một patch family có nhiều variant cho cùng ruleset vì use case đặc biệt, thay unique bằng `(patch_id,ruleset_id,variant_code)`; mặc định một variant/ruleset là đủ.

V107 (10/12/2026, ADR-052) thêm `test_opened_on DATE NULL`: ngày máy chủ thử nghiệm của game mở bản này, null khi bản
không lên máy chủ thử nghiệm. Từ ngày đó (theo múi giờ của thị trường) tới khi thị trường lên bản, Wiki hiện variant ở
trang Máy chủ thử nghiệm, kể cả khi variant còn `DRAFT`.

Từ 26/12/2026 (ADR-091), `ruleset_ordinal` của variant có `test_opened_on` mà chưa thị trường đang mở nào có chỉ là chỗ
ghi: khi đọc và khi viết, nó đứng sau mọi variant khác của ruleset. Lúc một bản có lịch phát hành, backend tự đổi chỗ ghi
của nó so với các bản thử nghiệm chưa ra trong cùng mùa cho đúng thứ tự ra mắt.

---

### Ghi chú bổ sung của variant

Ghi chú biên tập bổ sung nằm trong `patch.variant_note` (V045), mỗi cặp `variant_id` và `locale` có tối đa một dòng.
Trường `body` giữ nội dung nhiều dòng; `version` dùng để phát hiện ghi đè, kể cả sau khi xóa nội dung.
Ghi chú độc lập với các lần phát hành theo thị trường và với lịch sử gameplay trong từng danh mục.

`patch.variant_source` (V079) giữ link tới ghi chú cập nhật chính thức của một variant, dùng chung cho mọi thay đổi ghi
từ các trang đó: `variant_id`, `position` (thứ tự biên tập viên chọn), `url` HTTP(S) tối đa 2.048 ký tự, `label` (ngôn
ngữ, thị trường hoặc mô tả ngắn, tối đa 80 ký tự) và `locale` tùy chọn. Mỗi variant tối đa 10 link, không trùng vị trí
hay URL; danh sách được thay cả cụm. V079 cũng bỏ ràng buộc `hero_patch_change_set_notes_source_check`: change set
`PATCH_NOTES` có thể không có link riêng khi patch đã có link chung (ứng dụng kiểm tra một trong hai). V085 đưa mọi
`source_url` khác nhau của change set `PATCH_NOTES` lên `patch.variant_source` của variant (nhãn và ngôn ngữ suy từ
tên miền, tối đa 10 link); cột `source_url` giữ nguyên. V090 (28/11/2026, ADR-038) thêm `region_code` tùy chọn: mã
thị trường của bài (ứng dụng kiểm tra mã có trong `patch.region`, không có khóa ngoại); mỗi variant tối đa 20 link.
V105 (3/12/2026, ADR-016) đưa nốt mọi địa chỉ change set tướng còn giữ (cột `source_url` và dòng "Nguồn: <link>" trong
tóm tắt) lên `patch.variant_source`, bỏ dòng đó khỏi tóm tắt rồi xóa cột `hero.hero_patch_change_set.source_url`:
change set tướng không còn link riêng, `PATCH_NOTES` cần patch có link chung.

## 27. `patch.patch_release`

Region rollout.

```text
id UUID PK
patch_variant_id UUID FK
region_id UUID FK
effective_at TIMESTAMPTZ
announced_at TIMESTAMPTZ NULL
status VARCHAR(16)
source_url TEXT NULL
created_at
```

Status:

```text
DRAFT
SCHEDULED
CANCELLED
```

“ACTIVE” có thể là trạng thái derived từ `status=SCHEDULED` và `effective_at <= now`; không bắt buộc update row đúng thời điểm để biết active.

Constraint:

```text
UNIQUE(patch_variant_id, region_id)
```

Validation application:

- variant ruleset phải phù hợp RegionRulesetAssignment tại `effective_at`;
- không schedule release mâu thuẫn timeline.

Từ 28/11/2026 (ADR-038) Admin có thể thay mọi dòng của một variant trong một lần (`PUT
admin/patch-variants/{id}/releases`). Khi so thứ tự timeline, dòng của chính variant đó không tính, để dời giờ của một
patch không bị chặn bởi giờ cũ của nó. Không thêm bảng hay cột: thời điểm chung của các thị trường chỉ có trong Admin.

---

## 28. `patch.patch_change_index`

Read projection cho mixed-domain patch query.

```text
id UUID PK
patch_variant_id UUID
owner_domain VARCHAR(32)
subject_id UUID
subject_code VARCHAR(128)
change_set_id UUID
categories TEXT[]
change_kinds TEXT[]
change_count INTEGER
from_revision_id UUID NULL
to_revision_id UUID NULL
sort_order INTEGER
```

Không dùng làm detailed source-of-truth.

Rebuild từ:

```text
HeroPatchChangeQueries
ItemPatchChangeQueries
ArcanaPatchChangeQueries
...
```

---

## 28a. Theo dõi ghi chú cập nhật (V076, ADR-035)

Hai bảng của phần theo dõi trang cập nhật của nhà phát hành. Không có FK sang bảng patch: một bài chỉ là đường dẫn và
tiêu đề, biên tập viên tự nhập dữ liệu patch từ bài.

### `patch.note_source_check`

Một dòng cho mỗi nguồn được đọc, khóa là mã nguồn (`LIENQUAN_VN`, `ROV_TH`, `MOBA_TW_EXP`, `MOBA_TW`, `GARENA_ID`;
V076 tạo sẵn cả năm, đọc ngay lần đầu).

```text
source_code VARCHAR(32) PK
schedule_mode VARCHAR(16)     DAILY | EVERY_HOURS, mặc định DAILY
daily_at TIME                 giờ đọc theo múi giờ wiki.patch-watch.zone, mặc định 08:00
every_hours SMALLINT          1–24, mặc định 6
paused BOOLEAN
last_checked_at, last_success_at, next_check_at TIMESTAMPTZ NULL
failure_count INTEGER
last_failure VARCHAR(32) NULL UNREACHABLE | HTTP_STATUS | TOO_LARGE | UNREADABLE
last_failure_status INTEGER NULL
etag VARCHAR(256) NULL, last_modified VARCHAR(64) NULL   validator cho GET có điều kiện
schedule_changed_at, schedule_changed_by_issuer, schedule_changed_by_subject  người đổi lịch gần nhất
lock_version BIGINT
```

Lần đọc khóa dòng của nguồn (`SELECT ... FOR UPDATE`) trong transaction ngắn, không giữ transaction khi gọi HTTP. Lỗi liên
tiếp đẩy lần thử lại ra 30 phút × 2^(n−1), tối đa 6 giờ và không quá lần đọc theo lịch.

### `patch.note_post`

```text
id UUID PK
source_code VARCHAR(32)       nguồn tìm thấy, hoặc MANUAL khi biên tập viên thêm tay
external_id VARCHAR(300)      guid, slug hoặc số bài của nguồn; UNIQUE(source_code, external_id)
region VARCHAR(8)             VN | TH | TW | ID | OTHER
channel VARCHAR(16)           OFFICIAL | EXPERIMENTAL
url VARCHAR(1000), title VARCHAR(500) NULL
published_at TIMESTAMPTZ NULL  ngày nguồn ghi
first_seen_at TIMESTAMPTZ
listed_at TIMESTAMPTZ         published_at, không có thì first_seen_at; thứ tự của hộp bài
state VARCHAR(16)             NEW | DONE | DISMISSED | EARLIER
state_changed_at, state_changed_by_issuer, state_changed_by_subject
lock_version BIGINT
```

Bài cũ hơn 14 ngày ở lần đọc đầu của một nguồn vào `EARLIER`, để hộp bài không đầy bài cũ. Index `(state, listed_at DESC)`,
`listed_at DESC` và `url` (chặn thêm tay trùng).

---

# PHẦN D — ITEM / ARCANA / SPELL / ENCHANTMENT

## 29. Pattern chung

Mỗi domain catalog có ba lớp:

```text
Identity
Revision
PatchChangeSet
```

Ví dụ Item:

```text
item.item
item.item_revision
item.item_translation / structured children
item.item_patch_change_set
item.item_*_change
item.item_slug
item.item_old_icon
```

Không dùng chung một `catalog_entity` polymorphic khổng lồ làm source-of-truth. Slug công khai theo ngôn ngữ cũng
nằm trong schema của từng module (V093, mục "Slug công khai của kho trang bị" bên dưới).

---

## 30. Item

### `item.item`

```text
id
code
created_at
created_by_*
```

### `item.item_old_icon` (V131, ADR-085)

Hình trang bị từng có trước hình đang dùng: `id`, `item_id` (FK `item.item`), `asset_id` (tham chiếu logic tới ảnh
`ITEM_ICON` trong media), `added_at`, `added_by_issuer`, `added_by_subject`. Unique `(item_id, asset_id)`; chỉ mục
`asset_id` phục vụ câu hỏi ảnh đang dùng ở đâu. Dữ liệu biên tập: thêm và xóa được, không gắn với revision.

### `item.item_revision`

Tối thiểu:

```text
id
item_id
ruleset_id
revision_no
state
version
publication_sequence
published_at
cause
effective_from_patch_variant_id
icon_asset_id
price_data / stat section refs
created_at
```

Nếu Item trở nên phức tạp, tách section revision giống Hero:

```text
PROFILE
STATS
PASSIVES
RECIPE
MEDIA
```

### Item patch change typed categories

```text
STATS
PRICE
PASSIVE
ACTIVE
RECIPE
BUILD_PATH
OTHER
```

---

## 31. Arcana

Identity + revision theo ruleset.

Structured fields có thể gồm:

```text
color/type
tier
stat modifiers
effect
icon asset
translations
```

Patch categories:

```text
STAT
EFFECT
LEVEL
TIER
OTHER
```

---

## 32. Spell

Phụ trợ.

Revision gồm:

```text
name/description translation
icon
cooldown
effects/mechanic
availability context
```

Patch categories:

```text
COOLDOWN
EFFECT
MECHANIC
OTHER
```

---

## 33. Enchantment

Phù hiệu.

Revision có thể gồm:

```text
branch/tree identity
tier/position
activation (PASSIVE / ACTIVE / TALENT_UPGRADE / UNKNOWN)
cooldown (seconds, or a range when it grows with each use)
max uses per match
match time window (available from / until, in seconds)
selection rules
effects
translations
icon
```

Cách dùng, hồi chiêu, số lần dùng và mốc thời gian nằm trong jsonb `gameplay` của revision cùng
branchCode/tier/position; không có cột riêng. Revision cũ không có các khóa này đọc ra activation
UNKNOWN và các số còn lại null.

Không hard-code tree vào Hero revision; Hero/build sau này chỉ tham chiếu enchantment identity/version context.

---

# PHẦN E — AUDIT / AUTH SUPPORT

## 34. `user_profile.profile` — hồ sơ dùng chung (ADR-008)

Migration `V003__create_user_profiles.sql`; module `user` sở hữu. Thay phương án tùy chọn `access.user_account`.

| Cột | Kiểu / quy tắc |
|---|---|
| id | UUID PK |
| issuer, subject | TEXT, unique theo cặp, lấy từ JWT; không đổi |
| display_name | VARCHAR(80), bắt buộc |
| biography | VARCHAR(1000), mặc định rỗng |
| locale | VARCHAR(35), BCP 47 với mã ngôn ngữ ISO |
| time_zone | VARCHAR(64), IANA time zone |
| date_format | VARCHAR(8) NOT NULL, mặc định `AUTO`; một trong `AUTO`, `DMY`, `MDY`, `YMD`: cách người dùng muốn đọc ngày |
| currency | VARCHAR(3) nullable, mã ISO 4217; null là người dùng chưa từng chọn |
| avatar_asset_id | UUID nullable; tham chiếu qua contract media, không FK chéo module |
| public_key | UUID NOT NULL unique (V097, ADR-042): khóa thẻ hồ sơ công khai, SHA-256 của issuer + xuống dòng + subject lấy 16 byte đầu làm UUID phiên bản 8; không đổi |
| cover_asset_id | UUID nullable (V097): ảnh bìa, một ảnh `HERO_SKIN_ART` kiểm qua contract media; không FK chéo module |
| version | BIGINT > 0, optimistic version |
| created_at, updated_at | TIMESTAMPTZ |

Không lưu email, mật khẩu hoặc role. Index theo thời gian tạo, avatar và ảnh bìa. Hồ sơ được tạo ở lần lưu đầu,
không tạo chỉ vì GET hoặc đăng nhập. Tên mặc định đọc từ actor khi chưa có hồ sơ.

### `user_profile.password_change_challenge` — phiếu mã đổi mật khẩu (ADR-028)

Migration `V069__create_password_change_challenge.sql`; module `user` sở hữu. Mỗi row là một lần gửi mã 6 số
tới email tài khoản trước khi đổi/đặt mật khẩu trong Keycloak.

| Cột | Kiểu / quy tắc |
|---|---|
| id | UUID PK, trả cho client làm `challengeId` |
| issuer, subject | TEXT, lấy từ JWT; không có FK sang `profile` vì tài khoản có thể chưa lưu hồ sơ |
| code_hash | BYTEA 32 byte, SHA-256 của id phiếu và mã; không lưu mã gốc |
| status | `PENDING`, `APPLYING`, `USED`, `SUPERSEDED`, `FAILED` |
| failed_attempts | SMALLINT 0–5; đủ 5 thì phiếu không dùng được nữa |
| created_at, expires_at | TIMESTAMPTZ; hạn 10 phút sau khi tạo |
| used_at | TIMESTAMPTZ nullable, chỉ có khi `USED` |
| updated_at | TIMESTAMPTZ |

Không lưu mật khẩu, email hay token. Index `(issuer, subject, created_at DESC)` cho giới hạn tần suất và phiếu
mới nhất; index `expires_at` để xóa phiếu hết hạn quá 1 ngày. Tạo phiếu mới chuyển các phiếu `PENDING` cũ của cùng
tài khoản sang `SUPERSEDED`. Xác nhận khóa row (`FOR UPDATE`); `APPLYING` ngăn hai request dùng cùng mã đổi mật khẩu
song song. Gửi email lỗi chuyển phiếu sang `FAILED`. Phiếu `APPLYING` bị bỏ dở (ví dụ process dừng) hết tác dụng khi
quá hạn.

---
## 35. Audit event

Bảng `access.audit_event` (migration `V001__create_access_audit_event.sql`).

```text
id UUID PK
actor_issuer TEXT
actor_subject TEXT
actor_type VARCHAR(16)        HUMAN | SERVICE
action VARCHAR(64)
aggregate_type VARCHAR(64)
aggregate_id UUID
revision_id UUID NULL
before_version BIGINT NULL
after_version BIGINT NULL
reason TEXT NULL
request_id UUID NULL
occurred_at TIMESTAMPTZ
metadata JSONB NULL
```

Audit append-only: application chỉ INSERT, và trigger `trg_audit_event_append_only` chặn mọi UPDATE/DELETE ở database.

`request_id` lấy từ header `X-Request-Id` (chỉ nhận UUID, nếu không backend tự sinh).

Ghi audit bắt buộc nằm trong transaction của thay đổi được audit (`Propagation.MANDATORY`).

Không chứa token/password.

---

# PHẦN F — CONCURRENCY / CONSTRAINTS / INDEXES

## 36. Optimistic concurrency

Draft mutation dùng `version`.

Request gửi `expectedVersion`.

Update logic:

```sql
UPDATE ...
SET version = version + 1, ...
WHERE id = :id
  AND version = :expectedVersion
  AND state = 'DRAFT';
```

0 rows -> version/state conflict.

---

## 37. Row locking

Khi thao tác composition/publish phức tạp, khóa row authoring root theo thứ tự cố định để tránh race/deadlock.

Ví dụ:

```text
lock hero identity/authoring row
-> validate current draft
-> validate section refs
-> publish
```

Không giữ DB transaction trong lúc upload lên object storage hay gọi external HTTP.

---

## 38. Indexes quan trọng

### Hero

```text
hero(code)
hero_revision(hero_id, ruleset_id, revision_no DESC)
hero_revision(hero_id, ruleset_id, publication_sequence DESC)
partial unique draft index
profile_translation(profile_revision_id, locale)
skill snapshots by revision/order
skin snapshots by revision/order
```

### Patch

```text
region(code)
ruleset(code)
patch_variant(ruleset_id, ruleset_ordinal DESC)
patch_release(region_id, effective_at DESC)
patch_change_index(patch_variant_id, owner_domain, sort_order)
```

### Media

```text
media_asset(semantic_type, lifecycle_state)
media_asset_version(asset_id, version_no DESC)
media_asset_version(sha256)
media_rendition(asset_version_id, rendition_code)
media_usage_index(asset_id, usage_scope)
```

### Search

Không thêm trigram/full-text index trước khi có query thật và đo execution plan. Khi cần search localized name, cân nhắc normalized search column/trigram theo locale.

---

## 39. Data retention

Xóa ảnh không còn tham chiếu (01/11/2026): `media.media_asset.deleted_at` đánh dấu khi đã xóa bytes và purge CDN.
Giữ hàng asset/version/source để phục vụ audit; không tái sử dụng UUID hoặc URL cũ. `media.media_deletion` lưu
asset UUID, phiên bản yêu cầu, danh sách object key/URL đã chốt, trạng thái PREPARED/ORIGIN_DELETED/COMPLETE,
mã lỗi gần nhất, thời hạn giữ lượt xử lý, thời điểm yêu cầu/hoàn tất và optimistic version. Bản ghi tiến trình
không chứa credential. Community lưu `tournament.retired_media_asset(id, retired_at)` để ngăn gắn lại ảnh đã
được chấp thuận xóa; danh tính và dữ liệu tham chiếu vẫn do mỗi service sở hữu riêng.

### Published revisions

Không hard delete trong normal admin flow.

### Media old versions

Giữ nếu historical content/revision vẫn cần tái tạo hoặc audit. Storage lifecycle có thể archive tier nhưng không xóa khi còn reference cần thiết.

### Draft

Discarded draft có thể retention policy sau này, nhưng audit/history requirement phải được chốt trước khi purge.

### Upload orphan

Upload session expired + object không gắn READY version có thể được maintenance job dọn.

---

## 40. Flyway migration strategy

Mỗi thay đổi schema có migration, không sửa migration đã chạy production.

Ví dụ naming:

```text
V001__create_patch_core.sql
V002__create_media_core.sql
V003__create_hero_identity.sql
V004__create_hero_sections.sql
V005__create_hero_revision.sql
V006__create_patch_changes.sql
...
```

Nếu cấu hình nhiều locations theo module:

```text
db/migration/patch
db/migration/media
db/migration/hero
...
```

cần bảo đảm global version ordering deterministic.

Migration production không chứa fixture game data ngẫu nhiên.

Seed/dev fixture dùng riêng test/dev mechanism.

---

## 41. Backup/restore

Phải backup **cả PostgreSQL và object storage**.

Database restore nhưng mất media bytes không tạo được hệ thống hoàn chỉnh.

Cần kiểm thử định kỳ:

```text
DB restore
Object store restore/version recovery
Consistency check media metadata <-> object storage
```

Không tuyên bố RPO/RTO cho đến khi có phép đo thật.

---

## 42. Invariants quan trọng cần test ở DB/application

1. Hero code unique.
2. Một DRAFT/hero/ruleset tối đa.
3. Published revision immutable.
4. Section revision thuộc đúng hero.
5. HeroRevision không compose section của hero khác.
6. MediaAsset currentVersion phải thuộc chính asset đó và ở trạng thái có thể activate.
7. MediaAssetVersion không overwrite bytes.
8. PatchVariant ordinal unique trong ruleset.
9. RegionRulesetAssignment không overlap trái phép.
10. PatchRelease ruleset phù hợp region tại effective time.
11. PatchChangeSet `toRevision` thuộc đúng subject/ruleset/variant context.
12. Content correction không tự trở thành game patch change.
13. Nâng quality cùng artwork không tạo HeroRevision.
14. Artwork semantic mới tạo MediaAsset mới.
15. Region/Locale không dùng thay Ruleset.
16. Slug công khai không bị xóa, không bị sửa ngoài `retired_at`, không giao cho mục khác (V093, ADR-039).

---

## 43. Sơ đồ quan hệ tổng quát

```mermaid
erDiagram
    HERO ||--o{ HERO_REVISION : has
    HERO_REVISION }o--|| HERO_PROFILE_REVISION : composes
    HERO_REVISION }o--|| HERO_OVERVIEW_RATING_REVISION : composes
    HERO_REVISION }o--|| HERO_COMBAT_STATS_REVISION : composes
    HERO_REVISION }o--|| HERO_SKILL_SET_REVISION : composes
    HERO_REVISION }o--|| HERO_SKIN_SET_REVISION : composes
    HERO_REVISION }o--|| HERO_MEDIA_BINDING_REVISION : composes

    MEDIA_ASSET ||--o{ MEDIA_ASSET_VERSION : versions
    MEDIA_ASSET_VERSION ||--o{ MEDIA_RENDITION : renditions

    GAME_PATCH ||--o{ PATCH_VARIANT : variants
    GAMEPLAY_RULESET ||--o{ PATCH_VARIANT : targets
    PATCH_VARIANT ||--o{ PATCH_RELEASE : releases
    REGION ||--o{ PATCH_RELEASE : receives
    REGION ||--o{ REGION_RULESET_ASSIGNMENT : assigned
    GAMEPLAY_RULESET ||--o{ REGION_RULESET_ASSIGNMENT : used_by

    PATCH_VARIANT ||--o{ HERO_PATCH_CHANGE_SET : changes
    HERO ||--o{ HERO_PATCH_CHANGE_SET : subject
```

Cross-module MediaAsset references trong diagram là logical references dù database implementation có thể không tạo cross-schema FK.

## Bổ sung V009 — Mùa xếp hạng

`patch.ranked_season`: id UUID, region_id, code, display_name, season_year/season_number tùy chọn, starts_at và ends_at. Unique (region_id, code), end > start, exclusion constraint ngăn khoảng mùa chồng lấn theo thị trường. Không seed mùa chưa xác minh. `patch.patch_release.season_id` nullable tham chiếu mùa. Backend kiểm tra cùng thị trường và effectiveAt nằm trong mùa khi gán. Không chỉnh các migration V000–V008 đã áp dụng.

## V010 — mốc dữ liệu Hero đã quan sát

V010 bổ sung DATA_BASELINE vào constraint cause của hero_revision. Không đổi hoặc suy đoán mốc cho dữ liệu legacy. Không sửa migration cũ. DATA_BASELINE tạo qua luồng mới luôn có effective_from_patch_variant_id; section chưa biết chỉ nằm trong draft, publication vẫn giữ validation đầy đủ.

ruleset_ordinal là thứ tự so sánh, không phải ID hay tên mùa. Chèn trước một variant dịch các ordinal từ vị trí đó theo thứ tự giảm dần trong cùng transaction khóa ruleset để giữ unique constraint. Các FK vẫn dùng UUID, không thay đổi liên kết revision/release. Thứ tự tương đối của các variant đã tồn tại không đổi, trừ chỗ của bản thử nghiệm chưa ra mắt (ADR-091).


### Bảng `hero.import_job`

V016 bổ sung `notification_dismissed boolean NOT NULL DEFAULT false`. Cờ thuộc chủ tác vụ (`owner_issuer` + `owner_subject`) và chỉ được bật khi `completed = total`; không xóa yêu cầu, kết quả hay lịch sử import.

Migration V011 lưu tác vụ import: `id` (UUID, khóa chống gửi trùng), `owner_issuer`, `owner_subject`, `owner_type`, `request_json`, `results_json`, `completed`, `total`, `created_at`, `updated_at`. JSON chứa danh sách yêu cầu nhập và kết quả từng dòng theo thứ tự. Không lưu credentials. Tiến trình và thay đổi tướng commit trong cùng giao dịch. Khóa tác vụ chỉ tồn tại trong giao dịch; không cần phục hồi lease sau sự cố.

## Tổng quan phát hành

Tổng quan admin tái sử dụng bảng JPA hiện có trong module patch, không lưu cờ current có thể lỗi thời theo thời gian. Trạng thái mùa/release được tính tại một thời điểm backend chung và trả về asOf. Không thêm migration cho màn hình tổng quan hoặc chỉ số độ đầy đủ bản dịch; chỉ số được tính từ snapshot, không được lưu như trạng thái duyệt.


## Mùa dùng chung và lịch thị trường (16/10/2026)

Quyết định này thay thế mô hình mùa thuộc region trong các mục bổ sung trước.
Mùa là danh mục chung, có mã, tên, năm/số mùa tùy chọn và ordinal. Ngày tạo, tên mã,
ngôn ngữ không quyết định thứ tự. Khi tạo có thể chèn trước một mùa hoặc nối cuối.
Patch variant gắn trực tiếp season_id; tạo patch theo mùa đồng thời tạo game_patch và
variant trong một transaction. Backend đặt ordinal xuyên suốt ruleset, chèn trước patch
trong cùng mùa hoặc cuối mùa (trước patch đầu mùa sau). Không sửa snapshot đã nhập.

Lịch mùa chuyển sang season_schedule (season_id, region_id, starts_at, ends_at), unique
mùa/thị trường và không chồng khoảng theo thị trường. Một mùa có nhiều lịch. Patch release
vẫn là ngày áp dụng theo thị trường, phải nằm trong lịch mùa của patch, đúng ruleset được
thị trường sử dụng, không đảo thứ tự gameplay. Mùa/patch chưa có lịch vẫn hiện ở admin.
Current tính theo thời gian server và thị trường, không theo ngày tạo hay ordinal lớn nhất.

V012 giữ ID và dữ liệu lịch cũ; mùa cũ khác ID không tự gộp khi chưa xác minh tương đương.
Mã mùa cũ bị trùng được thêm UUID để bảo toàn; variant chỉ tự gắn mùa nếu các release
của nó cùng một mùa. Trường hợp chưa rõ nằm ở nhóm patch cũ chưa gắn mùa.
Ruleset aov-vn đổi mã thành aov-standard, giữ ID; nếu cả hai mã tồn tại thì migration
báo xung đột và rollback, không tự gộp dữ liệu.

API: GET admin/seasons không cần regionId; POST nhận code, displayName, seasonYear?,
seasonNumber?, beforeSeasonId?. POST admin/seasons/{id}/schedules nhận regionId,
startsAt, endsAt. POST admin/season-patches nhận seasonId, rulesetId, beforeVariantId?,
patch:{code,translations:[{locale,title,summary,description?}]}, trả id của variant.
Quyền tạo mùa/patch/lịch mùa là patch:write, phát hành patch vẫn cần patch:publish.
Publication overview trả seasons chung, seasonSchedules riêng và variants.seasonId.

Nhập/tạo tướng chọn mùa và patch, không bắt chọn thị trường hay lịch phát hành.
GET admin/heroes/import/contexts?seasonId= trả context của variant DRAFT/PUBLISHED.
Request dùng contextId; alias releaseId và lookup lịch cũ được giữ cho job đã nhận trước
nâng cấp. Context mới có regionId/regionCode/effectiveAt null. Dữ liệu có thể soạn trước
khi phát hành; publish tướng vẫn yêu cầu variant đã publish. BASELINE vẫn chỉ là trạng thái
quan sát, không tự tạo lịch sử thay đổi. API contexts có regionId vẫn phục vụ client cũ.


## Độ chính xác ngày/giờ lịch phát hành (16/10/2026)

V013 giữ nguyên timestamp cũ. Release mới nhận đúng một trong effectiveAt (ISO instant)
và effectiveOn (YYYY-MM-DD). Ngày không có giờ được lưu DATE, effective_at null, status DRAFT;
không tự áp dụng vào nửa đêm. POST admin/patch-releases/{id}/confirm (patch:publish) xác nhận
đang áp dụng ở thời điểm server, chỉ khi ngày đã tới, đúng ruleset/lịch mùa và không đảo thứ tự.
Từ 26/11/2026, ngày phát hành trước hôm nay theo múi giờ thị trường là bản ghi lịch sử: mốc kích hoạt
và confirmed_at là đầu ngày đó (hoặc giờ mở mùa của thị trường nếu mùa mở muộn hơn trong chính ngày đó), để lưu trữ các mùa cũ được xác nhận sau mà vẫn đúng thứ tự; chỉ bản có
ngày là hôm nay lấy thời điểm server. Admin xác nhận một lượt mọi bản chờ của thị trường, cũ trước.
Ghi confirmed_at và mốc kích hoạt nội bộ effective_at; không biến thời điểm xác nhận thành
thời điểm phát hành được nguồn công bố. Gọi lại xác nhận thành công là idempotent.
Overview trả effectiveAt null khi có effectiveOn, confirmedAt riêng; phase AWAITING_CONFIRMATION
trước xác nhận. Nguồn lịch sử chỉ biết ngày vẫn xem/nhập dữ liệu được mà không cần xác nhận
rằng patch cũ đang áp dụng hiện tại.

Lịch mùa nhận đúng một startsAt/startsOn và một endsAt/endsOn. startsOn/endsOn được lưu
DATE; ngày kết thúc không có giờ được hiểu bao gồm cả ngày đó. Khoảng kiểm tra chồng lấn
nội bộ dùng ranh giới ngày theo múi giờ thị trường, không phải giờ diễn ra đã xác minh.
Overview không trả các ranh giới suy ra như timestamp sự kiện. Lịch mùa chỉ có ngày có
phase RECORDED, không được tự khẳng định là current từ giờ suy ra.
Frontend hiển thị ngày nếu chỉ có DATE, ngày kèm giờ nếu có timestamp, không thêm nhãn
“Chưa rõ giờ”. Form có ngày và giờ tùy chọn; giờ nhập theo múi giờ thiết bị được hiển thị
ngay dưới ô. Ngày thuần không dịch theo múi giờ người xem.

### Lịch mùa chưa biết ngày kết thúc (V014)

Ngày kết thúc mùa là tùy chọn. Thiếu ngày kết thúc nghĩa là chưa xác định, không tự suy ra
mùa đang diễn ra vô thời hạn. POST lịch mùa cập nhật bản ghi hiện có theo mùa/thị trường,
cho phép bổ sung ngày kết thúc sau. Ràng buộc chống chồng lấn áp dụng cho các lịch đủ hai mốc.
Patch có thể ghi nhận trước khi có lịch mùa; khi lịch mùa đã có, kiểm tra các mốc đã biết.
Form lịch dùng panel bên phải trên desktop, từ dưới trên mobile; bộ chọn lịch thống nhất,
chỉ hiện nhập giờ khi chọn Thêm giờ. Ngày không có giờ vẫn giữ độ chính xác theo ngày.
### Bản nháp thiếu dữ liệu khi import

Bản nháp được thiếu vai trò tướng và mô tả kỹ năng. Mô tả chưa có được lưu chuỗi rỗng,
không tự tạo nội dung. Tên, mã nhận diện, kiểu dữ liệu và tính hợp lệ của ảnh vẫn được kiểm tra.
Preview trả cảnh báo rõ vai trò còn thiếu, mã kỹ năng và ngôn ngữ thiếu mô tả. Khi xuất bản,
backend bắt buộc vai trò và mô tả kỹ năng, trả errors[] gồm đường dẫn trường thiếu.
Quy định này thay thế yêu cầu vai trò bắt buộc ngay khi tạo/import bản nháp trước đây.
### Phiên upload import (V015)

Bảng `hero.upload_session`: UUID id, owner_issuer, owner_subject, state_json text tối đa 5 MB, version bigint, updated_at. Dữ liệu phiên gồm manifest đã ánh xạ và checkpoint assetId/uploadId/completed; không lưu file bytes, token hay URL ký. Phiên được báo cáo như tham chiếu media DRAFT để không bị dọn khi đang dở. Xóa phiên sau khi backend nhận job cùng UUID; lịch sử chuyển sang import_job.

### Read model danh mục tướng theo thay đổi gameplay

Danh mục tướng admin có read model JPA trên các bảng hero hiện có, không thêm schema hay cột
cho `lastEditedAt` hoặc phân loại thay đổi. Lần sửa tính từ hero.created_at và hero_revision.updated_at;
thay đổi gameplay đọc từ hero_patch_change_set và sáu bảng change_kind, bất biến sau ghi nhận.
Phạm vi mùa/thứ tự patch lấy qua hợp đồng công khai module patch, không join entity internal giữa module.
Các mapping classification chỉ đọc và truy vấn theo nhóm ID change set của trang.

### Không gian ảnh nhân vật và bậc trang phục (V017)

Ảnh chính của tướng vẫn nằm trong `hero.hero_media_binding`, ba vai trò HEAD, PORTRAIT,
SPLASH. Ảnh chính của trang phục nằm trong `hero.hero_skin_snapshot`: `head_asset_id`,
`portrait_asset_id`, `art_asset_id` (cover/SPLASH). Các cột UUID là tham chiếu logical asset;
module hero không đọc bảng media và không tạo FK sang schema media.

Hai bảng ứng viên ảnh:

| Bảng | Khóa và nội dung |
|---|---|
| `hero.hero_image_option` | PK `(media_binding_revision_id,media_role,image_order)`; asset_id, label nullable 255 ký tự; unique `(media_binding_revision_id,media_role,asset_id)` |
| `hero.skin_image_option` | PK `(skin_set_revision_id,skin_key,media_role,image_order)`; asset_id, label nullable 255 ký tự; unique theo section/skin/role/asset; FK nội bộ tới snapshot trang phục |

Mỗi vai trò tối đa 200 ảnh, `image_order` 0–199. Ảnh chính có thể đồng thời có mặt trong danh sách
ứng viên; dữ liệu cũ không có danh sách vẫn hợp lệ. Chuyển ảnh chính giữ lại ảnh cũ trong danh sách.
Các file `-1`, `-2` có asset/label riêng, kể cả khi bytes giống nhau. Trigger section bất biến áp dụng
cho cả hai bảng: không sửa nội dung đã xuất bản. MediaUsageProvider báo cáo ảnh chính lẫn ứng viên.

`hero.skin_badge` là danh mục nhãn dùng chung: UUID id, code VARCHAR(64) unique, kind
UNKNOWN/RARITY/EVENT, version, created_at, updated_at. `hero.skin_badge_translation` có PK
`(badge_id,locale)`, display_name VARCHAR(255), icon_asset_id UUID nullable. Tên và **icon cùng thuộc
một bản dịch**; không đặt icon chung trên bảng cha. Semantic ảnh là SKIN_BADGE. Media usage dùng
badge UUID, revisionId null, phạm vi CURRENT và role `BADGE_ICON:<locale>`.

Migration chỉ đưa các rarity_code đã tồn tại vào danh mục UNKNOWN, không tạo tên/icon giả. Khi ghi
bản nháp có mã bậc mới, mã được đăng ký UNKNOWN trong cùng transaction; chưa bắt buộc FK từ các
snapshot lịch sử tới danh mục. Bản dịch cập nhật bằng optimistic version trên badge; các ngôn ngữ
khác phải được giữ trong payload. Danh mục này không phải section revision của gameplay.

### Nhóm bậc/chủ đề trang phục (V018)

`hero.skin_badge_group`: UUID id, code VARCHAR(64) unique, kind RANK/THEME, version, created_at,
updated_at. `hero.skin_badge_group_translation`: PK `(group_id,locale)`, display_name VARCHAR(255),
FK nội bộ tới nhóm. `hero.skin_badge.group_id` nullable tham chiếu nhóm; mỗi nhãn có một nhóm hiển
thị chính. Không có nhóm thật mang mã __ungrouped; đó là read model tổng hợp các nhãn group_id=null.

Nhóm là metadata tổ chức, không phải section gameplay và không làm thay đổi rarity_code hay loại
nhãn đã có. Tên nhóm hỗ trợ bản dịch, cùng chuỗi dự phòng exact locale → en-US → vi-VN → locale
đầu tiên. Thêm/sửa nhóm có audit và expectedVersion; chuyển nhóm tăng version của nhãn. Sửa tên/icon
nhãn bằng hợp đồng cũ giữ nguyên group_id, tránh client/import cũ vô tình bỏ nhóm.
### Alias sau chuẩn hóa mã ảnh và nhân vật

ADR-010 bổ sung hero.hero_code_alias (legacy_code → hero_id), hero.skin_key_alias
(hero_id,legacy_key → skin_key), hero.skin_badge_code_alias (legacy_code → badge_id) và
hero.image_file_alias (asset_id,legacy_name,file_name). Alias chỉ chuyển định danh; UUID và
nội dung bản đã xuất bản không đổi. Khóa ngoại của snapshot/bản dịch/ứng viên trang phục cập
nhật đồng bộ khi migration đổi khóa chính. Trigger bảo vệ nội dung vẫn bật sau migration.

hero.identifier_namespace giữ hàng khóa skin-badge để tuần tự hóa cấp mã nhãn tự động qua JPA.
Tên ảnh nhập lại bằng đường dẫn/mã cũ vẫn nối asset đã có; không di chuyển object key assets/.

## Kho trang bị — migration V024

Mỗi schema `item`, `arcana`, `spell`, `enchantment` có ba bảng riêng: identity cùng tên module,
`<module>_revision` và `<module>_translation`. Không có bảng entity đa hình dùng chung.

- Identity: UUID, code duy nhất, thời điểm và actor tạo.
- Revision: owner_id, ruleset_id, revision_no, state, version, publication_sequence, published_at,
  cause, effective_from_patch_variant_id, source_revision_id, icon_asset_id, gameplay JSONB có
  kiểu riêng của module, thời điểm và actor tạo/sửa. Chỉ một DRAFT cho mỗi owner/ruleset.
- Translation: UUID, revision_id, locale, name, summary, description, stat_labels, variant_labels
  và effects. Các trường effects là nội dung được dịch, không phải thông số gameplay.
- Spell translation có thêm target_key: chuỗi rỗng cho phụ trợ, key trạng thái cho bản dịch biến
  thể. Gameplay của phụ trợ không chứa nội dung dịch của các trạng thái.

JSONB gameplay chứa cấu trúc nhỏ của từng catalog và danh sách chỉ số/tọa độ/thành phần đã định
nghĩa bằng DTO Java có kiểu; mảng translations luôn rỗng trong cột này. Gameplay của trang bị có
thêm `effects` (ADR-033): phần gameplay của từng hiệu ứng theo thứ tự mô tả, gồm cách dùng, hồi
chiêu, số lần cộng dồn và các chỉ số hiệu ứng cho thêm. Không có cột hay migration riêng; revision
cũ thiếu khóa này đọc ra danh sách rỗng. Chúng không dùng như kho
trường tự tạo. API không cho tạo cột mới. Trigger chặn sửa/xóa revision PUBLISHED và chặn ghi
bản dịch thuộc revision PUBLISHED; publication luôn có published_at và sequence. Yêu cầu patch
context áp dụng như dưới đây, không thay đổi các migration đã triển khai.

### Slug công khai của kho trang bị (V093, ADR-039)

V093 tạo `item.item_slug`, `arcana.arcana_slug`, `spell.spell_slug`, `enchantment.enchantment_slug`, mỗi bảng trong
schema của module, cùng cột và ràng buộc như `hero.hero_slug` (mục 4):

- `owner_id` UUID NOT NULL, FK tới identity của module (`item.item`, `arcana.arcana`, `spell.spell`,
  `enchantment.enchantment`); `locale`, `slug` (VARCHAR(120), CHECK `^[a-z0-9]+(-[a-z0-9]+)*$`), `retired_at`,
  `created_at`, `created_by_issuer`, `created_by_subject`, `version`.
- `UNIQUE (locale, slug)` trên mọi dòng của bảng, kể cả slug đã thôi dùng. Unique một phần
  `uq_<bảng>_current (owner_id, locale) WHERE retired_at IS NULL`; index `ix_<bảng>_owner (owner_id)`.
- Trigger `trg_<bảng>_guard` (`<schema>.guard_<bảng>()`): chặn DELETE và chặn UPDATE đổi cột khác ngoài `retired_at`,
  `version`.
- Slug là duy nhất trong một loại: một trang bị và một phụ trợ có thể cùng slug. Application kiểm tra thêm rằng slug
  không trùng mã của mục khác cùng loại, và mã của mục mới không trùng slug đã lưu của mục khác cùng loại.
- Chỉ những mục có revision `PUBLISHED` mới có slug, kể cả revision của patch mà lịch phát hành còn chờ. Tên `en-US`
  lấy từ `<module>_translation` của revision đã xuất bản mới nhất (phụ trợ: `target_key = ''`; mục đã công khai: chỉ
  revision người đọc thấy được), không thì từ cấu hình tham chiếu; slug tạo xong không đổi theo tên.

### Dữ liệu nền Kho trang bị chưa rõ patch (V034)

V034 đổi CHECK publication của `item.item_revision` và `spell.spell_revision`: cho phép patch
null với cause DATA_BASELINE, hoặc CONTENT_CORRECTION/TRANSLATION_UPDATE có source_revision_id.
Source vẫn dùng FK; application kiểm tra source đã PUBLISHED trong cùng ruleset và kế thừa đúng
ngữ cảnh. GAME_PATCH không được PUBLISHED nếu thiếu patch. Arcana và Enchantment giữ CHECK cũ.
Không sửa dữ liệu hoặc đoán mùa/ngày cho các bản ghi đang có; trigger bất biến vẫn giữ nguyên.

Baseline chưa rõ mốc có ordinal dự phòng 0 trong read model hiện hành, không tạo change set,
không thay đổi trạng thái rà soát của bất kỳ patch nào. Khi biết lịch sử, tạo snapshot gameplay
có patch thật và ghi change set dùng baseline làm nguồn; snapshot nguồn vẫn giữ patch null.

Danh mục `item.item_category` và `enchantment.enchantment_branch` có code, version, display_order,
icon_asset_id, background_asset_id, color; bảng `_translation` tương ứng chứa locale/name/
description/suitability. `item.recipe_graph_lock` có đúng một hàng khóa JPA để kiểm tra và ghi
đồ thị ghép đồ nguyên tử giữa nhiều người biên tập. Media UUID không dùng khóa ngoại liên schema;
kiểm tra semantic type/trạng thái qua hợp đồng Media.

### Phụ trợ lưu trữ và sự kiện loại bỏ (V025)

Ngoại lệ kiểm tra publication của spell_revision: effective_from_patch_variant_id được
null khi gameplay.legacy=true, availability=REMOVED và cause khác GAME_PATCH. Published
revision/bản dịch vẫn bất biến; publication_sequence và published_at vẫn bắt buộc.

spell.spell_removal: UUID id, spell_id, ruleset_id, revision_id, patch_variant_id, source_url
(max 2048), notes (max 4000), recorded_at và actor. Unique (spell_id,patch_variant_id).
FK nội bộ tới identity/revision và context patch; service kiểm tra published và cùng
ruleset. Sự kiện được bổ sung riêng, không đổi applicability của snapshot lưu trữ.

### Changelog kho trang bị và đánh giá tổng thể tướng

V026 tạo `<module>.<module>_patch_change_set` riêng cho item, arcana, spell, enchantment.
Bảng chứa owner_id, ruleset_id, patch_variant_id, from_revision_id nullable, to_revision_id,
kinds JSONB, translations JSONB (locale/text, tách khỏi gameplay), source_url và actor/thời điểm.
Unique(owner_id,patch_variant_id); trigger từ chối UPDATE/DELETE. V132 cho UPDATE khi patch là bản thử nghiệm chưa thị
trường nào có (`test_opened_on` có giá trị và không có release `SCHEDULED` đã tới giờ ở thị trường `ACTIVE`), miễn id,
owner, ruleset và patch giữ nguyên: số của bản thử nghiệm còn đổi cho tới ngày ra mắt (ADR-052). Projection đọc bổ sung các mốc nền
và GAME_PATCH chưa phân loại từ revision; không ghi bản sao cho patch không thay đổi.
REMOVED giữ snapshot quá khứ nhưng loại khỏi phân giải public từ patch đó; ADDED sau đó có thể khôi phục.
V129 cho `patch_variant_id` của `item.item_patch_change_set` được trống, chỉ khi `kinds = ["REMOVED"]`: trang bị bị bỏ
trước bản đầu tiên Wiki có (ADR-083), mỗi trang bị một lần trong một ruleset (unique một phần `item_undated_removal`).
V133 thêm tiếng Trung (Đài Loan), Thái và Indonesia vào câu tóm tắt của mọi lần bỏ trang bị, không đổi chữ đã ghi.
V135 ghi thời gian tồn tại của hai phụ trợ mùa `la-chan-sinh-menh` và `tu-bao-bon`: mỗi phụ trợ có một dữ liệu nền gắn bản
2026-01-07, một thay đổi `ADDED` ở bản đó và một thay đổi `REMOVED` ở bản 2026-06-26 (ADR-065). Hồ sơ lưu trữ cũ giữ
nguyên, bản nháp chưa gắn bản của `tu-bao-bon` chuyển sang `DISCARDED`. Database không có hai phụ trợ hoặc hai bản này thì
không đổi gì.
V136 làm tương tự cho phụ trợ mùa `vien-binh-lien-hiep` của nửa cuối 2025: ba snapshot cho ba bản đã đặt số liệu của nó
(2025-06-19, 2025-07-31, 2025-12-18), thay đổi `ADDED`, `BUFF`, `NERF` ở ba bản đó và `REMOVED` ở bản 2026-01-07. Thiếu một
trong bốn bản thì không đổi gì.
V138 làm tương tự cho phụ trợ `cam-tru`: một dữ liệu nền gắn bản đầu tiên Wiki có (2021-01-19), chép nguyên tên và mô tả
của hồ sơ lưu trữ, và một thay đổi `REMOVED` ở bản 2022-01-24. Thiếu một trong hai bản thì không đổi gì.
Query tổng hợp chỉ qua public contract CatalogChangeProvider; không truy cập bảng của module khác.
V027 tạo hero.hero_patch_assessment, PK change_set_id, kind, version và actor/thời điểm cập nhật.
Đánh giá tổng thể là metadata biên tập có optimistic version và audit, độc lập các typed immutable events.
Không backfill đánh giá tổng thể bằng hợp các nhãn con.
V064 thêm `RELEASE` vào `kind` của đánh giá tổng thể, dùng cho change set đánh dấu tướng ra mắt (ADR-016).
V077 tạo `hero.hero_patch_change_position`: PK `change_set_id` (FK tới change set), `position` ≥ 0, `lock_version`
và actor/thời điểm cập nhật. Đây là thứ tự biên tập viên chọn cho các tướng của một variant, dùng chung cho Admin và
trang patch công khai; change set vẫn bất biến. Đọc theo `position` tăng dần; change set chưa có vị trí (ghi sau lần
sắp xếp gần nhất) đứng đầu, mới trước cũ, như thứ tự mặc định trước đây.
V078 thay `hero.guard_change_history()`: trigger vẫn chặn UPDATE/DELETE trên các bảng lịch sử change set, trừ khi
transaction đã bật `set_config('hero.change_history_rewrite', 'on', true)`. Cờ này chỉ sống trong transaction và chỉ
API sửa change set đã ghi bật nó (03, mục sửa change set). Lần sửa thay bản dịch tóm tắt của các
locale được gửi và ghi lại toàn bộ dòng thay đổi; hero, variant, nguồn, revision, cờ ra mắt, đánh giá tổng thể và vị trí
giữ nguyên. Mô tả "trước khi đổi" chuyển sang dòng MECHANIC mới đầu tiên có cùng `mechanic_key`, không còn dòng nào
cùng khóa thì bị xóa theo dòng cũ.
V095 tạo `hero.hero_patch_change_reason`: PK (`change_set_id`, `locale`), `reason` 1–4.000 ký tự sau khi bỏ khoảng
trắng, `version` > 0 (khóa lạc quan, bắt đầu từ 1) và actor/thời điểm cập nhật. Đây là "Lý do chỉnh sửa" của bài cập
nhật chính thức, văn bản biên tập cạnh change set bất biến như đánh giá tổng thể, nên sửa và xóa được kể cả khi các
dòng thay đổi đã khóa. Không có dòng nghĩa là bài chính thức không ghi lý do cho tướng đó.
V134 tạo `hero.hero_change_text` (ADR-094): PK (`locale`, `digest`), `source` là câu tiếng Việt, `digest` là SHA-256 của câu
sau khi bỏ khoảng trắng hai đầu, `text` là chữ của câu ở locale đó, kèm actor/thời điểm cập nhật; `locale` khác `vi-VN`. Bảng
không trỏ tới change set nào: tóm tắt, lý do, tên cơ chế, mô tả và giá trị viết bằng chữ của mọi change set tìm bản dịch theo
chính câu của mình. Cùng migration này thêm các ngôn ngữ còn thiếu cho ba lần đổi phù hiệu chỉ có tiếng Việt, như V133.

### V028 — Rà soát nhập liệu patch

`patch.patch_data_review`: một dòng cho mỗi patch variant, trạng thái `IN_PROGRESS` / `COMPLETE`, phiên bản để chống ghi đè, thời điểm hoàn tất và người cập nhật. Không tạo snapshot giả cho các mục giữ nguyên. Thay đổi gameplay mới tự chuyển trạng thái về đang rà soát trong cùng giao dịch.


## Thuật ngữ dùng chung — V029 (2026-10-20)

V087 (28/11/2026) thêm thuật ngữ cho mọi chỉ số trên màn Thuộc tính (Máu tối đa, Năng lượng, Tầm đánh, Xuyên giáp,
Xuyên giáp phép, Tỷ lệ chí mạng, Sát thương chí mạng, Hút máu, Hút máu phép, Kháng hiệu ứng, Hồi máu mỗi 5 giây, Hồi năng
lượng mỗi 5 giây) và viết lại mô tả của các thuật ngữ chỉ số V029 khi mô tả còn đúng câu seed. Tên trang bị trong mô tả
thành tham chiếu `<ref=item:id>` theo `item.item.code` nếu trang bị có trong DB, không thì để tên thường.

V092 (28/11/2026) thêm cột `terminology.entry.in_glossary` và đặt `false` cho 47 từ V088 thêm để dịch bài Stream (hạng,
quái lớn, đường, vai trò, giai đoạn trận, tiếng lóng): chúng không phải thuật ngữ của Wiki nhưng việc dịch vẫn dùng. Chỉ từ
do V088 tạo (`auto_match = false`) mới bị ẩn; biên tập viên bật lại được trong Admin.

Schema `terminology` gồm:

- `configuration`: UUID cố định của cấu hình chung, `version`, `auto_recognize`, `fallback_locale`, `updated_at`.
- `entry`: UUID nội bộ, `kind`, `reference_key`, `icon`, `auto_match`, `display_order`, `in_glossary` (mặc định
  `true`; `false` thì trang Thuật ngữ của Wiki không liệt kê), JSONB `display` và `destinations`. Unique `(kind, reference_key)`; `reference_key` giữ nguyên ID/slug trong thẻ `<ref>` cũ.
- `translation`: UUID, `entry_id` (FK nội bộ), `locale`, `name`, `description`, JSONB `aliases`.
  Unique `(entry_id, locale)`; bản dịch tách khỏi tùy chỉnh hiển thị dùng chung.
- `term_slug` (V093, ADR-039): slug công khai theo ngôn ngữ của thuật ngữ, cùng cột, ràng buộc và trigger như
  `hero.hero_slug` (mục 4), trừ cột chủ: `reference_key` VARCHAR(128) NOT NULL, không có khóa ngoại, vì `entry` được
  ghi lại với UUID mới mỗi lần lưu cấu hình. `UNIQUE (locale, slug)` trên mọi dòng; unique một phần
  `uq_term_slug_current (reference_key, locale) WHERE retired_at IS NULL`; index `ix_term_slug_owner (reference_key)`;
  trigger `trg_term_slug_guard` (`terminology.guard_term_slug()`) chặn DELETE và UPDATE ngoài `retired_at`, `version`.
  Chỉ `entry` có `kind = 'term'` và `in_glossary = true` mới được tạo slug. Thuật ngữ bị bỏ khỏi cấu hình vẫn giữ dòng
  và slug của nó không giao cho thuật ngữ khác.
- `term_clip` (V123, ADR-070): clip minh họa của một thuật ngữ. `reference_key` VARCHAR(128) unique, không có khóa ngoại
  (cùng lý do như `term_slug`); `video_asset_id`, `still_asset_id` là tham chiếu mềm tới asset `TERM_CLIP` của Media, Media
  hỏi module này trước khi xóa asset; `speed` NUMERIC(4,2) > 0 là tốc độ so với game (4 là tua nhanh 4 lần, 0,6 là phát
  chậm); `captions` JSONB `[{locale, sides:[{title, detail?, value, unit?}]}]`, một hoặc hai `sides`, mọi ngôn ngữ cùng số
  `sides`; `lock_version`, `updated_at`, `updated_by_issuer`, `updated_by_subject`.

V029 tạo 16 thuật ngữ tiếng Việt từ danh mục khởi đầu hiện có. Không thay migration đã áp dụng.
Cập nhật toàn bộ cấu hình trong một transaction, khóa cấu hình chung và kiểm tra version. Audit không
lưu toàn văn nội dung; lưu phiên bản trước/sau và số mục. Dữ liệu tướng/trang bị và ảnh gốc vẫn do
module tương ứng sở hữu; tham chiếu không sao chép revision hoặc thay khóa của các module đó.


### V030 — Mở rộng nhóm tham chiếu

Ràng buộc kind của `terminology.entry` cho phép thêm `enchantment`, `arcana`, `spell`.
Bản dịch/cách hiển thị dùng lại các bảng hiện có, không sao chép dữ liệu gameplay hoặc ảnh của
module gốc. Không sửa migration V029 đã áp dụng.

### V031–V032 — Cache và projection danh mục tham chiếu

`platform.catalog_cache_epoch` có đúng một dòng (`id = 1`), `epoch BIGINT > 0`. Mỗi transaction
ghi catalog có audit tăng epoch một lần trước commit, sau khi flush JPA. Epoch thuộc cùng transaction
với thay đổi; rollback không làm tăng epoch. Không lưu dữ liệu gameplay hoặc JSON cache trong bảng này.
Mỗi lookup cache đọc epoch từ DB chính; Redis key chứa epoch để request cũ hoặc Redis phục hồi không
làm sống lại dữ liệu đã hết hiệu lực. Xem ADR-012.

V032 thêm index có điều kiện `state <> 'DISCARDED'` trên revision của Hero, Item, Arcana, Enchantment,
Spell: `(ruleset_id, owner_id/hero_id, revision_no DESC)`. Truy vấn tham chiếu giới hạn theo ruleset
và lấy scalar projection tên/bản dịch/asset ID; không hydrate toàn bộ section hoặc gameplay JSON.
Media lấy asset và current version theo lô, tối đa hai truy vấn cho một tập ID không rỗng.


### Thư viện ảnh kỹ năng — V033 (2026-10-20)

`hero.hero_skill_image` giữ UUID `id`, `hero_id`, `skill_key` nullable, `source_slot` 0–99,
`variant_no` 1–100, `asset_id`, `source_filename`, `label` nullable, `version`, `created_at`, `updated_at`.
Unique `(hero_id,source_slot,variant_no)` giữ vị trí nguồn ổn định. FK `(hero_id,skill_key)` chỉ cho
liên kết với identity kỹ năng đã có. Không FK vào bảng Media; kiểm tra qua `MediaAssets` và báo
`MediaUsageProvider` với revisionId=null, role `SKILL_LIBRARY:<slot>:<variant>`. Không giữ file bytes
hoặc URL storage trong bảng. Slot/biến thể là vị trí nguồn, không xác nhận dạng gameplay hay lịch sử.

### Ảnh theo trạng thái của kỹ năng — V059 (09/11/2026)

`hero.skill_state_icon` giữ `skill_set_revision_id`, `skill_key`, `icon_order` 0–9, `asset_id` UUID và `label`
VARCHAR(64) NOT NULL. Khóa chính `(skill_set_revision_id,skill_key,icon_order)`; unique
`(skill_set_revision_id,skill_key,asset_id)`; FK `(skill_set_revision_id,skill_key)` vào `hero.hero_skill_snapshot`.
Index theo `asset_id` cho tham chiếu Media. Trigger `guard_section_child` giữ bảng bất biến khi revision kỹ năng đã
xuất bản, như các bảng con khác của snapshot kỹ năng. Không FK vào bảng Media; kiểm tra qua `MediaAssets`.

V137 (29/12/2026) cho `asset_id` NULL: trạng thái mà chiêu giữ icon chính; chỉ mục duy nhất một phần
`uq_skill_state_icon_own` giữ tối đa một dòng như vậy mỗi kỹ năng. Bảng con `hero.skill_state_translation` giữ chữ của
trạng thái theo ngôn ngữ: khóa chính `(skill_set_revision_id,skill_key,icon_order,locale)`, FK ba cột đầu vào
`hero.skill_state_icon`, `state_condition` VARCHAR(200) NULL (một dòng) và `effect` VARCHAR(2000) NULL; `CHECK` không cho
chuỗi trắng và cần ít nhất một trong hai. Cùng trigger `guard_section_child`. Migration không ghi dữ liệu.

### Tóm tắt kỹ năng — V073 (13/11/2026)

`hero.hero_skill_translation` có thêm cột `summary` VARCHAR(300) NULL: tóm tắt dễ hiểu của kỹ năng theo ngôn ngữ,
văn bản thường một đoạn. `NULL` nghĩa là chưa có tóm tắt; ràng buộc `hero_skill_translation_summary_check` không
cho lưu chuỗi chỉ có khoảng trắng hoặc có ký tự xuống dòng. Migration chỉ thêm cột, không ghi dữ liệu: dòng của
revision đã xuất bản giữ `NULL` và vẫn bất biến qua trigger `guard_section_child`, nên tóm tắt cho tướng đã xuất bản
được thêm bằng bản nháp mới rồi xuất bản.

### Loại và điều kiện biến thể kỹ năng — V100 (01/12/2026)

`hero.hero_skill_snapshot` có thêm cột `variant_kind` VARCHAR(16) NULL, ràng buộc
`hero_skill_snapshot_variant_kind_check` chỉ nhận `FORM`, `ENHANCED`, `RECAST`; `NULL` nghĩa là chưa đặt và Wiki đọc
loại theo tên dạng. `hero.hero_skill_translation` có thêm cột `variant_condition` VARCHAR(200) NULL: điều kiện của biến
thể theo ngôn ngữ; ràng buộc `hero_skill_translation_variant_condition_check` không cho chuỗi chỉ có khoảng trắng hoặc
có ký tự xuống dòng. Migration chỉ thêm cột, không ghi dữ liệu; dòng của revision đã xuất bản giữ `NULL`.

### Tham chiếu kỹ năng (2026-10-20)

Identity tham chiếu dùng khóa ghép đã có: `<heroUUID>.<skillKey>`; không tạo UUID mới cho kỹ năng,
không đổi lịch sử hay nhân bản gameplay. Token lưu trong mô tả bằng cú pháp tham chiếu hiện có;
không thêm kind vào `terminology.entry` hoặc thay đổi schema cho tính năng này. Owner, revision,
bản dịch và icon là projection từ các bảng Hero, không lưu metadata runtime này trong entry.
Danh mục tìm kiếm phân trang trước khi lấy hai lô bản dịch và một lô thư viện icon theo
các tướng thuộc trang kết quả; không truy vấn chi tiết theo từng kỹ năng.


### Bổ sung nguồn và yêu cầu liên hệ Media (V035–V036)

`media_provenance` bổ sung `owner_name VARCHAR(200) NULL`, `contact_url VARCHAR(2048) NULL`.
`media_upload_session` bổ sung các trường nullable `source_type`, `source_label`, `source_url`,
`source_owner_name`, `source_contact_url`, `source_observed_at`, `source_note` để giữ nguồn qua
retry. Session cũ không có nguồn tiếp tục tương thích; provenance cấp asset vẫn là fallback.

`media_contact_request` lưu UUID, asset_id/version_id nullable cùng nhau, name (200), email (254),
topic SOURCE/RIGHTS/OTHER, message (4000), status OPEN/RESOLVED, created_at và resolved_at nullable.
FK ghép bảo đảm version thuộc đúng asset. Email/nội dung chỉ được đọc qua API quản trị có quyền
`media:write`. Nguồn bổ sung không sửa bytes, không sửa snapshot Hero/Item và không ghi ngược vào
`resources/`. Công cụ backfill ghép phiên bản cloud bằng SHA-256, mặc định chỉ lập báo cáo.


### Danh mục chủ sở hữu ảnh (V040, ADR-017)

`media.media_owner`: `id UUID PK`, `name VARCHAR(200) NOT NULL` (tên hiển thị, không rỗng),
`name_key VARCHAR(200) NOT NULL UNIQUE` (tên viết thường, khoảng trắng đã gộp), `contact_url
VARCHAR(2048) NULL`, `lock_version BIGINT NOT NULL`, `created_at`, `updated_at`.

`media_provenance` bổ sung `owner_id UUID NULL REFERENCES media.media_owner(id)` và index theo
`owner_id`. `owner_name` vẫn là bản sao tên hiển thị của chủ sở hữu; đổi tên/gộp chủ sở hữu cập nhật
`owner_id`, `owner_name` (và `contact_url` đang mang liên hệ cũ của chủ sở hữu) trong cùng transaction.
Các cột khác của nguồn giữ chỉ-thêm.

Migration tạo một chủ sở hữu cho mỗi khóa từ `owner_name` hiện có, chọn cách viết dùng nhiều nhất làm
tên hiển thị, rồi gắn `owner_id` và đồng bộ `owner_name` cho mọi nguồn khớp khóa. Không sửa nguồn
chưa có chủ sở hữu.

### Community page và kế hoạch mùa giải (ADR-018)

Database community bổ sung schema community qua V006 và kế hoạch/revision trong schema tournament
qua V007. Cấu trúc, ràng buộc và khóa được đặc tả tại
[04-QUAN-LY-THI-DAU-VA-PAGE.md](04-QUAN-LY-THI-DAU-VA-PAGE.md), phần Cơ sở dữ liệu.
Không đọc/ghi database Wiki, không sửa migration đã áp dụng.

## Tham chiếu hồ sơ cho nguồn ảnh (03/11/2026)

Migration V041 bổ sung `owner_page_id UUID NULL`, `related_page_id UUID NULL` và
`reference_version BIGINT NOT NULL DEFAULT 0` vào `media.media_provenance`. Hai UUID là tham chiếu mềm
sang page Community, không có khóa ngoại chéo dịch vụ. `media.media_upload_session` thêm
`source_owner_page_id UUID NULL`, `source_related_page_id UUID NULL` để giữ lựa chọn qua upload/retry.

Nguồn cũ không có tham chiếu vẫn hợp lệ. Chỉ hai UUID được sửa qua thao tác tham chiếu có kiểm tra
phiên bản và audit; thông tin nguồn gốc và bytes giữ nguyên. Tham chiếu không xác nhận quyền sở hữu,
không cấp quyền quản lý page, không tự nối theo tên. Xem ADR-017 và đặc tả 04.

Migration V074 bổ sung `unverified BOOLEAN NOT NULL DEFAULT FALSE` vào `media.media_provenance`: `true` khi nguồn được
ghi mà không có bằng chứng ảnh từ đâu tới, ví dụ nguồn giữ chỗ hệ thống ghi khi phiên bản mới tải lên không kèm nguồn.
Nguồn `unverified` không bao giờ được tính là ghi công đầy đủ. Migration đánh dấu các dòng cũ có `source_label` chứa
“Chưa xác minh”, đúng như bộ lọc cũ nhận ra chúng; từ đó bộ lọc đọc cột này thay cho câu chữ của nhãn.
Từ 18/11/2026 nguồn giữ chỗ được ghi với `source_label` rỗng: cờ mang ý nghĩa, giao diện tự ghi chữ cho nguồn
`unverified`. Dòng cũ giữ nhãn đã ghi, không cần migration.

## Video theo đối tượng — V047 (ADR-019)

Migration V047 tạo schema `video` và bảng `video.subject_video`, thuộc module `video`.

| Cột | Ý nghĩa |
|---|---|
| `id` | UUID |
| `subject_kind` | `HERO`, `SKIN`, `ITEM`, `ENCHANTMENT`, `ARCANA`, `SPELL`, `PATCH` (từ V091), `GAME_MODE` (từ V108; `SKILL` bỏ từ V083) |
| `subject_id` | Định danh mục; với `SKIN` là định danh tướng, với `PATCH` là định danh variant |
| `subject_key` | Khóa trang phục; bắt buộc với `SKIN` và phải null với loại khác |
| `purpose` | `INTRO`, `GUIDE_BASIC`, `GUIDE_ADVANCED`, `SKILL_DEMO`, `SKIN_SHOWCASE`, `SKIN_TRAILER`, `LORE`, `PATCH_CHANGE`, `PATCH_PREVIEW`, `PATCH_OVERVIEW`, `PATCH_REVIEW`, `OTHER` |
| `title`, `note`, `channel_name`, `published_on` | Thông tin hiển thị |
| `published_at`, `locale` | Thời điểm đăng và ngôn ngữ của video (V091), tùy chọn |
| `url`, `provider`, `provider_video_id` | Liên kết đã chuẩn hóa; `provider_video_id` chỉ có khi nhúng được |
| `start_seconds`, `duration_seconds` | Mốc bắt đầu và thời lượng |
| `patch_variant_id` | Áp dụng từ patch này; null là mọi phiên bản. Với `PATCH` luôn bằng `subject_id` |
| `display_order` | Thứ tự trong một mục |
| `status` | `PUBLISHED`, `DRAFT`, `HIDDEN` |
| `origin` | `MANUAL`, `IMPORT` |
| `version`, `created_at`, `updated_at` | Phiên bản lạc quan và thời điểm |

Không có khóa ngoại sang schema khác: `subject_id`, `subject_key`, `patch_variant_id` được module sở hữu
xác nhận khi ghi qua `VideoSubjectProvider` và `GameplayContexts`.

Ràng buộc `subject_video_unique` là `UNIQUE NULLS NOT DISTINCT (subject_kind, subject_id, subject_key, url,
start_seconds)`, cần PostgreSQL 15 trở lên. Chỉ mục `subject_video_public_idx (subject_id, status,
display_order)` phục vụ đọc công khai, `subject_video_review_idx (status, updated_at DESC)` phục vụ hàng chờ.

Migration V083 (27/11/2026) bỏ loại `SKILL`: video của kỹ năng thành video của tướng sở hữu, giữ nguyên `purpose`,
`subject_key` về null, `version` tăng 1. Các video này xếp sau video sẵn có của tướng, theo khóa kỹ năng rồi thứ tự
cũ. Khi tướng đã có cùng `(url, start_seconds)`, hoặc hai kỹ năng cùng giữ một video, chỉ giữ một dòng: dòng
`PUBLISHED` trước, rồi dòng của tướng, rồi dòng cũ nhất; dòng còn lại bị xóa, không ghi audit. Ràng buộc
`subject_kind` và `subject_video_key_matches_kind` được tạo lại không có `SKILL`.

Migration V091 (28/11/2026, ADR-038) thêm loại `PATCH` và ba mục đích `PATCH_PREVIEW`, `PATCH_OVERVIEW`,
`PATCH_REVIEW` (ứng dụng chỉ cho video `PATCH` nhận ba mục đích này và `OTHER`), cột `published_at`
`TIMESTAMPTZ` và `locale VARCHAR(35)`, ràng buộc `subject_video_patch_names_itself` (`subject_kind <> 'PATCH' OR
patch_variant_id = subject_id`) và chỉ mục một phần `subject_video_patch_idx (patch_variant_id, status) WHERE
patch_variant_id IS NOT NULL` cho trang patch.

Migration V108 (09/12/2026) thêm loại `GAME_MODE` vào `subject_video_subject_kind_check`: `subject_id` là
`gamemode.game_mode.id`, `subject_key` null, `patch_variant_id` null. Module `gamemode` xác nhận chế độ khi ghi.
V109 thêm sẵn các video giới thiệu, hướng dẫn chế độ chơi đã chọn từ kênh chính thức và nhà sáng tạo (bỏ qua dòng đã có).
V127 (25/12/2026) thêm 54 video nữa cho 23 chế độ theo cùng cách, trong đó 7 chế độ trước đó chưa có video nào.

## Chế độ chơi và Cờ Liên quân — V057 (ADR-023)

Migration V057 tạo các bảng trong schema `gamemode` (đã có từ V000), thuộc module `gamemode`. Không có khóa
ngoại sang schema khác; asset và tướng được xác nhận qua contract công khai của module sở hữu khi ghi.

`gamemode.game_mode` — identity chế độ: `id` UUID, `code` duy nhất (slug), `created_at`, `created_by_issuer`,
`created_by_subject`.

`gamemode.game_mode_slug` (V093, ADR-039) — slug công khai theo ngôn ngữ của chế độ, cùng cột, ràng buộc và trigger
như `hero.hero_slug` (phần A, mục 4): `owner_id` FK `game_mode(id)`, `UNIQUE (locale, slug)` trên mọi dòng, unique một
phần `uq_game_mode_slug_current (owner_id, locale) WHERE retired_at IS NULL`, index `ix_game_mode_slug_owner`, trigger
`trg_game_mode_slug_guard` (`gamemode.guard_game_mode_slug()`) chặn DELETE và UPDATE ngoài `retired_at`, `version`.
Chế độ có revision `PUBLISHED` nhận mã làm slug `vi-VN`. Service không tạo slug `en-US`, vì nội dung chỉ có tiếng
Việt; biên tập viên đặt được qua API quản trị.

`gamemode.game_mode_revision`, `gamemode.auto_chess_revision` và `gamemode.map_guide_revision` (bản đồ chiến
trường, V080) — cùng cấu trúc revision:

| Cột | Ý nghĩa |
|---|---|
| `id` | UUID revision |
| `mode_id` | FK `game_mode(id)` |
| `revision_no` | Số thứ tự tăng dần trong một chế độ, `UNIQUE (mode_id, revision_no)` |
| `state` | `DRAFT`, `PUBLISHED`, `DISCARDED` |
| `version` | Optimistic version của nháp |
| `content` | JSONB nội dung (tiếng Việt); cấu trúc theo record nội dung của module |
| `source_revision_id` | Revision xuất bản làm gốc khi tạo nháp; null với nháp đầu |
| `change_note` | Ghi chú biên tập, tối đa 4000 ký tự |
| `published_at` | Thời điểm xuất bản; bắt buộc khi `PUBLISHED` |
| `created_at`, `created_by_*`, `updated_at`, `updated_by_*` | Người và thời điểm thao tác |

Chỉ mục duy nhất một phần `(mode_id) WHERE state = 'DRAFT'` (mỗi bảng) bảo đảm tối đa một nháp mở. Chỉ mục
`(mode_id, state, published_at DESC)` phục vụ đọc bản xuất bản gần nhất. Khóa ghi bằng `SELECT ... FOR UPDATE`
trên `game_mode` trước khi tạo/sửa/xuất bản revision của chế độ đó.

V081 thêm bản đồ xuất bản đầu tiên cho chế độ `5v5` (UUID cố định, người tạo `urn:wikiaov:migration`); bỏ qua khi
chưa có chế độ `5v5` hoặc chế độ đã có bản đồ. V082 xuất bản revision 2 (trụ, gói máu, nhà chính nằm thẳng trên đường;
tường quanh nhà chính thành cung đều) với `source_revision_id` là revision của V081; chỉ chạy khi bản đồ vẫn chỉ có đúng
revision đó, tức chưa ai mở nháp hay xuất bản bản khác. V084 xuất bản revision 3 (đường biên uốn quanh góc, góc nhà
chính bo tròn, Mắt tinh linh dời chỗ) với `source_revision_id` là revision của V082; chỉ chạy khi bản đồ vẫn chỉ có hai
revision của V081 và V082.

`gamemode.community_lineup` — đội hình cộng đồng:

| Cột | Ý nghĩa |
|---|---|
| `id` | UUID, cũng là `lineupId` được thích |
| `mode_id` | FK `game_mode(id)` |
| `author_issuer`, `author_subject` | Danh tính người đăng từ JWT |
| `name`, `note` | 1–60 và tối đa 280 ký tự |
| `units`, `emblems` | JSONB: `[{unitCode, carry, row, itemCodes}]`, `[traitCode]` |
| `status`, `hidden_reason` | `VISIBLE`/`HIDDEN`; lý do chỉ cho admin |
| `version`, `created_at`, `updated_at` | Optimistic version và thời điểm |

Chỉ mục `(mode_id, status, updated_at DESC)` và `(mode_id, author_issuer, author_subject)`.

`gamemode.lineup_like` — lượt thích: `lineup_id`, `issuer`, `subject`, `mode_id`, `lineup_source`
(`EDITORIAL`, `COMMUNITY`), `created_at`. Khóa chính `(lineup_id, issuer, subject)` bảo đảm một lượt mỗi người.
`lineup_id` của đội hình đề xuất là UUID trong nội dung cẩm nang nên không có FK; đội hình cộng đồng bị xóa
thì xóa lượt thích của nó. Chỉ mục `(mode_id, lineup_id)` và `(mode_id, created_at)` phục vụ đếm tổng và 7 ngày.

## Build đề cử theo tướng — V067 (ADR-026)

Migration V067 tạo schema `build`, thuộc module `build`. Khóa ngoại chỉ trong schema và sang `patch.patch_variant`;
`hero_id`, `item_id`, `arcana_id`, `enchantment_id`, `spell_id` là tham chiếu logic, được module sở hữu xác nhận khi ghi
qua `BuildReferenceProvider`.

### `build.capture` — một lần chụp

| Cột | Ý nghĩa |
|---|---|
| `id`, `code` | UUID; slug duy nhất, ví dụ `vn-pro-20261111` |
| `region_code` | Thị trường, `^[A-Z]{2,16}$` |
| `source_kind`, `source_label` | Tab của game: `PRO`, `HOT`, `SYSTEM`; nhãn đúng như game (“Đề cử Pro”) |
| `captured_at`, `source_time_zone` | Thời điểm chụp; múi giờ IANA của máy chụp |
| `source_run`, `source_note` | Tên lượt chạy macro; ghi chú nguồn |
| `patch_variant_id` | FK `patch.patch_variant`, bản đang áp dụng ở thị trường lúc chụp; null nếu chưa biết |
| `confirmed_at`, `confirmed_by_issuer`, `confirmed_by_subject` | Xác nhận cả lần chụp; cả ba cùng null hoặc cùng có |
| `version`, `created_at`, `created_by_*`, `updated_at` | Phiên bản lạc quan và người tạo |

Chỉ mục `capture_recent_idx (captured_at DESC, id)` cho danh sách Admin; `capture_public_idx (region_code, source_kind,
captured_at DESC) WHERE confirmed_at IS NOT NULL` cho đọc công khai.

### `build.capture_image` và `build.capture_hero`

`capture_image (capture_id, image_id)`: `image_id` là SHA-256 hex của tệp, `file_name`, `width`, `height`, `layout`
(`PREPARE` = màn Chuẩn bị; vùng từng ô suy từ bố cục này). `capture_hero (capture_id, hero_id)`: `name_on_screen`,
`capture_order` (duy nhất trong lần chụp), `result` (`COLLECTED`, `NO_BUILDS`, `FAILED`). Cả hai xóa theo lần chụp.

### `build.arcana_page` và `build.enchantment_set` — giá trị dùng chung

| Bảng | Cột |
|---|---|
| `arcana_page` | `id`, `content_key` (SHA-256 hex, duy nhất), `created_at` |
| `arcana_page_entry` | `page_id`, `arcana_id`, `quantity` 1–10; khóa `(page_id, arcana_id)` |
| `enchantment_set` | `id`, `content_key` (duy nhất), `created_at` |
| `enchantment_set_entry` | `set_id`, `slot` 1–5 (1–3 nhánh chính theo bậc, 4–5 ô phụ theo thứ tự màn hình), `enchantment_id`; khóa `(set_id, slot)`, duy nhất `(set_id, enchantment_id)` |

Không sửa sau khi tạo. `content_key` là SHA-256 của chuỗi chuẩn: trang ngọc là các cặp `arcanaId:quantity` sắp theo
`arcanaId`, nối bằng dấu phẩy; bộ phù hiệu là `slot:enchantmentId` theo `slot`. Ghi bằng `INSERT … ON CONFLICT
(content_key) DO NOTHING` rồi đọc lại, nên hai giao dịch cùng tạo một nội dung không sinh hai dòng. Dòng không còn
`build.build` nào trỏ tới bị xóa trong giao dịch đã làm nó mất người dùng.

### `build.build` — một bộ

| Cột | Ý nghĩa |
|---|---|
| `id`, `capture_id`, `hero_id` | FK `(capture_id, hero_id)` sang `capture_hero`, xóa theo lần chụp |
| `list_position` | Thứ tự trong danh sách của game, 1–50; duy nhất theo `(capture_id, hero_id)` |
| `player_name`, `player_power`, `player_win_rate` | Tùy chọn; tỷ lệ thắng 0–100 |
| `spell_id`, `arcana_page_id`, `enchantment_set_id` | Phụ trợ; FK trang ngọc và bộ phù hiệu dùng chung |
| `content_key` | SHA-256 của trang bị (`slot:itemId`), khóa bộ phù hiệu, khóa trang ngọc (chuỗi rỗng khi không có ngọc) và phụ trợ; null khi bộ chưa đủ |
| `image_id` | FK `(capture_id, image_id)` sang `capture_image`, ảnh dẫn chứng |
| `needs_review`, `note` | Chờ duyệt và lý do |
| `reviewed_at`, `reviewed_by_*`, `version`, `updated_at` | Duyệt và phiên bản lạc quan |

Ràng buộc `build_complete`: bộ không chờ duyệt phải có phụ trợ, bộ phù hiệu và `content_key`; trang ngọc tùy chọn. Đủ 6
trang bị được kiểm tra ở ứng dụng. Chỉ mục theo `hero_id`, `arcana_page_id`, `enchantment_set_id`, `content_key` và bộ chờ duyệt.

`build.build_item (build_id, slot)`: `slot` 1–6, `item_id`. Chỉ mục `item_id` phục vụ tra “bộ nào dùng trang bị này”.

## Build máy tạo — V142 (ADR-103)

Migration V142 thêm hai bảng vào schema `build`. `hero_id` và mã trang bị trong JSON là tham chiếu logic, được module sở
hữu xác nhận khi ghi như các bảng trên.

### `build.machine_run` — một lần tạo

| Cột | Ý nghĩa |
|---|---|
| `id`, `code` | UUID; slug duy nhất, ví dụ `s1-2027-may-tao-1` |
| `patch_variant_id` | FK `patch.patch_variant`, phiên bản mà build được tính cho |
| `method` | Slug của cách tính, ví dụ `habit-and-numbers-1` |
| `made_at`, `note` | Lúc máy tính xong; ghi chú cho người duyệt |
| `items` | JSONB, mỗi trang bị mà lần tạo nhắc tới: món mới hay không, giày/đi rừng/trợ thủ, hợp lối đánh nào, đỡ loại sát thương nào và câu nói nó làm gì theo ngôn ngữ |
| `version`, `created_at`, `created_by_*`, `updated_at` | Phiên bản lạc quan và người nhập; tăng mỗi khi có build được duyệt |

Chỉ mục `machine_run_recent_idx (made_at DESC, id)` cho danh sách Admin.

### `build.machine_build` — một cách chơi của tướng

| Cột | Ý nghĩa |
|---|---|
| `id`, `run_id`, `hero_id` | FK `run_id` sang `machine_run`, xóa theo lần tạo |
| `damage_kind`, `place` | `PHYSICAL`/`MAGICAL`; `LANE`/`JUNGLE`/`SUPPORT`. Duy nhất theo `(run_id, hero_id, damage_kind, place)` |
| `status` | `WAITING`, `APPROVED`, `REJECTED` |
| `items` | JSONB, đúng 6 mã trang bị theo thứ tự mua, là build đang dùng |
| `made` | JSONB, cách đánh của tướng, điều máy đã chọn và lý do; không đổi sau khi nhập |
| `note` | Ghi chú của người duyệt, chỉ Admin thấy |
| `reviewed_at`, `reviewed_by_*`, `version`, `updated_at` | Lần duyệt gần nhất và phiên bản lạc quan |

Ràng buộc `machine_build_decided`: build đã duyệt hay đã bỏ phải có người duyệt. Chỉ mục `machine_build_hero_idx (hero_id)
WHERE status = 'APPROVED'` cho đọc công khai.

## Thống kê đấu hạng — V068, V120 (ADR-025, ADR-068)

Migration V068 tạo bốn bảng trong schema `hero`, thuộc capability `ranking` của module `hero`. Một bản chụp là một
lần chụp Bảng Phân Bậc Tướng của game; mọi giá trị giữ nơi nó được đọc trên ảnh.

`hero.ranking_snapshot` — bản chụp:

| Cột | Ý nghĩa |
|---|---|
| `id` | UUID |
| `code` | Slug duy nhất, ví dụ `vn-ranked-elite-20261111-0705` |
| `region_code` | Thị trường, `^[A-Z]{2,16}$` |
| `mode_code`, `mode_label` | Chế độ (`RANKED_ELITE`, chữ hoa/số/gạch dưới) và đúng chữ trên game |
| `period_label` | Khoảng thời gian thống kê nếu game ghi; null khi không có |
| `captured_at`, `source_time_zone` | Thời điểm chụp (UTC) và múi giờ IANA của máy chụp |
| `source_run`, `source_note` | Tên lượt chụp của macro và ghi chú nguồn (≤ 2000 ký tự) |
| `confirmed_at`, `confirmed_by_issuer`, `confirmed_by_subject` | Biên tập viên xác nhận cả bản; cùng null hoặc cùng có |
| `version` | Optimistic version của bản (xác nhận, bỏ xác nhận) |
| `created_at`, `created_by_*`, `updated_at` | Người nhập và thời điểm |

Chỉ mục `(captured_at DESC, id)` phục vụ danh sách mới nhất trước; chỉ mục một phần `(mode_code, region_code, captured_at
DESC) WHERE confirmed_at IS NOT NULL` (V120) phục vụ chuỗi bản chụp đã xác nhận của một thị trường.

`hero.ranking_snapshot_image` — ảnh của bản chụp: `snapshot_id` (FK, xóa theo bản), `image_id` (SHA-256 hex của tệp),
`board` (`RATES`, `FIGURES`), `page_no` (≥ 1), `file_name`, `width`, `height`. Khóa chính `(snapshot_id, image_id)`,
`UNIQUE (snapshot_id, board, page_no)`. Bytes ảnh không nằm trong DB.

`hero.ranking_snapshot_hero` — tướng/dạng có trong bản: `snapshot_id` (FK, xóa theo bản), `hero_id` (FK `hero.hero`),
`name_on_screen`, `role_on_screen` (`TANK`, `WARRIOR`, `ASSASSIN`, `MAGE`, `MARKSMAN`, `SUPPORT`), `rates_position`,
`figures_position` (vị trí 1-based trên từng bảng, null khi không có). Khóa chính `(snapshot_id, hero_id)`; vị trí
duy nhất trong mỗi bảng của một bản (chỉ mục duy nhất một phần).

`hero.ranking_snapshot_value` — một giá trị:

| Cột | Ý nghĩa |
|---|---|
| `snapshot_id`, `hero_id`, `metric` | Khóa chính; `(snapshot_id, hero_id)` FK `ranking_snapshot_hero`, xóa theo |
| `metric` | `TIER`, `WIN_RATE`, `PICK_RATE`, `BAN_RATE`, `DAMAGE_DEALT`, `KILLS`, `GOLD`, `DAMAGE_TAKEN`, `ASSISTS` |
| `number_value` | `NUMERIC(12,2)` cho tỷ lệ (phần trăm) và chỉ số mỗi trận |
| `tier_value` | `T0`–`T9` cho `TIER` |
| `read_text` | Chữ đọc được trên ảnh, giữ nguyên khi biên tập viên sửa; null khi không đọc được |
| `needs_review`, `note` | Chờ duyệt và lý do/ghi chú (≤ 1000 ký tự) |
| `image_id`, `box_x`, `box_y`, `box_width`, `box_height` | Ảnh dẫn chứng (FK `(snapshot_id, image_id)` `ranking_snapshot_image`) và vùng theo pixel ảnh; cùng null hoặc cùng có |
| `reviewed_at`, `reviewed_by_issuer`, `reviewed_by_subject` | Lần xác nhận/sửa gần nhất; xóa khi đánh dấu chờ duyệt lại |
| `version`, `updated_at` | Optimistic version của giá trị |

Ràng buộc: mỗi chỉ số chỉ dùng đúng một cột giá trị theo loại; giá trị rỗng phải `needs_review = true` (chỉ bỏ cờ được
bằng cách nhập giá trị). Chỉ mục một phần `(snapshot_id) WHERE needs_review` phục vụ đếm giá trị chờ duyệt. Thao tác
ghi khóa dòng `ranking_snapshot` bằng `SELECT … FOR UPDATE` trước khi sửa giá trị hoặc xác nhận bản.

V120 xóa các dòng `COUNTER_1..3` (ba tướng "thắng nhiều khi gặp") và bỏ cột `hero_value` chỉ dùng cho chúng (ADR-068).

## Tệp nguồn riêng tư — V071 (ADR-030)

Migration V071 tạo bốn bảng trong schema `media`, thuộc capability `source` của module `media`. Bytes nằm trong bucket
riêng tư `aov-source-private` ở key `sources/<sha256>`; database chỉ giữ danh mục. Không bảng nào chứa URL ký sẵn.

`media.source_object` — mỗi bytes một dòng:

| Cột | Ý nghĩa |
|---|---|
| `sha256` | Khóa chính, SHA-256 hex chữ thường (`^[0-9a-f]{64}$`) |
| `object_key` | `sources/<sha256>`, duy nhất |
| `storage_alias` | `primary`, như Media |
| `size_bytes` | ≥ 0 |
| `content_type` | Một trong danh sách cho phép (ADR-030 mục 5) |
| `first_path` | Đường dẫn lúc bytes được lưu lần đầu, chỉ để hiển thị khi bytes đã mồ côi |
| `state` | `READY`, hoặc `DELETING` khi đang xóa bytes mồ côi |
| `created_at`, `created_by_issuer`, `created_by_subject` | Lần lưu bytes đầu tiên |

Chỉ mục `(created_at)` phục vụ tổng tải lên theo tháng. Dòng chỉ bị xóa cùng bytes, khi không còn tệp nào trỏ tới và
không module nào báo đang dùng:

1. Transaction khóa dòng (`SELECT … FOR UPDATE`), kiểm tra lại không còn tệp và nơi dùng, đặt `DELETING`.
2. Ngoài transaction, xóa object `sources/<sha256>`.
3. Transaction xóa dòng còn `DELETING`.

Lỗi giữa chừng để dòng ở `DELETING`; gọi lại thao tác xóa thì làm tiếp. Trong lúc đó, thêm tệp trỏ tới cùng bytes bị từ
chối tạm thời và thử lại được, vì thao tác thêm tệp cũng khóa dòng này.

`media.source_collection` — một bộ tệp của một chức năng:

| Cột | Ý nghĩa |
|---|---|
| `id` | UUID |
| `code` | Slug duy nhất `^[a-z0-9]+(-[a-z0-9]+)*$`, ≤ 120 ký tự, ví dụ `shop-2026-09-16`; không đổi sau khi tạo |
| `category` | `HERO_CAPTURE`, `SHOP_CAPTURE`, `BUILD_CAPTURE`, `RANKING_CAPTURE`, `GAME_MODE_SOURCE`, `ESPORTS_SOURCE`, `IMPORT_DATA`, `ARCHIVE`; không đổi |
| `label` | Tên hiển thị, 1–200 ký tự |
| `note` | Ghi chú ≤ 2000 ký tự, null được |
| `captured_on` | `DATE` null được: ngày chụp hay thu thập, giữ như ngày lịch, không qua múi giờ |
| `lock_version` | Optimistic version |
| `created_at`, `created_by_issuer`, `created_by_subject`, `updated_at` | |

Chỉ mục `(category, captured_on DESC NULLS LAST, code)` phục vụ duyệt theo chức năng.

`media.source_file` — tệp trong bộ:

| Cột | Ý nghĩa |
|---|---|
| `id` | UUID |
| `collection_id` | FK `source_collection`, xóa theo bộ |
| `path` | Đường dẫn tương đối, tối đa 512 ký tự, chuẩn NFC, phân cách bằng `/`; không rỗng, không bắt đầu bằng `/`, không có `\`, ký tự điều khiển, đoạn rỗng, `.` hay `..` |
| `sha256` | FK `source_object` |
| `lock_version` | Optimistic version; tăng khi đường dẫn được trỏ sang bytes khác |
| `created_at`, `created_by_issuer`, `created_by_subject`, `updated_at` | |

`UNIQUE (collection_id, path)`; chỉ mục `(sha256)` để tìm mọi nơi chứa cùng bytes và để tìm bytes mồ côi.

`media.source_upload_session` — phiên upload, vòng đời như `media.media_upload_session` (mục 17):

| Cột | Ý nghĩa |
|---|---|
| `id` | UUID (`uploadId`) |
| `collection_id` | FK `source_collection`, xóa theo bộ |
| `path` | Đường dẫn sẽ ghi, cùng quy tắc như `source_file.path` |
| `replace_file_id`, `replace_expected_version` | Cùng null hoặc cùng có: tệp được thay và phiên bản dòng lúc xin upload |
| `declared_sha256`, `declared_size_bytes`, `content_type` | Giá trị client khai báo; complete phải khớp |
| `object_key` | `incoming/<uploadId>` trong bucket riêng tư của Media, duy nhất |
| `state` | `REQUESTED`, `VALIDATING`, `READY`, `REJECTED`, `EXPIRED` |
| `expires_at`, `validation_started_at`, `completed_at` | |
| `error_code` | Lý do từ chối, ví dụ `SHA256_MISMATCH`, `SIZE_MISMATCH`, `TYPE_MISMATCH` |
| `file_id` | Tệp kết quả khi `READY` |
| `lock_version`, `created_at`, `created_by_issuer`, `created_by_subject` | |

Hai phiên cùng bytes có thể chạy song song: phiên complete sau thấy `source_object` đã có thì chỉ ghi tệp và xóa key tạm
của mình. Copy hai lần cùng bytes vào cùng key cho cùng kết quả; dòng `source_object` được chèn bằng
`INSERT ... ON CONFLICT DO NOTHING`.

V071 cũng thêm chỉ mục `media.media_asset_version(sha256)` mà mục 38 đã liệt kê, để ước lượng tải lên và Admin tra ảnh
Media theo SHA-256 mà không quét bảng.

Dung lượng (ADR-030 mục 9) được tính khi đọc, không lưu bảng tổng:

- Media: tổng `size_bytes` của phiên bản thuộc asset chưa có `deleted_at`, nhóm theo `semantic_type`.
- Tệp nguồn: tổng `size_bytes` của `source_object`; theo chức năng thì đếm mỗi bytes một lần trong mỗi loại có bộ
  chứa nó.
- Vùng tạm: tổng `declared_size_bytes` của phiên upload Media và tệp nguồn còn `REQUESTED` hoặc `VALIDATING` và chưa
  quá hạn.

## Đánh giá tướng — V072 (ADR-029)

Migration V072 thêm ba bảng con của phần kỹ năng (`hero.hero_skill_set_revision`) và ba cột nhận định của
`hero.hero_profile_translation` (xem mục hồ sơ). Không thêm cột vào `hero_revision`, không có bảng phiên bản riêng: đặc
điểm thuộc phiên bản kỹ năng, nên đổi đặc điểm tạo phiên bản kỹ năng mới như mọi thay đổi khác của phần này.

`hero.hero_skill_trait` — một đặc điểm có hay không đã được biên tập viên xác nhận:

| Cột | Ý nghĩa |
|---|---|
| `skill_set_revision_id` | FK `hero_skill_set_revision` |
| `trait_code` | `VARCHAR(32)`, `CHECK` trong 41 mã (V096 thêm `SUPPRESS`, V098 thêm 11 mã nhịp chiêu và lối chơi, V101 thêm `SELF_BUFF` và `LIFESTEAL`, V102 thêm `LEAP`, `CHARGE`, `INVULNERABLE`, `PULL`; `DISPLACE` từ V102 chỉ là đẩy lùi; V103 thêm `AREA_DAMAGE`): `TRUE_DAMAGE`, `PERCENT_HP_DAMAGE`, `MISSING_HP_DAMAGE`, `ARMOR_SHRED`, `BURST`, `SUSTAINED_DAMAGE`, `AREA_DAMAGE`, `SELF_BUFF`, `DASH`, `LEAP`, `CHARGE`, `WALL_CROSS`, `UNTARGETABLE`, `STEALTH`, `GLOBAL`, `CC_IMMUNE`, `CLEANSE`, `SELF_HEAL`, `LIFESTEAL`, `SHIELD`, `DAMAGE_REDUCTION`, `INVULNERABLE`, `REVIVE`, `HARD_CC`, `SUPPRESS`, `DISPLACE`, `PULL`, `SILENCE`, `ALLY_HEAL`, `ALLY_SHIELD`, `ALLY_BUFF`, `VISION`, `NO_MANA`, `FAST_ULTIMATE`, `COOLDOWN_RESET`, `POKE`, `HIT_AND_RUN`, `ENGAGE`, `KITE`, `SUMMON`, `FORM_SHIFT` |

Khóa chính `(skill_set_revision_id, trait_code)`; chỉ mục `trait_code` phục vụ danh sách tướng theo đặc điểm. Thêm mã
mới là đổi `CHECK` bằng migration mới.

`hero.hero_skill_trait_skill` — kỹ năng làm căn cứ: `skill_set_revision_id`, `trait_code`, `skill_key`. Khóa chính cả
ba cột; FK `(skill_set_revision_id, trait_code)` tới `hero_skill_trait` và FK `(skill_set_revision_id, skill_key)` tới
`hero_skill_snapshot`, nên đặc điểm không chỉ tới kỹ năng mà phiên bản đó không có.

`hero.hero_skill_trait_translation` — dòng chi tiết: `skill_set_revision_id`, `trait_code`, `locale`, `detail`
(`VARCHAR(300)`, có chữ). Khóa chính `(skill_set_revision_id, trait_code, locale)`; FK tới `hero_skill_trait`.

Ba bảng dùng trigger `hero.guard_section_child('hero_skill_set_revision', 'skill_set_revision_id')` như các bảng con
khác của phần kỹ năng: không ghi được khi phiên bản kỹ năng đã xuất bản.
