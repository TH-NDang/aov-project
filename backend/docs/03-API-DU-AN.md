# WikiAOV Backend — API dự án

**Base path:** `/api/wiki/v1` (tiền tố theo service, xem mục 3.6 của `01-BAN-DAC-TA-DU-AN.md`; phiên bản theo mục 1.1)  
**Format:** JSON UTF-8; chuỗi gửi lên được chuẩn hóa Unicode NFC trước khi lưu (mục 1 của `02-DATABASE-DU-AN.md`);
lỗi dùng `application/problem+json`.  
**Phạm vi:** Public read APIs + authenticated admin APIs cho backend hiện hành.  
**Tài liệu liên quan:** `01-BAN-DAC-TA-DU-AN.md`, `02-DATABASE-DU-AN.md`


### Hợp đồng domain core đang triển khai

Các mục bên dưới vẫn mô tả đích toàn backend; bảng này xác định phần đã có implementation.

| Nhóm | API hiện có |
|---|---|
| Patch authoring | POST admin/rulesets, admin/regions/{id}/ruleset-assignments, admin/patches, admin/patches/{id}/variants, admin/patch-variants/{id}/publish, admin/patch-variants/{id}/releases |
| Ruleset đọc | GET admin/rulesets |
| Hero admin | GET/POST admin/heroes; GET admin/heroes/publish-readiness; GET admin/heroes/{id}; GET admin/heroes/{id}/revisions; GET revision/draft detail; POST drafts; PUT sáu section; POST publish/discard |
| Hero public | GET heroes; heroes/{id}; heroes/{id}/manifest; heroes/{id}/changes |
| Immutable section | hero-profile-revisions, hero-overview-rating-revisions, hero-stats-revisions, hero-skills-revisions, hero-skins-revisions, hero-media-binding-revisions |
| Patch history | POST admin/patch-variants/{id}/hero-changes; PUT admin/hero-changes/{changeSetId}; PUT admin/hero-changes/{changeSetId}/reasons/{locale}; PUT admin/hero-change-texts/{locale}; POST admin/hero-changes/{changeSetId}/mechanics/{changeId}/previous; GET patches, patches/{id}, patches/{id}/changes |

Tất cả path trong bảng nối sau `/api/wiki/v1/`. POST tạo trả 201; publish variant trả 204;
Hero mutation/publish/discard trả 200 với composition revision mới nhất. Create Hero trả
`heroId` (identity) và `id` (draft revision); không nhầm hai ID này. Admin detail trả
`{revision, content}`; `revision.sections` có key profile/overviewRatings/combatStats/skills/skins/mediaBindings.
Admin list phân trang theo code mặc định; bộ lọc thay đổi gameplay/tìm kiếm được mô tả ở mục Danh mục tướng bên dưới. Revision history admin trả array, giữ thứ tự revision_no giảm dần.

Section PUT dùng payload phẳng, `expectedDraftVersion` và full section content; publish/discard dùng
`expectedVersion`. `changeNote` tùy chọn. `sources` có thể bỏ qua và mặc định array rỗng.
Profile: `{translations:[{locale,name,title?,summary?,lore?}],roles:["ASSASSIN"],positions?:["DRAGON"]}`.
`positions` nhận `TOP`, `MID`, `JUNGLE`, `DRAGON`, `SUPPORT`; bỏ trống nghĩa là chưa có vị trí đi.
Skills: `{skills:[{skillKey,kind,formKey?,displayOrder,iconAssetId?,stateIcons?,variantKind?,
translations:[{locale,name,description,summary?,condition?}],effects:[]}]}`. `summary` là tóm tắt dễ hiểu của kỹ năng
(mục "Tóm tắt kỹ năng — V073"). `variantKind` là `FORM`, `ENHANCED` hoặc `RECAST`, bỏ trống là chưa đặt; `condition`
là điều kiện một dòng của biến thể, tối đa 200 ký tự (mục "Loại và điều kiện biến thể kỹ năng — V100"). Trang tướng
công khai trả hai trường này trên mỗi kỹ năng theo bản dịch được chọn. `stateIcons` là
`[{assetId?,label,translations?:[{locale,condition?,effect?}]}]`, tối đa 10 mỗi kỹ năng, asset semantic
`HERO_SKILL_ICON`, nhãn 1–64 ký tự; nhãn không trùng (không phân biệt hoa thường), asset không trùng nhau và không trùng
`iconAssetId`, tối đa một phần tử không có `assetId` (trạng thái giữ icon chính). `condition` là lý do đổi, một dòng tối đa
200 ký tự; `effect` là tác dụng lúc đó, tối đa 2.000 ký tự; mỗi bản dịch cần ít nhất một trong hai và `locale` không trùng.
Sai trả 422 `HERO_INVALID_CONTENT`. Bỏ trống nghĩa là danh sách rỗng; đọc luôn trả mảng. Trang tướng công khai trả
`stateIcons` là `[{assetId?,label,condition?,effect?}]` theo bản dịch được chọn, không có `translations`. Đọc Skills còn có `traits` và đọc Profile có `strengths`, `weaknesses`, `counterTips` theo locale
(ADR-029); PUT Skills/Profile giữ nguyên chúng, chỉ endpoint riêng ở mục Đánh giá tướng đổi được.
Skins: `{skins:[{skinKey,displayOrder,artAssetId?,rarityCode?,translations:[{locale,name,description?,acquisitionNote?}]}]}`.
Effect gồm effectType và metadata. Source gồm label, sourceUrl?, observedAt?, verificationState
(UNVERIFIED/VERIFIED), note?. Hero media bindings nhận HEAD/PORTRAIT/SPLASH asset UUID.

Create/fork và mutation yêu cầu scope như các mục nghiệp vụ. POST ruleset/assignment cần region:admin;
variant/release publish cần patch:publish. Không có API sửa một revision đã PUBLISHED.
Khi không chỉ định sourceRevisionId, fork chọn source theo gameplay applicability rồi publication sequence;
khi chưa có active context phải truyền source tường minh.

Public Hero list nhận region/locale/page/size/q/role/sort, chỉ sort code,asc hoặc code,desc. Sort khác, role lạ,
`q` quá 120 ký tự hay page/size ngoài giới hạn trả 400 INVALID_QUERY_PARAMETER.
Hero detail/manifest nhận region/locale. Section resource nhận locale, chỉ trả section đã có published
composition tham chiếu; nội dung không trả source/actor. Các resource section không resolve current media URL;
Hero detail/list resolve asset current version để ETag đổi khi media được nâng chất lượng.
Fallback locale: exact → en-US → vi-VN → locale đầu theo thứ tự chữ; response ghi actualLocale/fallbackApplied.
Mọi API đọc bản dịch của wiki-service dùng chung thứ tự này; Admin và Wiki chọn bản dịch phía client cũng theo nó.

Patch APIs nhận region/locale, list và changes nhận page/size; changes hiện chỉ có provider HERO.
Không có provider domain khác trả INVALID_QUERY_PARAMETER. Patch detail trả metadata của release đã schedule
cho đúng region (có thể chưa effective). Hero changes chỉ gồm các release đã effective trong region tại now.
Changelog có type HERO_STAT_CHANGE/HERO_SKILL_CHANGE/HERO_ROLE_CHANGE/HERO_VISUAL_CHANGE/HERO_MECHANIC_CHANGE/HERO_OTHER_CHANGE;
request admin vẫn dùng discriminator STAT/SKILL/ROLE/VISUAL/MECHANIC/OTHER. Change summary fallback theo locale.
STAT dùng statKey/oldValue/newValue/unit, SKILL dùng skillKey/fieldKey/oldValue/newValue,
ROLE dùng roleCode/added, VISUAL dùng mediaRole/oldAssetId/newAssetId, MECHANIC dùng mechanicKey/description,
OTHER dùng description; tất cả cần changeKind. Khi đọc, dòng MECHANIC có thêm `previous`
(`{description, sourceUrl, recordedAt}` hoặc `null`): mô tả trước khi đổi ghi sau theo mục 39b. Change set là dữ liệu biên tập, không tự tạo khi publish.

Các API Hero/Patch chưa hỗ trợ query at, nên không nhận query này. Quy tắc resolver theo thời điểm
vẫn được thực hiện qua contract nội bộ GameplayContexts. Region update, catalog authoring khác,
patch change dispatcher chi tiết và counts tổng hợp đa domain chưa triển khai.

---

## 1. Nguyên tắc API

1. API phục vụ domain/use case, không expose JPA Entity.
2. UUID là ID kỹ thuật; `code` có thể dùng cho lookup thân thiện nhưng không thay identity chính trong DB.
3. Public API không lộ draft/audit/source nội bộ nếu không chủ đích.
4. Admin API cần JWT + scopes.
5. Lỗi branch theo stable `code`, không branch theo text `detail`.
6. `region`, `locale`, `ruleset` có ý nghĩa khác nhau.
7. Caller thường gửi `region` + `locale`; backend tự resolve ruleset/active patch.
8. Historical/current context phải xuất hiện rõ trong response khi ảnh hưởng dữ liệu.
9. Revision-addressed resource đã publish là immutable và cache-friendly.
10. Current/resolver endpoint là mutable, dùng ETag/conditional request.

### 1.1 API versioning

Phiên bản nằm trong path và được Spring MVC 7 native API versioning đọc ra:

```text
/api/wiki/v1/heroes
 0    1   2
          └── segment 2 = phiên bản (v1 → 1)
```

- Controller map `ApiPaths.ROOT + "/heroes"` (`ROOT = /api/wiki/{apiVersion}`) và khai báo `version = "1"`.
- Phiên bản hỗ trợ: `1`. Phiên bản khác (`v2`…) trả `400 INVALID_API_VERSION`, không âm thầm rơi về v1.
- Chỉ đọc phiên bản cho path dưới `/api/wiki/`; actuator và `/error` không bị ảnh hưởng.
- Thêm phiên bản mới: đăng ký trong `ApiVersioningConfiguration`, thêm mapping `version = "2"` cạnh mapping v1. Không đổi URL chỉ vì nâng Spring Boot, sửa lỗi hay thêm field.
- Security và cache áp dụng cho mọi phiên bản (`/api/wiki/*/admin/**`).

Request chặt chẽ:

- Field JSON lạ bị từ chối (`fail-on-unknown-properties`) → `400 INVALID_REQUEST`, `errors[].code = UNKNOWN_FIELD`.
- Query parameter ngoài whitelist hoặc lặp lại (`QueryParameters.requireOnly`) → `400 INVALID_QUERY_PARAMETER`.

---

### 1.2 Tài khoản quản trị hiện tại

`GET /api/wiki/v1/admin/me` yêu cầu JWT hợp lệ và capability `catalog:read`.
Không nhận query parameter. Trả `Cache-Control: no-store` cùng đối tượng:

```json
{
  "issuer": "http://localhost:8081/realms/wikiaov",
  "subject": "subject-from-token",
  "type": "HUMAN",
  "displayName": "Biên tập viên",
  "capabilities": ["catalog:read", "media:write"]
}
```

Danh tính và quyền lấy từ JWT đã được backend xác minh; `displayName` có thể null.
Không trả access token hoặc refresh token. Token thiếu/không hợp lệ trả `401 UNAUTHENTICATED`;
thiếu quyền truy cập quản trị trả `403 FORBIDDEN`. Frontend dùng endpoint này để xác nhận
phiên đăng nhập sau luồng mật khẩu hoặc Google của Keycloak qua backend (ADR-007).

### 1.3 Đăng nhập admin qua Keycloak gateway

Các endpoint dưới đây dùng base path `/api/wiki/v1/auth`, luôn trả `Cache-Control: no-store`.
Mọi POST yêu cầu `Origin` khớp `ADMIN_ORIGIN` và `X-AOV-Auth: 1`.
Cookie không dùng để xác thực các API admin khác.

| Method/path | Request | Response |
|---|---|---|
| GET /config | Không query | `{ "googleEnabled": false }` |
| POST /login | `{ "username": "editor", "password": "...", "otp": "123456" }`; `otp` tùy chọn | Access token + thời hạn; đặt refresh cookie |
| POST /refresh | Refresh cookie, không body | Access token mới + thời hạn; cập nhật refresh cookie |
| POST /logout | Refresh cookie, không body | 204 sau khi revoke thành công; xóa cookie |
| POST /google | Không body | `{ "state": "...", "authorizationUrl": "..." }`; đặt cookie ràng buộc flow |
| GET /google/callback | state, code hoặc error; tùy chọn error_description, session_state, iss | Kiểm tra state một lần và cookie, đổi code, đặt refresh cookie, 303 về trang hoàn tất cố định |

Response token: `{ "accessToken": "...", "expiresIn": 300 }`. Không có refresh token trong JSON.
Refresh cookie: `aov_admin_refresh`, HttpOnly, SameSite=Lax, Secure (trừ local), path `/api/wiki/`;
Max-Age theo refresh_expires_in từ IdP. Không có Domain. Không nhận query ở các endpoint trừ callback.
Tên đăng nhập tối đa 254 ký tự, mật khẩu tối đa 1024 ký tự; `otp` null hoặc đúng 6 chữ số, gửi tới Keycloak
dưới tên `totp` cho tài khoản đã bật xác thực hai bước (ADR-028). Không lưu và không log các giá trị này.

- 401 AUTH_INVALID_CREDENTIALS: sai thông tin, thiếu/sai mã xác thực hai bước hoặc tài khoản cần hoàn tất bước
  xác minh ở Keycloak. Keycloak trả `400` hoặc `401 invalid_grant` đều map về mã này.
- 401 AUTH_SESSION_EXPIRED: thiếu, hết hạn hoặc không xác minh được phiên.
- 403 FORBIDDEN: thiếu catalog:read; không cấp refresh cookie mới.
- 403 AUTH_ORIGIN_REJECTED: Origin/header chống CSRF không hợp lệ.
- 429 AUTH_RATE_LIMITED: vượt giới hạn thử; chờ một phút. Local limiter: 30 lần/IP/phút,
  10 lần/tên tài khoản/phút, refresh 120 lần/IP/phút, tạo Google flow 10 lần/IP/phút.
- 503 AUTH_PROVIDER_UNAVAILABLE: IdP hoặc cấu hình client chưa sẵn sàng.
- 503 AUTH_GOOGLE_DISABLED: Google chưa bật.
- 400 AUTH_INVALID_STATE: Google state thiếu ràng buộc, hết hạn hoặc dùng lại.

Callback hợp lệ nhưng bị từ chối/hủy sẽ chuyển về trang hoàn tất với trạng thái lỗi cố định;
không chuyển thông báo thô của IdP hoặc token vào URL. Popup báo hoàn tất cho opener bằng
postMessage kiểm tra origin, source và state. Nếu popup mất opener trên đường đi (một trang có header COOP làm vậy), trang
hoàn tất báo qua BroadcastChannel `aov-admin-google` cùng origin, Admin chỉ nhận state của lần đăng nhập nó đang chờ, rồi
popup tự đóng. Frontend sau đó gọi refresh để lấy access token.
State/verifier được lưu tối đa 5 phút, chỉ dùng một lần, xem giới hạn nhiều replica trong ADR-007.

### 1.4 Hồ sơ người dùng dùng chung (ADR-008)

Base `/api/wiki/v1`, Bearer JWT đã xác minh. Tất cả response `no-store`.

| Method/path | Quyền | Ý nghĩa |
|---|---|---|
| GET /users/me | Tài khoản HUMAN | Hồ sơ cá nhân hoặc giá trị khởi tạo version 0 |
| PUT /users/me | Tài khoản HUMAN | Tạo/sửa hồ sơ của chính subject trong token |
| GET /admin/users?search=&page=0&size=20 | catalog:read + user:read | PageSlice, tìm tên không phân biệt hoa thường; size 1–100 |
| GET /admin/users/{id} | catalog:read + user:read | Chi tiết hồ sơ |
| PUT /admin/users/{id} | catalog:read + user:write, HUMAN | Sửa hồ sơ đã tồn tại |
| POST /users/me/avatar-uploads | HUMAN | `{fileName, contentType, sizeBytes}` → ticket PUT tới storage. Tối đa 10 lần mỗi giờ cho một người, vượt thì 429 `MEDIA_AVATAR_RATE_LIMITED` (context `limit`) |
| POST /users/me/avatar-uploads/{uploadId}/complete | Chủ upload, HUMAN | `{assetId, avatarUrl}` sau khi media xác minh |
| GET /profile-cards?keys= | Công khai | Thẻ hồ sơ theo khóa công khai (ADR-042), xem dưới bảng |

Body PUT: `{displayName, biography, locale, timeZone, dateFormat?, currency, avatarAssetId, expectedVersion}`. `dateFormat` nhận `AUTO`, `DMY`, `MDY`, `YMD`; bỏ trống thì giữ nguyên giá trị đang lưu.
`currency` là mã ISO 4217 viết hoa và không bắt buộc; bỏ trống hoặc null thì giữ giá trị đã lưu.
Avatar null để gỡ. `cover: {assetId}` (ADR-042) chọn ảnh bìa là một ảnh minh họa trang phục (`HERO_SKIN_ART`) đang dùng
được trên Wiki; `assetId: null` gỡ ảnh bìa, thiếu trường `cover` thì giữ ảnh đang lưu.
`expectedVersion` bắt buộc; 0 chỉ khi tạo. Không nhận issuer, subject hay capability từ body.
Tên tối đa 80 ký tự, giới thiệu 1000, locale 35, múi giờ 64. Response hồ sơ gồm
`id, displayName, biography, locale, timeZone, dateFormat, currency, avatarAssetId, avatarUrl, coverAssetId, coverUrl,
version, createdAt, updatedAt`. `coverUrl` là URL công khai của ảnh bìa, null khi chưa chọn hoặc ảnh đã bị ngừng dùng.
Không có hồ sơ: id và thời gian null; GET không ghi DB. Avatar URL ký sẵn hết hạn sau 15 phút, không lưu bền.

Ticket: `{uploadId, assetId, method, uploadUrl, headers, expiresAt}`. Browser gửi đúng headers tới storage,
không kèm Authorization/cookie của admin. Complete không tự gắn ảnh; PUT hồ sơ mới là bước áp dụng.
Các lỗi upload dùng error code của media. Người khác không được complete hoặc gắn upload không thuộc mình.
Danh sách admin chỉ có hồ sơ đã lưu, không đồng bộ danh sách tài khoản Keycloak.

- 404 USER_PROFILE_NOT_FOUND: không có UUID hồ sơ.
- 409 USER_PROFILE_CONFLICT: version cũ; tải lại rồi xem xét trước khi lưu, không tự retry ghi đè.
- 422 USER_PROFILE_INVALID: nội dung, locale hoặc múi giờ không hợp lệ.
- 422 USER_AVATAR_INVALID: avatar chưa READY/ACTIVE, không đúng loại hoặc không thuộc người sửa.
- 422 USER_COVER_INVALID: ảnh bìa không tồn tại, không phải ảnh minh họa trang phục hoặc không còn dùng được.
- 401/403: token hoặc quyền không phù hợp. Không công khai danh sách hồ sơ.

**Thẻ hồ sơ công khai (ADR-042).** `GET /api/wiki/v1/profile-cards?keys=k1,k2` không cần token, nằm ngoài `/users`.
Khóa là UUID phiên bản 8 tính từ SHA-256 của `issuer` + xuống dòng + `subject` (cột `public_key`); `community-service`
đưa khóa ra trên trang thành viên đang hiện (`profileKey`, `authorProfileKey`, 04 mục "Trang thành viên"). Response
`{items: [{key, biography, avatarUrl, coverUrl}]}`, chỉ hồ sơ đã lưu, không theo thứ tự; khóa không có hồ sơ bị bỏ qua.
`avatarUrl` ký sẵn 15 phút như trên, `coverUrl` như response hồ sơ. Luôn `Cache-Control: no-store`. Tối đa 60 khóa
mỗi lần: hơn thế trả 400 `USER_PROFILE_CARDS_LIMIT`; khóa không phải UUID trả 400. Không có tìm kiếm hay liệt kê thẻ.

### 1.5 Cài đặt bảo mật tài khoản (ADR-028)

Base `/api/wiki/v1/users/me/security`, Bearer JWT đã xác minh, chỉ tài khoản HUMAN (service account nhận
`403 FORBIDDEN`). Mọi response `no-store`, không nhận query parameter. Dùng chung cho các app công khai.

| Method/path | Request | Response |
|---|---|---|
| GET / | — | Tổng quan bảo mật |
| POST /password-change | `{language?}` hoặc không body | 201 phiếu mã đã gửi |
| POST /password-change/{challengeId}/confirm | `{code, newPassword, signOutOtherSessions?, language?}` | 200 `{otherSessions, signedOut}` sau khi Keycloak nhận mật khẩu |
| GET /sessions | — | Danh sách phiên, phiên hiện tại đứng đầu |
| DELETE /sessions/{sessionId} | — | 204 sau khi đăng xuất phiên khác |
| POST /sessions/sign-out-others | Không body | `{ "signedOut": 2 }` |
| DELETE /two-factor/recovery-codes | — | 204; chỉ khi đã tắt OTP |

Tổng quan:

```json
{
  "email": "reader@example.com",
  "emailVerified": true,
  "password": { "set": true, "updatedAt": "2026-11-09T03:00:00Z" },
  "passwordChangeAvailable": true,
  "twoFactor": {
    "enabled": true,
    "credentialId": "keycloak-credential-id",
    "label": "Điện thoại",
    "createdAt": "2026-11-09T03:05:00Z",
    "recoveryCodes": { "credentialId": "keycloak-credential-id", "remaining": 12, "total": 12, "createdAt": "2026-11-09T03:06:00Z" }
  }
}
```

`email` có thể null; `passwordChangeAvailable` false khi tài khoản không có email hoặc server chưa cấu hình gửi email.
`twoFactor.credentialId` là id credential OTP trong Keycloak, frontend dùng cho `kc_action=delete_credential:{id}`;
`recoveryCodes` null khi chưa tạo. Khi có nhiều OTP, trả cái tạo sớm nhất.

Đổi mật khẩu:

- Tạo phiếu trả `{challengeId, emailHint, expiresAt, resendAvailableAt}`; `emailHint` đã che (`r•••r@example.com`).
  Mã 6 chữ số, hạn 10 phút, phiếu mới vô hiệu phiếu cũ. Giới hạn 1 phiếu/60 giây, 5 phiếu/giờ mỗi tài khoản.
- `language` (`vi`/`en`, mặc định `vi`) chỉ chọn ngôn ngữ email: giá trị bắt đầu bằng `en` (như `en-US`) chọn mẫu
  en-US, còn lại hoặc bỏ trống chọn mẫu vi-VN. Wiki và Stream gửi ngôn ngữ giao diện của người đọc; cả email mã và email
  báo đã đổi mật khẩu dùng ngôn ngữ của request gây ra chúng. Tiêu đề và nội dung lấy từ mẫu theo ngôn ngữ trong
  `src/main/resources/mail/account/`, không viết trong code. Xác nhận: `code` đúng 6 chữ số, `newPassword` 8–1024 ký tự;
  `signOutOtherSessions` mặc định true khi bỏ trống. `otherSessions` là `SIGNED_OUT`, `KEPT` hoặc `FAILED` (mật khẩu đã đổi
  nhưng chưa đăng xuất hết phiên khác; giao diện nhắc dùng nút đăng xuất thiết bị khác).
  Mật khẩu đi thẳng tới Keycloak, không lưu, không log. Thành công thì phiếu thành `USED`, ghi audit
  `USER_PASSWORD_CHANGED` (không có mật khẩu/mã) và gửi email thông báo.
- 409 USER_EMAIL_MISSING: tài khoản Keycloak chưa có email.
- 429 USER_PASSWORD_CODE_RATE_LIMITED: gửi mã quá dày; context `retryAfterSeconds` là số giây cần chờ.
- 404 USER_PASSWORD_CHALLENGE_NOT_FOUND: không có phiếu hoặc phiếu của tài khoản khác.
- 400 USER_PASSWORD_CODE_INVALID: sai mã; context `attemptsRemaining`.
- 410 USER_PASSWORD_CODE_EXPIRED: phiếu hết hạn, đã dùng, bị thay bằng phiếu mới, gửi lỗi hoặc hết lượt thử.
- 409 USER_PASSWORD_CHANGE_IN_PROGRESS: một request khác đang áp dụng cùng phiếu.
- 422 USER_PASSWORD_REJECTED: Keycloak từ chối theo password policy; context `policy` là khóa lỗi của Keycloak
  (chỉ chữ cái). Phiếu trở về chờ, dùng lại cùng mã với mật khẩu khác khi còn hạn.
- 503 USER_MAIL_UNAVAILABLE: chưa cấu hình hoặc không gửi được email; phiếu thành `FAILED`.

Phiên:

```json
{
  "sessions": [
    {
      "id": "keycloak-session-id",
      "current": true,
      "ipAddress": "203.0.113.10",
      "startedAt": "2026-11-09T02:00:00Z",
      "lastAccessAt": "2026-11-09T03:10:00Z",
      "applications": ["aov-wiki"],
      "device": { "browser": "Chrome/130.0", "os": "Windows", "osVersion": "10", "device": "Other", "mobile": false }
    }
  ],
  "deviceDetails": true
}
```

Phiên hiện tại theo claim `sid`. `device` null và `deviceDetails` false khi Keycloak không trả được thông tin thiết bị;
danh sách vẫn đủ phiên. `applications` là client id Keycloak đã dùng phiên. Chưa có vị trí địa lý.

- 404 USER_SESSION_NOT_FOUND: phiên không tồn tại hoặc không thuộc tài khoản.
- 409 USER_SESSION_CURRENT: muốn đăng xuất phiên hiện tại thì dùng luồng đăng xuất của app.
- Đăng xuất ghi audit `USER_SESSION_SIGNED_OUT` / `USER_OTHER_SESSIONS_SIGNED_OUT` với số phiên, không ghi IP.

Xác thực hai bước: bật, xem mã khôi phục, tạo lại mã và tắt chạy trên Keycloak bằng `kc_action`
(`CONFIGURE_TOTP`, `CONFIGURE_RECOVERY_AUTHN_CODES`, `delete_credential:{id}`; tạo lại và tắt kèm `max_age=0`).
Sau khi tắt OTP, frontend gọi `DELETE /two-factor/recovery-codes` để xóa mã khôi phục còn lại.

- 409 USER_TWO_FACTOR_ACTIVE: tài khoản vẫn còn OTP nên không xóa mã khôi phục qua API này.

Lỗi chung: 503 USER_ACCOUNT_PROVIDER_UNAVAILABLE khi Keycloak hoặc client `wiki-service` chưa sẵn sàng;
không trả nội dung lỗi gốc của Keycloak.

## 2. Common request context

### Region

Public gameplay read thường nhận:

```text
region=VN
```

Danh mục thị trường khởi đầu: `VN`, `TH`, `TW`, `ID`, `GLOBAL` theo 01 mục 11.1.1.
khả năng tra cứu thực tế phụ thuộc cấu hình và dữ liệu đã phát hành của từng region.
Không suy ra `region` từ locale, múi giờ trình duyệt hoặc hồ sơ người dùng; không âm thầm chuyển
thị trường chưa có dữ liệu sang VN. Locale/múi giờ mặc định của hồ sơ không phải danh mục thị trường game.

Backend dùng region + thời điểm để resolve:

```text
RegionRulesetAssignment
-> active PatchRelease
-> PatchVariant
-> GameplayRuleset
```

### Locale

```text
locale=vi-VN
```

Locale chỉ quyết định translation/format, không đổi gameplay revision.

Ví dụ hoàn toàn hợp lệ:

```text
region=VN&locale=en-US
```

### Time

Public current endpoint mặc định `now`.

Historical API có thể cho phép:

```text
at=2026-09-28T05:00:00Z
```

chỉ ở endpoint/use case thật sự cần. Không cho caller tùy ý backdate admin write.

---

## 3. Common response context

Các response current gameplay nên có context tương đương:

```json
{
  "context": {
    "region": "VN",
    "requestedLocale": "en-US",
    "actualLocale": "en-US",
    "ruleset": {
      "id": "...",
      "code": "AOV-GLOBAL"
    },
    "patch": {
      "id": "...",
      "code": "patch-1-62"
    },
    "patchVariantId": "...",
    "effectiveAt": "2026-09-28T05:00:00Z"
  }
}
```

Nếu fallback locale:

```text
requestedLocale = en-US
actualLocale = vi-VN
fallbackApplied = true
```

Không thay ruleset/region chỉ vì fallback locale.

---

# PHẦN A — PUBLIC HERO API

## 4. Danh sách Hero

```http
GET /api/wiki/v1/heroes
```

Query:

```text
region=VN
locale=vi-VN
page=0
size=20
q=nakroth
role=ASSASSIN
sort=code,asc
```

Response conceptual:

```json
{
  "context": {
    "region": "VN",
    "requestedLocale": "vi-VN",
    "ruleset": { "code": "AOV-GLOBAL" },
    "patch": { "code": "patch-1-62" }
  },
  "page": {
    "items": [
      {
        "id": "...",
        "code": "nakroth",
        "name": "Nakroth",
        "roles": ["ASSASSIN"],
        "positions": ["DRAGON"],
        "difficulty": 6.0,
        "head": {
          "assetId": "...",
          "semanticType": "HERO_HEAD",
          "state": "ACTIVE",
          "currentVersion": {
            "versionId": "...",
            "mimeType": "image/png",
            "width": 120,
            "height": 120,
            "url": "https://..."
          }
        },
        "portrait": {
          "assetId": "...",
          "semanticType": "HERO_PORTRAIT",
          "state": "ACTIVE",
          "currentVersion": {
            "versionId": "...",
            "mimeType": "image/png",
            "width": 278,
            "height": 436,
            "url": "https://..."
          }
        }
      }
    ],
    "page": 0,
    "size": 20,
    "totalElements": 120
  }
}
```

`page` là `PageSlice` (mục 46), như `page` của `/skins`; client tính số trang từ `totalElements/size`.

Không trả toàn bộ skills/skins trong list.
`head` và `portrait` là các trường tùy chọn theo binding của bản tướng được chọn, cùng cấu trúc
`MediaAssetReference`. Không trả trường ảnh khi chưa có binding, asset không còn hoạt động hoặc
chưa có phiên bản hiện hành; không thay `portrait` bằng ảnh `head`. Chỉ tải metadata ảnh cho trang
kết quả đang trả, gộp HEAD/PORTRAIT qua một lần đọc Media theo lô; không tải detail cho từng tướng.
Từ 26/11/2026, mục (và dạng trong `forms`) có `portrait` trả `head.currentVersion.sources` rỗng: danh sách vẽ tướng
bằng chân dung và ghi nguồn của chân dung, còn nguồn của ảnh đầu vẫn có ở hero detail. Mục chỉ có `head` giữ nguồn.
Danh sách mặc định (danh mục hiện hành, không chọn mùa/variant/`includeUnscoped`) được giữ trong Redis vùng
`PUBLIC_CATALOGS` (ADR-012) theo region, ruleset, variant hiện hành, locale và tham số lọc/phân trang.

`difficulty` là độ khó trong đánh giá tổng quan của bản tướng được chọn, cùng giá trị và thang với
`content.overviewRatings.difficulty` của hero detail; bản không có đánh giá tổng quan trả `null`. Mục nào cũng có
trường này, kể cả từng dạng trong `forms` (mỗi dạng lấy độ khó của chính nó). Độ khó của mọi tướng và dạng trên trang
được đọc trong một lần truy vấn theo lô.

### Tướng nhiều dạng (ADR-024)

Danh sách mặc định trả thứ người đọc duyệt: tướng không có dạng và tướng chứa dạng (ví dụ `flowborn`). Dạng
(`flowborn-marksman`, `flowborn-mage`) không thành mục riêng mà nằm trong `forms` của tướng chứa nó:

```text
item của tướng chứa dạng = {
  id, code, revisionId, unscopedBaseline, name, actualLocale, difficulty, head?, portrait?,
  roles, positions,            hợp của các dạng đã xuất bản, theo thứ tự dạng
  forms: [{id, code, revisionId, unscopedBaseline, name, actualLocale, formKey, formerCodes, roles, positions,
           difficulty, head?, portrait?}]
}
```

`forms` chỉ gồm dạng đã xuất bản trong cùng context, theo thứ tự hiển thị; dạng đầu là dạng mặc định. Tướng chứa
dạng chỉ xuất hiện khi chính nó và ít nhất một dạng đã xuất bản. `role` khớp khi một dạng có vai trò đó; `q` khớp
mã/tên của tướng hoặc của một dạng. HEAD/PORTRAIT của tướng và các dạng trên trang được đọc trong cùng một lần
`MediaAssets.findAll`.

`playable=true` trả thứ người chơi chọn trong trận: tướng không có dạng và từng dạng, không có tướng chứa dạng. Mục
của dạng có thêm `parent: {id, code, formKey}`. `community-service` đọc danh mục tướng cho giải đấu bằng tham số này,
nên lượt chọn/cấm tiếp tục lưu UUID của dạng.

`formerCodes` (mục trong `forms`, mục dạng của `playable=true`, `forms[]` của `GET /heroes/{id}` và dòng danh mục
Admin `GET /admin/heroes`) là các mã dạng từng có trước khi đổi tên (`hero.hero_code_alias`, V111: `flowborn-ad`,
`flowborn-mid`), mảng rỗng nếu chưa đổi. Wiki dùng nó để chuyển link cũ; Admin dùng để tìm ảnh gốc và mặt tướng đặt
tên theo mã cũ. API nhận mã tướng (nhập xếp hạng, nhập build) vẫn nhận mã cũ.

### Thị trường, ngôn ngữ và mốc xem danh mục wiki

`GET /api/wiki/v1/catalog-context?region=VN&locale=vi-VN` là API công khai dành cho bộ chọn của wiki.
Chỉ chấp nhận hai tham số `region`, `locale`; locale UI hiện hỗ trợ `vi-VN`, `en-US`.
Response gồm `regions` (cùng hợp đồng `/regions`), `locales:[{code}]`,
`seasons:[{id,code,name,ordinal,current,patches}]` và `current:{rulesetId,seasonId?,patchVariantId}`.
`locales` chỉ có mã BCP 47, giống nhau với mọi `locale` của người đọc; backend không gửi tên ngôn ngữ, frontend tự
gọi tên (ví dụ `Intl.DisplayNames`).
Mỗi patch có `{id,code,title,rulesetId,ordinal,published,regionalDate?,unknownDate}`;
`id` là UUID patch variant. Chỉ trả patch và variant đã công bố trong ruleset hiện tại của thị trường,
đã đến thời điểm công bố và không vượt ordinal đang có hiệu lực. Không suy ra ngày phát hành từ
thời điểm nhập liệu: `regionalDate` lấy từ lịch thị trường đã xác nhận; mốc quan sát chưa rõ ngày
(ví dụ dữ liệu nền S3) giữ `null` và `unknownDate=true`. Phạm vi này chưa cam kết lịch sử các ruleset cũ.

Các API public `/heroes`, `/heroes/{id}`, `/heroes/{id}/manifest`, `/skins`,
`/{items|arcana|enchantments|spells}` và chi tiết tương ứng, `/spells/archived`,
`/reference-catalog`, `/reference-skills` nhận thêm `seasonId?`, `patchVariantId?`, `includeUnscoped=false`.
Chọn mùa không bắt buộc chọn patch: backend lấy patch công bố cuối cùng đủ điều kiện trong mùa đó.
Nếu gửi cả hai, patch phải thuộc mùa; patch ngoài ruleset/thị trường, chưa công bố hoặc ở tương lai bị từ chối.
Ngoại lệ (21/12/2026, ADR-052): `patchVariantId` của một bản đang ở máy chủ thử nghiệm (mục 11.2) được nhận khi gọi đích
danh; `context` trả về mang patch và variant của bản đó, `effectiveAt` là null. Chỉ gửi `seasonId` thì không ra bản này.
Bản thử nghiệm chưa ra mắt luôn đứng sau mọi bản đã ra (ADR-091), nên một bản chính thức ghi sau nó không kế thừa số liệu
của nó.
Bản ghi không thay đổi được kế thừa đến ordinal đã chọn, không chỉ trả các mục thay đổi trong patch.

Ở mốc lịch sử, tướng chưa có revision đã xuất bản ở hoặc trước mốc được đọc từ quan sát sau: revision đã xuất bản
có patch sớm nhất sau mốc, cùng ruleset, đã công bố và không vượt patch đang có hiệu lực của thị trường. Áp dụng
cho `/heroes`, `/heroes/{id}`, `/heroes/{id}/manifest` và `/skins`; mục (và từng dạng) dùng quan sát sau có
`laterObservation: {patchVariantId, patchCode}`, mục quan sát đúng mốc không có trường này. Tướng có change set
`introducesHero` ở patch sau mốc không xuất hiện. Ngoài số liệu kỹ năng, không áp ngược change set vào nội dung
([ADR-016](adr/ADR-016-patch-note-changes.md)).

`/heroes/{id}` (và từng dạng) đưa số liệu đã ghi vào phần kỹ năng (ADR-016, bổ sung 2026-12-02). Đọc từ quan sát
sau mà giữa mốc và bản quan sát có dòng SKILL hoặc MECHANIC: `content.skills` được suy ngược bằng giá trị cũ của các
dòng SKILL và có `derivedSkillText: {applied, unapplied, mechanics}` (số dòng đã viết lại, số dòng không viết được, số
dòng cơ chế). Đọc ở mốc sau bản quan sát mà các change set trong khoảng có dòng kỹ năng hoặc cơ chế: nội dung giữ như
quan sát và có `skillTextBehind: {patchVariantId, patchCode}` của patch gần nhất như vậy. `/manifest` không suy ngược.

Ở mốc lịch sử, `/heroes` và `/heroes/{id}` mượn bản dịch của revision mới nhất cho ngôn ngữ mà revision đang đọc chưa có
(ADR-094, bổ sung 2026-12-27): hồ sơ hoặc kỹ năng có chữ tiếng Việt y hệt thì mượn trọn; chỉ còn tên giống thì mượn tên, phần
còn lại giữ ngôn ngữ cũ và `actualLocale` nói đúng ngôn ngữ đó.

Không chọn mùa/patch giữ cách xem hiện tại, bao gồm dữ liệu nền chưa xác định patch. Khi chọn mốc lịch sử,
backend mặc định loại các quan sát có patch `null` để không trình bày chúng như sự kiện lịch sử đã được xác minh.
`includeUnscoped=true` là lựa chọn rõ ràng để xem thêm các quan sát đó; frontend phải ghi rõ chưa xác định patch,
không coi là khớp mùa. Tướng list/detail và trang phục có `unscopedBaseline`; kho trang bị dùng
`revision.effectiveFromPatchVariantId == null`. Tham chiếu và kỹ năng dùng cùng scope; khóa cache tách theo
thị trường, locale, ruleset, patch variant và việc cho phép quan sát chưa xác định patch.
Các section tướng bất biến vẫn đọc theo UUID đã được manifest chọn, không cần áp dụng lại bộ lọc thời gian.

### Danh mục trang phục công khai

```http
GET /api/wiki/v1/skins?region=VN&locale=vi-VN&page=0&size=24
```

Danh mục này dành cho thư viện Trang phục của wiki, không dùng API quản trị và không yêu cầu frontend
tải chi tiết từng tướng. `hero` là mã của tướng chứa dạng thì gồm trang phục chung của tướng và trang phục riêng của
mọi dạng; `heroCode` của mỗi mục vẫn là mã tướng sở hữu trang phục (ADR-024). Tham số được cho phép: `region` (mặc định `VN`), `locale` (mặc định `vi-VN`),
`q` (tối đa 120 ký tự), `hero` (mã tướng), `rarity` (mã nhãn bậc/chủ đề), `page` (từ 0), `size`
(1–60, mặc định 24). Tham số lạ, `q` quá dài, `page`/`size` ngoài giới hạn hay bộ lọc `hero`/`rarity` rỗng hoặc
quá dài trả 400 `INVALID_QUERY_PARAMETER`. Tìm kiếm không phân biệt dấu và hoa/thường, ghép các từ
trong tên/mã tướng và tên/khóa trang phục; các từ tìm kiếm có thể xuất hiện theo thứ tự khác nhau.

Response có cấu trúc:

```text
{
  page: {items: [Entry], page, size, totalElements},
  heroes: [{code, name}],
  rarities: [{code, name}],
  groups: [{code, kind: RANK|THEME, name}]
}

Entry = {
  heroId, heroCode, heroName, heroHead?, skinKey, name, translatedFrom?, actualLocale?, rarityCode?,
  badge?: {code, name, actualLocale, icon?, group?}, portrait?, head?, art?,
  acquisition?: {method: VOUCHER|EVENT|NOT_OPEN|OTHER|NOT_RELEASED, voucherPrice?},
  release?: {releasedOn, datePrecision: DAY|MONTH|YEAR, sourceUrl?},
  markets?: {released: [region], notReleased: [region]}
}
```

`markets` ([ADR-072](adr/ADR-072-gia-va-trang-phuc-theo-khu-vuc.md)) là các thị trường đã có và chưa từng có trang phục,
suy ra từ mốc cửa hàng đã duyệt mới nhất của từng thị trường và ngày ra mắt ở đó. Thị trường không nằm trong danh sách
nào là chưa ai kiểm tra; không có thị trường nào được ghi thì không có trường này. Danh mục luôn gồm cả trang phục mà
`region` chưa có, để Wiki gắn nhãn và lọc.

`translatedFrom` là tên trong game mà Wiki đã tự dịch thành `name`, vì trang phục chưa có tên chính thức ở ngôn ngữ đó;
tên của chính game thì không có trường này. Wiki đặt biểu tượng dịch cạnh tên và ghi chú tên có thể sai, kèm tên gốc.

`badge.group` là mã nhóm của nhãn (`SkinBadgeGroup.code`), null khi nhãn chưa vào nhóm. `groups` liệt kê các nhóm có nhãn
đang dùng trong toàn bộ danh mục của context (không cắt theo trang hay bộ lọc), tên chọn locale như tên nhãn, thiếu tên
thì dùng mã. Wiki lọc theo bậc đọc từ tiền tố mã nhãn (`a`, `s`, `s-plus`, … `sss-plus`) và theo nhóm `THEME`, nên nhãn vừa
có bậc vừa có chủ đề (S+ AOV Day 2024, SS Giáp Thìn) được xếp vào nhóm chủ đề (V106). `acquisition` là bước cửa hàng
đã duyệt mới nhất của trang phục ở thị trường `region` tính đến hôm nay, như trang tướng đọc (mục cửa hàng tướng); bước
`UNKNOWN` hoặc chưa có bước nào trả null. Thời điểm danh mục chọn (mùa, variant) không đổi cách sở hữu. Sửa cửa hàng
ghi audit `HERO_SHOP`, một loại aggregate làm mới cache danh mục. `release` là ngày trang phục ra mắt ở thị trường
`region` ([ADR-053](adr/ADR-053-ngay-ra-mat-tuong-va-trang-phuc.md)); `releasedOn` là ngày 1 của tháng hoặc năm khi
`datePrecision` là `MONTH` hoặc `YEAR`; chưa ghi thì không có trường này. Wiki xếp thư viện theo tháng ra mắt và đưa các
trang phục mới ra mắt lên ảnh bìa từ trường này.

Các trường ảnh dùng `MediaAssetReference`; ảnh thiếu, chưa có phiên bản hoặc không còn dùng được trả
`null`. Ảnh bậc được chọn từ đúng bản dịch của nhãn, không thay bằng icon của ngôn ngữ khác nếu nhãn
đã có bản dịch nhưng bản dịch đó thiếu ảnh. Tên tướng, tên trang phục và tên/ảnh nhãn chọn locale được
yêu cầu, rồi `en-US`, `vi-VN`, sau đó locale đầu tiên theo thứ tự chữ cái. `rarityCode` nối với `SkinBadge.code`;
không suy ra bậc từ tên trang phục hoặc tên file. Dữ liệu cũ thiếu bản dịch giữ mã làm tên dự phòng.

Backend chỉ lấy skin snapshot thuộc bản tướng `PUBLISHED`, đã công bố tại thời điểm hiện tại và không
vượt ordinal của gameplay context đang có hiệu lực. Cùng một tướng chọn ordinal cao nhất, rồi
`publicationSequence` cao nhất, thống nhất với hero detail. Không lộ bản nháp hoặc bản có hiệu lực ở
patch tương lai. Danh mục không bao gồm ảnh tướng gốc được lưu như trang phục mặc định: loại khóa
chuẩn `<heroCode>-mac-dinh-1` theo ADR-010 và các khóa cũ tương đương `<heroCode>-heroskin-1`,
`<heroCode>-default-1`, `default` trước khi tính bộ lọc, tổng số và phân trang. Quy tắc không phụ
thuộc ngôn ngữ hiển thị; trang phục thật thiếu nhãn bậc vẫn xuất hiện. Dữ liệu ảnh gốc trong bản
tướng và danh mục quản trị được giữ nguyên.

Danh sách sắp theo mã tướng, `displayOrder`, rồi `skinKey`; phân trang sau khi lọc. `heroes` và
`rarities` là các lựa chọn của toàn bộ danh mục công khai trong context, không bị cắt theo trang
hoặc điều kiện lọc hiện tại. Phần trang dùng `PageSlice`, client tính số trang từ `totalElements/size`.
Các phép chiếu revision, tên và binding được đọc theo lô bằng JPA; chỉ đọc metadata Media cho trang
đang trả, gộp ảnh trang phục, ảnh tướng và icon nhãn trong một lần `MediaAssets.findAll`; cách sở hữu cũng chỉ đọc cho các
tướng của trang đang trả.
Response dùng chính sách cache public của mục 51 (`max-age=60`, ETag); URL byte ảnh vẫn là URL phiên bản Media bất biến.
Đọc mặc định (danh mục hiện hành, không chọn mùa/variant) được giữ trong Redis vùng `PUBLIC_CATALOGS` (ADR-012) theo
region, ruleset, variant hiện hành và toàn bộ tham số lọc/phân trang.

---

## 5. Hero detail aggregate

```http
GET /api/wiki/v1/heroes/{heroId}?region=VN&locale=vi-VN
```

Endpoint tiện dụng, backend compose public view hiện hành.

Có thể trả:

```text
profile
overviewRatings
combatStats
skills
skins
media
context
revision metadata
```

Dùng cho caller muốn một request đơn giản.

Backend vẫn giữ section revisions bên dưới; endpoint này không biến domain trở lại blob.

Tướng chứa dạng (ADR-024) trả nội dung chung của chính nó (tên, danh hiệu, tiểu sử, trang phục chung, ảnh; các
section gameplay rỗng) và thêm `forms`: mỗi dạng đã xuất bản trong cùng context, theo thứ tự, có đúng cấu trúc chi
tiết của một tướng (`id`, `code`, `revisionId`, `sections`, `content`, `media`, `skillMedia`, `skinMedia`…) cộng
`formKey`, `displayOrder`, `actualLocale`, `fallbackApplied` và không có `context` riêng. Gọi bằng UUID của một
dạng trả chi tiết của dạng đó kèm `parent: {id, code, formKey}` để client đưa người đọc về trang tướng.
Manifest có cùng `forms`/`parent`, không có nội dung.

---

## 6. Hero manifest

```http
GET /api/wiki/v1/heroes/{heroId}/manifest?region=VN&locale=vi-VN
```

Mục đích:

- response nhỏ;
- cho biết current HeroRevision;
- cho biết section revision IDs;
- cho biết current MediaAssetVersion IDs;
- cho phép caller chỉ tải resource đã đổi;
- làm ETag resolver tốt.

Response:

```json
{
  "heroId": "...",
  "heroRevisionId": "HR21",
  "context": {
    "region": "VN",
    "rulesetCode": "AOV-GLOBAL",
    "activePatchVariantId": "PV162G"
  },
  "sections": {
    "profile": "P3",
    "overviewRatings": "O5",
    "combatStats": "S9",
    "skills": "K13",
    "skins": "C4",
    "mediaBindings": "M5"
  },
  "mediaAssets": {
    "head": {
      "assetId": "AH",
      "currentVersionId": "AHV2"
    },
    "portrait": {
      "assetId": "AP",
      "currentVersionId": "APV4"
    },
    "splash": {
      "assetId": "AS",
      "currentVersionId": "ASV1"
    }
  }
}
```

---

## 7. Immutable Hero section endpoints

Dùng revision ID được manifest trả.

### Profile

```http
GET /api/wiki/v1/heroes/{heroId}/profile-revisions/{revisionId}?locale=vi-VN
```

### Overview ratings

```http
GET /api/wiki/v1/heroes/{heroId}/overview-rating-revisions/{revisionId}
```

### Combat stats

```http
GET /api/wiki/v1/heroes/{heroId}/combat-stat-revisions/{revisionId}
```

### Skills

```http
GET /api/wiki/v1/heroes/{heroId}/skill-set-revisions/{revisionId}?locale=vi-VN
```

### Skins

```http
GET /api/wiki/v1/heroes/{heroId}/skin-set-revisions/{revisionId}?locale=vi-VN
```

### Media bindings

```http
GET /api/wiki/v1/heroes/{heroId}/media-binding-revisions/{revisionId}
```

Published section revision là immutable. Nếu revision ID không thuộc hero trong path -> 404.

---

## 8. Hero patch history

```http
GET /api/wiki/v1/heroes/{heroId}/changes
```

Query:

```text
region=VN
locale=vi-VN
page=0
size=20
```

Response conceptual:

```json
{
  "hero": {
    "id": "...",
    "code": "nakroth",
    "name": "Nakroth"
  },
  "items": [
    {
      "patch": {
        "id": "...",
        "code": "patch-1-62",
        "effectiveAt": "..."
      },
      "patchVariantId": "...",
      "fromHeroRevisionId": "HR20",
      "toHeroRevisionId": "HR21",
      "changedSections": ["COMBAT_STATS", "SKILLS"],
      "summary": "...",
      "changes": [
        {
          "type": "HERO_STAT_CHANGE",
          "statKey": "HP",
          "oldValue": 3500,
          "newValue": 3600,
          "changeKind": "BUFF"
        },
        {
          "type": "HERO_SKILL_CHANGE",
          "skillKey": "skill-1",
          "aspect": "COOLDOWN",
          "oldValue": 10,
          "newValue": 8,
          "unit": "SECOND",
          "changeKind": "BUFF"
        }
      ]
    }
  ]
}
```

Chỉ game semantic changes xuất hiện. Sửa typo/content correction không xuất hiện ở đây.

---

# PHẦN B — PUBLIC PATCH API

## 9. Danh sách patches

```http
GET /api/wiki/v1/patches
```

Query:

```text
region=VN
locale=vi-VN
page=0
size=20
```

Trả patch families cùng release/effective metadata của region yêu cầu. Mỗi patch có thêm `sources`: danh sách
`{url, label, locale, region}` là link tới ghi chú cập nhật chính thức của variant, theo thứ tự biên tập viên chọn (rỗng
khi chưa có; `locale`, `region` bỏ khi trống). Chi tiết patch (mục 10) trả cùng trường này.

Từ 28/11/2026 (ADR-038) mỗi patch có thêm `markets`: lịch của variant ở mọi thị trường có lịch không bị hủy, kể cả thị
trường đang khóa, theo thứ tự thị trường. Mỗi dòng `{region, timeZone, effectiveAt?, effectiveOn?}`: `effectiveAt` khi
biết thời điểm chính xác, `effectiveOn` (ngày theo lịch của thị trường) khi chỉ biết ngày, kể cả khi ngày đã được xác
nhận. Thị trường không có lịch không xuất hiện. Chi tiết patch trả cùng trường này.

---

## 10. Patch detail

```http
GET /api/wiki/v1/patches/{patchId}?region=VN&locale=vi-VN
```

Trả:

- patch identity/translation;
- variant dùng cho region;
- release/effectiveAt;
- counts theo domain;
- summary.

---

## 11. Mixed-domain patch changes

```http
GET /api/wiki/v1/patches/{patchId}/changes
```

Query:

```text
region=VN
locale=vi-VN
domain=HERO          # optional
page=0
size=50
```

Normalized summary response:

```json
{
  "patch": {
    "id": "...",
    "code": "patch-1-63"
  },
  "variantId": "...",
  "effectiveAt": "...",
  "items": [
    {
      "domain": "HERO",
      "subject": {
        "id": "...",
        "code": "nakroth",
        "displayName": "Nakroth",
        "thumbnail": { "assetId": "...", "url": "..." }
      },
      "categories": ["COMBAT_STATS", "SKILLS"],
      "changeKinds": ["BUFF"],
      "changeCount": 2,
      "changeSetId": "..."
    },
    {
      "domain": "ITEM",
      "subject": {
        "id": "...",
        "code": "item-x",
        "displayName": "..."
      },
      "categories": ["STATS"],
      "changeCount": 1,
      "changeSetId": "..."
    }
  ]
}
```

Detail change schema không bị ép giống nhau giữa Hero và Item.

Tên và ảnh của một mục kho (`ITEM`, `ARCANA`, `ENCHANTMENT`, `SPELL`) lấy từ bản sửa hoặc bản dịch mới nhất của snapshot mà
thay đổi trỏ tới, tức revision cùng mục, cùng patch và ra sau. Mục bị gỡ trỏ tới snapshot của một patch cũ nên cũng đọc bản
dịch của patch cũ đó (27/12/2026).

---

## 12. Domain-specific patch change detail

Có thể dùng một dispatcher endpoint:

```http
GET /api/wiki/v1/patches/{patchId}/changes/{changeSetId}
```

Response có discriminator `domain` và domain-specific detail.

Hoặc expose đường dẫn rõ owner:

```http
GET /api/wiki/v1/heroes/{heroId}/changes/{changeSetId}
GET /api/wiki/v1/items/{itemId}/changes/{changeSetId}
```

Khuyến nghị: public list dùng normalized patch feed; detail dùng owner-domain endpoint để semantics rõ.

### 11.1 Các bản cập nhật có thay đổi theo mảng (26/11/2026)

```http
GET /api/wiki/v1/patches/changed-variants?region=VN&domain=HERO
```

Query chỉ nhận `region` (mặc định `VN`) và `domain` (bắt buộc, `HERO`, `ITEM`, `ARCANA`, `ENCHANTMENT` hoặc `SPELL`);
tham số khác trả 400, mảng không có nguồn thay đổi trả `INVALID_QUERY_PARAMETER` trước khi đọc dữ liệu.

```json
{ "domain": "HERO", "variantIds": ["...", "..."] }
```

`variantIds` là các variant `PUBLISHED` của ruleset đang áp dụng ở thị trường, không mới hơn variant hiện hành, mà
trang thay đổi của nó (mục 11, cùng `domain`) có ít nhất một dòng: tướng có đánh giá tổng hoặc dòng thay đổi; mảng
danh mục có dòng không phải `DATA_BASELINE`. Mới nhất trước. Wiki dùng danh sách này để đánh dấu menu phiên bản và
chỉ tải `/patches/{id}/changes` của bản đang xem (hoặc của các bản có trong danh sách khi trang cần lịch sử), thay
vì tải mọi bản rồi lọc. Kết quả nằm trong Redis vùng `PUBLIC_CATALOGS` (ADR-012) theo region, domain, ruleset và
variant hiện hành; HTTP như mục 51.

### 11.2 Máy chủ thử nghiệm (10/12/2026, ADR-052)

```http
GET /api/wiki/v1/patches/test-server?region=VN&locale=vi-VN&page=0&size=20
GET /api/wiki/v1/patches/test-server/{variantId}/changes?region=VN&locale=vi-VN&domain=HERO&page=0&size=50
```

Danh sách là `PageSlice` các patch cùng dạng mục 9, mới nhất trước: variant của ruleset đang áp dụng ở thị trường, mới
hơn variant hiện hành, có `testOpenedOn` không sau hôm nay theo múi giờ của thị trường, patch không `ARCHIVED`; variant
có thể còn `DRAFT`. Mỗi patch có `testOpenedOn` (ngày, `yyyy-mm-dd`) và `effectiveAt` khi lịch của thị trường đã có
thời điểm. Trang thay đổi cùng dạng mục 11, kèm ảnh cho những gì chưa ra mắt (20/12/2026): dòng tướng có
`introducesHero` mang `media` theo vai trò (`HEAD`, `PORTRAIT`, `SPLASH`) lấy từ bản nháp mới nhất của tướng, `subject`
của các mảng kho mang `icon`; cả hai cùng dạng ảnh của trang tướng, ảnh không dùng được thì bỏ qua. `subject` của trang
bị còn có `shopPositions` (`categoryCode`, `row`, `column`, `variant`; hàng và cột đếm từ 0) khi bản sửa mới nhất của patch
đó có ghi chỗ trong cửa hàng. Variant không ở máy chủ thử nghiệm của thị trường trả 404 `PATCH_NOT_FOUND`. Cả hai chỉ nhận các tham số kể trên, tham số khác trả 400. Mục 9 và mục 10 cũng trả `testOpenedOn`
(null khi bản không lên máy chủ thử nghiệm). Lịch sử tướng và mục 11.1 không tính bản chưa ra mắt, và
`/patches/{id}/changes?patchVariantId=` trả 404 cho variant chưa ra mắt. Để đọc kho và tướng ở bản thử nghiệm, gửi
`patchVariantId` của nó cho các API danh mục.

Khi chưa thị trường nào có bản thử nghiệm, POST `/admin/{items|arcana|spells|enchantments}/{id}/changes` cho mục đã ghi ở
bản đó thay nội dung đã ghi, trả 201 với cùng `id`; sau khi ra mắt trả 409 như các patch khác.

---

# PHẦN C — PUBLIC CATALOG PATTERN

## 13. Item

```http
GET /api/wiki/v1/items
GET /api/wiki/v1/items/{itemId}
GET /api/wiki/v1/items/{itemId}/changes
```

Context vẫn `region/locale`.

Nếu Item revision được section hóa sau này, có manifest/revision resource tương tự Hero.

---

## 14. Arcana

```http
GET /api/wiki/v1/arcana
GET /api/wiki/v1/arcana/{arcanaId}
GET /api/wiki/v1/arcana/{arcanaId}/changes
```

---

## 15. Spell

```http
GET /api/wiki/v1/spells
GET /api/wiki/v1/spells/{spellId}
GET /api/wiki/v1/spells/{spellId}/changes
```

`spell` là phụ trợ.

---

## 16. Enchantment

```http
GET /api/wiki/v1/enchantments
GET /api/wiki/v1/enchantments/{enchantmentId}
GET /api/wiki/v1/enchantments/{enchantmentId}/changes
```

---

# PHẦN D — ADMIN HERO API

Tất cả `/api/wiki/v1/admin/**` cần Bearer JWT và `catalog:read` tối thiểu, cộng scope ghi tương ứng.

## 17. Admin list/status

```http
GET /api/wiki/v1/admin/heroes
GET /api/wiki/v1/admin/heroes/{heroId}
GET /api/wiki/v1/admin/heroes/{heroId}/revisions
GET /api/wiki/v1/admin/heroes/{heroId}/revisions/{revisionId}
```

Admin detail có thể trả:

```text
active draft
published revisions
section refs
ruleset
publication sequence
cause
source revision
effective patch variant
actor metadata
```

Không dùng public endpoint để preview draft.

### Tình trạng xuất bản của mọi tướng

```http
GET /api/wiki/v1/admin/heroes/publish-readiness
```

Quyền `catalog:read`, không nhận query parameter. Trả mảng mọi tướng theo `code`, không phân trang: số tướng có giới hạn và Admin cần đủ danh sách để đếm và lọc. Số truy vấn không tăng theo số tướng. Contract nằm trong `hero-authoring.openapi.json`.

Mỗi phần tử gồm:

```text
id, code
names           tên theo locale, lấy từ revision mới nhất chưa hủy
headUrl         ảnh Head của revision đó; null khi chưa có hoặc asset chưa dùng được
revisions       mọi revision chưa hủy, mới nhất trước
drafts[]        mỗi bản nháp đang mở, tối đa một bản cho mỗi ruleset
  revisionId
  observedStats  có thuộc tính ghi nhận từ ảnh đúng patch của bản nháp
  skinsSaved     bản nháp đã gắn section trang phục
  profile, overviewRatings, combatStats, skills, mediaBindings
```

Các section trong `drafts[]` chỉ giữ trường mà điều kiện xuất bản ở Admin đọc: không có cốt truyện, effect của kỹ năng, ảnh phụ hay nguồn. Section chưa gắn vào bản nháp trả `null`.

Mỗi phần tử còn có `holderId`, `formKey` (khi tướng là một dạng) và `formIds` (các dạng theo thứ tự khi tướng chứa
dạng). Danh sách `GET /admin/heroes` có cùng ba trường. Tướng chứa dạng không cần vai trò, đánh giá, chỉ số, kỹ năng
để xuất bản (ADR-024).

### Dạng của tướng (ADR-024)

```http
GET /api/wiki/v1/admin/heroes/{heroId}/forms
PUT /api/wiki/v1/admin/heroes/{heroId}/forms
```

`GET` (quyền `catalog:read`, không nhận query parameter) gọi được từ tướng chứa dạng, từ một dạng hoặc từ tướng
thường:

```text
heroId
holder    {id, code, names} của tướng chứa dạng; null với tướng thường
formKey   khóa dạng khi heroId là một dạng
forms[]   {id, code, formKey, displayOrder, names, roles, published, draftOpen}
```

Tên và vai trò lấy từ revision mới nhất chưa hủy của từng tướng, nên nút đổi dạng trong Admin khớp với bản đang soạn.

`PUT` (quyền `hero:publish`) thay toàn bộ danh sách: `{expectedForms: [uuid], forms: [{heroId, formKey}], changeNote?}`,
tối đa 20 dạng; thứ tự trong mảng là thứ tự hiển thị, dạng đầu là dạng mặc định. Có hiệu lực ngay, không qua bản
nháp, ghi audit `HERO_FORMS_UPDATED`. Quy tắc:

- `expectedForms` phải bằng danh sách hiện tại, nếu không trả `HERO_FORMS_CONFLICT` (409) kèm `currentForms`;
- mã của dạng phải là `<mã tướng>-<formKey>`; dạng không chứa dạng, tướng chứa dạng không là dạng, một tướng chỉ là
  dạng của một tướng (`HERO_INVALID_CONTENT`, 422);
- tướng chứa dạng không được có vai trò, vị trí, đánh giá, chỉ số hay kỹ năng trong revision chưa hủy nào
  (`HERO_FORM_PARENT_GAMEPLAY`, 422). Sau khi có dạng, lưu hoặc xuất bản các nội dung đó cho tướng chứa dạng cũng
  trả lỗi này;
- danh sách rỗng đưa tướng về tướng thường.

Thêm dạng mới (ví dụ `flowborn-tank`) = tạo tướng bằng `POST /admin/heroes` rồi thêm vào danh sách.

Endpoint không kết luận bản nháp đủ điều kiện hay chưa. Admin tự áp dụng cùng điều kiện với nút Xuất bản, còn `POST .../publish` (mục 27) vẫn kiểm tra lại và có quyết định cuối cùng.

---

## 18. Tạo Hero

```http
POST /api/wiki/v1/admin/heroes
```

Scope:

```text
hero:write
```

Request:

```json
{
  "code": "nakroth",
  "initialLocale": "vi-VN",
  "name": "Nakroth",
  "rulesetId": "..."
}
```

Thành công tạo:

- Hero identity;
- draft HeroRevision đầu;
- draft Profile section tối thiểu;
- audit.

`code` trùng -> `409 HERO_CODE_EXISTS`.

---

## 19. Tạo draft/fork HeroRevision

```http
POST /api/wiki/v1/admin/heroes/{heroId}/drafts
```

Request:

```json
{
  "rulesetId": "...",
  "sourceRevisionId": "...",
  "cause": "GAME_PATCH",
  "effectiveFromPatchVariantId": "...",
  "changeNote": "Prepare patch 1.63"
}
```

Nếu không chỉ định source, backend resolve published revision phù hợp.

Một hero/ruleset chỉ có một draft editable tại một thời điểm trong baseline model.

---

## 20. Đọc Hero draft

```http
GET /api/wiki/v1/admin/heroes/{heroId}/drafts/{draftId}
```

Response chứa composition refs và authoring metadata.

```json
{
  "id": "...",
  "heroId": "...",
  "rulesetId": "...",
  "state": "DRAFT",
  "version": 7,
  "cause": "GAME_PATCH",
  "effectiveFromPatchVariantId": "...",
  "sections": {
    "profile": "P3",
    "overviewRatings": "O5",
    "combatStats": "S9-DRAFT",
    "skills": "K13-DRAFT",
    "skins": "C4",
    "mediaBindings": "M5"
  }
}
```

---

## 21. Update Profile section

```http
PUT /api/wiki/v1/admin/heroes/{heroId}/drafts/{draftId}/profile
```

Request có `expectedDraftVersion` + full Profile section content.

Nếu section chưa fork khỏi published revision, backend tạo draft section revision mới rồi đổi composition của draft.

---

## 22. Update Overview ratings

```http
PUT /api/wiki/v1/admin/heroes/{heroId}/drafts/{draftId}/overview-ratings
```

Payload:

```json
{
  "expectedDraftVersion": 7,
  "scaleCode": "GAME_OVERVIEW_10",
  "survivability": 6,
  "attackDamage": 8,
  "skillEffects": 7,
  "difficulty": 5,
  "derived": false,
  "changeNote": "..."
}
```

---

## 23. Update Combat stats

```http
PUT /api/wiki/v1/admin/heroes/{heroId}/drafts/{draftId}/combat-stats
```

```json
{
  "expectedDraftVersion": 8,
  "values": [
    {
      "statKey": "HP",
      "baseValue": 3600,
      "growthPerLevel": 250,
      "unit": "POINT"
    },
    {
      "statKey": "ARMOR",
      "baseValue": 150,
      "percentValue": 20,
      "unit": "POINT"
    }
  ],
  "changeNote": "..."
}
```

Full replace của section trong draft; không merge field mơ hồ.

Mỗi dòng phải có `baseValue`, thiếu trả 422: đó là giá trị cấp 1 như màn Thuộc tính trong game. `growthPerLevel` tùy
chọn, là mức tăng mỗi cấp tướng, không âm (âm trả 422); `null` nghĩa là chưa ghi. Chỉ số có tăng theo cấp (28/11/2026,
V086 thêm lại trường mà V075 đã bỏ).

`percentValue` tùy chọn, là phần trăm game hiển thị sau dấu `|` (`150 | 20%`). Chỉ `ARMOR`, `MAGIC_DEFENSE`,
`ARMOR_PIERCE` và `MAGIC_PIERCE` có giá trị này, phải có `baseValue` và nằm trong khoảng 0–100; sai trả 422. Bỏ trống
hoặc `null` nghĩa là chưa ghi, khác với `0`.

---

## 24. Update Skills

```http
PUT /api/wiki/v1/admin/heroes/{heroId}/drafts/{draftId}/skills
```

Request full skill set snapshot, bao gồm stable `skillKey`.

Không đổi key chỉ vì rename skill.

Media icon tham chiếu `MediaAsset.id`.

---

## 25. Update Skins

```http
PUT /api/wiki/v1/admin/heroes/{heroId}/drafts/{draftId}/skins
```

Stable `skinKey`, translation, art asset reference và metadata. Mỗi bản dịch có thể kèm `translatedFrom` (tối đa 120 ký tự):
tên gốc trong game khi `name` là do Wiki tự dịch; để trống được lưu thành null.

---

## 26. Update Hero media bindings

```http
PUT /api/wiki/v1/admin/heroes/{heroId}/drafts/{draftId}/media-bindings
```

Request:

```json
{
  "expectedDraftVersion": 10,
  "bindings": {
    "HEAD": "asset-head-id",
    "PORTRAIT": "asset-portrait-id",
    "SPLASH": "asset-splash-id"
  },
  "changeNote": "Use new official splash artwork"
}
```

Nếu chỉ nâng quality của cùng logical asset, **không gọi endpoint này**; Media version API xử lý.

---

## 27. Publish Hero draft

```http
POST /api/wiki/v1/admin/heroes/{heroId}/drafts/{draftId}/publish
```

Scope:

```text
hero:publish
```

Request:

```json
{
  "expectedVersion": 11,
  "changeNote": "Publish verified patch data"
}
```

Backend validate:

- draft editable/version đúng;
- section refs thuộc đúng hero;
- required profile/ratings/stats/skills/media theo policy;
- media assets active/usable;
- effective patch variant/ruleset hợp lệ nếu cause GAME_PATCH;
- provenance/source requirements;
- patch change set consistency nếu workflow yêu cầu.

Publish tạo immutable published composition.

---

## 28. Discard Hero draft

```http
POST /api/wiki/v1/admin/heroes/{heroId}/drafts/{draftId}/discard
```

Không xóa published/history.

---

## 29. Content correction không phải patch

Ví dụ sửa typo:

```text
Create draft from HR21
cause = CONTENT_CORRECTION
effectiveFromPatchVariantId giữ context cũ
fork Skills section
publish HR22
```

Không tạo `HeroPatchChangeSet`.

---

# PHẦN E — ADMIN MEDIA API

Quy ước chung của phần này:

- Mọi route cần `catalog:read` (luật URL); route thay đổi dữ liệu cần thêm `media:write` (kiểm tra ở use case).
- `version` trong response asset là optimistic lock; gửi lại dưới dạng `expectedVersion` khi activate/deprecate. Sai → `409 MEDIA_ASSET_VERSION_CONFLICT`, `context.currentVersion`.
- Field ảnh (`mimeType`, `width`, `height`, `sha256`) luôn lấy từ bytes, không từ khai báo của client.
- `url` là đường dẫn public bất biến `/media/{assetId}/{versionId}.{ext}` (01 mục 13.3).

## 30. Tạo logical MediaAsset

```http
POST /api/wiki/v1/admin/media/assets
```

Scope: `media:write`.

Request (`source` tùy chọn; `type` mặc định `OTHER`; `url` chỉ nhận http(s), chỉ lưu, không bao giờ fetch):

```json
{
  "semanticType": "HERO_PORTRAIT",
  "source": {
    "type": "OFFICIAL",
    "label": "Garena press kit",
    "url": "https://...",
    "observedAt": "2026-10-01T00:00:00Z",
    "note": "..."
  }
}
```

`201 Created`, `Location: .../admin/media/assets/{assetId}`, body là asset detail (mục 30.1) với `state = ACTIVE`, `version = 0`, `currentVersionId = null`.

### 30.1 Đọc asset

```http
GET /api/wiki/v1/admin/media/assets/{assetId}
GET /api/wiki/v1/admin/media/assets?semanticType=HERO_PORTRAIT&page=0&size=20
```

Detail:

```json
{
  "id": "...",
  "semanticType": "HERO_PORTRAIT",
  "state": "ACTIVE",
  "version": 3,
  "currentVersionId": "...",
  "versions": [
    {
      "id": "...", "versionNo": 2, "state": "READY",
      "mimeType": "image/webp", "width": 4096, "height": 6400, "sizeBytes": 1234567,
      "sha256": "...", "url": "/media/{assetId}/{versionId}.webp",
      "current": true, "createdAt": "...", "activatedAt": "..."
    }
  ],
  "provenance": [{ "id": "...", "versionId": null, "type": "OFFICIAL", "label": "...", "url": "..." }],
  "createdAt": "...",
  "updatedAt": "..."
}
```

Danh sách trả `PageSlice` (mục 46), mỗi item có `currentUrl`, sắp xếp mới nhất trước.

Query `needsCredit=true` lọc ảnh đã có phiên bản hiện hành nhưng chưa có nguồn đầy đủ gồm tên
nguồn và chủ sở hữu / credit. Bỏ qua hoặc `false` trả mọi ảnh. Kết hợp được với `semanticType`;
lọc trước phân trang nên `totalElements` là tổng ảnh khớp trong toàn kho. Ưu tiên nguồn riêng
của phiên bản đang dùng; chỉ dùng nguồn cấp asset nếu phiên bản chưa có nguồn riêng. Nguồn
đánh dấu chưa xác minh (`unverified`, xem 02 V074) chưa được tính đầy đủ, dù nhãn viết gì. Chỉ cần một nguồn đầy đủ, không bắt buộc URL cho
ảnh chụp game; nguồn của phiên bản cũ và ảnh chưa hoàn tất upload không làm sai bộ lọc.
Ảnh đại diện người dùng (`USER_AVATAR`) thuộc về chính người dùng tải lên, không cần ghi nguồn hay chủ
sở hữu nên không bao giờ nằm trong kết quả `needsCredit=true` (01/11/2026).

Mỗi nguồn trong `provenance` của chi tiết asset, `sources` của danh sách admin và
`MediaAssetReference.currentVersion.sources` (cùng các API public nhúng nó) có thêm `unverified` (boolean, 18/11/2026).
`true` là nguồn giữ chỗ hệ thống ghi khi phiên bản mới tải lên không kèm nguồn, hoặc dòng cũ mà V074 nhận ra theo nhãn.
Client đọc cờ này, không so khớp câu chữ của `label`, và tự ghi chữ cho nguồn chưa xác minh. Nguồn giữ chỗ ghi từ ngày
này có `label` rỗng; dòng cũ giữ nhãn đã ghi. `SourceRequest` không nhận `unverified`: nguồn người biên tập gửi luôn là
`false`, nên client không gửi lại nguyên một nguồn đọc từ response khi ghi nguồn mới.

Đọc nhiều asset trong một lần gọi, dùng cho màn hình hiện nhiều ảnh cùng lúc (07/11/2026):

```http
GET /api/wiki/v1/admin/media/assets/batch?ids={assetId},{assetId}
```

```json
{ "items": [{ "id": "...", "versions": [], "provenance": [] }] }
```

- Mỗi item có cùng dạng với asset detail ở trên và cần cùng quyền `catalog:read`.
- `ids` bắt buộc, tối đa 100 id, ngăn cách bằng dấu phẩy. Thiếu `ids`, rỗng, quá 100 id, có id sai định dạng hoặc có
  tham số lạ trả `400 INVALID_QUERY_PARAMETER`.
- `items` theo thứ tự trong `ids`. Id lặp lại chỉ trả một lần.
- Id không tồn tại bị bỏ khỏi `items` và không làm hỏng cả lần gọi, nên vẫn trả `200`. Client nào cần phân biệt thì so
  `items` với `ids` hoặc gọi `GET .../assets/{assetId}` để nhận `404 MEDIA_ASSET_NOT_FOUND`.

---

## 31. Yêu cầu upload MediaAssetVersion

```http
POST /api/wiki/v1/admin/media/assets/{assetId}/version-uploads
```

Request:

```json
{
  "fileName": "portrait.webp",
  "contentType": "image/webp",
  "sizeBytes": 1234567
}
```

`201 Created`, `Location: .../admin/media/uploads/{uploadId}`:

```json
{
  "uploadId": "...",
  "assetId": "...",
  "objectKey": "incoming/...",
  "method": "PUT",
  "uploadUrl": "https://...presigned...",
  "headers": { "content-type": "image/webp" },
  "expiresAt": "...",
  "completeBefore": "..."
}
```

Caller upload trực tiếp object storage bằng `method`, gửi **đúng** `headers` (chữ ký bao gồm chúng). `expiresAt` là hạn của URL; `completeBefore` là hạn gọi complete.

Không xem request content type là trusted final MIME; đây chỉ là bước lọc sớm:

- `contentType` ngoài PNG/JPEG/WebP, hoặc `video/mp4` trên asset không phải `TERM_CLIP` (ADR-070) → `422 INVALID_MEDIA_OBJECT`, `context.reason = UNSUPPORTED_FORMAT`, `errors[0].path = contentType`.
- `sizeBytes` vượt giới hạn → `422 INVALID_MEDIA_OBJECT`, `context.reason = TOO_LARGE`, `context.maxBytes`.
- Asset không `ACTIVE` → `409 MEDIA_ASSET_NOT_ACTIVE`.

Trạng thái upload (dùng khi mất response, mục 55):

```http
GET /api/wiki/v1/admin/media/uploads/{uploadId}
```

trả `state` (`REQUESTED`, `VALIDATING`, `READY`, `REJECTED`, `EXPIRED`), `versionId`, `errorCode`, `completeBefore`.

---

## 32. Complete upload

```http
POST /api/wiki/v1/admin/media/uploads/{uploadId}/complete
```

Backend:

1. stat object;
2. đọc stream có giới hạn: chữ ký file, header, kích thước, SHA-256 (không decode pixel, 01 mục 13.5);
3. kiểm tra actual MIME;
4. kiểm tra dimensions/pixel count/size policy;
5. cùng SHA-256 đã có trên asset → trả version cũ (`duplicate = true`);
6. copy sang `assets/{assetId}/{versionId}.{ext}`, tạo `MediaAssetVersion` READY; version đầu tiên được activate tự động;
7. ghi provenance/audit;
8. sau khi lưu version mới (không phải bản trùng), báo worker bản thu nhỏ làm bản của nó ngay ở nền (ADR-055): mỗi bề
   rộng trong `wiki.media.copies.widths` (128, 256, 384, 768, 1536) một tệp WebP
   `assets/{assetId}/{versionId}/w{width}.webp`, `Cache-Control` như ảnh gốc, công khai ở
   `/media/{assetId}/{versionId}/w{width}.webp`. Bản không bao giờ rộng hơn ảnh gốc: bề rộng từ cỡ ảnh trở lên là ảnh ở cỡ
   gốc (WebP gốc giữ nguyên bytes; PNG/JPEG chuyển WebP nếu nhẹ hơn, không thì giữ bytes gốc). Ảnh không giải mã được ở
   máy chủ (JPEG CMYK, WebP động) thì mọi bề rộng là bytes gốc. Lỗi chỉ ghi log và ghi lên version, không ảnh hưởng
   upload; worker thử lại sau. Wiki lấy ảnh đúng cỡ từ các bản này, không dùng Cloudflare Image Transformations. Video
   (`TERM_CLIP`) không có bản thu nhỏ.

`200 OK`:

```json
{
  "assetId": "...",
  "versionId": "...",
  "versionNo": 1,
  "state": "READY",
  "mimeType": "image/webp",
  "width": 4096,
  "height": 6400,
  "sizeBytes": 1234567,
  "sha256": "...",
  "url": "/media/{assetId}/{versionId}.webp",
  "current": true,
  "duplicate": false
}
```

Lỗi:

| Trường hợp | Response | Upload sau đó |
|---|---|---|
| Chưa có object (chưa PUT xong) | `422 MEDIA_OBJECT_NOT_FOUND` | vẫn mở, gọi lại được |
| Storage lỗi tạm thời | `503 STORAGE_UNAVAILABLE` | vẫn mở, gọi lại được |
| Bytes không hợp lệ | `422 INVALID_MEDIA_OBJECT`, `context.reason` ∈ `EMPTY`, `UNSUPPORTED_FORMAT`, `CORRUPT_IMAGE`, `TOO_LARGE`, `DIMENSION_TOO_LARGE`, `TOO_MANY_PIXELS` | `REJECTED`; gọi lại → `409 MEDIA_UPLOAD_REJECTED` |
| Quá `completeBefore` | `409 MEDIA_UPLOAD_EXPIRED` | `EXPIRED` |
| Request khác đang complete | `409 MEDIA_UPLOAD_IN_PROGRESS` | không đổi |
| Đã thành công trước đó | `200` cùng version | `READY` |

---

## 33a. Điểm chính của ảnh

```http
PUT /api/wiki/v1/admin/media/assets/{assetId}/versions/{versionId}/focal-point
DELETE /api/wiki/v1/admin/media/assets/{assetId}/versions/{versionId}/focal-point
```

Request của `PUT`:

```json
{ "x": 0.62, "y": 0.2 }
```

`x`, `y` là tỉ lệ 0–1 tính từ góc trên trái của ảnh, thường đặt vào khuôn mặt chính. Điểm thuộc về từng version vì version khác có thể bố cục khác. Bytes của ảnh không đổi. `DELETE` bỏ điểm đã chọn. Kết quả (`200`) là asset detail, mỗi phần tử `versions[]` có thêm `focalPoint`.

`currentVersion` của mọi ảnh trong API public có thêm `focalPoint` (`{ "x", "y" }` hoặc `null`). Nơi hiển thị ảnh trong khung cố định dùng điểm này để khuôn mặt luôn nằm trong khung.

## 33b. Cắt ảnh trên máy chủ

```http
POST /api/wiki/v1/admin/media/assets/{assetId}/cuts
```

Cắt một khung của ảnh khác (hoặc chính ảnh này), thu về kích thước cố định rồi lưu thành version mới của `assetId` và
dùng ngay. Dùng để làm lại ảnh dọc trang phục từ ảnh bìa, khung đặt đúng khuôn mặt. Cần `media:write`.

```json
{
  "expectedVersion": 3,
  "fromAssetId": "uuid ảnh bìa",
  "fromVersionId": "uuid version của ảnh bìa đang xem",
  "frame": { "left": 702, "top": 96, "width": 278, "height": 436 },
  "width": 278,
  "height": 436,
  "finish": "PORTRAIT_FADE",
  "source": { "type": "OTHER", "label": "Ảnh đã xử lý / tái tạo theo mẫu Garena", "ownerName": "Garena / Liên Quân Mobile" }
}
```

- `frame` tính bằng pixel của version nguồn, từ góc trên trái; phải nằm trong ảnh và cùng tỉ lệ với `width` × `height`
  (lệch tối đa 2%), nếu không trả `400` với lỗi ở `frame`. `width`, `height` từ 16 đến 2048.
- Chỉ cắt được PNG và JPEG; WebP hoặc JPEG CMYK trả `422 INVALID_MEDIA_OBJECT` (`reason: UNSUPPORTED_FORMAT`).
- `finish`: `NONE` (mặc định) hoặc `PORTRAIT_FADE`, lớp mờ xanh tím ở đáy như ảnh dọc Garena (bắt đầu ở 57% chiều cao,
  phủ 97% ở phần mười cuối; đo trên 400 ảnh dọc gốc).
- Kết quả là PNG, đi qua đúng bước kiểm tra như ảnh tải lên. Cắt lại đúng khung cũ trả về version đã có và dùng lại nó.
  Version cũ vẫn giữ để dùng lại bằng `activate`. Hero revision trỏ tới asset nên đổi ảnh không cần bản nháp mới.
- `source` ghi vào version mới; thiếu thì version được đánh dấu chưa rõ nguồn. `expectedVersion` sai trả `409`.
- Kết quả (`200`) là asset detail. Audit: `MEDIA_VERSION_CREATED` (origin `CUT`), `MEDIA_VERSION_CUT` (nguồn, khung,
  kích thước), `MEDIA_VERSION_ACTIVATED`.

## 33. Activate MediaAssetVersion

```http
POST /api/wiki/v1/admin/media/assets/{assetId}/versions/{versionId}/activate
```

Request:

```json
{ "expectedVersion": 3 }
```

Chỉ dùng khi version là cùng semantic asset.

Kết quả (`200`, asset detail):

```text
MediaAsset.currentVersionId -> versionId
```

Không làm HeroRevision thay đổi. Activate version đang dùng là no-op. Version không thuộc asset → `404 MEDIA_VERSION_NOT_FOUND`; version không `READY` → `409 MEDIA_VERSION_NOT_READY`.

---

## 34. Register existing object

Nếu bạn đã có asset được import vào object storage trước:

```http
POST /api/wiki/v1/admin/media/imports/register
```

```json
{
  "assetId": "...",
  "objectKey": "imports/heroes/nakroth/portrait.webp",
  "source": { "type": "GAME_CLIENT", "label": "Client 1.62" }
}
```

- `objectKey` phải nằm dưới `imports/`, chỉ gồm chữ, số, `.`, `_`, `-`, `/`; khác đi → `400 INVALID_REQUEST`, `errors[0].code = NOT_ALLOWED`.
- Backend validate bytes như mục 32 và tạo version metadata; object nguồn được giữ nguyên.
- `201 Created` khi tạo version mới; `200 OK` với `duplicate = true` khi asset đã có đúng bytes này (chạy lại import an toàn).

Không nhận arbitrary external URL rồi coi nó là runtime object.

---

## 35. Media usage reverse lookup

```http
GET /api/wiki/v1/admin/media/assets/{assetId}/usages
```

Query:

```text
scope=CURRENT|DRAFT|HISTORICAL|ANY   (mặc định ANY)
```

Response:

```json
{
  "assetId": "...",
  "counts": {
    "current": 2,
    "draft": 1,
    "historical": 3
  },
  "items": [
    {
      "ownerDomain": "HERO",
      "ownerType": "HERO",
      "ownerId": "...",
      "revisionId": "...",
      "propertyRole": "PORTRAIT",
      "scope": "CURRENT",
      "shown": true,
      "ownerName": "Airi",
      "partName": null
    }
  ]
}
```

`counts` luôn tính trên toàn bộ usage; `scope` chỉ lọc `items`. Dữ liệu lấy trực tiếp từ các module sở hữu qua `MediaUsageProvider`; trước Phase 3 chưa module nào cung cấp nên kết quả rỗng.

Ảnh theo trạng thái của kỹ năng có vai trò `SKILL_STATE:<skillKey>`, `shown = true`, `partName` là tên kỹ năng.

`shown` cho biết nơi đó có thật sự vẽ ảnh không. `false` nghĩa là chỉ còn lưu mã ảnh: ảnh bổ sung (`images`) chưa được chọn làm ảnh chính, ảnh trong thư viện ảnh kỹ năng (Admin dùng làm icon tạm khi kỹ năng chưa gắn icon, người đọc không thấy), phiên nhập đang chờ, và head trang phục (`SKIN_HEAD:<skinKey>`) khi trang phục đã có chân dung. Head trang phục chỉ tính `shown = true` khi trang phục chưa có chân dung, vì khi đó Wiki vẽ head thay chân dung. Mọi tham chiếu, kể cả `shown = false`, vẫn chặn xóa ảnh (trừ `HISTORICAL` khi người xóa chọn `includeHistory`, mục 36.1) và `CURRENT` vẫn chặn deprecate như trước. `ownerName` và `partName` là tên đọc được (ưu tiên vi-VN, rồi en-US) của đối tượng và phần bên trong nó như trang phục, kỹ năng; có thể `null`.

### 35.1. Nơi dùng trên danh sách ảnh

```http
GET /api/wiki/v1/admin/media/assets?withUsage=true
GET /api/wiki/v1/admin/media/assets?usage=STORED_ONLY
GET /api/wiki/v1/admin/media/usage-totals?semanticType=HERO_SKIN_ART&needsCredit=false
```

`withUsage=true` thêm `usage` vào từng dòng; `usage=<trạng thái>` lọc theo trạng thái và cũng thêm `usage`. `q` (tối đa 100 ký tự, 22/12/2026) chỉ giữ ảnh mà nơi dùng hoặc phần bên trong nó có tên chứa `q`, không phân biệt dấu và hoa thường, và cũng thêm `usage`. Không truyền ba tham số này thì `usage` là `null` và request không phải hỏi các module khác.

```json
{
  "state": "SHOWN",
  "current": 1,
  "draft": 0,
  "historical": 0,
  "stored": 1,
  "competition": 0,
  "place": {
    "ownerDomain": "HERO", "ownerType": "HERO", "ownerId": "...", "revisionId": "...",
    "propertyRole": "SKIN_ART:airi-ninja", "scope": "CURRENT", "shown": true,
    "ownerName": "Airi", "partName": "Ninja Xanh Lá"
  }
}
```

`place` là một nơi dùng ở mức mạnh nhất, để danh sách gọi tên được ảnh; `null` khi chưa module nào dùng ảnh. Tên của bản cũ có thể là `null`.

Một nơi dùng là một vai trò của một đối tượng (`ownerType`, `ownerId`, `propertyRole`), nên cùng ảnh nền trong năm bản cũ chỉ tính một nơi và lấy mức dùng mạnh nhất của nơi đó. `state` là mức mạnh nhất của ảnh:

| `state` | Ý nghĩa |
|---|---|
| `SHOWN` | Có nơi đang vẽ ảnh cho người đọc (`CURRENT` và `shown`), hoặc hồ sơ giải đấu, trang cộng đồng đang ghi ảnh này |
| `DRAFT_ONLY` | Chỉ bản nháp vẽ ảnh; ảnh hiện ra khi bản nháp được xuất bản |
| `HISTORY_ONLY` | Chỉ các bản đã xuất bản trước đây vẽ ảnh |
| `STORED_ONLY` | Chỉ còn lưu mã ảnh (`shown = false`). Chưa xóa được cho tới khi các tham chiếu này được bỏ |
| `NONE` | Không còn tham chiếu nào |

`usage-totals` trả `{states:{SHOWN,DRAFT_ONLY,HISTORY_ONLY,STORED_ONLY,NONE},competitionChecked}` theo cùng bộ lọc `semanticType`, `needsCredit` của danh sách.

`competition` lấy từ Community bằng token của người gọi. Khi Community không trả lời hoặc người gọi không có `tournament:read`, `competition` là `null`, `competitionChecked` là `false` và ảnh chỉ dùng ở giải đấu sẽ rơi vào nhóm chưa dùng. Phép tính này quét hồ sơ đội, tuyển thủ, giải, kế hoạch, trang và bài viết, không quét bản công bố trận đấu vì các bản đó chỉ sao lại ảnh của hồ sơ. Khi xóa ảnh, `requireUnused` vẫn kiểm tra đủ mọi nơi như mục 36.

Kết quả tính từ các module sở hữu qua `MediaUsageProvider.findAllUsages`, không có bảng đếm riêng. Wiki giữ kết quả trong bộ nhớ `wiki.media.usage-report-lifetime` (mặc định 1 phút) vì danh sách cuộn gọi nhiều trang liên tiếp; riêng `/assets/{assetId}/usages` luôn đọc trực tiếp.

### 35.2. Ghi nguồn cho nhiều ảnh (22/12/2026)

```http
GET /api/wiki/v1/admin/media/asset-counts
GET /api/wiki/v1/admin/media/recorded-sources?semanticType=ITEM_ICON&size=5
POST /api/wiki/v1/admin/media/credits
```

- `asset-counts` trả `{types:{ITEM_ICON:{total,needsCredit}}}`: số ảnh của từng loại và số ảnh còn thiếu nguồn theo đúng nghĩa `needsCredit` của danh sách. Loại chưa có ảnh nào thì không có mặt.
- `recorded-sources` trả các nguồn đủ tên và chủ sở hữu đã ghi, dạng `{type,label,ownerName,images}`; nguồn vừa ghi cho loại ảnh `semanticType` đứng trước. Liên kết mỗi ảnh mỗi khác nên không trả. `size` tối đa 20.
- `credits` cần thêm `media:write`. Body `{images:[{assetId,versionId}],source:{type,label,url,ownerName,…}}`, tối đa 200 ảnh, `ownerName` bắt buộc. Ảnh đã ghi nơi lấy mà chỉ thiếu chủ sở hữu thì giữ nguyên nơi lấy của nó và nhận thêm chủ sở hữu; ảnh khác nhận cả nguồn. Trả `{saved,changed}`: `changed` là ảnh không đụng tới vì đã đổi phiên bản hoặc không còn hoạt động.

---

## 36. Media deletion/deprecation

Baseline không hard-delete asset đang được tham chiếu.

```http
POST /api/wiki/v1/admin/media/assets/{assetId}/deprecate
```

```json
{ "expectedVersion": 3, "reason": "Replaced by the new official portrait" }
```

Nếu có CURRENT references:

```text
409 MEDIA_ASSET_IN_USE   (context.currentUsages)
```

Draft/historical reference không chặn deprecate. Asset đã `DEPRECATED`/`BLOCKED` → no-op. Sau khi deprecate, asset không nhận upload mới (`409 MEDIA_ASSET_NOT_ACTIVE`) và không được bind mới.

Historical asset/version chỉ purge khi retention policy chứng minh không cần tái tạo lịch sử, hoặc khi người xóa chọn rõ `includeHistory` (mục 36.1).

### 36.1 Xóa bytes ảnh không còn sử dụng (01/11/2026)

`POST /api/wiki/v1/admin/media/assets/{assetId}/delete` nhận `{expectedVersion, reason, includeHistory?}`; `reason` bắt buộc,
không rỗng, tối đa 2000 ký tự. Cần `catalog:read`, `media:write` và quyền `tournament:read/write` để kiểm tra,
ngừng tham chiếu ảnh tại Community bằng token hiện tại. Mọi CURRENT/DRAFT/HISTORICAL và dữ liệu Community trong
thùng rác/lịch sử đều chặn xóa (`409 MEDIA_ASSET_IN_USE`, `context.usages` là số tham chiếu còn chặn).

**Xóa cả khỏi lịch sử (02/12/2026).** `includeHistory: true` cho xóa ảnh mà chỉ các bản cũ đã đăng (HISTORICAL)
còn giữ, ví dụ ảnh trùng đã gỡ khỏi bản hiện tại. CURRENT, DRAFT và Community vẫn luôn chặn. Bản cũ vẫn giữ mã
ảnh nhưng không hiện ảnh nữa (asset BLOCKED, không còn `usable`); bản nháp tạo từ bản cũ đó bị từ chối khi lưu
phần chứa ảnh này cho đến khi gỡ hoặc thay ảnh. Audit `MEDIA_DELETION_REQUESTED` ghi thêm `historicalUsages`. Admin hiện lựa chọn này trong hộp
xóa ảnh khi ảnh chỉ còn ở bản cũ, với ô "Xóa cả khỏi các bản cũ." phải tích riêng; mặc định không gửi trường này. Upload chưa hết hạn hoặc đang xác minh trả
`409 MEDIA_UPLOAD_IN_PROGRESS`; phiên bản cũ trả `409 MEDIA_ASSET_VERSION_CONFLICT`.

Backend chốt các key/URL, chuyển asset BLOCKED, xóa mọi phiên bản, bản thu nhỏ của chúng (ADR-055) và file upload tạm,
rồi purge đúng URL CDN của cả ảnh gốc lẫn bản thu nhỏ.
Không nhận object key/URL hoặc credential từ client. Metadata/source/audit được giữ; asset hoàn tất được ẩn
khỏi danh sách ảnh. Response `200` gồm `{assetId,state,expectedVersion,objects,publicUrls,lastError,requestedAt,completedAt}`;
`expectedVersion` giữ phiên bản của yêu cầu ban đầu để giao diện tiếp tục đúng yêu cầu sau khi tải lại trang.
`state=COMPLETE` nghĩa là R2 đã nhận lệnh xóa và CDN đã chấp nhận purge (hoặc local không có CDN).

`GET /api/wiki/v1/admin/media/assets/{assetId}/deletion` cùng quyền Media trả tiến trình đã lưu; chưa có yêu cầu
trả `404 MEDIA_DELETION_NOT_FOUND`. Khi lỗi, gọi lại POST với `expectedVersion` ban đầu; không cần tạo thao tác
mới. PREPARED sẽ thử lại xóa file, ORIGIN_DELETED chỉ tiếp tục purge. COMPLETE là no-op. Hai lượt xử lý cùng
lúc trả `409 MEDIA_DELETION_IN_PROGRESS`; sau sự cố tiến trình có thể nhận lại lượt sau 10 phút.

Thiếu cấu hình CDN trả `503 MEDIA_CACHE_PURGE_NOT_CONFIGURED` trước khi sửa dữ liệu. Lỗi Cloudflare trả
`502 MEDIA_CACHE_PURGE_FAILED`; không xác minh được Community trả `502 MEDIA_COMPETITION_CHECK_FAILED` và
không tiếp tục xóa. Lỗi kho ảnh tiếp tục dùng `STORAGE_UNAVAILABLE`. Các lệnh HTTP/storage chạy ngoài transaction.

Community bổ sung GET `/api/community/v1/admin/media-assets/references` (`tournament:read`) trả
`{references:{<assetId>:<số bản ghi>}}` cho toàn bộ ảnh mà hồ sơ đội, tuyển thủ, giải, kế hoạch, trang và bài viết đang
ghi (dùng cho mục 35.1), GET `/api/community/v1/admin/media-assets/{assetId}/usage` (`tournament:read`) và POST
`/api/community/v1/admin/media-assets/{assetId}/retire` (`tournament:write`). Hai API sau trả `{assetId,references,retired}`;
retire từ chối khi còn tham chiếu, kể cả hồ sơ đã xóa mềm. Sau khi retire, việc tạo/sửa hồ sơ gắn lại URL ảnh đó
trả `409 TOURNAMENT_MEDIA_RETIRED`. Thao tác này không xóa hồ sơ hoặc bytes, không đọc DB Wiki.

### 36.2 Xóa một phiên bản ảnh cũ (11/12/2026)

Dùng khi ảnh đã được thay bằng phiên bản đúng và bản cũ sai không được giữ lại, ví dụ 21 ảnh ngọc lỗi thay bằng ảnh
của game ngày 10/12/2026. Mục 36.1 chỉ xóa được cả ảnh, nên sẽ mất luôn phiên bản đúng đang hiện.

`POST /api/wiki/v1/admin/media/assets/{assetId}/versions/{versionId}/delete` nhận `{expectedVersion, reason}`;
`reason` bắt buộc, không rỗng, tối đa 2000 ký tự. Cần `catalog:read`, `media:write` và `tournament:read` (kiểm tra
Community như mục 36.1). Response `200` là ảnh với mọi phiên bản (giống `GET .../assets/{assetId}`).

- Phiên bản đang hiện (`currentVersionId`) bị từ chối: `409 MEDIA_VERSION_CURRENT`. Muốn xóa nó thì kích hoạt
  phiên bản khác trước.
- Hồ sơ Wiki gắn ảnh (asset), không gắn phiên bản, nên không có tham chiếu Wiki nào chặn. Hồ sơ Community ghi URL
  có mã phiên bản, nên ảnh còn được Community dùng thì vẫn chặn (`409 MEDIA_ASSET_IN_USE`), kể cả khi hồ sơ đó trỏ
  tới phiên bản khác.
- Ảnh đang bị xóa toàn bộ (asset `BLOCKED`) trả `409 MEDIA_ASSET_NOT_ACTIVE`; phiên bản sai trả `404
  MEDIA_VERSION_NOT_FOUND`; `expectedVersion` cũ trả `409 MEDIA_ASSET_VERSION_CONFLICT`.

Backend chuyển phiên bản sang `BLOCKED` (không bao giờ kích hoạt lại được; như khi đổi điểm lấy nét của một phiên
bản, `version` của ảnh không đổi), ghi audit
`MEDIA_VERSION_DELETION_REQUESTED` (metadata `versionId`, `versionNo`), rồi ngoài transaction xóa object của phiên
bản, các bản thu nhỏ của nó (ADR-055) và file upload tạm của nó nếu còn, purge đúng URL CDN của chúng, ghi `MEDIA_VERSION_DELETION_COMPLETED`.
Metadata, nguồn ảnh và audit được giữ. Lỗi kho ảnh hoặc CDN (`STORAGE_UNAVAILABLE`, `502 MEDIA_CACHE_PURGE_FAILED`):
gọi lại cùng yêu cầu; phiên bản đã `BLOCKED` thì lượt gọi lại bỏ qua kiểm tra `expectedVersion` và làm lại việc
xóa và purge. Thống kê dung lượng không tính phiên bản `BLOCKED`. Tải lên lại đúng bytes của phiên bản đã xóa vào
cùng ảnh bị từ chối hẳn: `422 INVALID_MEDIA_OBJECT` với `context.reason = DELETED`.

Bản công bố trận đấu ở Community chép URL ảnh tham chiếu (trang bị, ngọc...) lúc công bố và không được kiểm tra ở
đây. Trước khi xóa phiên bản của ảnh tham chiếu, kiểm tra các trận đã công bố không còn chứa URL đó.

---

# PHẦN F — ADMIN PATCH API

## 37. Tạo GamePatch

```http
POST /api/wiki/v1/admin/patches
```

Scope:

```text
patch:write
```

Request:

```json
{
  "code": "patch-1-63",
  "translations": [
    {
      "locale": "vi-VN",
      "title": "...",
      "summary": "..."
    }
  ]
}
```

---

## 38. Tạo PatchVariant

```http
POST /api/wiki/v1/admin/patches/{patchId}/variants
```

```json
{
  "rulesetId": "...",
  "variantCode": "GLOBAL",
  "rulesetOrdinal": 163
}
```

Ordinal phải unique/monotonic theo ruleset policy.

## 38a. Đổi tên GamePatch

```http
PUT /api/wiki/v1/admin/patches/{patchId}/title
```

Scope `patch:write`. Body `{locale,title}`; `title` 1–200 ký tự, được bỏ khoảng trắng đầu cuối. Chỉ đổi tên
của locale đó; mã patch và mô tả giữ nguyên. Từ 27/12/2026 (ADR-094) body nhận thêm `summary` (tối đa 20.000 ký tự): có thì
thay lời giới thiệu của locale đó, không gửi thì giữ nguyên. Locale chưa có bản dịch thì được tạo. Trả 204,
404 `PATCH_NOT_FOUND` khi patch không tồn tại. Đổi được cả patch đã xuất bản vì tên chỉ là nội dung hiển thị. Ghi
audit `PATCH_RENAMED`.

---

## 39. Record Hero patch change set

```http
POST /api/wiki/v1/admin/patch-variants/{variantId}/hero-changes
```

Request:

```json
{
  "heroId": "...",
  "sourceKind": "SNAPSHOT",
  "fromHeroRevisionId": "HR20",
  "toHeroRevisionId": "HR21",
  "summaryTranslations": [
    {
      "locale": "vi-VN",
      "summary": "Điều chỉnh chỉ số và kỹ năng."
    }
  ],
  "changes": [
    {
      "type": "STAT",
      "statKey": "HP",
      "oldValue": 3500,
      "newValue": 3600,
      "unit": "POINT",
      "changeKind": "BUFF"
    }
  ]
}
```

Auto diff có thể gợi ý payload nhưng không tự public mà không review.

`sourceKind` mặc định `SNAPSHOT`: bắt buộc `toHeroRevisionId` là revision GAME_PATCH đã xuất bản đúng
variant. `PATCH_NOTES` ghi từ ghi chú cập nhật chính thức và dẫn link chung của patch
(`admin/patch-variants/{id}/sources`); patch chưa có link chung trả 422. Change set tướng không có link riêng: body có
`sourceUrl` trả 400 `UNKNOWN_FIELD` (ADR-016, bổ sung 2026-12-03). Không bắt buộc
revision nguồn/đích, dòng STAT/SKILL bắt buộc `oldValue` và `newValue`, không nhận dòng VISUAL; khóa chỉ
số và kỹ năng phải thuộc snapshot đã xuất bản mới nhất của tướng khi có. Lỗi kiểm tra trả
`HERO_INVALID_CONTENT`.

`introducesHero` (mặc định `false`) đánh dấu patch tướng ra mắt, theo nguồn nào cũng được. Ở mốc lịch sử trước patch
đó, catalog công khai không trả tướng. Mỗi tướng tối đa một change set ra mắt trong ruleset; trùng hoặc tướng đã có
revision đã xuất bản có patch trước patch ra mắt trả `HERO_INVALID_CONTENT`. Danh sách change set (Admin và công
khai) trả thêm `introducesHero`.

### 39a. Dữ liệu tướng tại một patch

```http
GET /api/wiki/v1/admin/heroes/{heroId}/patch-view?patchVariantId=...
```

Quyền `catalog:read`. Trả `anchor` (revision dùng làm mốc, `direction`: `EXACT`, `FORWARD`,
`BACKWARD` hoặc `NONE`), `stats` (statKey, unit, baseValue, percentValue, growthPerLevel, `provenance`:
`OBSERVED`, `DERIVED`, `CARRIED`, changeSetId, patchVariantId), `roles` (roleCode, provenance,
changeSetId, patchVariantId), `skillFields` (skillKey, fieldKey, value, provenance, changeSetId,
patchVariantId) và `appliedChangeSetIds`. Giá trị suy ra ghi change set và patch đã đặt giá trị đó. Suy ra theo
[ADR-016](adr/ADR-016-patch-note-changes.md); không lưu kết quả. Change set chỉ ghi số, nên giá trị suy ra để
`percentValue` rỗng.

Tham số tùy chọn `anchorRevisionId` chọn mốc thay cho thuật toán tự động. Mốc phải đã xuất bản,
thuộc đúng tướng/ruleset và có patch xác định trong ruleset. Không hợp lệ trả HTTP 422
`HERO_INVALID_CONTENT`; không âm thầm đổi sang mốc khác. Khi bỏ tham số, hành vi cũ được giữ nguyên.

### 39a2. Đưa số liệu đã ghi vào mô tả kỹ năng

```http
GET  /api/wiki/v1/admin/heroes/{heroId}/revisions/{revisionId}/skill-text
POST /api/wiki/v1/admin/heroes/{heroId}/revisions/{revisionId}/skill-text/draft
```

`GET` cần quyền `catalog:read`, không nhận tham số. Revision phải đã xuất bản và có patch thuộc ruleset, nếu không trả
422 `HERO_INVALID_CONTENT`. Trả `{revisionId, patchVariantId, patchCode, newest, patches}`: `newest` cho biết người
đọc ở patch mới nhất có đang thấy revision này không (không revision đã xuất bản nào khác cùng ruleset ở patch sau,
hoặc cùng patch mà xuất bản sau). `patches` là các patch sau revision có dòng SKILL hoặc MECHANIC, cũ trước:
`{patchVariantId, patchCode, lines, mechanics}`. Mỗi `lines[]` là `{changeId, changeSetId, skillKey, fieldKey,
oldValue, newValue, status, places, locales}`, viết lần lượt từ nội dung patch trước để lại; `status` là `APPLIED`,
`UNCHANGED` (chữ hiện ra không đổi), `NOT_FOUND`, `AMBIGUOUS` (số cũ ở nhiều chỗ), `NOT_READ` (không đọc được dạng
giá trị) hoặc `NO_SKILL`; `places` là `DESCRIPTION`, `LEVEL_TABLE`, `COOLDOWN`, `ENERGY_COST`; `locales` là ngôn ngữ
mô tả đã đổi. `mechanics[]` là `{changeId, changeSetId, mechanicKey, description}`, luôn để người biên tập viết.

`POST` cần quyền `hero:write`, body `{patchVariantId, changeNote?}` (ghi chú tối đa 4.000 ký tự). Patch phải thuộc
ruleset và sau patch của revision, revision phải là bản `newest`, và trong khoảng phải có dòng kỹ năng hoặc cơ chế;
sai trả 422 `HERO_INVALID_CONTENT`. Ruleset đã có nháp trả 409 `HERO_DRAFT_EXISTS`. Tạo nháp `GAME_PATCH` tại patch đó
từ revision, viết số của mọi patch tới đó vào phần kỹ năng, trả 201 `{revision, patches}` với `patches` như `GET` cắt
tới patch đã chọn. Không xuất bản gì; nháp xuất bản như mọi nháp
([ADR-016](adr/ADR-016-patch-note-changes.md)).

### 39b. Mô tả trước khi đổi của dòng cơ chế

```http
POST /api/wiki/v1/admin/hero-changes/{changeSetId}/mechanics/{changeId}/previous
```

Quyền `patch:write`. Body `{description, sourceUrl}`: `description` là văn bản người biên tập tự viết, không rỗng, tối
đa 4.000 ký tự; `sourceUrl` là link HTTP(S) của nguồn. Dòng `changeId` phải là dòng MECHANIC thuộc change set
`changeSetId`. Mỗi dòng nhận tối đa một mô tả; ghi lần hai trả 409 `HERO_PATCH_CHANGE_CONFLICT`, không có API sửa hay
xóa. Change set hoặc dòng không tồn tại trả 404 `HERO_PATCH_CHANGE_NOT_FOUND`, nội dung sai trả 422
`HERO_INVALID_CONTENT`. Trả 201 `{id}` là `changeId`. Mô tả không
đổi `patch-view` và không tạo snapshot ([ADR-016](adr/ADR-016-patch-note-changes.md)).

### 39b2. Lý do chỉnh sửa của change set

```http
PUT /api/wiki/v1/admin/hero-changes/{changeSetId}/reasons/{locale}
```

Quyền `patch:write`. Ghi "Lý do chỉnh sửa" mà bài cập nhật chính thức đưa cho tướng, theo từng locale. Body
`{reason, expectedVersion}`: `reason` được cắt khoảng trắng hai đầu, tối đa 4.000 ký tự; rỗng hoặc `null` là xóa lý do
của locale đó. `expectedVersion` là `reason.version` đọc được ở locale đó, `0` khi chưa có; khác thì trả 409
`HERO_PATCH_CHANGE_CONFLICT`. Locale phải là BCP 47 chuẩn, sai locale hoặc quá dài trả 422 `HERO_INVALID_CONTENT`;
change set không tồn tại trả 404 `HERO_PATCH_CHANGE_NOT_FOUND`. Trả 200 `{locale, reason, version}`; sau khi xóa
`reason` là `null` và `version` là `0`. Gửi lại đúng nội dung đang có không tăng version và không ghi audit.

Lý do là văn bản biên tập nằm cạnh change set như đánh giá tổng thể: vẫn sửa được khi `wiki.hero.change-edits` đã khóa
các dòng thay đổi. Nhiều tướng không có lý do trong bài chính thức, nên trường này không bắt buộc. Các API đọc change
set (`GET admin/patch-variants/{id}/hero-changes`, `GET heroes/{heroId}/changes`, `GET patches/{id}/changes`) trả thêm
`reason: {text, locale, version}` khi có, rơi về locale khác theo cùng thứ tự với tóm tắt
(locale yêu cầu → en-US → vi-VN); không có lý do thì bỏ hẳn trường.

### 39b3. Bản dịch của ghi chú cập nhật

[ADR-094](adr/ADR-094-ghi-chu-cap-nhat-nhieu-ngon-ngu.md).

```http
PUT /api/wiki/v1/admin/hero-change-texts/{locale}
```

Quyền `patch:write`. Ghi chữ của các câu tiếng Việt trong lịch sử thay đổi tướng ở một ngôn ngữ của người đọc (`en-US`, `zh-TW`,
`th-TH`, `id-ID`); locale khác trả 422 `HERO_INVALID_CONTENT`. Body `{texts: [{source, text}]}`, 1–500 câu, mỗi câu một lần.
`source` là câu tiếng Việt đúng từng chữ như change set đã ghi (bỏ khoảng trắng hai đầu): tóm tắt, lý do, `mechanicKey`,
`description`, `oldValue` hoặc `newValue`. `text` rỗng hoặc `null` là xóa bản dịch. Câu không có trong body giữ nguyên, change set
không bị đụng tới. Trả 200 `{written, removed, unchanged}`; có thay đổi thì ghi một audit `HERO_CHANGE_TEXTS_WRITTEN`.

`GET heroes/{heroId}/changes`, `GET patches/{id}/changes` và `GET patches/test-server/{variantId}/changes` với locale khác `vi-VN`:

- `summary` (kèm `actualLocale`) và `reason` chỉ có tiếng Việt được thay bằng bản dịch của câu; `reason.version` khi đó là `0`.
- Dòng thay đổi giữ nguyên chữ đã ghi và có thêm `translation: {mechanicKey, description, oldValue, newValue}`, chỉ gồm trường có
  bản dịch; không có bản dịch nào thì bỏ hẳn `translation`.
- Câu chưa dịch ở locale yêu cầu thì dùng tiếng Anh, rồi tiếng Việt.

`GET admin/patch-variants/{id}/hero-changes` luôn trả chữ đã ghi.

### 39c. Thư viện ảnh của tướng

[ADR-027](adr/ADR-027-thu-vien-anh-tuong.md).

```http
GET /api/wiki/v1/admin/heroes/{heroId}/gallery?locale=vi-VN
```

Quyền `catalog:read`. Trả `{items}`, mỗi mục là một ảnh:

- `assetId`, `kind` (`HERO_ART`, `SKIN`, `SKILL`, `STICKER`, `STATE`, `OTHER`), `roles` (nơi ảnh hiện, ví dụ `PORTRAIT`,
  `SKIN_ART:<skinKey>`, `SKILL_ICON:<skillKey>`, `SKILL_LIBRARY:<skillKey>`, `GALLERY`), `partKey`, `partName` (tên
  chiêu hoặc trang phục theo `locale`, rơi về `vi-VN`).
- `current`: ảnh đang hiện ở bản đang hiệu lực, hoặc là ảnh thư viện kỹ năng.
- `versions`: các bản chưa hủy dùng ảnh, mỗi bản `{revisionId, revisionNo, state, current, patchVariantId}`.
- `attachment`: `null` với ảnh chỉ có theo bản; với ảnh gắn thêm là
  `{id, caption, untilPatchVariantId, sortOrder, version}`.

Ảnh đang dùng đứng trước, rồi ảnh của bản cũ (bản mới hơn trước), rồi ảnh gắn thêm theo `sortOrder`. Ảnh vừa thuộc
bản vừa được gắn thêm chỉ hiện một lần.

```http
POST   /api/wiki/v1/admin/heroes/{heroId}/gallery
PUT    /api/wiki/v1/admin/heroes/{heroId}/gallery/{itemId}
DELETE /api/wiki/v1/admin/heroes/{heroId}/gallery/{itemId}?expectedVersion=N
```

Quyền `hero:write`, có hiệu lực ngay, không cần xuất bản lại tướng. POST nhận
`{assetId, kind, caption?, partKey?, untilPatchVariantId?}` và trả 201 `{id}`. PUT nhận
`{expectedVersion, kind, caption?, partKey?, untilPatchVariantId?}` và trả `{id, version}`. DELETE chỉ bỏ liên kết,
ảnh vẫn ở media, trả 204.

- Ảnh phải tồn tại, còn hiệu lực và có loại hợp với `kind`: `HERO_ART` nhận ảnh đại diện, chân dung, nền; `SKIN` nhận
  ảnh trang phục; `SKILL` nhận icon kỹ năng; `STICKER` nhận sticker chibi; `STATE` nhận chân dung, ảnh trang phục, ảnh
  nền; `OTHER` nhận mọi loại. Sai trả 422 `HERO_INVALID_MEDIA`.
- `STATE` ([ADR-056](adr/ADR-056-anh-nhieu-trang-thai.md)) là một trạng thái của vẻ ngoài: `caption` là tên trạng thái,
  bắt buộc, tối đa 40 ký tự (sai trả 422 `HERO_INVALID_CONTENT`); `partKey` trống là vẻ ngoài của chính tướng, có mã trang
  phục là trạng thái của trang phục đó; thứ tự là `sortOrder`.
- `caption` tối đa 500 ký tự, `partKey` tối đa 64 ký tự, `untilPatchVariantId` phải là patch của bộ quy tắc; sai trả
  422 `HERO_INVALID_CONTENT`.
- Gắn trùng một ảnh hoặc `expectedVersion` cũ trả 409 `HERO_GALLERY_ITEM_CONFLICT`. Mục không thuộc tướng trả 404
  `HERO_GALLERY_ITEM_NOT_FOUND`; tướng không tồn tại trả 404 `HERO_NOT_FOUND`.

### 39d. Lịch sử đáng nhớ của tướng

[ADR-044](adr/ADR-044-lich-su-tuong.md).

```http
GET /api/wiki/v1/admin/heroes/{heroId}/history
```

Quyền `catalog:read`. Trả `{items}` theo `happenedOn` rồi thứ tự thêm, mỗi mục:
`{id, kind, happenedOn, datePrecision, patchVariantId, formerName, sourceUrl, texts: [{locale, title, body}],
images: [{assetId, label, skinKey, asset}], sortOrder, version, updatedAt}`.

```http
POST   /api/wiki/v1/admin/heroes/{heroId}/history
PUT    /api/wiki/v1/admin/heroes/{heroId}/history/{entryId}
DELETE /api/wiki/v1/admin/heroes/{heroId}/history/{entryId}?expectedVersion=N
```

Quyền `hero:write`, có hiệu lực ngay, không cần xuất bản lại tướng. POST nhận
`{kind, happenedOn, datePrecision?, patchVariantId?, formerName?, sourceUrl?, texts, images?}` và trả 201 `{id}`.
PUT nhận thêm `expectedVersion`, thay cả dấu ấn (lời và ảnh) và trả `{id, version}`. DELETE trả 204, ảnh vẫn ở media.

- `kind`: `RELEASE`, `REPLACED`, `RENAMED`, `NEW_LOOK`, `MOMENT`. `formerName` (tối đa 80 ký tự) bắt buộc với
  `REPLACED`, `RENAMED` và bị từ chối với loại khác.
- `datePrecision` mặc định `DAY`; `MONTH` và `YEAR` lưu `happenedOn` về ngày 1 của tháng hoặc năm.
- Chỉ `NEW_LOOK` được bỏ `happenedOn` (ảnh cũ chưa rõ ngày vẽ lại); khi đó `datePrecision` bị bỏ qua và cả hai trả về
  `null`. Loại khác thiếu `happenedOn` trả 422 `HERO_INVALID_CONTENT`. Dấu ấn chưa rõ ngày đứng cuối danh sách.
- `texts`: 1–10 ngôn ngữ, mỗi ngôn ngữ một lần, `title` 1–120 ký tự, `body` tối đa 2000 ký tự. `images`: tối đa 8, mỗi
  ảnh một lần `{assetId, label?, skinKey?}`, `label` tối đa 80 ký tự.
- `skinKey` (tối đa 64 ký tự) là trang phục của chính tướng mà ảnh thể hiện; khóa không thuộc tướng trả 422
  `HERO_INVALID_CONTENT`. Khi có `skinKey`, Wiki gọi ảnh theo tên trang phục ở ngôn ngữ đang đọc và `label` là ghi chú
  kèm theo (ADR-044, bổ sung 16/12/2026).
- `sourceUrl` phải là link http(s); `patchVariantId` phải là patch có thật. Sai trả 422 `HERO_INVALID_CONTENT`.
- Ảnh phải tồn tại, dùng được và là ảnh đại diện, chân dung, nền, trang phục, icon kỹ năng, sticker chibi hoặc loại
  khác; sai trả 422 `HERO_INVALID_MEDIA`.
- `expectedVersion` cũ trả 409 `HERO_HISTORY_ENTRY_CONFLICT`; dấu ấn không thuộc tướng trả 404
  `HERO_HISTORY_ENTRY_NOT_FOUND`; tướng không tồn tại trả 404 `HERO_NOT_FOUND`.

```http
GET /api/wiki/v1/heroes/{heroId}/history?locale=vi-VN
```

Công khai. Tướng chưa xuất bản trả 404 `HERO_NOT_FOUND`; `locale` sai hoặc tham số lạ trả 400. Trả `{items}`, mỗi mục
`{id, kind, happenedOn?, datePrecision?, patchVariantId?, formerName?, sourceUrl?, locale, title, body, images}`, ảnh là
`{label, skinKey, asset}`, với lời
theo `locale` và ngôn ngữ dự phòng thường dùng (`locale` là ngôn ngữ thật của lời); ảnh không còn dùng được bị bỏ qua.
Wiki gộp các mục này với lần ra mắt và các đợt làm lại đọc từ `GET /heroes/{heroId}/changes`.

Tham số `region` (mặc định `VN`) chọn thị trường của `release`: ngày tướng ra mắt ở thị trường đó
`{releasedOn, datePrecision, sourceUrl?}`, không có khi chưa ghi (mục 39e); `sourceUrl` là nguồn đầu tiên không phải
nguồn đối chiếu. Response là `{items, release?}`.

### 39e. Ngày ra mắt của tướng và trang phục

[ADR-053](adr/ADR-053-ngay-ra-mat-tuong-va-trang-phuc.md).

```http
GET /api/wiki/v1/admin/heroes/{heroId}/releases?region=VN
```

Quyền `catalog:read`. Trả `{region, hero?, skins: [Item]}`, `hero` là ngày của chính tướng (null khi chưa ghi), `skins`
theo `skinKey`. `Item = {heroId, skinKey?, releasedOn, datePrecision, sources: [Source], note?, reviewedAt?, version,
updatedAt}`, `Source = {kind, url, note?}` với `kind` là `PATCH_NOTE`, `OFFICIAL_POST`, `OFFICIAL_VIDEO`, `CROSS_CHECK`
hoặc `OTHER`. `reviewedAt` null là ngày còn chờ duyệt.

```http
GET /api/wiki/v1/admin/hero-releases?region=VN
```

Quyền `catalog:read`. Mọi ngày đã ghi của một thị trường cho trang duyệt của Admin: `{region, items: [Item]}`, xếp theo
`heroId` rồi `skinKey` (ngày của chính tướng trước).

```http
PUT    /api/wiki/v1/admin/heroes/{heroId}/releases/hero?region=VN
PUT    /api/wiki/v1/admin/heroes/{heroId}/releases/skins/{skinKey}?region=VN
DELETE /api/wiki/v1/admin/heroes/{heroId}/releases/hero?region=VN&expectedVersion=N
DELETE /api/wiki/v1/admin/heroes/{heroId}/releases/skins/{skinKey}?region=VN&expectedVersion=N
```

Quyền `hero:write`, có hiệu lực ngay, không cần xuất bản lại tướng. PUT nhận
`{releasedOn, datePrecision?, sources?: [{kind, url, note?}], note?, reviewed, expectedVersion?}` và trả `Item`: lần ghi
đầu không gửi `expectedVersion`, lần sửa gửi đúng `version` đã đọc. `reviewed: true` ghi luôn dấu đã duyệt cho người
sửa; `false` để ngày chờ duyệt. DELETE trả 204.

- `datePrecision` mặc định `DAY`; `MONTH` và `YEAR` lưu `releasedOn` về ngày 1 của tháng hoặc năm.
- Tối đa 8 nguồn, mỗi `url` (tối đa 2048 ký tự) là link http(s) và chỉ có một lần, `note` của nguồn tối đa 200 ký
  tự; `note` của ngày tối đa 500 ký tự. `region` phải là 2–16 chữ in hoa. Sai trả 422 `HERO_INVALID_CONTENT`.
- Đã có ngày mà không gửi hoặc gửi sai `expectedVersion` trả 409 `HERO_RELEASE_CONFLICT`; chưa có ngày mà gửi
  `expectedVersion`, hoặc DELETE ngày chưa có, trả 404 `HERO_RELEASE_NOT_FOUND`. Tướng không tồn tại trả 404
  `HERO_NOT_FOUND`; trang phục không thuộc tướng trả 404 `HERO_SKIN_NOT_FOUND`.
- Mỗi lần ghi, xóa có audit `HERO_RELEASE_SAVED`, `HERO_RELEASE_REMOVED` (aggregate `HERO_RELEASE`).

```http
PUT /api/wiki/v1/admin/heroes/{heroId}/releases/hero/review?region=VN
PUT /api/wiki/v1/admin/heroes/{heroId}/releases/skins/{skinKey}/review?region=VN
```

Quyền `hero:write`. Nhận `{reviewed, expectedVersion}`: `true` đánh dấu đã đối chiếu với nguồn, `false` đưa về chờ
duyệt; ngày và nguồn giữ nguyên. Trả `Item`. Ngày chưa có trả 404 `HERO_RELEASE_NOT_FOUND`, sai `expectedVersion` trả
409 `HERO_RELEASE_CONFLICT`. Audit `HERO_RELEASE_REVIEWED` `{region, skinKey?, reviewed}`.

```http
POST /api/wiki/v1/admin/hero-releases/import?region=VN
```

Quyền `hero:write`. Nhận `{replace, releases: [{heroId, skinKey?, releasedOn, datePrecision?, sources?, note?}]}`, 1–500
dòng của một thị trường, ghi trong một transaction. Dòng chưa có thì tạo; dòng đã ghi giống hệt (cả nguồn) tính là không
đổi và giữ dấu duyệt; dòng đã ghi khác chỉ được sửa khi `replace` là `true`, nếu không thì bỏ qua. Dòng được tạo hoặc
sửa chờ duyệt. Trả `{created, updated, unchanged, skipped}`.
Một tướng hoặc trang phục xuất hiện hai lần trả 422 `HERO_INVALID_CONTENT`; tướng hay trang phục không có thật trả 404
như trên và không ghi gì. Mỗi tướng có dòng được ghi có một audit `HERO_RELEASES_IMPORTED` `{region, releases}`.

```http
GET /api/wiki/v1/admin/skins
```

Quyền `catalog:read`. Mọi trang phục đã xuất bản để Admin điền hàng loạt: `{skins, badges}`. Mỗi trang phục
`{heroId, skinKey, rarityCode?, names: [{locale, name}], headUrl?}` lấy từ bản người đọc đang thấy của tướng (chọn như ở
"Mức dịch nội dung"), xếp theo mã tướng rồi thứ tự ở trang tướng; hình dáng mặc định của tướng không có mặt, như ở `/skins`. `badges` là các bậc đang dùng
`{code, name, iconUrl?}`, tên tiếng Việt nếu có. Không phân trang, không nhận tham số; ngày ra mắt đọc từ
`admin/hero-releases`.

### 39f. Dòng hiệu ứng của trang phục

[ADR-064](adr/ADR-064-dong-hieu-ung-trang-phuc.md). `Line = {kind?, text, translatedFrom?}`, `kind` là icon game đặt trước dòng
(`SKILL`, `SOUND`, `VOICE`, `SCENE`, `RECALL`, `FRAME`, `SPARKLE`, `DANCER`, `MASKS`, `LOOK`, `STAR`, `SHADES`, `BURST`,
`POSE`, `ACE`, `WINGS`, `MONSTER`); không có `kind` là dòng tiêu đề không kèm icon. `translatedFrom` là chữ gốc của game khi `text` do
Wiki tự dịch, vì trang phục không có ở thị trường đó; Wiki đặt biểu tượng dịch cạnh danh sách và ghi chú có thể sai.

```http
GET /api/wiki/v1/heroes/{heroId}/skin-features?region=VN
```

Công khai. Trả `{region, skins: [{skinKey, lines: [Line], almostNone}]}` theo `skinKey`, dòng theo thứ tự game hiện. `lines` rỗng
nghĩa là đã xem trong game và trang phục không có mục hiệu ứng; trang phục chưa ghi thì không có mục. `almostNone` là `true` thì trang hiện "Gần như không có hiệu ứng" phía trên
các dòng. Tướng chưa xuất bản trả 404 `HERO_NOT_FOUND`; chỉ nhận `region`, tham số lạ hay mã thị
trường sai trả 400.

```http
GET /api/wiki/v1/admin/heroes/{heroId}/skin-features?region=VN
```

Quyền `catalog:read`. Trả `{region, items: [Item]}`, `Item = {heroId, skinKey, lines: [Line], almostNone, version,
updatedAt}`.

```http
PUT    /api/wiki/v1/admin/heroes/{heroId}/skin-features/{skinKey}?region=VN
DELETE /api/wiki/v1/admin/heroes/{heroId}/skin-features/{skinKey}?region=VN&expectedVersion=N
```

Quyền `hero:write`, có hiệu lực ngay. PUT nhận `{lines: [Line], almostNone?, expectedVersion?}`, thay cả danh sách
và trả `Item`: lần ghi đầu không gửi `expectedVersion`, lần sửa gửi đúng `version` đã đọc. DELETE trả 204.

- 0–16 dòng, danh sách rỗng ghi rằng trong game trang phục không có mục hiệu ứng; `text` bỏ khoảng trắng hai đầu, gộp khoảng trắng liền nhau, dài 1–200 ký tự; sai trả 422
  `HERO_INVALID_CONTENT`. `region` phải là 2–16 chữ in hoa, sai trả 400 `INVALID_QUERY_PARAMETER` (cả ở các GET).
- `translatedFrom` được gọn chữ như `text`, dài tối đa 200 ký tự; để trống được lưu thành null. Dòng không gửi trường này là chữ
  của chính game, kể cả khi dòng cũ ở đó là tự dịch.
- Không gửi `almostNone` thì giữ như đã ghi; gửi `true` với danh sách rỗng trả 422 `HERO_INVALID_CONTENT`.
- Đã có danh sách mà không gửi hoặc gửi sai `expectedVersion` trả 409 `HERO_SKIN_FEATURES_CONFLICT`; chưa có mà gửi
  `expectedVersion`, hoặc DELETE danh sách chưa có, trả 404 `HERO_SKIN_FEATURES_NOT_FOUND`. Tướng không tồn tại trả 404
  `HERO_NOT_FOUND`; trang phục không thuộc tướng trả 404 `HERO_SKIN_NOT_FOUND`.
- Audit `HERO_SKIN_FEATURES_SAVED` `{region, skinKey, lines, almostNone}`, `HERO_SKIN_FEATURES_REMOVED`.

```http
POST /api/wiki/v1/admin/skin-features/import?region=VN
```

Quyền `hero:write`. Nhận `{replace, skins: [{heroId, skinKey, lines, almostNone?}]}`, 1–500 trang phục của một thị trường, ghi
trong một transaction; `lines` rỗng cũng là một danh sách, ghi rằng trang phục không có mục hiệu ứng. Danh sách chưa có thì tạo; giống hệt thì tính là không đổi; khác thì chỉ thay khi `replace` là
`true`, nếu không thì bỏ qua. Trả `{created, updated, unchanged, skipped}`. Một trang phục xuất hiện hai lần trả 422;
trang phục không có thật trả 404 và không ghi gì. Mỗi tướng có danh sách được ghi có một audit
`HERO_SKIN_FEATURES_IMPORTED` `{region, skins}`.

---

## 40. Item/Arcana/... patch changes

Tương tự:

```http
POST /api/wiki/v1/admin/patch-variants/{variantId}/item-changes
POST /api/wiki/v1/admin/patch-variants/{variantId}/arcana-changes
POST /api/wiki/v1/admin/patch-variants/{variantId}/spell-changes
POST /api/wiki/v1/admin/patch-variants/{variantId}/enchantment-changes
```

Mỗi endpoint nhận domain-specific change shape.

---

## 41. Publish PatchVariant metadata/changelog

```http
POST /api/wiki/v1/admin/patch-variants/{variantId}/publish
```

`publish` khác `release`.

Patch/changelog có thể published nhưng chưa effective ở region.

---

## 42. Schedule PatchRelease

```http
POST /api/wiki/v1/admin/patch-variants/{variantId}/releases
```

Request:

```json
{
  "regionId": "...",
  "effectiveAt": "2026-09-29T04:00:00Z",
  "announcedAt": "2026-09-28T10:00:00Z",
  "sourceUrl": "https://..."
}
```

Backend validate ruleset assignment của region tại effective time.

### 42.1 Thay lịch của cả patch (28/11/2026, ADR-038)

```http
PUT /api/wiki/v1/admin/patch-variants/{variantId}/releases
```

```json
{
  "releases": [
    { "regionId": "...VN", "effectiveAt": "2026-09-28T20:30:00Z", "sourceUrl": "https://lienquan.garena.vn/..." },
    { "regionId": "...TW", "effectiveAt": "2026-09-23T00:00:00Z" },
    { "regionId": "...ID", "effectiveOn": "2026-09-18" }
  ]
}
```

- Cần `patch:publish`, trả 204. Tối đa 16 dòng, mỗi thị trường một dòng, mỗi dòng đúng một trong `effectiveAt` và
  `effectiveOn`, `sourceUrl` HTTP(S) tùy chọn (tối đa 2.000 ký tự). Danh sách rỗng xóa mọi lịch của variant; danh sách
  có dòng cần variant đã publish.
- Thị trường không có trong danh sách mất lịch. Dòng cùng thời điểm (ngày so ngày, giờ so giờ) giữ nguyên id, trạng
  thái và xác nhận, chỉ cập nhật `sourceUrl`. Dòng đổi thời điểm: giờ chính xác thành `SCHEDULED` áp dụng từ lúc đó, ngày
  thành `DRAFT` chờ xác nhận lại.
- Mọi dòng thêm hoặc đổi đều kiểm tra lịch mùa của thị trường; giờ chính xác còn kiểm tra ruleset của thị trường tại lúc
  đó và thứ tự patch (dòng của chính variant không tính). Thị trường đang khóa cũng nhận giờ chính xác.
- Lỗi: 404 `PATCH_NOT_FOUND` khi variant hoặc thị trường không tồn tại; 422 `PATCH_INVALID` khi thiếu hoặc thừa thời
  điểm, trùng thị trường, ngoài mùa, sai ruleset, đảo thứ tự hoặc variant chưa publish; 409 `PATCH_CONFLICT` khi trùng
  thời điểm với patch khác của cùng thị trường.
- Có thay đổi thì ghi một audit `PATCH_RELEASES_REPLACED` (aggregate PATCH, id variant) với số dòng `removed`, `moved`,
  `added`, `relinked`.

---

## 43. Region/ruleset admin

### 43.1 Danh mục thị trường (đã triển khai)

```http
GET /api/wiki/v1/regions
GET /api/wiki/v1/regions/{code}
```

Hai endpoint GET công khai, không nhận query parameter. Danh sách trả array theo `sort_order`, rồi `code`,
gồm `id`, `code`, `displayName`, `productName`, `defaultLocale`, `timeZone`, `available`, `unavailableReason`.
Danh mục nhỏ, không phân trang. Trả cả mục khóa để UI hiển thị trạng thái chưa hỗ trợ.
Endpoint theo code xác nhận thị trường có thể chọn: `VN` trả 200; mục khóa hoặc không tồn tại trả
`422 UNSUPPORTED_REGION`, không fallback. Đây không phải API resolve patch hoặc đổi thị trường trong hồ sơ.
Trạng thái ban đầu: VN mở; TH/TW/ID/GLOBAL khóa. Global chưa là tập hợp dữ liệu của các thị trường.

```http
GET /api/wiki/v1/reader-region
```

Khu vực theo địa chỉ mạng của người gọi (ADR-106): `{ "code": "VN" | "TH" | "ID" | null }`. Công khai, không nhận query parameter,
`Cache-Control: max-age=21600, private`. Chỉ phân biệt ba nước dùng chung múi giờ trên Windows; địa chỉ khác trả `null`. Không lưu địa chỉ.

### 43.2 Quản trị region/ruleset (chưa triển khai)

```http
GET  /api/wiki/v1/admin/regions
POST /api/wiki/v1/admin/regions

GET  /api/wiki/v1/admin/rulesets
POST /api/wiki/v1/admin/rulesets

POST /api/wiki/v1/admin/regions/{regionId}/ruleset-assignments
```

Các endpoint này quyền cao, không sửa thường xuyên.

`POST /admin/regions` yêu cầu quyền `region:admin`; body gồm `code` (2–16 ký tự viết hoa,
chữ số hoặc dấu gạch nối, bắt đầu bằng chữ), `displayName`, `productName`, `defaultLocale`,
`timezone` (IANA) và `available` (boolean bắt buộc). Trả `201 {id}`; mã trùng trả `409`,
locale/múi giờ không hợp lệ trả `422`. Form admin mặc định `available=false`, tạo thị trường
ở trạng thái `LOCKED`; chỉ bật khi dữ liệu sẵn sàng. Thao tác được ghi audit `REGION_CREATED`.

---

## 43a. Theo dõi ghi chú cập nhật (đã triển khai, ADR-035)

```http
GET  /api/wiki/v1/admin/patch-watch
GET  /api/wiki/v1/admin/patch-watch/posts?state=NEW&page=0&size=30
POST /api/wiki/v1/admin/patch-watch/posts
PUT  /api/wiki/v1/admin/patch-watch/posts/{id}/state
PUT  /api/wiki/v1/admin/patch-watch/sources/{code}/schedule
POST /api/wiki/v1/admin/patch-watch/checks
```

Đọc cần `catalog:read`, ghi cần `patch:write`.

- `GET /admin/patch-watch` trả `scheduled` (lịch có chạy trên máy này không), `zone` (múi giờ của giờ đọc), `newCount`
  (bài đang chờ) và `sources`: mỗi nguồn có `code`, `region`, `channels`, `pageUrl`, `readable` (false khi máy này không
  đọc được nguồn, như trang Indonesia không có page reader), `mode`, `dailyAt`, `everyHours`, `paused`,
  `lastCheckedAt`, `lastSuccessAt`, `nextCheckAt` (không có khi tạm dừng hoặc không đọc được), `failures`, `failure`,
  `failureStatus`, `version`.
- `GET /posts` lọc theo `state` (bỏ trống là mọi trạng thái), mới nhất trước theo `listedAt`; trang có `items`, `page`,
  `size`, `totalElements`. Mỗi bài có `id`, `source`, `region`, `channel`, `url`, `title`, `publishedAt`, `firstSeenAt`,
  `state`, `stateChangedAt`, `version`.
- `POST /posts` nhận `{url, title, region, channel}` cho bài ở trang chưa được theo dõi; chỉ nhận địa chỉ `http(s)` có
  host. Trả `201`; trùng địa chỉ trả `409 PATCH_NOTE_POST_DUPLICATE`. Audit `PATCH_NOTE_POST_ADDED`.
- `PUT /posts/{id}/state` nhận `{state, expectedVersion}`; `state` là `NEW`, `DONE` hoặc `DISMISSED` (`EARLIER` chỉ do
  hệ thống đặt, trả `422 PATCH_NOTE_POST_INVALID`). Sai version trả `409 PATCH_NOTE_POST_CONFLICT`. Audit
  `PATCH_NOTE_POST_STATE_CHANGED`.
- `PUT /sources/{code}/schedule` nhận `{mode, dailyAt, everyHours, paused, expectedVersion}`: `DAILY` đọc mỗi ngày lúc
  `dailyAt` (`HH:mm`, múi giờ `zone`), `EVERY_HOURS` đọc cách nhau `everyHours` (1–24) giờ, `paused` ngừng đọc nhưng giữ
  lịch. Lần đọc kế tiếp được tính lại ngay. `MANUAL` trả `422 PATCH_NOTE_SCHEDULE_INVALID`, sai version trả
  `409 PATCH_NOTE_SCHEDULE_CONFLICT`. Audit `PATCH_NOTE_SCHEDULE_CHANGED`.
- `POST /checks` đọc ngay mọi nguồn không tạm dừng và đọc được, trừ nguồn vừa đọc trong 2 phút; trả lại tổng quan.

---

# PHẦN G — ERROR CONTRACT

## 44. ProblemDetail shape

```json
{
  "type": "about:blank",
  "title": "Revision version conflict",
  "status": 409,
  "detail": "The revision was modified by another request.",
  "instance": "/api/wiki/v1/admin/heroes/...",
  "code": "HERO_REVISION_VERSION_CONFLICT",
  "requestId": "...",
  "context": {
    "currentVersion": 8
  }
}
```

`type` mặc định `about:blank` (có thể không xuất hiện). `errors` và `context` chỉ có khi có dữ liệu.

### Stable fields

- HTTP status: transport/error class.
- `code`: machine-readable business/technical error identity; duy nhất toàn hệ thống.
- `title`: tên ngắn của loại lỗi, cố định theo `code`.
- `context`: dữ liệu có cấu trúc giúp client xử lý, ví dụ `currentVersion`, `existingDraftId`.
- `errors[]`: `path` (dạng `content.skills[1].name`), `code`, `message`.
- `requestId`: correlation, do server sinh, trùng header `X-Request-Id`.
- `detail`: fallback/debug text, không dùng làm branch key.

Mọi response lỗi có `Cache-Control: no-store`. Lỗi xảy ra ngoài Spring MVC (filter, `/error`) cũng theo đúng hình dạng này.

### Cách khai báo mã lỗi (implementation)

- Mỗi module có một enum implement `ApiErrorCode` (`name`, `status`, `title`), ví dụ `HeroErrorCode`, `MediaErrorCode`; đặt trong `internal/application`.
- Mã chung nằm ở `PlatformErrorCode`. `platform` không import mã của module nghiệp vụ.
- Ném `ApiException(code, detail[, errors][, context])` từ application/web; không trả `ResponseEntity` lỗi thủ công.
- Test `ErrorCodeUniquenessTests` chặn hai module khai báo trùng mã.

---

## 45. Error taxonomy

### Common

```text
INVALID_REQUEST
INVALID_QUERY_PARAMETER
INVALID_API_VERSION
MISSING_API_VERSION
UNAUTHENTICATED
FORBIDDEN
RESOURCE_NOT_FOUND
METHOD_NOT_ALLOWED
NOT_ACCEPTABLE
PAYLOAD_TOO_LARGE
UNSUPPORTED_MEDIA_TYPE
INTERNAL_ERROR
```

### Mã trong `errors[]` (cấp field)

```text
REQUIRED            thiếu tham số bắt buộc
INVALID_VALUE       sai kiểu/định dạng
UNKNOWN_FIELD       field JSON không được phép
UNKNOWN_PARAMETER   query parameter ngoài whitelist
REPEATED_PARAMETER  query parameter lặp lại
NOT_BLANK, MIN, MAX, SIZE, PATTERN, ...   tên ràng buộc Bean Validation dạng UPPER_SNAKE
```

Module có thể thêm mã field riêng, ví dụ `HERO_PORTRAIT_REQUIRED` cho checklist publish.

### Hero

```text
HERO_NOT_FOUND
HERO_CODE_EXISTS
HERO_DRAFT_ALREADY_EXISTS
HERO_REVISION_NOT_EDITABLE
HERO_REVISION_VERSION_CONFLICT
HERO_SECTION_REFERENCE_INVALID
HERO_PROFILE_INCOMPLETE
HERO_STATS_INCOMPLETE
HERO_SKILLS_INCOMPLETE
HERO_MEDIA_BINDING_INCOMPLETE
```

### Media

```text
MEDIA_ASSET_NOT_FOUND          404
MEDIA_ASSET_NOT_ACTIVE         409  context.state
MEDIA_ASSET_VERSION_CONFLICT   409  context.currentVersion
MEDIA_ASSET_IN_USE             409  context.currentUsages
MEDIA_VERSION_NOT_FOUND        404
MEDIA_VERSION_NOT_READY        409  context.state
MEDIA_UPLOAD_NOT_FOUND         404
MEDIA_UPLOAD_EXPIRED           409  context.expiresAt
MEDIA_UPLOAD_REJECTED          409  context.reason
MEDIA_UPLOAD_IN_PROGRESS       409
MEDIA_OBJECT_NOT_FOUND         422
INVALID_MEDIA_OBJECT           422  context.reason
STORAGE_UNAVAILABLE            503
```

### Patch/region

```text
PATCH_NOT_FOUND
PATCH_VARIANT_NOT_FOUND
PATCH_NOT_READY
PATCH_ALREADY_PUBLISHED
PATCH_RELEASE_CONFLICT
PATCH_RELEASE_RULESET_MISMATCH
NO_ACTIVE_PATCH_FOR_REGION
NO_RULESET_ASSIGNMENT
UNSUPPORTED_REGION
UNSUPPORTED_LOCALE
```

### Theo dõi cập nhật

```text
PATCH_NOTE_POST_NOT_FOUND      404
PATCH_NOTE_POST_INVALID        422
PATCH_NOTE_POST_DUPLICATE      409
PATCH_NOTE_POST_CONFLICT       409
PATCH_NOTE_SCHEDULE_INVALID    422
PATCH_NOTE_SCHEDULE_CONFLICT   409
```

---

# PHẦN H — PAGINATION / FILTER / SORT

## 46. Pagination

Baseline:

```text
page = 0
size = 20
max size = 100
```

Response:

```json
{
  "items": [],
  "page": 0,
  "size": 20,
  "totalElements": 0
}
```

Response không có `totalPages`: client tự tính số trang `ceil(totalElements / size)` (0 khi không có phần tử).

Không expose trực tiếp Spring `Page` JSON format vì có thể đổi theo framework/version.

`page` âm hoặc `size` ngoài giới hạn của endpoint trả `400 INVALID_QUERY_PARAMETER` ở mọi danh sách, như tham số
lạ; không trả mã lỗi nội dung của module.

Cursor pagination có thể thêm cho feeds lớn sau này.

---

## 47. Sorting

Chỉ whitelist sort keys.

Ví dụ Hero:

```text
code,asc
code,desc
publishedAt,desc
```

Không truyền arbitrary DB column từ query vào ORDER BY.

Luôn có tie-breaker ổn định bằng ID khi cần.

---

## 48. Search

`q` phải:

- trim;
- length limit;
- parameterized query;
- escape wildcard nếu semantics là literal search;
- không ghép SQL string.

Localized search cần locale context rõ.

---

# PHẦN I — AUTHORIZATION

## 49. Public API

Public read endpoint không cần token trừ khi policy sản phẩm đổi.

Nếu caller tự gửi invalid Bearer token và security filter xử lý, có thể nhận 401; client public không cần gửi token.

---

## 50. Admin scopes

Baseline:

```text
catalog:read
hero:write
hero:publish
media:write
patch:write
patch:publish
item:write
item:publish
arcana:write
arcana:publish
spell:write
spell:publish
enchantment:write
enchantment:publish
region:admin
```

Ánh xạ vai trò → capability và cách kiểm tra: `01-BAN-DAC-TA-DU-AN.md` mục 20.4.

Controller annotation chỉ là tầng đầu; application use case cần policy check cho action quan trọng.

---

# PHẦN J — CACHE / CONDITIONAL HTTP

## 51. Current/resolver endpoints

Ví dụ:

```http
GET /api/wiki/v1/heroes/{id}/manifest?region=VN&locale=vi-VN
```

Response:

```http
ETag: "..."
Cache-Control: max-age=60, must-revalidate, public
```

Từ 26/11/2026 mọi đọc public dạng current/resolver (danh sách và chi tiết tướng, trang phục, kho, thay đổi theo bản,
`catalog-context`, tham chiếu, cập nhật mùa, video, build) dùng chung chính sách này: trình duyệt giữ câu trả lời
60 giây, sau đó hỏi lại bằng `If-None-Match`. ETag là SHA-256 của JSON trả về, nên nội dung không đổi thì nhận 304.
Hệ quả: sau khi xuất bản, người đọc đang mở trang có thể thấy bản cũ tối đa 60 giây (cộng thời gian Redis của
ADR-012); admin vẫn `no-store` nên người sửa thấy ngay. Đọc theo revision (mục 52) giữ `immutable`.

Caller gửi:

```http
If-None-Match: "..."
```

Nếu current representation không đổi -> `304 Not Modified`.

Sau unpublish/no active state, phải kiểm tra visibility trước khi trả 304.

---

## 52. Revision-addressed endpoints

Ví dụ:

```http
GET /api/wiki/v1/heroes/{heroId}/combat-stat-revisions/S9
```

S9 immutable sau publish nên có thể:

```http
Cache-Control: public, max-age=31536000, immutable
```

Tùy deployment/CDN policy thực tế.

Không overwrite response semantics của cùng revision ID.

---

## 53. Media URLs

Public URL nên versioned/hash-addressed:

```text
/media/{assetId}/{assetVersionId}/...
```

hoặc CDN URL tương đương.

Không overwrite cùng URL bằng bytes khác nếu muốn cache lâu.

---

# PHẦN K — VERSION / CONCURRENCY

## 54. Expected version

Admin mutation gửi:

```json
{
  "expectedVersion": 7
}
```

Mismatch:

```http
409 Conflict
```

```text
code = HERO_REVISION_VERSION_CONFLICT
```

Không auto retry write với version mới nếu chưa merge/review user changes.

---

## 55. Idempotency

Các POST publish/create không mặc định retry-safe.

Có thể bổ sung `Idempotency-Key` cho upload session/payment-like flows nếu thực tế cần.

Nếu mất response create draft/upload:

- query trạng thái server;
- không tạo mù lần nữa.

---

# PHẦN L — HTTP STATUS BASELINE

## 56. Status mapping

| Status | Dùng cho |
|---|---|
| 200 | GET/PUT/command thành công có response |
| 201 | tạo identity/draft/upload session/resource |
| 204 | command thành công không cần body nếu chọn convention này |
| 304 | conditional public GET không đổi |
| 400 | parse/schema/query syntax sai |
| 401 | authentication fail |
| 403 | thiếu quyền |
| 404 | resource không tồn tại/không visible |
| 409 | lifecycle/version/unique conflict |
| 413 | payload quá lớn |
| 415 | content type không hỗ trợ |
| 422 | request syntax đúng nhưng vi phạm business validation |
| 429 | rate limit nếu được triển khai |
| 500 | lỗi server không dự kiến |
| 503 | dependency tạm unavailable, ví dụ object storage |

---

## 57. Quy tắc cuối cùng của API

```text
Public current API -> resolve region/ruleset/patch
Locale -> chỉ translation
Historical patch changes -> game semantic history
Admin revision history -> WikiAOV editing history
Media version API -> technical asset history
Stable error code -> logic
Human detail -> fallback
Published revision ID -> immutable identity/cache token
```

Ba tài liệu `Cấu trúc dự án`, `Database dự án`, `API dự án` là bộ đặc tả backend hiện hành; khi kiến trúc thay đổi, cập nhật trực tiếp ba file này và dùng Git history/commit/ADR trong repository để lưu lý do thay đổi, không tạo song song bộ docs v1/v2 mới.

## Bổ sung phục vụ admin và wiki Hero đầu cuối

Hai API đọc admin bổ sung, yêu cầu `catalog:read` và giữ `no-store`:

- `GET /api/wiki/v1/admin/patches?page=0&size=20`: `PageSlice` gồm `id`, `code`, `status`, `sequence`,
  `variants[]`. Variant trả `id`, `rulesetId`, `variantCode`, `rulesetOrdinal`, `status`, `releases[]`.
  Release gồm `id`, `regionId`, `effectiveAt`, `sourceUrl`, `status`. `size` từ 1 đến 100.
- `GET /api/wiki/v1/admin/regions/{regionId}/ruleset-assignments`: mảng `id`, `rulesetId`, `validFrom`,
  `validTo`. Dùng để tiếp tục thiết lập context sau khi tải lại admin, không suy diễn ruleset từ locale.

Public Hero detail có thêm `skillMedia` và `skinMedia`, là map theo `skillKey` / `skinKey` tới
`MediaAssetReference` usable hiện tại. Kỹ năng không có `iconAssetId` lấy ảnh từ thư viện ảnh kỹ năng của
tướng theo đúng luật Admin: ảnh duy nhất gắn `skillKey` đó, nếu không có thì ảnh duy nhất cùng slot và biến thể
(`skill-<slot>-<biến thể>`, slot nguồn trong `SOURCE_SNAPSHOT` được ưu tiên) chưa gắn kỹ năng nào. Khớp mơ hồ thì
bỏ qua. Không có ảnh thì không có entry. `skillStateMedia` là map theo
`assetId` của ảnh theo trạng thái (`content.skills.skills[].stateIcons[].assetId`, kèm `label`; trạng thái không có ảnh
riêng thì không có entry) tới `MediaAssetReference`, để Wiki hiện icon của từng trạng thái. Các map này cùng `media`
thuộc response resolver cần revalidation; không nhúng URL current vào section immutable.
Activate media version thay ETag/detail URL ảnh nhưng giữ nguyên HeroRevision và section IDs.

PUT section dùng body phẳng (`expectedDraftVersion`, các field của section, `sources`, `changeNote`),
không bọc dữ liệu trong `content`. Admin preview vẫn trả `{revision, content}` với key enum section.
Publish một draft có section chưa điền trả `422 HERO_INVALID_CONTENT`, không phải lỗi máy chủ.

## Bổ sung API import Hero và mùa xếp hạng

- GET `admin/heroes/import/fields`: danh sách trường cố định `{key,type}`; quyền hero:write. Backend không gửi tên hiển thị: Admin gọi tên trường theo `key` bằng bảng tra của mình, khóa chưa có trong bảng thì hiện chính khóa.
- POST `admin/heroes/import/preview`: `{code,rulesetId,locale,values,policies,expectedRevisionId?,expectedVersion?}`. policies: FILL_EMPTY/OVERWRITE/SKIP. Trả `{code,heroId,revisionId,version,before,after,changed}`. Không ghi DB.
- POST `admin/heroes/import/apply`: cùng request, bắt buộc mang revisionId/version đã preview nếu tướng tồn tại; mismatch trả 409. Tướng mới dùng code duy nhất, UUID do backend tạo. Một request một tướng, ghi draft nguyên tử, không tự xuất bản.
- Trường ban đầu: name/title/summary/lore/roles/skills/skins/head/portrait/splash. Trường ảnh trong file là URL HTTPS, frontend tải qua Media API rồi gửi UUID asset cho backend; không lưu URL ngoài làm binding. Mảng JSON giữ cấu trúc section hiện hành; vai trò hợp lệ bắt buộc khi tạo mới. Trường ngoài danh mục trả 422.
- GET `admin/seasons?regionId=UUID`: quyền catalog:read.
- POST `admin/seasons`: quyền patch:write; body regionId, code, displayName, seasonYear?, seasonNumber?, startsAt, endsAt. Trả 201; trùng mã/chồng lịch trả 409.
- POST `admin/patch-variants/{id}/releases`: thêm seasonId tùy chọn; phải cùng region và chứa effectiveAt.

Contract mới nằm tại `wiki-service/src/main/resources/contracts/hero-authoring.openapi.json`; `pnpm generate:hero-api` sinh type cho import và mùa xếp hạng. CI kiểm tra file sinh không lệch contract. Các API có trước vẫn dùng type hiện hành, chưa chuyển toàn bộ service sang generated client.

Draft có thể lưu từng binding ảnh; publish vẫn yêu cầu đủ HEAD/PORTRAIT/SPLASH và các asset usable, đúng semantic type.

## Cập nhật contract import theo mùa/patch

Thay thế request import ở mục trước: bắt buộc thêm releaseId và mode (BASELINE, PATCH_UPDATE, CORRECTION). rulesetId vẫn được gửi và đối chiếu server-side. GET admin/heroes/import/contexts?regionId=&seasonId= trả release đã đặt lịch trong mùa, gồm tên mùa/patch, ruleset, variant, thời điểm hiệu lực. Release cũ chưa gắn season_id được ghép theo thị trường và khoảng mùa không chồng lấn; release gắn mùa rõ ràng phải khớp.

Preview thêm classification (NEW_TO_CATALOG, BASELINE, CHANGED, UNCHANGED, INSUFFICIENT_DATA), canApply, sourcePatchVariantId, warnings. NEW_TO_CATALOG chỉ nói chưa có identity trong kho. Thiếu mốc trả canApply=false; apply từ chối 422. Preview không viết DB hoặc tải ảnh. expectedRevisionId/version tham chiếu chính snapshot dùng để so sánh, kiểm tra lại dưới khóa Hero khi apply.

`warnings` là mảng `{code, skillKey, locale}`. Backend không gửi câu chữ: Admin ghi lời cho từng `code`.
`skillKey` và `locale` là `null` khi cảnh báo không thuộc một kỹ năng hay một bản dịch. Thứ tự: vai trò, rồi từng
kỹ năng (mô tả và tóm tắt của từng bản dịch, rồi nguồn), cuối cùng là các cảnh báo về mốc.

| `code` | Tham số | Ý nghĩa |
|---|---|---|
| `MISSING_ROLES` | — | Tướng chưa có vai trò; cần bổ sung trước khi xuất bản. |
| `MISSING_SKILL_DESCRIPTION` | `skillKey`, `locale` | Bản dịch kỹ năng chưa có mô tả; cần bổ sung trước khi xuất bản. |
| `STALE_SKILL_SUMMARY` | `skillKey`, `locale` | Mô tả đã đổi, tóm tắt cũ được giữ nguyên; cần xem lại tóm tắt. |
| `SKILL_SOURCE_NEEDS_REVIEW` | `skillKey` | Dữ liệu thu thập của kỹ năng còn cờ cảnh báo; không tự suy đoán nội dung bị thiếu. |
| `NO_SNAPSHOT_TO_CORRECT` | — | CORRECTION nhưng patch này chưa có mốc để sửa; cần nhập dữ liệu ban đầu. |
| `NO_EARLIER_SNAPSHOT` | — | Chưa có mốc trước patch này để so sánh; nhập dữ liệu ban đầu, không suy ngược từ tương lai. |
| `BASELINE_IS_KNOWN_STATE` | — | BASELINE ghi trạng thái đã biết tại patch đã chọn, không xác nhận tướng mới ra mắt hay vừa được cập nhật. |
| `SNAPSHOT_DIFFERENCE_UNPROVEN` | — | PATCH_UPDATE có mốc trước: khác biệt giữa các mốc chưa chứng minh game thay đổi ở patch này; hệ thống không tự tạo changelog. |

Tác vụ import lưu kết quả từng dòng (`code`, `succeeded`, `errorCode`, `detail`), không lưu `warnings`.

POST admin/heroes bắt buộc releaseId, tạo DATA_BASELINE gắn patch tương ứng. Import mốc độc lập cho tướng đã có không sao chép snapshot tương lai. Publish và sửa dữ liệu cũ không tự lan thay đổi vào những snapshot về sau.

POST admin/patches/{id}/variants thêm beforeVariantId tùy chọn: chèn trước variant đó trong cùng ruleset (rulesetOrdinal gửi giá trị dương nhưng được suy ra từ anchor). Không có beforeVariantId thì ordinal phải là vị trí dương chưa dùng. Khóa ruleset tuần tự hóa việc chèn và đặt lịch release. OpenAPI import/mùa/context và TypeScript được cập nhật cùng nhau.


### Tác vụ import tướng bền vững

- `PUT /admin/heroes/import/jobs/{id}/notification-dismissal`: chủ tác vụ có `hero:write` (và quyền nền `catalog:read`) đóng thông báo đã hoàn tất; trả 200 với `HeroImportJobView`. Gọi lại an toàn. Tác vụ đang chạy trả 409 `HERO_IMPORT_JOB_CONFLICT`; không tồn tại hoặc khác issuer/subject trả 404. Không xóa lịch sử.
- `HeroImportJobView.notificationDismissed` là boolean, được trả qua create/get/list; mặc định false cho tác vụ mới và dữ liệu cũ. GET list vẫn giữ các tác vụ đã đóng để xem lịch sử. Frontend chỉ ẩn thông báo tác vụ server khi backend xác nhận cờ true, bỏ qua dấu đóng server cũ trong localStorage; cần bấm × lại một lần để đồng bộ bản ghi cũ. Polling 3 giây khi tab hoạt động và tải lại khi focus giúp đồng bộ các trình duyệt/tab. Lỗi lưu giữ thông báo để thử lại và tải lại trạng thái nhằm xử lý trường hợp mất phản hồi sau commit.

- `POST /admin/heroes/import/jobs`: quyền `hero:write`, body `{id: UUID, rows: HeroImportRequest[]}`, 1–200 dòng mã tướng không trùng; trả 202. `id` là khóa idempotency: gửi lại cùng dữ liệu trả cùng tác vụ, khác dữ liệu trả 409.
- `GET /admin/heroes/import/jobs`: tác vụ đang chạy và 20 tác vụ hoàn tất gần nhất của người gọi.
- `GET /admin/heroes/import/jobs/{id}`: tác vụ của người gọi; không tồn tại hoặc của tài khoản khác trả 404.
- Kết quả: `id`, `status` (`RUNNING`, `COMPLETED`, `COMPLETED_WITH_ERRORS`), `completed`, `total`, `createdAt`, `updatedAt`, `results` gồm `code`, `succeeded`, `errorCode`, `detail`. Không trả payload nhập liệu qua API tiến trình.
- Chỉ sau 202 mới được đóng web an toàn. Ảnh phải upload và complete trước khi gửi; `values` tham chiếu UUID asset. Worker giữ nguyên kiểm tra phiên bản khi áp dụng. Không tự xuất bản.


### Ánh xạ dữ liệu liên quan khi import tướng

`GET /admin/heroes/import/relation-fields` (quyền `hero:write`, cùng quyền nền `catalog:read`) trả các trường được phép của `skills` và `skins`: mã, tên/mô tả bản dịch, thứ tự, loại/dạng/hiệu ứng kỹ năng; bậc/cách sở hữu trang phục; `iconAssetId` hoặc `artAssetId`. Mỗi trường có `key`, `type`; Admin gọi tên trường theo `key` như danh sách trường tướng. Endpoint metadata không thêm cột tự do. Payload import vẫn dùng các mảng Skill/Skin của hợp đồng hiện có. Ảnh trong payload gửi tác vụ luôn là UUID asset đã upload hoàn tất, không phải đường dẫn máy người dùng.

## Tổng quan phát hành cho admin

- GET `/api/wiki/v1/admin/publication-overview`, quyền `catalog:read`, không nhận query parameter. Trả `asOf`, `markets`, `rulesets`, `assignments`, `seasons`, `variants`, `releases`. Variant có `patchTitle` nullable: tên vi-VN, không có thì tên en-US, rồi tên của locale đầu tiên theo thứ tự chữ cái. Market có currentRulesetId/currentSeasonId/currentReleaseId nullable. Phase mùa: UPCOMING/CURRENT/ENDED; phase release: UPCOMING/CURRENT/PAST/DRAFT/CANCELLED. PAST biểu thị đã đến lịch nhưng không còn current, không phải chứng nhận nguồn ngoài game. Mốc ngày giờ ISO-8601. Contract nằm trong hero-authoring.openapi.json, frontend sinh type từ contract.
- GET `/api/wiki/v1/admin/patch-variants/{id}/hero-changes?locale=vi-VN`, quyền `catalog:read`. Trả change set theo thứ tự biên tập viên đã sắp (xem PUT .../hero-changes/order), có heroCode, heroId, revision nguồn/đích, summary với actualLocale và danh sách changes. Change set của một dạng có thêm `holderId`, `holderCode`, `formKey` (ADR-024); trang patch công khai nhận cùng các trường. Chỉ trả thay đổi được biên tập, không tự tạo khác biệt từ baseline. Giai đoạn này chỉ có provider Hero.

Frontend dùng TanStack Query cho tổng quan (làm mới 60 giây), danh mục và snapshot tướng, bảng thay đổi theo variant/locale (chỉ tải khi mở). Sau mutation thiết lập mùa/patch hoặc ghi thay đổi, invalidate các cache liên quan. Đổi trang giữ cache theo cơ chế workspace hiện có.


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

Gắn mùa cho patch đã có (24/11/2026): PUT admin/patch-variants/{id}/season nhận `{seasonId}`,
quyền patch:write và patch:publish, trả 204. Dùng cho patch tạo trước khi có mùa (nhóm
"Chưa gắn mùa"); không đổi ordinal hay nội dung patch. Backend khóa ruleset rồi variant và kiểm tra:
patch chưa gắn mùa hoặc đã ở đúng mùa đó (gọi lại là idempotent, không ghi audit); patch đã ở
mùa khác trả 409. Thứ tự mùa không được đảo theo ruleset: mọi patch đã gắn mùa đứng trước phải
có mùa không sau mùa đích, mọi patch đứng sau phải có mùa không trước mùa đích; vi phạm trả 422.
Mọi release chưa hủy của patch phải chưa gắn mùa hoặc gắn đúng mùa đích, và nằm trong lịch mùa
của thị trường đó nếu lịch đã có (ngày effectiveOn nếu có, nếu không thì effectiveAt); release
chưa gắn mùa được gắn mùa đích. Thành công ghi audit PATCH_VARIANT_SEASON_ASSIGNED.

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
### API khôi phục upload import

Quyền `hero:write` và quyền nền `catalog:read`; mọi phiên chỉ chủ sở hữu issuer/subject truy cập.
- GET `/admin/heroes/import/upload-sessions`: các phiên đang dở của người gọi.
- PUT `/admin/heroes/import/upload-sessions/{id}`: `{version,state}`; version=-1 tạo, cập nhật dùng version hiện tại. State là object tối đa 5 MB. Trả `{id,version,updatedAt,state}`. Gửi lại cùng state là idempotent; khác state và version cũ trả 409. Không tồn tại/khác chủ trả 404.
- DELETE cùng đường dẫn: xóa checkpoint của người gọi sau khi gửi job thành công. Không xóa media.

Checkpoint lưu trước PUT storage và sau complete. Khi khôi phục, thử complete lượt cũ trước; chỉ tạo lượt upload mới nếu file chưa có, hết hạn hoặc bị từ chối. Dữ liệu đã thay đổi thì dừng, không tự ghi đè bản xem trước cũ. Thay thế giới hạn trước đây: đóng web trước 202 vẫn tạm dừng upload nhưng có thể tiếp tục từ checkpoint.

### So sánh snapshot tướng trong admin

`GET /admin/heroes/{heroId}/revisions/{revisionId}/comparison?fromRevisionId=UUID` cần `catalog:read`.
Không nhận query khác. Không truyền fromRevisionId thì dùng sourceRevisionId của đích; nếu không có
trả `{status:"BASELINE_ONLY",from:null,to,before:{},after,changes:[],warnings}`. Không tự chọn snapshot
mới nhất hoặc dựng dữ liệu trước đó từ một trạng thái rỗng.

`GET /admin/heroes/{heroId}/revisions/{revisionId}/draft-changes` cần `catalog:read`, không nhận query. Trả
`{source, startedAt, before, after}` để xem bản nháp đã đổi gì so với lúc bắt đầu. Có `sourceRevisionId` thì so với bản đó.
Không có thì `source` là null và `before` là nội dung từng phần được lưu trong một phút đầu của bản nháp, vì lúc nhập dữ
liệu các phần được điền ngay sau khi tạo; đây là cách đọc lại từ các lần lưu đã giữ, không phải bản chụp riêng.

Khi có nguồn cùng hero/ruleset, trả `{status:"AVAILABLE",from,to,before,after,changes,warnings}`;
from/to là metadata HeroRevisionView; before/after có sáu section theo key JSON camelCase. Mỗi change
gồm `{section,path,kind,before,after}`, kind ADDED/REMOVED/CHANGED; path là JSON Pointer tương đối với
section, các mảng nhận diện dùng mã kỹ năng/trang phục/chỉ số/locale thay cho chỉ số dòng. Số bằng nhau
khác số lẻ thập phân không tính là thay đổi; sources không tham gia diff. Snapshot khác ruleset trả 422;
nguồn/đích không thuộc hero trả 404. Endpoint chỉ đọc, không ghi nhận thay đổi game/changelog.

`warnings` là mảng `{code}`. Backend không gửi câu chữ: Admin ghi lời cho từng `code`. Hai cảnh báo hiện có không cần
tham số; cảnh báo cần tham số thì thêm trường bên cạnh `code` như cảnh báo của import.

| `code` | Khi nào | Ý nghĩa |
| --- | --- | --- |
| `NO_EARLIER_SNAPSHOT` | `BASELINE_ONLY` | Không có snapshot trước để so; dữ liệu là mốc quan sát, không chứng minh game đã thay đổi. |
| `SNAPSHOT_DIFFERENCE_UNPROVEN` | `AVAILABLE` | Khác biệt giữa hai snapshot không cho biết patch nào gây ra; kiểm tra nguồn trước khi ghi changelog. |

Khi so sánh effects loại SOURCE_SNAPSHOT, chỉ đối chiếu dữ liệu gameplay đã thu thập gồm cooldown,
energyCost, levelTable và tags. Tên/link ảnh nguồn, cờ rà soát, thuộc tính tướng lặp lại và review_required
trong bảng không tạo khác biệt kỹ năng. before/after và payload khác biệt vẫn giữ dữ liệu nguồn nguyên
vẹn; không sửa snapshot đã lưu. Khi bổ sung trường gameplay capture mới cần mở rộng phép chiếu này.

### Import chỉ số và dữ liệu nguồn có cấu trúc

`GET /admin/heroes/import/fields` thêm overviewRatings và combatStats, type=json.
`values.overviewRatings` nhận `{scaleCode,survivability,attackDamage,skillEffects,difficulty,derived,sources}`;
scale đã có GAME_OVERVIEW_10 giới hạn 0–10, derived bắt buộc có nguồn. `values.combatStats` nhận
`{values:[{statKey,baseValue,percentValue?,growthPerLevel?,unit}],sources}`; mỗi dòng phải có `baseValue`,
`percentValue` theo cùng quy tắc của cập nhật chỉ số chiến đấu.
Đây là field cấp object: OVERWRITE thay cả object, FILL_EMPTY chỉ điền nếu section chưa có dữ liệu,
SKIP giữ nguyên. Bỏ field khỏi values không xóa section. Tên field/kiểu không hợp lệ trả 422.
Thứ tự chỉ số được chuẩn hóa theo statKey nên import lại cùng dữ liệu không tạo sửa đổi do thứ tự dòng.
Skill.effects có thể giữ SOURCE_SNAPSHOT.metadata.reviewFlags hoặc review_flags; preview báo cảnh báo
cho kỹ năng có cờ chưa rõ, giữ nguyên dữ liệu nguồn thay vì suy luận mô tả hoặc dạng chiêu còn thiếu.

### Chỉnh mốc của baseline nháp đầu tiên

`POST /admin/heroes/{heroId}/drafts/{draftId}/baseline-context`, quyền `hero:write`, body
`{expectedVersion,contextId}` trả HeroRevisionView. Chỉ DRAFT DATA_BASELINE độc lập (sourceRevisionId=null)
và chưa có snapshot PUBLISHED cùng hero/ruleset; target phải là context mùa/patch cùng ruleset.
Backend khóa hero, kiểm tra version, đổi effectiveFromPatchVariantId, tăng version và ghi audit
HERO_BASELINE_CONTEXT_CHANGED. Cùng context là no-op không tăng version. Giữ nguyên sáu section và
tham chiếu media. Sai version/trạng thái trả 409; sai loại baseline, đã có lịch sử xuất bản hoặc khác
ruleset trả 422. Không có endpoint đổi mốc của snapshot đã PUBLISHED; nhập lịch sử sau xuất bản dùng
baseline độc lập đúng mốc và kiểm chứng nguồn.

### Danh mục tướng theo thay đổi gameplay

`GET /admin/heroes` tiếp tục cần `catalog:read` và giữ `{id,code,revisions}` trong từng dòng. Query:
`page=0`, `size=20` (1–100), `q` tối đa 100 ký tự sau trim, `seasonId?`, `patchVariantId?`,
`rulesetId?`, `locale=vi-VN`, `sort=code|edited-desc`. Tham số khác, page/size ngoài giới hạn, `q` quá dài hay
sort khác trả 400 `INVALID_QUERY_PARAMETER`; locale/phạm vi không hợp lệ trả 422. Tìm kiếm không phân biệt hoa thường trên mã và tên snapshot theo từng ruleset,
trước khi phân trang/count. Khi không lọc mùa/patch, chọn snapshot chưa hủy theo `rulesetOrdinal`
rồi `revisionNo` giảm dần; bổ sung lịch sử sau này không thay tên ở patch mới hơn. Khi lọc mùa/patch,
chỉ tìm tên đích của change set mới nhất trong phạm vi đó. Nhận tên của mọi bản dịch đã lưu.
`%`, `_` và `\` là ký tự tìm literal; khoảng trắng
trong truy vấn mã có thể thay dấu `-` (`dieu thuyen` tìm `dieu-thuyen`). Không tự bỏ dấu tên.

Mùa/patch lọc membership bằng change set gameplay đã được ghi nhận, không lọc theo mọi snapshot
đang áp dụng ở mốc đó. Patch phải thuộc mùa/ruleset đã chọn. Chỉ GAME_PATCH PUBLISHED có change
set được tính; bản nháp, baseline, bản dịch, hiệu chỉnh và số liệu tự khác nhau không được tự gán
BUFF/NERF. Không có thay đổi đã biên tập trong mùa thì trả trang rỗng, không hiển thị kế thừa.

Mỗi dòng thêm `lastEditedAt` (ISO instant hoặc null) và `gameplayChanges` gồm
`{id,rulesetId,seasonId?,patchVariantId,fromHeroRevisionId?,toHeroRevisionId,changeKinds,recordedAt,summary?,actualLocale?}`.
Chọn mùa/patch trả tất cả change set trong phạm vi, theo rulesetOrdinal giảm dần; không chọn trả
change set mới nhất của từng ruleset. Ngày tạo change set không thay thứ tự gameplay. `changeKinds`
là các loại đã biên tập không trùng trong change set (BUFF, NERF, ADJUSTMENT, REWORK, FIX, OTHER),
không suy ra từ dấu tăng/giảm của chỉ số. `summary` dự phòng exact locale → en-US → vi-VN → locale chữ cái
đầu tiên, có `actualLocale`; thiếu bản dịch thì hai trường null. `toHeroRevisionId` mở đúng snapshot
của thay đổi. Lọc theo ruleset chỉ trả tướng có snapshot chưa hủy trong ruleset đó.

`lastEditedAt` là max của `hero.created_at` và tất cả `hero_revision.updated_at` của tướng, gồm
nháp, import, dịch, hiệu chỉnh, hủy. Đây là lần sửa dữ liệu tướng, không phải lúc biên tập summary
changelog hoặc ngày áp dụng game. Không lấy `published_at` hay giờ server để thay timestamp thiếu.
`edited-desc` dùng đúng công thức trên, sau đó mã và UUID tăng dần để phân trang ổn định. Query
dùng JPA để lọc/count và tải revision, classification, translation theo nhóm của trang; không tải
toàn nội dung section hay gọi lịch sử thay đổi riêng cho từng tướng.

Danh mục tướng hỗ trợ thêm `role` (mã vai trò phân cách dấu phẩy), `position`
(`top`, `mid`, `rung`, `rong-ad`, `tro-thu`, phân cách dấu phẩy) và `hasWarnings=true|false`.
Các nhóm kết hợp bằng AND, các lựa chọn trong cùng nhóm kết hợp bằng OR; giá trị vai trò/đường lạ trả 400
`INVALID_QUERY_PARAMETER`.
Lọc và count trước phân trang, trên cùng snapshot mới nhất được chọn theo ruleset/phạm vi như tìm kiếm tên.
Vai trò và đường đều lấy từ PROFILE (`top`→`TOP`, `mid`→`MID`, `rung`→`JUNGLE`, `rong-ad`→`DRAGON`, `tro-thu`→`SUPPORT`),
không suy diễn đường từ vai trò. Dữ liệu `heroClassification.recommendedPositions` trong snapshot nguồn chỉ còn để đối chiếu; V050 đã chuyển sang PROFILE. Cảnh báo đọc `reviewFlags` (dự phòng `review_flags`) và `heroReviewFlags`;
bỏ qua cờ `reviewResolution=RESOLVED`, cờ nguồn chỉ mô tả cách đo/ảnh trùng/icon chưa gắn nhãn,
và cờ `not_visible_in_source` của `heroLevel`/`hero.attributes.hero_level` giống giao diện đối chiếu.
Không truyền bộ lọc thì giữ hành vi cũ.

### Giá tướng và cách nhận trang phục

```http
GET /api/wiki/v1/heroes/{heroId}/shop?region=VN&at=2026-09-20
GET /api/wiki/v1/hero-prices?region=VN
GET /api/wiki/v1/hero-releases?region=VN
GET /api/wiki/v1/admin/heroes/{heroId}/shop?region=VN
PUT /api/wiki/v1/admin/heroes/{heroId}/shop?region=VN
PUT /api/wiki/v1/admin/heroes/{heroId}/shop/skins/{skinKey}?region=VN
DELETE /api/wiki/v1/admin/heroes/{heroId}/shop/prices/{capturedOn}?region=VN
DELETE /api/wiki/v1/admin/heroes/{heroId}/shop/skins/{skinKey}/{capturedOn}?region=VN
```

Đi theo cửa hàng trong game nên áp dụng ngay, không cần bản nháp. Mỗi ngày là một mốc: lưu với `capturedOn` mới sẽ thêm mốc và giữ mốc cũ, lưu với ngày đã có sẽ sửa mốc đó, DELETE chỉ dành cho mốc ghi nhầm. `at` là ngày muốn xem, mặc định hôm nay: `price` và `skins` là mốc gần nhất không sau ngày đó, chưa có mốc thì `price` là `null`. Bản public bỏ các mốc còn chờ xem lại, bỏ `note`, `needsReview` và lịch sử; một mốc chờ xem lại không che mốc đã xác nhận trước đó. Bản admin thêm `priceHistory` và `skinHistory` gồm mọi mốc, mới nhất trước. Đọc admin cần `catalog:read`, ghi cần `hero:write`.

```json
{
  "region": "VN",
  "at": "2026-09-20",
  "price": { "availability": "ON_SALE", "goldPrice": 13888, "voucherPrice": 359, "capturedOn": "2026-09-16", "needsReview": false, "note": null, "sourceUrl": null },
  "otherMarkets": [{ "region": "TW", "price": { "availability": "ON_SALE", "goldPrice": 13888, "voucherPrice": 390, "capturedOn": "2024-03-04", "sourceUrl": "https://moba.garena.tw/news/show/4584" } }],
  "skins": [{ "skinKey": "airi-kiemono", "method": "VOUCHER", "voucherPrice": 799, "eventName": null, "capturedOn": "2026-09-16", "needsReview": false, "note": null, "sourceUrl": null }]
}
```

`otherMarkets` ([ADR-072](adr/ADR-072-gia-va-trang-phuc-theo-khu-vuc.md)) là giá của tướng ở các thị trường khác cùng ngày
đó, mỗi nơi lấy mốc đã duyệt gần nhất của chính nó. Thị trường chưa có giá không có dòng; giá nơi khác không bao giờ thay cho
`price` đang thiếu. `NOT_RELEASED` nghĩa là thị trường chưa từng có tướng hoặc trang phục đó.

`GET /hero-prices?region=VN` công khai (10/12/2026): giá hôm nay của mọi tướng trong thị trường, cùng mốc mà bản đọc
một tướng trả, để thư viện tướng hiện giá trong khung xem nhanh và xếp theo giá vàng hay quân huy. Trả `{region, at,
prices: [{heroId, availability, goldPrice, voucherPrice, capturedOn}]}`, mỗi tướng một dòng, không phân trang. Mốc còn
chờ xem lại không tính; tướng chưa có mốc đã xác nhận không có dòng. Chỉ nhận `region`; tham số lạ trả 400.

`GET /hero-names?region=VN` công khai (25/12/2026, [ADR-082](adr/ADR-082-ten-tuong-da-ngon-ngu.md)): tên của mọi tướng đã
xuất bản ở mọi ngôn ngữ, `{region, heroes: [{heroId, names: [{locale, name, aliases}]}]}`, không phân trang. Tên `vi-VN` và
`en-US` lấy từ hồ sơ tướng; tên ở khu vực khác (`zh-TW`, `th-TH`, `id-ID`) và mọi `aliases` lấy từ bộ thuật ngữ dùng chung.
Tên trong bộ thuật ngữ không bao giờ thay tên của hồ sơ. Ngôn ngữ chưa có tên không có dòng. Chỉ nhận `region`; tham số lạ
trả 400. Sửa bằng `PUT /admin/reference-settings`; Admin có trang "Tên tướng" (`/hero-names`).

`GET /hero-releases?region=VN` công khai (10/12/2026, ADR-053): ngày ra mắt của mọi tướng trong thị trường cho thư
viện tướng, `{region, releases: [{heroId, releasedOn, datePrecision, sourceUrl}]}`, xếp theo `heroId`, không phân
trang. Tướng nhiều dạng có một dòng cho mỗi dạng, theo id của dạng; tướng chưa ghi ngày không có dòng. `sourceUrl` là
nguồn đầu tiên mà ngày dựa vào, không bao giờ là nguồn đối chiếu, và bị bỏ khi không có. Chỉ nhận `region`; tham số lạ
hay mã thị trường sai trả 400.

```http
GET /api/wiki/v1/hero-art-states
```

Công khai (12/12/2026, [ADR-056](adr/ADR-056-anh-nhieu-trang-thai.md)): mọi vẻ ngoài có từ hai trạng thái trở lên, cho
thẻ danh sách hiện lần lượt, `{items: [{heroId, skinKey, states: [{label, image}]}]}`. `skinKey` là `null` với vẻ ngoài
của chính tướng; tướng nhiều dạng theo id của dạng; `image` có dạng `MediaAssetReference` như ảnh của tướng. Chỉ tướng đã
xuất bản, chỉ ảnh `STATE` không có `untilPatchVariantId` và dùng được, theo thứ tự trong thư viện; vẻ ngoài còn một trạng
thái bị bỏ. Không phân trang, không nhận tham số; tham số lạ trả 400.

`price` là `null` khi chưa có thông tin. PUT giá nhận `availability` (bắt buộc), `goldPrice`, `voucherPrice` (bỏ cả hai khi `NOT_RELEASED`), `capturedOn` (mặc định hôm nay), `needsReview`, `note`, `sourceUrl`. PUT trang phục nhận `method` (bắt buộc), `voucherPrice` (chỉ giữ khi `VOUCHER`), `eventName` (chỉ giữ khi `EVENT`), `capturedOn`, `needsReview`, `note`, `sourceUrl`. `sourceUrl` phải là địa chỉ `http(s)`, sai trả 400. Giá trị lạ trả 422, tướng hoặc trang phục không tồn tại trả 404.

### Không gian ảnh và bản dịch bậc trang phục

Các endpoint ngoài dưới đây dùng prefix `/api/wiki/v1`; mapping Java vẫn dùng ApiPaths.ADMIN
và `version="1"`. Đọc cần `catalog:read`, ghi danh mục/bản nháp cần `hero:write`; upload riêng cần
`media:write`. Media bytes chỉ đi qua presigned URL của storage.

| Endpoint | Hợp đồng |
|---|---|
| `GET /admin/hero-media` | Query bắt buộc rulesetId, role HEAD/PORTRAIT/SPLASH; locale=vi-VN, q, page=0, size=20 (1–100). PageSlice nhóm tướng, chọn snapshot chưa hủy theo rulesetOrdinal rồi revisionNo, không lọc membership thay đổi mùa/patch. |
| `GET /admin/skin-badges` | rulesetId tùy chọn để tính skinCount; locale, q, page, size. PageSlice danh mục và bản dịch. |
| `POST /admin/skin-badges` | `{code,kind,translations:[{locale,displayName,iconAssetId}]}` → 201 SkinBadgeView. Code unique, kind UNKNOWN/RARITY/EVENT. |
| `PUT /admin/skin-badges/{id}` | `{expectedVersion,kind,translations}` → 200 SkinBadgeView; code bất biến, thay toàn bộ translations, xung đột 409. |
| `GET /admin/skin-badges/{id}/skins` | rulesetId bắt buộc, locale, page, size; PageSlice trang phục liên quan trong các snapshot đã chọn, không đếm trùng lịch sử. |

HeroMediaGroup gồm `{heroId,code,name,actualLocale,revision,entries}`. Entry gồm
`{ownerType:HERO|SKIN,skinKey?,name,assetId?,label?,main,rarityCode?}`. Thiếu ảnh chính vẫn có
placeholder assetId=null; các file khác giữ từng hàng riêng. q tìm mã/tên tướng và mã/tên trang phục
trước khi phân trang. Chỉ trả UUID asset; metadata/URL và nguồn phân giải qua Media API được cache.

Section MEDIA_BINDINGS giữ `bindings:{HEAD?:UUID,PORTRAIT?:UUID,SPLASH?:UUID}`, bổ sung
`images:{HEAD?:ImageOption[],PORTRAIT?:ImageOption[],SPLASH?:ImageOption[]}`. ImageOption là
`{assetId,label?}`, tối đa 200 mỗi vai trò và không trùng assetId trong cùng vai trò. Skin giữ
`artAssetId` cho cover, thêm `headAssetId`, `portraitAssetId`, `images` cùng cấu trúc. Dữ liệu cũ
không có images được đọc như bản đồ rỗng. Ảnh tướng theo semantic HERO_HEAD/HERO_PORTRAIT/HERO_SPLASH;
mọi ảnh trang phục dùng HERO_SKIN_ART. Đổi ảnh chính giữ ứng viên cũ/mới. Các request section vẫn
cần expectedDraftVersion, chỉ ghi DRAFT; snapshot PUBLISHED bất biến.

**Gỡ ảnh bổ sung (02/12/2026).** Vì `PUT .../media-bindings`, `PUT .../skins`, nhập dữ liệu và
`skin-images/publish` luôn giữ lại mọi ImageOption đã có, ảnh bổ sung chỉ rời bản nháp qua
`POST /api/wiki/v1/admin/heroes/{heroId}/drafts/{draftId}/image-removals` (cần `hero:write`), body
`{expectedDraftVersion, images:[{skinKey?, role, assetId}], changeNote?}` với 1–200 ảnh. Thiếu `skinKey` là ảnh
của tướng (MEDIA_BINDINGS), có `skinKey` là ảnh của trang phục đó (SKINS). Ảnh chính của vai trò bị từ chối (đổi ảnh
chính trước), ảnh không có trong danh sách của đối tượng, trang phục không có trong nháp cũng trả
`422 HERO_INVALID_CONTENT`; version lệch trả `409 HERO_REVISION_VERSION_CONFLICT`. Mỗi section thay đổi tạo một
snapshot mới, tăng version nháp một lần và ghi audit `HERO_IMAGES_REMOVED`; response là `HeroRevisionView` của nháp.
Tệp ảnh vẫn ở Media và các bản đã xuất bản vẫn tham chiếu nó, nên gỡ không xóa hay purge asset. Admin có nút
“Gỡ ảnh này” cho ảnh bổ sung trong phần xem ảnh tướng/trang phục.

`headAssetId` của trang phục vẫn được lưu và trả về như trước nhưng Admin không còn hiển thị hay cho chọn: tab Trang phục,
form trang phục và tab Head của Không gian ảnh đều bỏ. Lưu trang phục không xóa giá trị đã có. Wiki vẫn đọc `head` từ danh
sách trang phục công khai để vẽ thay khi trang phục thiếu chân dung; mục 35 nói rõ cách đếm loại tham chiếu này.

SkinBadgeView gồm `{id,code,kind,version,translations,displayName,iconAssetId,actualLocale,
fallbackApplied,skinCount}`. Mỗi translation có `{locale,displayName,iconAssetId}`; icon nullable,
locale không trùng, semantic bắt buộc SKIN_BADGE và asset phải dùng được. Projection chọn exact
locale → en-US → vi-VN → locale đầu tiên. Tên/icon luôn cùng hàng dịch; không lấy icon dự phòng
khi hàng dịch đích đã có nhưng thiếu icon. Chưa có bản dịch trả code, icon null, actualLocale null.
SkinBadgeRelation gồm `{heroId,heroCode,heroName,skinKey,skinName,revisionId,artAssetId}`.

### Nhóm bậc/chủ đề của nhãn trang phục

| Endpoint | Hợp đồng |
|---|---|
| `GET /admin/skin-badge-groups` | locale, q, page, size; PageSlice nhóm cùng badgeCount, không cắt một nhóm thành các nhóm trùng tên theo trang nhãn. Đọc cần catalog:read. |
| `POST /admin/skin-badge-groups` | `{code,kind:RANK|THEME,translations:[{locale,displayName}]}`; tạo nhóm, cần hero:write. |
| `PUT /admin/skin-badge-groups/{id}` | `{expectedVersion,kind,translations}`; code bất biến, giữ optimistic version và thay toàn bộ bản dịch nhóm. |
| `PUT /admin/skin-badges/{id}/group` | `{expectedVersion,groupId:UUID|null}`; chuyển/bỏ nhóm, giữ mọi tên/icon/loại nhãn; cần hero:write, xung đột 409. |

GroupView gồm `{id,code,kind,version,translations,displayName,actualLocale,fallbackApplied,
badgeCount,matchedByGroup}`. Nhóm tổng hợp chưa phân nhóm có id=null, code=__ungrouped,
kind=null, displayName=null; UI đặt nhãn theo ngôn ngữ giao diện. q tìm mã/tên nhóm hoặc mã/tên
nhãn con. Khi chính nhóm khớp, matchedByGroup=true, count gồm toàn bộ nhãn và UI bỏ q khi tải con;
nếu chỉ nhãn khớp thì count theo q và UI gửi lại q. Chuỗi q rỗng không áp dụng nhánh khớp tên nhóm.

`GET /admin/skin-badges` thêm query groupId hoặc ungrouped=true, không gửi cả hai; các tham số cũ
vẫn hợp lệ. SkinBadgeView thêm groupId nullable. POST nhãn có thể nhận groupId; PUT metadata nhãn
cũ giữ nguyên nhóm, chuyển nhóm chỉ qua endpoint riêng. Nhãn và nhóm vẫn dùng UUID của backend,
không dùng tên hiển thị hoặc chỉ số trang làm khóa ánh xạ.

Request chuyển nhóm bắt buộc có cả expectedVersion và groupId; bỏ groupId trả 400, gửi null
là thao tác bỏ nhóm. Không dùng PUT metadata để ngầm chuyển nhóm.

### Chuẩn hóa định danh và tên file ảnh

Theo ADR-010, mã tướng dùng tên quốc tế; khóa trang phục có dạng
`<hero-code>-<ten-trang-phuc-khong-dau>-<so>`, số từ 1. Alias mã/khóa cũ được phân giải trước khi
import hoặc ghi section, bao gồm trước bước giữ ứng viên ảnh; không nhân đôi tướng/trang phục
khi dùng lại JSON cũ. UUID, bản dịch, revision và tham chiếu ảnh không đổi.

`POST /admin/skin-badges` cho phép bỏ code và gửi regionCode (mã quốc gia ISO chữ thường hoặc
global, mặc định vn). Khi đó translations phải có tên; backend cấp mã `<ten>-<regionCode>-<so>`
dưới khóa transaction JPA. Dấu `+` trong tên chuyển thành `plus`. Code tường minh vẫn được nhận
để tương thích client cũ. Region không hợp lệ hoặc tên không tạo được slug ASCII trả 422.

Metadata tên file Media và nhãn ứng viên được đổi đồng bộ với file nguồn trong resources;
object key và bytes lưu trữ bất biến. Bảng ảnh hiển thị thumbnail chính trong cột tướng được ghim,
không có cột Ảnh chính riêng. Ảnh trang phục chính có dấu kiểm nhỏ trên thumbnail; nhãn bậc chỉ
hiển thị tên và icon, vẫn mở preview tại chỗ được.

## Kho trang bị — API quản trị đầu tiên

Bốn prefix `/admin/items`, `/admin/arcana`, `/admin/spells`, `/admin/enchantments` dùng cùng
vòng đời, nhưng content có kiểu riêng. Mọi đường dẫn dưới đây nằm dưới `/api/wiki/v1`.

| Thao tác | Đường dẫn / body |
|---|---|
| Danh sách | GET prefix?rulesetId&locale&q&page=0&size=20; size 1–100, PageSlice |
| Chi tiết mới nhất | GET prefix/{id}?rulesetId |
| Lịch sử | GET prefix/{id}/revisions; array revision |
| Snapshot | GET prefix/{id}/revisions/{revisionId}, alias drafts/{revisionId} |
| Tạo identity/nháp | POST prefix: code,rulesetId,effectiveFromPatchVariantId?,initialLocale,name,content? |
| Fork | POST prefix/{id}/drafts: rulesetId,sourceRevisionId,cause,effectiveFromPatchVariantId?,changeNote? |
| Sửa nháp | PUT prefix/{id}/drafts/{revisionId}: expectedVersion,content,changeNote?,effectiveFromPatchVariantId? |
| Xuất bản / hủy | POST prefix/{id}/drafts/{revisionId}/publish hoặc discard: expectedVersion,changeNote? |

Đọc cần catalog:read; ghi cần item:write/arcana:write/spell:write/enchantment:write; xuất bản cần
quyền `:publish` tương ứng. Lỗi optimistic version hoặc sửa bản đã xuất bản trả 409; nội dung,
ảnh sai semantic type và dữ liệu bắt buộc khi publish trả 422.

Các mutation và chi tiết trả `{id,code,revision,content,missingFields}`. Revision gồm id,ownerId,
code,rulesetId,revisionNo,state,version,publicationSequence,publishedAt,cause,
effectiveFromPatchVariantId,sourceRevisionId,createdAt,updatedAt. Cause được fork là GAME_PATCH,
CONTENT_CORRECTION hoặc TRANSLATION_UPDATE; tạo mới dùng DATA_BASELINE. Content correction và
bản dịch giữ applicability của nguồn. Không cho dùng nguồn tương lai để tạo snapshot quá khứ.
Nháp DATA_BASELINE độc lập cho phép bổ sung/đổi patch quan sát đã xuất bản cùng ruleset khi sửa;
không gửi hoặc gửi null giữ mốc đang có. Chỉ đổi mốc cũng tăng version, không tự tạo changelog.

Riêng Trang bị và Phụ trợ, `DATA_BASELINE` được xuất bản khi đủ nội dung nhưng chưa xác định
patch quan sát. `missingFields` không yêu cầu patch cho dữ liệu nền này; không tự gán mùa, ngày
hay tạo sự kiện thêm mới. Correction/translation có nguồn đã xuất bản trong cùng ruleset được
kế thừa ngữ cảnh chưa rõ; không cho tạo correction độc lập để bỏ qua kiểm tra. `GAME_PATCH`
luôn phải có patch cụ thể, kể cả lúc fork từ dữ liệu nền chưa rõ mốc. Khi xuất bản patch đó phải
đã công bố. Bảng ngọc và Phù hiệu vẫn giữ yêu cầu mốc quan sát trước khi xuất bản.

Body Update của Trang bị và Phụ trợ có thêm `clearPatchContext?:boolean`. Chỉ nháp DATA_BASELINE
độc lập (sourceRevisionId null) mới được xóa mốc đã chọn; không được vừa gửi patch vừa yêu cầu xóa.
Không gửi cờ này giữ hành vi cũ: patch null trong body nghĩa là giữ mốc hiện tại. Correction,
translation và GAME_PATCH không được thay hoặc xóa mốc kế thừa. Bản đã xuất bản vẫn bất biến.

Content chung có iconAssetId,translations,notes. Translation gồm locale,name,summary?,description?,
statLabels?,variantLabels?,effects?; effect gồm key,name,description,type. `notes` là ghi chú
biên tập/nguồn, tối đa 32768 ký tự; public không trả ghi chú này. Các danh sách tùy chọn mặc định rỗng.

- Item: tier,price,categoryCode,shopPositions[{categoryCode,row,column,variant}],recipeStatus
  UNKNOWN/NONE/VERIFIED,components[{itemId,quantity}],stats[{key,value,unit}],effects[]. Chỉ VERIFIED nhận
  thành phần đã xác nhận; không cho tự ghép chính nó, chu trình hoặc UUID không tồn tại.
  `stats` là chỉ số cố định (các dòng "+N" của mô tả); key thuộc bộ mã `platform.CatalogStats`, không trùng,
  unit là `%` hoặc null (điểm). `effects` là phần gameplay của hiệu ứng theo thứ tự mô tả viết chúng (ADR-033):
  `{key,activation PASSIVE/ACTIVE,unique,cooldownSeconds?,maxStacks?,grants[]}`; key là mã của tên hiệu ứng, không
  trùng trong món; hồi chiêu lớn hơn 0; maxStacks từ 1. Grant `{stat,value?,maxValue?,unit?,growth?,scalings[],
  cap?,durationSeconds?,target}`: stat thuộc bộ mã; phải có value hoặc ít nhất một scaling; số không âm; maxValue
  cần value và không nhỏ hơn nó; growth `LEVEL` cần maxValue, `STACK` cần maxStacks của hiệu ứng; cap và
  durationSeconds lớn hơn 0; target `SELF` (mặc định) hoặc `TEAM`. Scaling `{source,value,unit}` với source
  `MAX_HEALTH`, `BONUS_HEALTH`, `PHYSICAL_ATTACK`, `BONUS_PHYSICAL_ATTACK`, `MAGIC_ATTACK`, `HERO_LEVEL`, value lớn
  hơn 0, unit `%` hoặc null. activation mặc định PASSIVE. Tối đa 20 hiệu ứng, 10 grant mỗi hiệu ứng, 5 scaling mỗi grant. Bản dịch không được đổi `stats` hay
  `effects`; revision cũ không có `effects` đọc ra danh sách rỗng.
- Arcana: color RED/PURPLE/GREEN,tier,stats. Chỉ số chưa biết được để rỗng trong nháp.
- Enchantment: branchCode,tier,position,activation PASSIVE/ACTIVE/TALENT_UPGRADE/UNKNOWN,
  cooldownSeconds,cooldownMaxSeconds,maxUses,availableFromSeconds,availableUntilSeconds. Tier 1–3,
  position có thể null khi chưa biết. activation mặc định UNKNOWN và không chặn xuất bản. Hồi chiêu là
  số giây lớn hơn 0; cooldownMaxSeconds chỉ có khi có cooldownSeconds và không nhỏ hơn nó (hồi chiêu
  tăng dần qua mỗi lần dùng). maxUses từ 1, để trống là không giới hạn. availableFromSeconds và
  availableUntilSeconds là giây tính từ đầu trận, không âm; khi có cả hai thì mốc sau lớn hơn mốc
  trước. Public trả các trường này như gameplay; bản dịch không được đổi chúng.
- Spell: cooldownSeconds,unlockLevel,unlockType ACCOUNT_CREATION/LEVEL/UNKNOWN,availability
  AVAILABLE/REMOVED/UNKNOWN,legacy,displayOrder,chargeRechargeSeconds,maxCharges,defaultStateKey,
  states[{key,iconAssetId,translations}],referenceImages[{assetId,notes}]. Có thể xuất bản khi
  chưa biết cách mở khóa hoặc cấp mở khóa; các giá trị đã ghi nhận vẫn được giữ.

GET `/admin/item-categories` và `/admin/enchantment-branches` trả array metadata gồm code,version,
displayOrder,iconAssetId,backgroundAssetId,color,translations[{locale,name,description,suitability}].
PUT `/{code}` nhận expectedVersion=0 để tạo; sửa phải mang version hiện tại, thay toàn bộ danh sách
bản dịch nên client phải giữ các locale không sửa. Nhánh dùng ENCHANTMENT_ICON, nhóm trang bị dùng
ITEM_ICON; ảnh nền dùng OTHER. Metadata có audit và báo tham chiếu Media.

Danh sách quản trị `/admin/items`, `/admin/arcana`, `/admin/spells` và `/admin/enchantments` nhận
`draftsOnly=true` cùng `rulesetId` để tìm bản nháp đang mở, kể cả khi chưa gắn patch hoặc đang sửa
một mốc cũ. Chế độ này hỗ trợ tìm kiếm và phân trang, không kết hợp với bộ lọc mùa/patch hay
`includeUnchanged=true`. Nháp chỉ phục vụ biên tập, không tạo thay đổi gameplay hoặc dữ liệu public.

GET `/admin/enchantments` hỗ trợ thêm `seasonId`, `patchVariantId`. Không truyền cả hai
thì trả snapshot mới nhất như cũ. Có bộ lọc thì chỉ chọn identity có snapshot
DATA_BASELINE hoặc GAME_PATCH trong đúng mùa/patch; trả snapshot mới nhất tại mốc
phù hợp, gồm nội dung sửa/bản dịch tại cùng mốc. Bản sửa nội dung/bản dịch không tự
tạo một lần thay đổi gameplay mới. Áp dụng scope và tìm kiếm trước phân trang;
không lấy snapshot mùa sau để hiển thị cho mùa trước. Mốc nền được hiển thị như
dữ liệu đã ghi nhận, không suy diễn toàn bộ mục đã đổi gameplay. Nếu truyền cả
mùa/patch/ruleset không tương ứng thì trả 400 INVALID_QUERY_PARAMETER.

PUT `/admin/enchantment-branches/order` (`enchantment:write`) nhận
`{entries:[{code,expectedVersion}]}` theo thứ tự mong muốn, phải gồm toàn bộ hệ hiện có.
PUT `/admin/enchantments/order` cùng quyền nhận
`{rulesetId,branchCode,tier,entries:[{id,revisionId,expectedVersion}]}`; danh sách phải gồm
đủ các snapshot hiện tại trong cùng hệ/cấp/ruleset, đều là nháp nội dung (không phải
TRANSLATION_UPDATE). Không sửa snapshot đã xuất bản; cần tạo nháp trước. Cả hai API kiểm
tra trùng lặp, thành viên và version trước khi ghi trong một transaction, gán vị trí
liên tiếp từ 0, chỉ tăng version và ghi audit cho mục đổi vị trí. Trả array đã sắp xếp;
không đổi ảnh, nội dung/bản dịch, ghi chú hay patch. Lỗi version/thành viên trả 409.

Public GET `/items`, `/arcana`, `/spells`, `/enchantments` và `/{id}` chỉ trả snapshot PUBLISHED
được phân giải theo region/patch hiện hành. Danh sách nhận `region=VN`, `locale=vi-VN`, `page=0`,
`size=20` (1–100); chi tiết chỉ nhận region và locale. Tham số ngoài danh mục bị từ chối.
Locale chọn bản dịch riêng và không thay revision; ưu tiên locale yêu cầu, en-US, vi-VN, rồi
locale đầu tiên theo thứ tự chữ cái. Nháp không bị công khai.

Trang bị/Phụ trợ nền chưa rõ patch và các correction/translation kế thừa có ordinal dự phòng 0
trong danh mục hiện hành, gồm cả tham chiếu thuật ngữ `@`. Snapshot có patch đã biết trong
context được ưu tiên hơn; patch tương lai chưa thay thế dữ liệu hiện hành. Việc quan sát dữ liệu
nền không được coi là bằng chứng rằng mục đó đã có từ một mùa trong quá khứ. Sau này có nguồn,
biên tập viên tạo GAME_PATCH ở mốc phù hợp từ baseline và ghi change set với baseline làm nguồn;
hoặc ghi nhận loại bỏ có nguồn tại patch thật. Không sửa patch của snapshot nền đã xuất bản.

Các View thêm trường `media`, map theo UUID asset tới `MediaAssetReference` gồm
`assetId,semanticType,state,currentVersion{versionId,mimeType,width,height,url}`. Map chỉ có ảnh
ACTIVE và đã có phiên bản, thuộc các mục thực sự trả về trong trang; metadata ảnh được đọc theo
lô bằng `MediaAssets.findAll` sau khi phân trang. Phụ trợ gồm cả ảnh của trạng thái và ảnh tham
khảo. UUID thiếu, bị khóa hoặc chưa upload xong không xuất hiện trong map; nội dung vẫn giữ
UUID tham chiếu để client có thể hiển thị chỗ giữ chỗ. Chi tiết áp dụng cùng quy tắc, View quản
trị/mutation giữ map rỗng. Không có public API đọc metadata ảnh tùy ý theo UUID.

Public GET `/item-categories?locale=vi-VN` và `/enchantment-branches?locale=vi-VN` trả array:
`{code,displayOrder,color,translations:[{locale,name,description,suitability}],icon?,background?}`.
Chỉ nhận tham số locale, sắp theo displayOrder rồi code. Danh sách translations chứa tối đa một
bản dịch được chọn theo cùng thứ tự dự phòng với content; trường locale cho biết ngôn ngữ thực
tế. Icon/background dùng `MediaAssetReference` và chỉ trả khi dùng được; tên và metadata ảnh
được đọc theo lô. Đây là metadata danh mục dùng chung với admin, không chứa nháp gameplay hay
ghi chú nội bộ và không cấp quyền sửa cho người dùng wiki.

### Phụ trợ cũ và patch loại bỏ

POST publish của phụ trợ cũ chấp nhận patch null khi legacy=true, availability=REMOVED và
cause khác GAME_PATCH; nội dung khác vẫn bắt buộc. Các hồ sơ này vẫn chỉ thuộc lưu trữ,
không vào GET /spells, /spells/{id} hoặc tham chiếu hiện hành. Dữ liệu nền AVAILABLE chưa rõ
patch tuân theo quy tắc quan sát ở trên. GET /spells/archived?region&locale&page&size trả
PageSlice các hồ sơ lưu trữ đã xuất bản (legacy/REMOVED, patch null) theo ruleset thị trường.
Phụ trợ đã có một revision đã xuất bản gắn bản thì không còn trong danh sách này: lịch sử theo bản của nó cho biết nó có
mặt lúc nào, và khi đã bị loại thì nó nằm trong `/spells/removed`.
Revision của Phụ trợ có `archived:boolean` trong chi tiết và danh sách lịch sử, giúp client
phân biệt hồ sơ cũ với baseline hiện hành chưa rõ patch mà không tải thêm content từng bản.
Hồ sơ archived không được dùng làm nguồn gameplay mới; bổ sung nguồn loại bỏ qua API removals.

### Mục đã bị loại bằng thay đổi đã ghi — ADR-065

GET `/{items|enchantments|arcana|spells}/removed?region&locale&page&size` (public, chỉ nhận bốn tham số này) trả
PageSlice `{entry, removedInPatchVariantId, removedInPatchCode}`, sắp theo `code`. Đọc ở bản hiện hành của thị
trường: một mục có mặt khi thay đổi `ADDED`/`REMOVED` cuối cùng của nó tới bản đó là `REMOVED`; `entry` có cùng dạng
với chi tiết công khai, là bản đã xuất bản mà người đọc thấy ở bản đã loại mục. Mục được thêm lại sau đó không có mặt.
Danh sách và chi tiết hiện hành vẫn không trả mục đã bị loại; `/spells/archived` giữ nguyên. Wiki dùng danh sách này
cho trang riêng của mục, ảnh ở trang bản cập nhật và tìm kiếm; community-service dùng nó cho ván không gắn bản.

### Trang bị bị bỏ trước bản đầu tiên — ADR-083

POST `/admin/items/{id}/changes` nhận `patchVariantId` trống khi `kinds` đúng là `["REMOVED"]` và không có
`fromRevisionId`. `toRevisionId` là dữ liệu nền (`DATA_BASELINE`) đã xuất bản, và trang bị chưa có revision đã xuất bản nào
gắn bản; sai thì 422 `ITEM_INVALID_CONTENT`. Câu tóm tắt và nguồn vẫn bắt buộc. Ghi lần thứ hai trả 409 `ITEM_CONFLICT`.

GET `/items/archived?region&locale&page&size` (public, chỉ nhận bốn tham số này) trả PageSlice `{entry, removalSummary}`,
sắp theo `code`: các trang bị có thay đổi `ADDED`/`REMOVED` cuối cùng tới bản hiện hành là lần bỏ không có bản. `entry` có
cùng dạng với chi tiết công khai; `removalSummary` là câu tóm tắt của thay đổi theo thứ tự dự phòng ngôn ngữ chung, có thể
null. Các mục này không có trong `/items`, `/items/{id}`, `/items/removed` hay nhật ký thay đổi theo bản.

### Hình cũ của trang bị — ADR-085

GET `/items/old-icons` (public, không nhận tham số nào) trả `{items: [{itemId, images}]}`: mỗi trang bị đã xuất bản có ít
nhất một hình cũ còn dùng được, `images` là các `MediaAssetReference` theo thứ tự thêm. Không phân trang.

GET `/admin/items/{id}/old-icons` (catalog:read) trả `{assetIds}` theo thứ tự thêm. PUT và DELETE
`/admin/items/{id}/old-icons/{assetId}` (item:publish) thêm và bỏ một hình, có hiệu lực ngay, trả `{assetIds}` sau khi đổi;
gọi lại lần nữa không đổi gì. Ảnh không phải `ITEM_ICON` đã tải lên trả 422 `ITEM_INVALID_CONTENT`, trang bị không có trả
404 `ITEM_NOT_FOUND`.

GET /admin/spells/{id}/removals?rulesetId trả các sự kiện loại bỏ đã xác nhận.
POST cùng đường dẫn (spell:publish) nhận revisionId,patchVariantId,sourceUrl,notes?.
Revision phải đã xuất bản và là phụ trợ cũ REMOVED; patch phải đã xuất bản cùng ruleset.
Trả 201 với id,revisionId,rulesetId,patchVariantId,sourceUrl,notes,recordedAt; trùng cùng
phụ trợ/patch trả SPELL_CONFLICT 409, nguồn/context sai trả SPELL_INVALID_CONTENT 422.
GET /admin/spell-removals?patchVariantId trả sự kiện của patch (catalog:read).
Public /patches/{id}/changes thêm domain=SPELL, chỉ gồm sự kiện xác nhận có nguồn;
không tự sinh sự kiện từ import hoặc xuất bản hồ sơ lưu trữ.

PUT nháp phụ trợ nhận thêm clearPatchContext=true để xóa mốc đã chọn nhầm, chỉ khi
DATA_BASELINE độc lập, legacy=true và REMOVED. Không được đồng thời gửi patch mới.
GAME_PATCH không được dùng hồ sơ không rõ patch làm baseline gameplay; hiệu chỉnh nội
dung/bản dịch vẫn được fork và giữ patch null.

### Timeline kho trang bị và đánh giá tổng thể

Cả GET /admin/items, /admin/arcana, /admin/spells, /admin/enchantments hỗ trợ seasonId/patchVariantId
như phần phù hiệu ở trên. Scope gồm cả hồ sơ được ghi nhận loại bỏ ở patch, kể cả snapshot ở patch trước.
GET /admin/catalog-changes?rulesetId&domain=ITEM|ARCANA|SPELL|ENCHANTMENT&locale cần catalog:read,
trả array {id,domain,ownerId,code,name,iconAssetId,rulesetId,patchVariantId,fromRevisionId,toRevisionId,
kinds,summary,actualLocale,sourceUrl,confirmed,recordedAt}. Mỗi owner/patch tối đa một dòng.
DATA_BASELINE không được tự coi ADDED; GAME_PATCH chưa xác nhận dùng UPDATED/confirmed=false.

POST /admin/{items|arcana|spells|enchantments}/{id}/changes cần :publish tương ứng và patch:write.
Body {patchVariantId,toRevisionId,fromRevisionId?,kinds,translations:[{locale,text}],sourceUrl}.
Patch/snapshot phải đã xuất bản, cùng owner/ruleset. Target là DATA_BASELINE hoặc GAME_PATCH.
Ngoại trừ REMOVED, target nằm đúng patch. From là snapshot đã xuất bản ở patch trước trong ruleset.
UPDATED/BUFF/NERF/BALANCE/REWORK/FIX cần GAME_PATCH và from; ADDED và DATA_BASELINE là nhãn độc lập.
REMOVED chỉ một kind, cho phép target ở patch trước để bổ sung lịch sử khi đã có nguồn.
Tóm tắt theo locale và nguồn HTTP bắt buộc. Trả 201 {id}; trùng owner/patch 409, sai nội dung 422.
Không có API xóa lịch sử đã ghi. Change set tướng sửa tại chỗ được bằng PUT admin/hero-changes/{changeSetId} khi công
tắc sửa còn mở.

PUT /admin/hero-changes/{changeSetId}/assessment cần patch:write, nhận {kind,expectedVersion}.
Kind dùng HeroChanges (ADJUSTMENT hiển thị Cân bằng) và thêm `RELEASE` (Ra mắt) chỉ cho change set có
`introducesHero=true`; change set khác nhận `RELEASE` trả 422. Dòng thay đổi không nhận `RELEASE`. Tạo đầu
version=0, lưu tăng version, xung đột 409. Change set không tồn tại trả 404 `HERO_PATCH_CHANGE_NOT_FOUND`.
API hero changes thêm overallKind,assessmentVersion; gameplayChanges của /admin/heroes thêm overallKind nullable,
giữ nguyên changeKinds là nhãn chi tiết. Sửa đánh giá không thay sự kiện kỹ năng/chỉ số.

PUT /admin/patch-variants/{variantId}/hero-changes/order cần patch:write, nhận {changeSetIds} (tối đa 500) và trả 204.
Danh sách phải nêu mỗi change set của variant đúng một lần: thiếu, thừa hoặc có change set của variant khác trả 409
`HERO_PATCH_CHANGE_CONFLICT`; trùng id trả 422; variant không tồn tại trả 404. Thứ tự này áp cho
GET admin/patch-variants/{id}/hero-changes và trang patch công khai; change set ghi sau lần sắp xếp đứng đầu cho tới
lần sắp xếp kế tiếp. Lưu khi có vị trí đổi thì ghi audit `HERO_PATCH_CHANGES_REORDERED` (aggregate PATCH, id variant).

PUT /admin/hero-changes/{changeSetId} cần patch:write, nhận `{summaryTranslations, changes}` cùng dạng và
cùng giới hạn với lúc ghi (mục 39), trả 204. Lần sửa ghi đè change set tại chỗ, không tạo phiên bản mới
([ADR-016](adr/ADR-016-patch-note-changes.md), bổ sung 2026-11-27): thay toàn bộ dòng thay đổi, thay tóm tắt của các
locale được gửi (locale khác giữ nguyên). Tướng, patch, `sourceKind`, revision nguồn/đích,
`introducesHero`, đánh giá tổng thể và vị trí trong patch không đổi. Nội dung được kiểm tra như lúc ghi theo nguồn của
change set, sai trả 422 `HERO_INVALID_CONTENT`; change set không tồn tại trả 404 `HERO_PATCH_CHANGE_NOT_FOUND`. Mô tả
"trước khi đổi" (mục 39b) đi theo dòng MECHANIC mới đầu tiên có cùng `mechanicKey`. Ghi audit `HERO_PATCH_CHANGE_EDITED`
(aggregate HERO). Khi wiki-service chạy với `HERO_CHANGE_EDITS=false` (`wiki.hero.change-edits`), mọi lần sửa trả 409
`HERO_PATCH_CHANGE_LOCKED`.

### Xem toàn bộ dữ liệu tại mốc và rà soát patch

- `GET /admin/patch-variants/{id}/notes/{locale}` cần `catalog:read`, trả `{body, version}` của đúng patch và ngôn ngữ (chưa ghi: chuỗi rỗng, phiên bản 0).
  `PUT` cùng đường dẫn cần `patch:write`, nhận `{body, expectedVersion}`; tối đa 20.000 ký tự, để trống để bỏ ghi chú, xung đột trả 409.
  Ghi chú bổ sung không tạo sự kiện gameplay cho tướng hoặc kho trang bị.
- `GET /admin/patch-variants/{id}/sources` cần `catalog:read`, trả danh sách `{url, label, locale, region}` theo thứ tự.
  `PUT` cùng đường dẫn cần `patch:write`, nhận `{sources: [{url, label, locale, region}]}` và thay cả danh sách: tối đa
  20 link (10 trước 28/11/2026), `url` HTTP(S) tối đa 2.048 ký tự và không trùng, `label` không rỗng tối đa 80 ký tự
  (cắt khoảng trắng hai đầu), `locale` bỏ trống hoặc là thẻ BCP 47 chuẩn, `region` bỏ trống hoặc là mã thị trường có
  thật (`VN`, `TH`, `TW`, `ID`, ...; ADR-038). Sai trả 422 `PATCH_INVALID`, variant không tồn tại trả 404. Lưu khi danh
  sách đổi thì ghi audit `PATCH_SOURCES_UPDATED` (aggregate PATCH, id variant). Link chung là nguồn của mọi change set
  `PATCH_NOTES` không có `sourceUrl` riêng và hiện trên trang patch công khai. Từ 28/11/2026 Admin chỉ ghi link chung,
  không gửi `sourceUrl` riêng cho change set mới (ADR-016).

- `GET /admin/patch-variants/{id}/hero-stat-samples` cần quyền `catalog:read`. Mỗi tướng có tối đa một mẫu,
  lấy revision mới nhất còn hiệu lực gắn trực tiếp với variant và bộ luật. Mẫu có trạng thái nháp, vai trò,
  chỉ số cơ bản đã nhập (`value`, `unit`, `percent`) và các giá trị đọc thủ công từ ảnh kèm patch và cấp tướng nếu biết.
  Mặc định kế thừa không được tính như một lần quan sát.

- Mặc định chung của chỉ số tướng, không theo patch (V086, ADR-036; thay `/admin/patch-variants/{id}/stat-defaults`
  đã bỏ). `GET /admin/hero-stat-rules` cần `catalog:read`, `GET /hero-stat-rules` công khai; cả hai trả mỗi chỉ số một
  dòng `{statKey, unit, baseValue, percentValue, growthPerLevel, capValue, sourceUrl, version}`, xếp theo mã.
- `PUT /admin/hero-stat-rules/{key}` cần `hero:write`. Body `{unit, baseValue?, percentValue?, growthPerLevel?, capValue?,
  sourceUrl?, expectedVersion}`, `expectedVersion` là 0 khi thêm. Cần ít nhất giá trị cấp 1, mức tăng hoặc giới hạn; số
  không âm; giới hạn lớn hơn 0 và không nhỏ hơn giá trị cấp 1; `percentValue` 0–100 chỉ cho `ARMOR`, `MAGIC_DEFENSE`,
  `ARMOR_PIERCE`, `MAGIC_PIERCE` và cần giá trị cấp 1; nguồn là HTTP(S). Sai trả 422 `HERO_INVALID_CONTENT`, lệch phiên
  bản trả 409 `HERO_STAT_RULE_CONFLICT`. Thành công trả 200 với dòng mới và ghi audit `HERO_STAT_RULE_SET`.
- `DELETE /admin/hero-stat-rules/{key}?expectedVersion=` cần `hero:write`: bỏ giá trị chung, tướng giữ giá trị riêng. Trả
  204, 404 `HERO_STAT_RULE_NOT_FOUND` hoặc 409; ghi audit `HERO_STAT_RULE_REMOVED`.
- `GET /hero-stats?region=VN` công khai (06/12/2026): chỉ số cấp 1 của mọi tướng người đọc đang thấy ở thị trường, lấy từ
  cùng revision đã xuất bản mà danh sách tướng dùng, để Wiki đặt chỉ số của một tướng giữa các tướng khác. Trả
  `{region, heroes: [{id, code, stats: [{statKey, baseValue, percentValue, growthPerLevel, unit}]}]}`, mỗi tướng hay
  dạng một dòng, không phân trang. Tướng có dạng không có dòng riêng, các dạng của nó có. Chỉ nhận `region`; tham số lạ
  trả 400 `INVALID_QUERY_PARAMETER`.
- `GET /hero-kits?region=VN` công khai (11/12/2026, ADR-054): chất tướng đọc từ chiêu cho cảnh báo build. Trả
  `{region, heroes: [{id, code, roles, attackScaling, magicScaling, physicalDamage, magicDamage, trueDamage}]}`, mỗi mảng
  sau `roles` là các `skillKey`: chiêu tăng theo Công vật lý / Công phép (đọc mô tả), chiêu gây sát thương vật lý / phép /
  chuẩn (nhãn của game trong `SOURCE_SNAPSHOT`, chiêu không có nhãn sát thương thì đọc mô tả). Mỗi tướng hay dạng một
  dòng, tướng có dạng có thêm một dòng gộp các dạng. Không phân trang. Chỉ nhận `region`; tham số lạ trả 400
  `INVALID_QUERY_PARAMETER`.
- `GET /hero-search-index?region=VN&locale=vi-VN` công khai (12/12/2026): chỉ mục gọn cho ô tìm kiếm chung của Wiki,
  một lần tải thay cho cả danh mục `/skins` (19 trang). Trả `{heroes: [{id, code, name, skins: [Skin], skills: [Skill]}],
  groups: [{code, kind, name}]}`, tướng xếp theo mã. `Skin = {key, name, rarity?, group?, portrait?: {url, focalPoint?}}`:
  các trang phục của thư viện Trang phục ở thị trường hôm nay (cùng cách chọn revision, bỏ trang phục mặc định, thứ tự
  như thư viện); `rarity` là mã nhãn, `group` là nhóm của nhãn, `portrait` là ảnh chân dung (không có thì ảnh đầu rồi
  ảnh lớn). Không có ảnh lớn: chỉ thẻ kết quả đầu cần nó, Wiki đọc lúc đó từ `/skins?hero=`. `Skill = {key, slot?, name, icon?}`: các chiêu của revision mà trang tướng
  đang hiện, theo thứ tự bộ chiêu; `slot` là 0 cho nội tại, 1–3 cho chiêu theo vị trí nguồn nhập ghi rồi theo khóa, không
  rõ thì bỏ; `icon` là ảnh của chiêu, không có thì lấy từ thư viện ảnh chiêu của tướng theo đúng quy tắc trang tướng.
  `groups` như `/skins`. Không có mô tả, giá, nguồn ảnh hay các bản ảnh cỡ nhỏ (Wiki suy ra từ địa chỉ, ADR-055). Tướng
  không có trang phục và không có chiêu không có dòng. Tên chọn theo `locale`, thiếu thì lấy ngôn ngữ gần nhất; tướng
  không có tên dùng mã. Có ETag; cache theo patch đang có hiệu lực như danh mục tướng. Chỉ nhận `region`, `locale`; tham
  số lạ hay `locale` không chuẩn BCP 47 trả 400.

- `GET /admin/{heroes|items|enchantments|arcana|spells}` thêm `includeUnchanged=true` khi lọc `seasonId` / `patchVariantId`: kế thừa dữ liệu đã xuất bản đến mốc đích. Mặc định giữ chế độ chỉ thay đổi.
- Với Trang bị và Phụ trợ, danh sách quản trị “Tất cả” có thể gửi thêm `includeUnscoped=true` cùng ruleset và mốc đang xem. Khi chưa có bản có ngày áp dụng phù hợp, danh sách trả bản đã xuất bản chưa rõ patch và giữ nguyên patch rỗng. Hồ sơ này không tạo thay đổi gameplay tại mốc đang xem.
- `PUT /admin/patch-variants/{id}/data-review`: quyền `patch:write`, body `{ state: "COMPLETE" | "IN_PROGRESS", expectedVersion: number }`. Mốc phải đã xuất bản; phiên bản ban đầu 0, trả 409 nếu bị thay đổi đồng thời.
- `PUT /admin/patch-variants/{id}/test-server` (10/12/2026, ADR-052): quyền `patch:publish`, body `{ openedOn: "yyyy-mm-dd" | null }`.
  Đặt, đổi hoặc bỏ ngày máy chủ thử nghiệm mở variant; trả 204, variant không có trả 404. Ghi nhật ký
  `PATCH_VARIANT_TEST_SERVER_SET` hoặc `PATCH_VARIANT_TEST_SERVER_CLEARED`; gửi lại cùng ngày không ghi gì.
  Bỏ ngày của bản chưa ra mắt khi đã có bản ghi sau nó ra mắt trả 422 `PATCH_TEST_DAY_IN_USE` (ADR-091): bỏ ngày thì số
  thử nghiệm sẽ thành số của bản đó. Đổi sang ngày khác vẫn được.
  `GET /admin/publication-overview` trả `testOpenedOn` trong mỗi variant; `rulesetOrdinal` ở đây là chỗ đứng khi đọc, nên
  bản thử nghiệm chưa ra mắt có số lớn nhất.
- Publication overview bổ sung `dataReviewState`, `dataReviewVersion`, `dataReviewedAt` trên variant. Trạng thái này tách khỏi trạng thái xuất bản và trạng thái đang áp dụng của thị trường.


## Thuật ngữ và tham chiếu dùng chung (2026-10-20)

Các đường dẫn dưới đây nằm dưới `/api/wiki/v1`:

| Endpoint | Quyền | Kết quả |
|---|---|---|
| `GET /reference-settings` | Công khai | `{version, settings}` gồm thiết lập và thuật ngữ chung; không có đường dẫn admin |
| `GET /reference-catalog?region=VN&locale=vi-VN` | Công khai | Cấu hình kết hợp tướng/trang bị đã xuất bản, có hiệu lực theo thị trường |
| `GET /admin/reference-settings` | `catalog:read` | Toàn bộ cấu hình tùy chỉnh phục vụ biên tập |
| `PUT /admin/reference-settings` | `catalog:read`, `hero:write` | Body `{expectedVersion, settings}`, trả cấu hình đã lưu và version mới |

`icon` của một mục là địa chỉ ảnh hoặc `glyph:<tên>` để chọn một hình đơn sắc có sẵn. Khi đọc nội dung game, chỉ tên trong game (tướng, kỹ năng, trang bị, phù hiệu, bảng ngọc, phụ trợ, thuật ngữ) mới tự được nhận diện; đội, tuyển thủ, quốc gia chỉ thành tham chiếu khi người viết chủ động chèn bằng `@`. Mã chỉ gồm chữ số không bao giờ tự nhận diện, để `100%` không thành đội `100`.

`settings`: `{schemaVersion:1, autoRecognize, fallbackLocale, entities}`. Mỗi entity có `id` là khóa
tham chiếu, `kind` (`term`, `hero`, `item`, `enchantment`, `arcana`, `spell`), `translations:[{locale,name,aliases,description}]`, tùy chọn
`icon`, `autoMatch`, `display:{color,underline,showIcon}`, `destinations:{admin,wiki}`, `inGlossary`. Đích đến phải
là đường dẫn nội bộ. `inGlossary:false` đánh dấu thuật ngữ mà trang Thuật ngữ của Wiki không liệt kê (từ chỉ dùng khi dịch
bài Stream, ADR-037): Wiki không tạo trang, không tìm và không liên kết tới nó, còn việc dịch bài vẫn đọc nó; thiếu trường này
nghĩa là thuật ngữ được liệt kê. Tối đa 2.000 mục, 30 bản dịch/mục, 20 tên gọi khác/bản dịch, 4.000 ký tự mô tả.
Không đưa audit, token hoặc revision nháp vào API công khai. Tùy chỉnh tướng/trang bị chỉ xuất hiện
trong catalog công khai nếu đối tượng gốc được công khai tại context tương ứng.

Riêng `hero`, tùy chỉnh bản dịch chỉ bổ sung `aliases` theo locale: tên và mô tả luôn lấy từ snapshot tướng mà
backend chọn cho catalog admin/public. Các tên/mô tả đi kèm cấu hình lưu chỉ là ảnh chụp phục vụ tương thích schema,
không ghi đè nội dung tướng hoặc tạo bản dịch locale chưa có. Tên khác được gộp, cắt khoảng trắng và loại trùng
không phân biệt hoa thường; các tùy chỉnh icon/hiển thị/nhận diện khác giữ quy tắc hiện có. Các kind còn lại không đổi.

Version cũ: `409 REFERENCE_VERSION_CONFLICT`; nội dung không hợp lệ:
`422 REFERENCE_INVALID_SETTINGS`. GET kiểm tra whitelist query. Admin trả `Cache-Control: no-store`;
public yêu cầu revalidate. Không tự ghi dữ liệu khi GET hoặc khi mở tab thử hiển thị.


### Clip minh họa thuật ngữ — V123 (ADR-070)

| Endpoint | Quyền | Kết quả |
|---|---|---|
| `GET /term-clips` | Công khai | `{items}`: clip của các thuật ngữ trang Thuật ngữ liệt kê, theo thứ tự của cấu hình; thuật ngữ không có clip, hoặc clip mất tệp, thì không có mục. Có `ETag` |
| `PUT /admin/reference-terms/{key}/clip` | `hero:write` | Gắn hoặc thay clip, có hiệu lực ngay; trả mục vừa lưu |
| `DELETE /admin/reference-terms/{key}/clip?expectedVersion=N` | `hero:write` | `204`; hai tệp vẫn còn trong Media, không còn nơi dùng |

Một mục: `{referenceKey, video, still, speed, captions, version}`. `video` và `still` là tham chiếu ảnh như mọi API công khai
(`assetId, semanticType, state, currentVersion{versionId,mimeType,width,height,url}`), không kèm nguồn. `speed` là tốc độ so
với game: 1 là đúng tốc độ, 4 là tua nhanh 4 lần, 0,6 là phát chậm. `captions`: `[{locale, sides:[{title, detail?, value, unit?}]}]`;
một `side` là clip một hình, hai `side` là clip so sánh, hình bên trái trước.

Body của `PUT`: `{expectedVersion?, videoAssetId, stillAssetId, speed, captions}`; bỏ `expectedVersion` khi thuật ngữ chưa có
clip. `title` tối đa 80 ký tự, `detail` 120, `value` 40, `unit` 80; `title` và `value` bắt buộc.

- `404 REFERENCE_TERM_NOT_FOUND`: cấu hình không có thuật ngữ này. `404 REFERENCE_CLIP_NOT_FOUND`: xóa khi không có clip.
- `409 REFERENCE_VERSION_CONFLICT`: clip đã đổi từ lúc đọc.
- `422 REFERENCE_CLIP_INVALID`: tệp không dùng được hoặc sai loại (`videoAssetId` phải là MP4, `stillAssetId` phải là ảnh, cả
  hai loại `TERM_CLIP`), một locale có hai chú thích, hoặc các locale không cùng số `sides`.


### Bổ sung nhóm tham chiếu — V030

Catalog công khai còn ghép Phù hiệu, Bảng ngọc và Phụ trợ từ read model đã xuất bản của từng module.
Mỗi module triển khai `PublicReferenceProvider`, không chia sẻ entity/repository. V030 mở rộng ràng
buộc kind của entry; không sửa V029 đã áp dụng. Mặc định các mục kho trang bị chỉ chèn bằng `@`,
không tự nhận diện tên dễ lẫn với lời mô tả. Có thể bật nhận diện riêng trong thiết lập tham chiếu.
Bộ chọn admin hỗ trợ lệnh nhóm tiếng Việt trước: `@Trang bị`, `@Phù hiệu`, `@Bảng ngọc`/`@Ngọc`,
`@Phụ trợ`, `@Tướng`, `@Thuật ngữ`; thêm tên sau nhóm để lọc, hỗ trợ tìm không dấu.

### Danh mục biên tập gọn và Redis — ADR-012

`GET /admin/reference-catalog?rulesetId=<UUID>` cần `catalog:read`, trả
`{rulesetId, items}`. `items` có cùng dạng entity tham chiếu ở trên, gồm toàn bộ bản dịch của snapshot
được chọn và đường dẫn biên tập. `rulesetId` là tùy chọn; mặc định chọn ruleset đang hoạt động có mã
`aov-standard`, nếu không có thì ruleset hoạt động đầu tiên. Query lạ bị từ chối. Không có ruleset
hoạt động thì trả danh mục rỗng. Không trả chiêu/chỉ số/công thức đầy đủ chỉ để dựng bộ chọn `@`.

Admin dùng revision chưa bị discard trong ruleset; kho trang bị ưu tiên thứ tự patch rồi revision.
Public giữ quy tắc chỉ lấy bản xuất bản tại gameplay context hiện hành và loại mục đã bị gỡ.
Locale public phải là BCP 47 chuẩn hóa, tối đa 64 ký tự; sai trả `422 REFERENCE_INVALID_LOCALE`
trước khi tra cache. Thời điểm và patch context được dùng chung cho các provider trong một snapshot đọc.
Các tên/mô tả/asset ID được đọc theo projection, Media đọc theo lô. Giao diện admin gọi một API này
thay vì gọi preview từng tướng, còn metadata icon chỉ tải khi kết quả sắp đi vào vùng nhìn thấy.

HTTP cache: admin `no-store`, public có ETag và `max-age=60` (mục 51). Redis chỉ cache read model
phía server: admin 30 giây, public catalog/thuật ngữ 2 phút mặc định; khóa tách admin/public, ruleset,
region/locale và patch hiện hành. Quyền được kiểm tra trước lookup. Epoch DB đổi trong cùng transaction
với audit để dữ liệu sửa/xuất bản/nâng phiên bản ảnh có hiệu lực cho request tiếp theo. Redis lỗi thì
đọc DB, có timeout ngắn và backoff; không cache lỗi, token, phiên đăng nhập hoặc bytes ảnh.


### Tóm tắt kỹ năng — V073 (13/11/2026)

Mỗi bản dịch của kỹ năng có trường tùy chọn `summary`: văn bản thường một đoạn, tối đa 300 ký tự, không xuống dòng.

- `PUT /admin/heroes/{heroId}/drafts/{draftId}/skills`: `translations[].summary` nhận chuỗi hoặc bỏ trống. Khoảng
  trắng đầu cuối được bỏ; chuỗi rỗng, chỉ có khoảng trắng hoặc `null` nghĩa là chưa có tóm tắt và xóa tóm tắt đang có
  của bản dịch đó. Dài quá 300 ký tự hoặc có ký tự xuống dòng trả 422 `HERO_INVALID_CONTENT`. Không bắt buộc khi xuất
  bản.
- Admin detail, preview và so sánh phiên bản trả `summary` trong từng bản dịch (`null` khi chưa có); khác biệt có path
  `/skills/<skillKey>/translations/<locale>/summary`.
- Public Hero detail và `skill-set-revisions` trả `summary` cùng `name`, `description` của bản dịch được chọn theo
  fallback locale (`null` khi bản dịch đó chưa có tóm tắt); không fallback riêng cho từng trường.
- Import: `values.skills[].translations[].summary` được nhận như các trường khác của bản dịch. Khi kỹ năng nhập vào
  không mang tóm tắt, tóm tắt đang có của cùng `skillKey` và locale được giữ; nếu mô tả của bản dịch đó đổi, `warnings`
  có thêm `{code: "STALE_SKILL_SUMMARY", skillKey, locale}` để người biên tập xem lại tóm tắt.
- `GET /admin/heroes/publish-readiness` và các API tham chiếu kỹ năng không trả `summary`.


### Thư viện icon kỹ năng theo tướng — V033 (2026-10-20)

- `GET /admin/heroes/{heroId}/skill-images`: cần `catalog:read`, không có query parameter; trả
  `{items:[{id,heroId,skillKey,sourceSlot,variantNo,assetId,sourceFilename,label,version,createdAt,updatedAt}]}`,
  sắp xếp slot rồi biến thể. Không tải gameplay, URL hoặc metadata Media trong endpoint này.
- `PUT /admin/heroes/{heroId}/skill-images/{sourceSlot}/{variantNo}`: cần `hero:write` và quyền nền
  `catalog:read`; body `{expectedVersion,assetId,skillKey?,sourceFilename,label?}`. Dùng expectedVersion=-1
  để tạo; cập nhật dùng version hiện tại. Gửi lại cùng payload trả cùng hàng/version; payload khác với
  version cũ trả 409 `HERO_SKILL_IMAGE_CONFLICT`. Slot/biến thể là vị trí nguồn ổn định, không phải
  khẳng định chiêu/dạng gameplay. sourceFilename chỉ là tên file, không chứa đường dẫn.

Asset phải ACTIVE, có phiên bản dùng được và semantic `HERO_SKILL_ICON`. skillKey nullable cho ảnh
chưa thu thập thông tin; nếu gửi phải là identity kỹ năng đã tồn tại của chính tướng đó. Mỗi thay đổi
ghi audit. API không tạo/sửa snapshot tướng hoặc mô tả chiêu. MediaUsageProvider giữ tham chiếu
ảnh thư viện kể cả khi chưa liên kết skillKey. Upload vẫn theo Media presigned flow thông thường.

### Tìm và giải quyết tham chiếu kỹ năng (2026-10-20)

- `GET /admin/reference-skills`: cần `catalog:read`; query whitelist
  `rulesetId,locale,q,heroId,ids,page,size`. Bỏ rulesetId thì chọn `aov-standard` đang hoạt động,
  rồi ruleset hoạt động đầu tiên; gửi UUID không tồn tại/không hoạt động trả lỗi `PATCH_INVALID`,
  không tự đổi ngữ cảnh. Admin trả tất cả bản dịch của revision chưa discard gần nhất.
- `GET /reference-skills`: công khai; query whitelist `region,locale,q,heroId,ids,page,size`.
  Mặc định VN/vi-VN. Luôn giải quyết gameplay context hiện tại trước cache, chỉ dùng revision đã
  xuất bản, không vượt patch/ngày xuất bản hiện hành. Locale dùng BCP 47 chuẩn như danh mục chung.

Cả hai trả `PageSlice`: `{items,page,size,totalElements}`. Tìm bằng `q` tối đa 120 ký tự, page>=0,
size mặc định 20, tối đa 100. `heroId` tùy chọn để giới hạn tướng. Tìm không dấu theo mã/tên tướng,
tên kỹ năng, tên dạng của biến thể (`formKey`, ví dụ `Viên đao`, `Phi hành`) và nhãn ảnh theo trạng thái
của kỹ năng (ví dụ `Hải quái`); mỗi từ còn lại phải khớp một trong các trường đó. Nhận lệnh nhóm
`Kỹ năng`/`Chiêu`/`Chiêu thức`/`Skill`, slot và biến thể nguồn theo thứ tự bất kỳ so với tên tướng.
`chiêu 1 airi` và `airi chiêu 1` tương đương; `edras chiêu 2 1` là slot 2 biến thể 1. Slot còn viết
được dạng ngắn `c1`/`s1` (kèm biến thể: `c2 2`), `chiêu1`; `chiêu cuối`/`ult` là slot 3; `nội tại`,
`passive`, `nt` là slot 0. `yena viên đao c1`, `billow hải quái` và `superman phi hành chiêu 2` đều
tìm được kỹ năng tương ứng. Không suy ra biến thể từ mảng hoặc tên dịch; token đã lưu vẫn là
`<heroUUID>.<skillKey>` nên đổi tên dạng hay nhãn trạng thái không làm hỏng tham chiếu cũ.

`ids` là danh sách tối đa 50 `<heroUUID>.<skillKey>` ngăn bằng dấu phẩy; loại trùng, không dùng cùng
q khác rỗng, size mặc định 50. Token cũ được giải quyết bằng revision hợp lệ gần nhất còn chứa
skillKey, vẫn trong ruleset/context cho phép; ID thiếu không làm rò dữ liệu chưa công khai.
Query lạ hoặc giới hạn sai trả `400 INVALID_QUERY_PARAMETER`.

Mỗi item gồm `id,kind="skill",heroId,skillKey,revisionId,sourceSlot?,variantNo?,formKey?,translations,
autoMatch=false,destinations,owner`. `owner` có `id,kind="hero",translations` và icon head từ cùng
revision. Admin có `iconAssetId?`, `iconSource?=REVISION|LIBRARY`; ảnh gán trong revision ưu tiên,
fallback thư viện chỉ khi match duy nhất theo skillKey hoặc khóa `skill-<slot>-<variant>` và hàng
thư viện chưa gán skillKey. Match mơ hồ không đoán. Public chỉ trả URL `icon?` từ asset revision
đang dùng được, không fallback thư viện. Mô tả rút gọn tối đa 4000 ký tự. Link dùng `tab=skills`
và `skill=<skillKey>` để mở đúng kỹ năng; admin kèm revision/ruleset.

Không đưa mọi kỹ năng vào `/reference-catalog`. API mới dùng read model cache riêng tiền tố `skills:v1`
trong namespace admin/public hiện có, chứa bộ lọc/phân trang/IDs và context; invalidation theo epoch
ADR-012. Quyền kiểm tra trước cache, cache ngoài transaction đọc; public ETag/revalidate, admin no-store.
Metadata kỹ năng chỉ dùng khi đọc/hiển thị; không lưu thành entry tùy chỉnh trong cấu hình tham chiếu.

## Cập nhật mùa hiện tại trên trang chủ wiki

`GET /api/wiki/v1/seasons/current/updates?region=VN&locale=vi-VN&limit=4` là API public chỉ đọc,
query chỉ nhận `region`, `locale`, `limit`; `limit` từ 1 đến 10. Locale là BCP 47 chuẩn.
Trả `{region, requestedLocale, asOf, season, currentPatchId, patches}`. `season` gồm
`{id, code, displayName}`; mỗi patch gồm `{id, code, title, summary, actualLocale, effectiveAt,
effectiveOn, sourceUrl, isCurrent}`. Chọn bản dịch theo locale yêu cầu, rồi `en-US`, `vi-VN`, rồi thứ tự locale.

Mùa được xác định từ gameplay context đang có hiệu lực của thị trường, ưu tiên mùa gắn trực tiếp
vào release rồi mùa của variant. Chỉ trả release `SCHEDULED` đã có hiệu lực, patch/variant
`PUBLISHED`, cùng thị trường, ruleset và mùa; mới nhất trước. Không dùng ngày trong mã patch
hoặc dữ liệu admin để đoán mùa. Nếu chưa có context hoặc mùa, trả `season: null` và `patches: []`;
thị trường không hỗ trợ vẫn trả lỗi hiện hành. Patch tương lai, bản nháp và release đã hủy không xuất hiện.

Release có ngày công bố `effectiveOn` thì giữ ngày đó, không trả giờ xác nhận thành giờ phát hành:
`effectiveAt` trong kết quả là null. Response dùng chính sách cache public của mục 51 (`max-age=60`, ETag),
nên trình duyệt kiểm tra lại thay đổi mùa sau tối đa 60 giây. API không sửa dữ liệu, không cần migration hay quyền admin.

## Xuất bản riêng ảnh trang phục

`POST /api/wiki/v1/admin/heroes/{heroId}/skin-images/publish` nhận
`{sourceRevisionId, imageSourceRevisionId, expectedImageSourceVersion, region, changeNote?}`.
`sourceRevisionId` phải vẫn là bản đã xuất bản hiện hành tại thị trường `region`;
`imageSourceRevisionId` là bản nháp của cùng tướng, cùng ruleset, có version đúng như request.
API cần đồng thời `catalog:read`, `hero:write` và `hero:publish`, không nhận query bổ sung.

Tác vụ khóa tướng, chép chỉ các trường `artAssetId`, `headAssetId`, `portraitAssetId`, `images`
của từng trang phục có cùng `skinKey`, rồi tạo một revision `PUBLISHED` mới có cause `VISUAL_UPDATE`.
Khóa, thứ tự, tên, mô tả, bậc, cách sở hữu, nguồn và danh sách trang phục của bản đã xuất bản
được giữ nguyên; không thêm trang phục chỉ có trong nháp. Ảnh nháp còn thiếu không xóa ảnh đang dùng,
ảnh ứng viên cũ được giữ theo chính sách Media hiện có. Asset mới phải qua kiểm tra semantic type,
trạng thái và phiên bản dùng được như các thao tác xuất bản thông thường.

Các section khác và `effectiveFromPatchVariantId` giữ nguyên bản nguồn. Bản nháp dùng làm nguồn ảnh
không bị sửa, xuất bản hoặc hủy, nên có thể tiếp tục biên tập nội dung riêng. Tác vụ không tạo thêm
nháp và không thay đổi ràng buộc một nháp mỗi tướng/ruleset. Mọi ghi diễn ra trong một transaction,
có actor và audit `HERO_SKIN_IMAGES_PUBLISHED`; snapshot cũ không bị sửa.

Response là `HeroRevisionView` mới; nếu các ảnh đã giống hệt thì trả bản nguồn hiện hành và không tạo
revision thừa. Nguồn đã xuất bản hoặc version nháp thay đổi trả `409 HERO_REVISION_VERSION_CONFLICT`;
client cần đọc lại trước khi thử. Tác vụ không đổi lịch patch hoặc trạng thái hoàn tất nhập liệu gameplay.


### Nguồn ảnh và liên hệ Media (28/10/2026)

`SourceRequest` bổ sung `ownerName` (nullable, tối đa 200) và `contactUrl` (nullable, HTTP(S),
tối đa 2048). `version-uploads` nhận thêm `source` cùng schema; nguồn được lưu trong session
và gắn đúng version khi complete, kể cả khi bytes trùng. Không ghi thêm nguồn khi retry một
session đã READY. Client cũ vẫn được phép bỏ source.

`MediaAssetReference.currentVersion.sources` trả danh sách `{type,label,url,ownerName,contactUrl,
observedAt}`. Khi có provenance riêng cho version, dùng danh sách này; nếu chưa có thì dùng nguồn
cấp asset. Không lẫn nguồn phiên bản khác; không trả note hoặc đường dẫn import nội bộ.

`GET /admin/media/assets` bổ sung `sources` cùng schema trên cho phiên bản hiện hành của từng ảnh;
ảnh chưa có phiên bản trả mảng rỗng. Truy vấn nguồn theo lô cho cả trang. Admin dùng thông tin này
để đánh dấu ảnh cần bổ sung nguồn / credit; không tự suy ra chủ sở hữu từ URL hoặc tên đội.

- POST `/api/wiki/v1/admin/media/assets/{assetId}/versions/{versionId}/sources`: body là SourceRequest,
  cần `catalog:read` và `media:write`; trả 200 asset detail. Bổ sung cùng toàn bộ nội dung nguồn đã có
  là no-op. Version khác asset trả MEDIA_VERSION_NOT_FOUND; asset không active giữ lỗi hiện hành.
- POST `/api/wiki/v1/media/contact-requests`: công khai, không nhận query; body
  `{assetId?,versionId?,name,email,topic,message}`. Asset/version phải đi cùng nhau và thuộc nhau.
  Trả 201 `{id}`, Cache-Control no-store; không echo email/nội dung. Giới hạn name 200, email 254,
  message 4000; topic SOURCE/RIGHTS/OTHER. Vượt giới hạn gửi trả 429 MEDIA_CONTACT_RATE_LIMITED.
- GET `/api/wiki/v1/admin/media/contact-requests?status=&page=0&size=20`: cần thêm `media:write`, trả PageSlice,
  tối đa 100, chỉ nhận status/page/size. `status` là OPEN hoặc RESOLVED, bỏ trống là cả hai. Bao gồm thông tin riêng
  của người gửi để xử lý yêu cầu.
- POST `/api/wiki/v1/admin/media/contact-requests/{id}/resolve`: cần `media:write`, trả bản ghi RESOLVED;
  gọi lặp giữ resolvedAt cũ. Không tồn tại trả 404 MEDIA_CONTACT_NOT_FOUND; có audit, không gửi email.
- POST `/api/wiki/v1/admin/media/contact-requests/{id}/reopen`: cùng quyền, trả bản ghi OPEN, xoá resolvedAt; dùng
  cho Hoàn tác ở Admin. Yêu cầu đang mở thì giữ nguyên; có audit.


### Danh mục chủ sở hữu ảnh (01/11/2026, ADR-017)

`SourceRequest.ownerName` giữ nguyên schema. Khi ghi nguồn, backend bỏ khoảng trắng đầu/cuối, gộp
khoảng trắng liên tiếp và so khớp không phân biệt hoa/thường với danh mục chủ sở hữu; chưa có thì tạo
mới. Nguồn được lưu và trả về với tên hiển thị của chủ sở hữu, ví dụ gửi `"garena  / liên quân mobile"`
khi đã có "Garena / Liên Quân Mobile" thì nguồn ghi "Garena / Liên Quân Mobile". Nguồn không gửi
`contactUrl` nhận liên hệ của chủ sở hữu (nếu có). `ProvenanceDetails` (chi tiết asset admin) bổ sung
`ownerId` nullable. Các response khác (`sources` trong danh sách, `MediaAssetReference`) không đổi.

`MediaOwnerView`: `{id, name, contactUrl, assetCount, version}`. `assetCount` là số asset có ít nhất
một nguồn gắn chủ sở hữu này.

- GET `/api/wiki/v1/admin/media/owners?q=&page=0&size=20`: cần `catalog:read`, chỉ nhận `q`, `page`,
  `size` (size tối đa 100). `q` (tối đa 200) so khớp chứa trong tên đã chuẩn hóa, không phân biệt
  hoa/thường. Sắp theo `assetCount` giảm dần rồi tên. Trả PageSlice.
- PUT `/api/wiki/v1/admin/media/owners/{id}`: cần `media:write`; body
  `{name, contactUrl?, expectedVersion}` (name bắt buộc, tối đa 200; contactUrl HTTP(S), tối đa 2048,
  null để bỏ). Cập nhật tên trên mọi nguồn của chủ sở hữu và liên hệ trên các nguồn đang mang liên hệ
  cũ của chủ sở hữu, trong một transaction, có audit `MEDIA_OWNER_UPDATED`. Trả `MediaOwnerView`.
  Không tồn tại trả 404 `MEDIA_OWNER_NOT_FOUND`; tên trùng (sau chuẩn hóa) với chủ sở hữu khác trả 409
  `MEDIA_OWNER_NAME_TAKEN` với context `ownerId`; `expectedVersion` cũ trả 409
  `MEDIA_OWNER_VERSION_CONFLICT` với context `currentVersion`.
- POST `/api/wiki/v1/admin/media/owners/{id}/merge`: cần `media:write`; body
  `{targetId, expectedVersion}` (phiên bản của chủ sở hữu bị gộp). Chuyển mọi nguồn sang chủ sở hữu
  đích, lấy tên của đích, rồi xóa chủ sở hữu bị gộp; audit `MEDIA_OWNERS_MERGED`. Trả `MediaOwnerView`
  của đích. Gộp vào chính nó trả 400 `INVALID_REQUEST`; không tồn tại hoặc phiên bản cũ trả lỗi như PUT.

Giao diện admin gợi ý tên chủ sở hữu đã có khi nhập và hỏi lại khi tên mới gần giống tên sẵn có (so
sánh không dấu). Đây chỉ là gợi ý; backend không tự suy ra chủ sở hữu từ URL, tên file hay tên đội.

### API page cộng đồng và kế hoạch giải (ADR-018)

Bổ sung các nhóm /pages, /me, /admin/pages, /admin/page-claims, /admin/community-reports,
/competitions, /admin/competitions dưới /api/community/v1. Endpoint, body và phân quyền tại
[04-QUAN-LY-THI-DAU-VA-PAGE.md](04-QUAN-LY-THI-DAU-VA-PAGE.md), phần API.
Quyền theo page độc lập tournament:write/publish; API công khai không trả bằng chứng claim hay actor.

## Tham chiếu hồ sơ của ảnh (03/11/2026)

`SourceRequest` nhận thêm `ownerPageId`, `relatedPageId` (UUID nullable); upload, tạo asset, import và
bổ sung nguồn giữ nguyên hai trường đến `ProvenanceDetails` và `MediaCredit` công khai. Tên credit,
URL nguồn và URL liên hệ độc lập tham chiếu. `ProvenanceDetails.referenceVersion` là phiên bản riêng
cho việc cập nhật tham chiếu. Dữ liệu cũ không có tham chiếu trả null.

PUT `/api/wiki/v1/admin/media/assets/{assetId}/sources/{sourceId}/references`
- Quyền: `catalog:read` và `media:write`; asset phải còn ACTIVE, nguồn phải thuộc asset.
- Body: `{expectedVersion, ownerPageId, relatedPageId}`; expectedVersion bắt buộc, không âm.
- Trả `MediaAssetDetails`; không thay version ảnh đang hiển thị, tên credit, nhãn nguồn, URL hay ghi chú.
- 404 `MEDIA_SOURCE_NOT_FOUND` nếu không có nguồn thuộc ảnh; 409 `MEDIA_SOURCE_VERSION_CONFLICT` nếu
  tham chiếu đã đổi. Dùng null để gỡ tham chiếu, audit `MEDIA_SOURCE_REFERENCES_UPDATED`.
- Wiki không gọi Community trong transaction và không tự xác minh page; chỉ nhận UUID. UI chọn hồ sơ
  bằng API Community, khách chỉ đọc được bản đã công bố. Tham chiếu không khả dụng vẫn giữ credit và
  URL nguồn. Việc liên kết không cấp quyền đại diện hay khẳng định giấy phép sử dụng ảnh.

Community bổ sung loại page `CIRCUIT` và bộ lọc `circuitPageId` ở danh sách kế hoạch/mùa giải; chi tiết
hợp đồng và tính bất biến của snapshot theo đặc tả 04.

## Video theo đối tượng (ADR-019)

GET `/api/wiki/v1/videos` (công khai)
- Query: `subjectKind` và `subjectId` bắt buộc, `subjectKey` tùy chọn; tham số khác trả 400.
- `subjectKind=HERO` trả cả video trang phục của tướng đó. `SKIN` kèm `subjectKey` thu về một trang phục.
  `subjectKey` với loại khác trả 422 `VIDEO_INVALID`. Từ V083 không còn loại `SKILL` (trả 400); video về kỹ năng
  là video `HERO` với `purpose=SKILL_DEMO`.
- Trả `{items: [...]}`, tối đa 200 dòng `PUBLISHED`, theo `displayOrder` rồi ngày đăng mới nhất. Mỗi dòng
  không có `status`, `origin`, `version`. Cache: chính sách public của mục 51. Lọc theo patch do client thực hiện.
- `subjectKind=PATCH` (28/11/2026, ADR-038) nhận id variant và trả video của patch cùng video `PATCH_CHANGE` có
  `patchVariantId` là variant đó (thường là video của tướng), theo `publishedOn` rồi `publishedAt` cũ trước, dòng không
  có ngày xếp cuối. Client tự chia trước và sau phát hành theo `markets` của patch.
- Mỗi dòng có thêm `publishedAt` (thời điểm đăng) và `locale` (ngôn ngữ của video) khi biết.
- `subjectKind=GAME_MODE` (09/12/2026, V108) nhận id chế độ chơi (trường `id` của GET `/game-modes/{code}`) và trả
  video giới thiệu, hướng dẫn cách chơi của chế độ đó; mục đích hợp lệ: `INTRO`, `GUIDE_BASIC`, `GUIDE_ADVANCED`, `OTHER`.

Các API quản trị đều cần `catalog:read`. Ghi cần `hero:write` (tướng, trang phục), `item:write`,
`enchantment:write`, `arcana:write`, `spell:write`, `patch:write` (video của patch) hoặc `gamemode:write` (video của chế độ chơi). Đưa video vào hoặc ra khỏi `PUBLISHED` cần thêm
capability `:publish` tương ứng; thiếu quyền trả 403.

GET `/api/wiki/v1/admin/videos`
- Query: `subjectKind`, `subjectId`, `subjectKey`, `status`, `purpose`, `origin`, `q`, `patchVariantId`, `page`,
  `size` (1 đến 100, mặc định 24). `HERO` kèm `subjectId` gồm cả trang phục của tướng. `patchVariantId` giữ các video
  ghi patch đó (video của patch và video thay đổi gắn patch). Trả `PageSlice`.

GET `/api/wiki/v1/admin/videos/subjects`
- Query: `locale`, mặc định `vi-VN`. Trả `{items: [{kind, id, key, code, name, aliases}]}` cho mọi mục có thể
  gắn video, kể cả mọi patch variant (`kind=PATCH`, `code` là mã patch, `name` là tiêu đề patch) và mọi chế độ chơi
  (`kind=GAME_MODE`, `code` là mã chế độ, `name` lấy từ revision mới nhất kể cả nháp). `aliases` gồm tên cũ và mã cũ, dùng để so khớp dữ liệu nhập.

POST `/api/wiki/v1/admin/videos` và PUT `/api/wiki/v1/admin/videos/{id}`
- Body: `subjectKind`, `subjectId`, `subjectKey`, `purpose`, `title`, `note`, `url`, `startSeconds`,
  `durationSeconds`, `channelName`, `publishedOn`, `publishedAt`, `locale`, `patchVariantId`, `displayOrder`, `status`,
  `expectedVersion` (bắt buộc với PUT). POST trả 201.
- `PATCH_PREVIEW`, `PATCH_OVERVIEW`, `PATCH_REVIEW` chỉ dành cho `subjectKind=PATCH`; video `PATCH` chỉ nhận ba mục
  đích đó và `OTHER`. Video `PATCH` luôn có `patchVariantId` bằng `subjectId` (gửi khác trả 422). `locale` bỏ trống
  hoặc là thẻ BCP 47 chuẩn.
- `url` chỉ nhận `http`, `https`. Mọi dạng link YouTube đổi về `https://www.youtube.com/watch?v=ID`; `startSeconds`
  null thì lấy từ `t=` hoặc `start=` của link. Thiếu `displayOrder` khi tạo thì xếp cuối.
- Lỗi: 422 `VIDEO_INVALID` (từ 28/11/2026 cả khi `patchVariantId` không tồn tại, trước đó là 404
  `PATCH_NOT_FOUND`), 422 `VIDEO_SUBJECT_NOT_FOUND`, 404 `VIDEO_NOT_FOUND`, 409 `VIDEO_DUPLICATE`, 409 `VIDEO_CONFLICT`. Audit `VIDEO_CREATED`, `VIDEO_UPDATED`.

DELETE `/api/wiki/v1/admin/videos/{id}?expectedVersion=`
- Trả 204. Audit `VIDEO_DELETED`. Video nhập từ dữ liệu thu thập nên ẩn thay vì xóa để không quay lại.

POST `/api/wiki/v1/admin/videos/import`
- Body: `{items: [{subjectKind, subjectId, subjectKey, purpose, title, url, durationSeconds, channelName,
  publishedOn, publishedAt, locale, patchVariantId, displayOrder, status}]}`, 1 đến 500 dòng; kiểm tra quyền của mọi
  dòng trước khi ghi. Dòng sai mục đích, sai `locale` hoặc gắn patch không tồn tại bị báo trong `rejected`.
- Trả `{created, skipped, rejected: [{index, reason}]}`. Dòng đã có bị bỏ qua và giữ nguyên; dòng sai được báo
  mà không làm hỏng cả lô. Audit `VIDEOS_IMPORTED` nếu có dòng được thêm.

## Chế độ chơi và Cờ Liên quân (ADR-023)

Từ 25/12/2026 (ADR-086), các GET công khai trả danh sách, chi tiết, bản đồ và cẩm nang nhận `locale` (mặc định
`vi-VN`). Mỗi câu trả về bằng ngôn ngữ được hỏi, không có thì `en-US`, không có nữa thì tiếng Việt (câu viết lại
`vi-VN` nếu có, ADR-090). `contentLocale` là
ngôn ngữ của câu giới thiệu (`summary`, không có thì `name`), nên khác `locale` nghĩa là tài liệu chưa được dịch. Phần
`translations` của tài liệu không có trong phản hồi công khai. Ảnh trả dạng `{assetId, url, width, height, credits}` chỉ khi asset dùng
được; asset thiếu hoặc chưa sẵn sàng bị bỏ qua thay vì lỗi. Mã lỗi thuộc `GameModeErrorCode`:
404 `GAME_MODE_NOT_FOUND`, 404 `GAME_MODE_REVISION_NOT_FOUND`, 404 `GAME_MODE_GUIDE_NOT_FOUND`,
404 `GAME_MODE_MAP_NOT_FOUND`, 404 `GAME_MODE_LINEUP_NOT_FOUND`, 409 `GAME_MODE_CONFLICT`, 409 `GAME_MODE_CODE_TAKEN`,
422 `GAME_MODE_INVALID_CONTENT` (kèm `missingFields` khi xuất bản thiếu dữ liệu), 403 `GAME_MODE_FORBIDDEN`,
429 `GAME_MODE_RATE_LIMITED`.

### Public

GET `/api/wiki/v1/game-modes`
- Query `locale`. Trả `{items: [GameModeCard]}` của các chế độ đã xuất bản, sắp theo nhóm (`PVP` trước) rồi
  thứ tự hiển thị. Card gồm `code`, `name`, `group`, `summary`, `playersLabel`, `duration`, `availability`,
  `art`, `hasGuide`, `hasMap`, `contentLocale` của riêng chế độ đó.

GET `/api/wiki/v1/game-modes/{code}`
- Trả chế độ đã xuất bản: `id` (09/12/2026, dùng để đọc video của chế độ) + card + `rules`, `heroes`,
  `specialItems`, `sources`, `publishedAt`. 404 khi chưa xuất bản.
- Từ 25/12/2026, `rules[]` có thêm `imageAssetId`, `heroes[]` có thêm `group`, `specialItems[]` có thêm `section`, `group`
  và `tier` (`BASIC`, `INTERMEDIATE`, `ADVANCED`). Tất cả có thể `null`; bản đã lưu trước đó trả `null`. Ảnh luật nằm
  trong `images` theo `assetId` như các ảnh khác.

GET `/api/wiki/v1/game-modes/{code}/map`
- Trả bản đồ chiến trường đã xuất bản: `{modeCode, modeName, contentLocale, revisionId, publishedAt, content,
  images}`; `content` theo mục “Bản đồ chiến trường” ở 01, `images` là ảnh nền đã hydrate theo `assetId`.
  404 `GAME_MODE_MAP_NOT_FOUND` khi chế độ chưa xuất bản hoặc chưa có bản đồ xuất bản.

GET `/api/wiki/v1/game-modes/{code}/map/relief-pictures/{assetId}` (23/12/2026, ADR-071)
- Trả nguyên tệp ảnh phủ 3D của bản đồ, đúng `Content-Type` của ảnh, để trang đọc được bằng WebGL (kho ảnh không có
  CORS). Giữ một ngày (`Cache-Control: public`), `ETag` theo phiên bản của tệp, `If-None-Match` trùng thì `304`.
  404 `GAME_MODE_MAP_NOT_FOUND` khi chế độ không có bản đồ xuất bản hoặc `assetId` không nằm trong `content.relief`.

GET `/api/wiki/v1/game-modes/{code}/auto-chess`
- Trả cẩm nang đã xuất bản: nội dung ở 01, ảnh đã hydrate, mỗi đội hình đề xuất có `likes`, `recentLikes`.
  404 `GAME_MODE_GUIDE_NOT_FOUND` khi chế độ không có cẩm nang xuất bản.

GET `/api/wiki/v1/game-modes/{code}/auto-chess/lineups`
- Query: `sort` (`popular` mặc định, `trending`, `recent`), `unit` (mã quân cờ, tùy chọn), `page`, `size`
  (1–50, mặc định 20). Trả `PageSlice` đội hình cộng đồng đang hiển thị: `id`, `name`, `note`, `units`,
  `emblems`, `likes`, `recentLikes`, `createdAt`, `updatedAt`. Không có thông tin người đăng.

GET `/api/wiki/v1/game-modes/{code}/auto-chess/insights`
- Trả `{lineupCount, communityLineupCount, units: [{code, appearances, weighted, carryCount}],
  traits: [{code, activations, topTierReached}], costs: [{cost, count}]}` từ đội hình đề xuất xuất bản và đội
  hình cộng đồng đang hiển thị (tối đa 2000 đội hình nhiều lượt thích nhất). `weighted` = số lần xuất hiện
  nhân (1 + lượt thích).

### Người dùng đăng nhập

Cần Bearer token hợp lệ audience `wiki-service` của tài khoản người; không cần role. Service account nhận 403
`GAME_MODE_FORBIDDEN`. Các route này nằm dưới `/users/me` như mọi thao tác khác của người đăng nhập: luôn cần token
và trả `Cache-Control: no-store`.

GET `/api/wiki/v1/users/me/game-modes/{code}/auto-chess`
- Trả `{likedLineupIds: [UUID], lineups: [CommunityLineup + status, version]}` của người gọi trong chế độ.

PUT / DELETE `/api/wiki/v1/users/me/game-modes/{code}/auto-chess/likes/{lineupId}`
- Không có body. Trả `{lineupId, liked, likes}`. Idempotent. 404 khi đội hình không thuộc chế độ, đã ẩn hoặc
  không có trong cẩm nang xuất bản (DELETE vẫn trả 200 nếu người gọi từng thích). 422 khi tự thích.
  429 khi vượt giới hạn.

POST `/api/wiki/v1/users/me/game-modes/{code}/auto-chess/lineups`
- Body: `{name, note, units: [{unitCode, carry, row, itemCodes}], emblems: [traitCode]}`. Trả 201 đội hình.
  422 khi mã không có trong cẩm nang xuất bản hoặc vượt giới hạn số lượng; 429 khi vượt tần suất.

PUT `/api/wiki/v1/users/me/game-modes/{code}/auto-chess/lineups/{lineupId}`
- Body như POST cộng `expectedVersion`. Chỉ người đăng. 409 `GAME_MODE_CONFLICT` khi phiên bản cũ.

DELETE `/api/wiki/v1/users/me/game-modes/{code}/auto-chess/lineups/{lineupId}?expectedVersion=`
- Chỉ người đăng. Trả 204, xóa lượt thích của đội hình.

### Admin

Cần `catalog:read`; ghi cần `gamemode:write`; xuất bản, ẩn/hiện đội hình cần `gamemode:publish`.
Mọi thao tác ghi có `expectedVersion` trừ tạo mới và xếp thứ tự; audit `GAME_MODE_*`, `AUTO_CHESS_*`, `MAP_GUIDE_*`, `LINEUP_*`.

- GET `/api/wiki/v1/admin/game-modes` — danh sách mọi chế độ: `id`, `code`, `name`, `group`, `order` (chỗ đứng,
  lưu ở chế độ chứ không ở revision từ V121),
  `guideKind`, `published` (revision xuất bản gần nhất hoặc null), `draft` (nháp mở hoặc null), `guide`
  (trạng thái cẩm nang), `map` (trạng thái bản đồ, cùng dạng `{published, draft}`).
- POST `/api/wiki/v1/admin/game-modes` — body `{code, name, group, content?}`; tạo identity và nháp đầu, đứng cuối nhóm; 201.
  409 `GAME_MODE_CODE_TAKEN` khi trùng mã.
- PUT `/api/wiki/v1/admin/game-modes/order` (22/12/2026) — body `{ids: [...]}`, tối đa 200; xếp các chế độ theo đúng thứ
  tự gửi lên và có hiệu lực ngay trên Wiki, không cần nháp. Chế độ không gửi giữ chỗ cũ. Cần `gamemode:publish`; 422
  `GAME_MODE_INVALID_CONTENT` khi trùng id, 404 khi id không có. Trả danh sách như GET ở trên; audit `GAME_MODE_PLACED`.
  `content` của revision không còn trường `order`: gửi lên bị từ chối 400.
- GET `/api/wiki/v1/admin/game-modes/{id}` — nháp mở nếu có, không thì bản xuất bản gần nhất; kèm
  `missingFields` và ảnh đã hydrate (kể cả nháp).
- GET `/api/wiki/v1/admin/game-modes/{id}/revisions` và `/revisions/{revisionId}` — lịch sử và một revision.
- POST `/api/wiki/v1/admin/game-modes/{id}/drafts` — body `{changeNote}`; tạo nháp từ bản xuất bản gần nhất;
  409 nếu đã có nháp mở.
- PUT `/api/wiki/v1/admin/game-modes/{id}/drafts/{revisionId}` — body `{expectedVersion, content, changeNote}`.
  `content.translations` (25/12/2026, ADR-086) là `{"<câu tiếng Việt>": {"en-US": "…", "zh-TW": "…"}}`: tối đa 5.000 câu, mỗi
  bản dịch 8.000 ký tự; câu tiếng Việt viết đúng như trong tài liệu, bỏ khoảng trắng đầu cuối. Bỏ trống trường này là xóa mọi
  bản dịch, nên trình sửa gửi lại phần đang có. `INVALID_LOCALE` khi mã ngôn ngữ sai. Từ 26/12/2026 (ADR-090)
  mã `vi-VN` là cách Wiki viết lại câu đó bằng tiếng Việt. Cẩm nang và bản đồ dùng cùng dạng.
- POST `/api/wiki/v1/admin/game-modes/{id}/drafts/{revisionId}/publish` và `/discard` — body
  `{expectedVersion, changeNote}`.
- Cẩm nang Cờ Liên quân dùng cùng bộ endpoint dưới `/api/wiki/v1/admin/game-modes/{id}/auto-chess`
  (GET hiện hành, GET `revisions`, GET `revisions/{revisionId}`, POST `drafts` với `{changeNote, content?}` —
  `content` chỉ dùng cho nháp đầu tiên khi chưa có bản xuất bản, PUT `drafts/{revisionId}`, POST
  `drafts/{revisionId}/publish`, `drafts/{revisionId}/discard`). 422 khi chế độ không có `guideKind = AUTO_CHESS`.
- Bản đồ chiến trường dùng cùng bộ endpoint dưới `/api/wiki/v1/admin/game-modes/{id}/map`; POST `drafts` nhận
  `content` chỉ khi chưa có bản xuất bản (409 `GAME_MODE_CONFLICT` nếu đã có), không có `content` thì sao bản xuất
  bản gần nhất hoặc revision gần nhất. Mọi chế độ đều có thể có bản đồ. Phản hồi admin gồm `modeId`, `modeCode`,
  `revision`, `hasPublished`, `content`, `missingFields`, `outdatedWordings`, `images`. `outdatedWordings` (26/12/2026,
  ADR-090) là các câu của game trong nháp đã đổi so với bản xuất bản gần nhất mà chưa viết lại:
  `[{path, text, before, wording}]` với `text` là câu mới, `before` là câu cũ, `wording` là câu Wiki viết cho câu cũ;
  `path` cũng nằm trong `missingFields`, nên xuất bản trả 422 cho tới khi câu mới có `vi-VN`. 422 `GAME_MODE_INVALID_CONTENT` với lỗi theo
  đường dẫn (`objects[2].family UNKNOWN_REFERENCE`, `tempo[1].seconds OUT_OF_ORDER`…). Audit
  `MAP_GUIDE_DRAFT_CREATED`, `MAP_GUIDE_DRAFT_UPDATED`, `MAP_GUIDE_PUBLISHED`, `MAP_GUIDE_DRAFT_DISCARDED`.
- GET `/api/wiki/v1/admin/game-modes/{id}/auto-chess/community-lineups` — query `status`, `page`, `size`;
  `PageSlice` đội hình cộng đồng kèm `likes`, `status`, `hiddenReason`, `version`, `updatedAt`.
- POST `/api/wiki/v1/admin/game-modes/{id}/auto-chess/community-lineups/{lineupId}/visibility` — body
  `{expectedVersion, hidden, reason}`; lý do bắt buộc khi ẩn.

## Build đề cử theo tướng (ADR-026)

Mapping dùng `ApiPaths.ADMIN` hoặc `ApiPaths.ROOT` và `version="1"`. Admin: đọc cần `catalog:read`; nhập, sửa bộ, xóa
cần `hero:write`; xác nhận cần `hero:publish`. Audit `BUILD_CAPTURE_IMPORTED`, `BUILD_REVIEWED`, `BUILD_IMAGE_CHANGED`,
`BUILD_CAPTURE_CONFIRMED`, `BUILD_CAPTURE_DELETED`. Mã lỗi thuộc `BuildErrorCode`: 404 `BUILD_CAPTURE_NOT_FOUND`,
404 `BUILD_NOT_FOUND`, 404 `BUILD_HERO_NOT_FOUND`, 409 `BUILD_CAPTURE_EXISTS`, 409 `BUILD_VERSION_CONFLICT`
(`context.currentVersion`), 409 `BUILD_REVIEW_OPEN` (`context.needsReview`), 422 `BUILD_INVALID` (`context.unknownCodes`
khi có mã lạ, dạng `{"ITEM": ["…"]}`).

```http
GET    /api/wiki/v1/admin/build-captures?region=VN&source=PRO&page=0&size=20
POST   /api/wiki/v1/admin/build-captures
GET    /api/wiki/v1/admin/build-captures/{captureId}
DELETE /api/wiki/v1/admin/build-captures/{captureId}?expectedVersion=1
PUT    /api/wiki/v1/admin/build-captures/{captureId}/builds/{buildId}
PUT    /api/wiki/v1/admin/build-captures/{captureId}/builds/{buildId}/image
POST   /api/wiki/v1/admin/build-captures/{captureId}/confirm
GET    /api/wiki/v1/builds?hero=toro&region=VN
```

**Danh sách** trả `PageSlice` mới chụp trước; `region`, `source` tùy chọn, `size` 1–100 (mặc định 20). Mỗi mục:

```json
{
  "id": "…", "code": "vn-pro-20261111", "regionCode": "VN", "sourceKind": "PRO", "sourceLabel": "Đề cử Pro",
  "capturedAt": "2026-11-11T05:02:43Z", "sourceTimeZone": "Asia/Ho_Chi_Minh", "patchVariantId": "…",
  "patchCode": "…", "confirmedAt": null, "heroCount": 57, "buildCount": 171, "needsReviewCount": 4, "version": 1
}
```

**Nhập** (201, trả chi tiết). Body là phần `capture` của `build-manifest.json`:

```json
{
  "code": "vn-pro-20261111", "regionCode": "VN", "sourceKind": "PRO", "sourceLabel": "Đề cử Pro",
  "capturedAt": "2026-11-11T05:02:43Z", "sourceTimeZone": "Asia/Ho_Chi_Minh",
  "sourceRun": "pro-builds-20261111-120243-738", "sourceNote": "…",
  "images": [{ "imageId": "<sha256>", "fileName": "pro-001/pro-001-1.png", "width": 2400, "height": 1080, "layout": "PREPARE" }],
  "heroes": [{
    "heroCode": "toro", "nameOnScreen": "Toro", "captureOrder": 1, "result": "COLLECTED",
    "builds": [{
      "position": 1, "imageId": "<sha256>",
      "items": [{ "slot": 1, "code": "…" }],
      "enchantments": [{ "slot": 1, "code": "…" }],
      "arcana": [{ "code": "…", "quantity": 10 }],
      "spell": "…", "playerName": null, "playerPower": null, "playerWinRate": null,
      "needsReview": false, "note": null
    }]
  }]
}
```

Quy tắc: `code` slug; `regionCode` `^[A-Z]{2,16}$`; `sourceKind` `PRO`/`HOT`/`SYSTEM`; `sourceTimeZone` là múi giờ IANA;
`layout` hiện chỉ có `PREPARE`. Ảnh không trùng `imageId`; tướng không trùng, `captureOrder` không trùng; mã tướng
(mã cũ trong alias được chấp nhận), trang bị, ngọc, phù hiệu, phụ trợ phải tồn tại và đã xuất bản. Tướng `COLLECTED`
mới có `builds`; `position` không trùng trong một tướng; `imageId` của bộ phải nằm trong `images`. Mỗi bộ: trang bị ô
1–6 không trùng ô, phù hiệu ô 1–5 không trùng ô hay mã, ngọc không trùng mã và `quantity` 1–10. Một phần chưa đủ
(ít hơn 6 trang bị, ít hơn 5 phù hiệu, không có phụ trợ) thì phần đó không được lưu và bộ phải có `needsReview: true`.
`arcana` có thể rỗng: bộ vẫn đủ, chỉ không có trang ngọc. Phần đủ phải đúng luật: tổng ngọc mỗi màu ≤ 10; ô 1–3 cùng một nhánh, bậc 1, 2, 3 theo thứ tự ô;
ô 4–5 khác nhánh chính, cùng nhánh thì bậc 1 và 2, khác nhánh thì cả hai bậc 1. `patchVariantId` lấy từ
`GameplayContexts.resolve(regionCode, capturedAt)` nếu thị trường có lịch. Trùng `code` trả 409 `BUILD_CAPTURE_EXISTS`.

**Chi tiết** trả các trường của danh sách cộng `sourceRun`, `sourceNote`, `createdAt`, `images` và `heroes` theo
`captureOrder`:

```json
{
  "heroId": "…", "heroCode": "toro", "nameOnScreen": "Toro", "captureOrder": 1, "result": "COLLECTED",
  "builds": [{
    "id": "…", "position": 1, "imageId": "…",
    "items": [{ "slot": 1, "itemId": "…", "code": "…" }],
    "enchantmentSetId": "…", "enchantments": [{ "slot": 1, "enchantmentId": "…", "code": "…" }],
    "arcanaPageId": "…", "arcana": [{ "arcanaId": "…", "code": "…", "quantity": 10 }],
    "spellId": "…", "spellCode": "…", "contentKey": "…",
    "playerName": null, "playerPower": null, "playerWinRate": null,
    "needsReview": false, "note": null, "reviewedAt": null, "version": 1
  }]
}
```

Ngọc sắp theo màu (đỏ, tím, xanh) rồi theo mã.

**Sửa hoặc duyệt một bộ** — body thay toàn bộ nội dung:
`{expectedVersion, items: [{slot, itemId}], enchantments: [{slot, enchantmentId}], arcana: [{arcanaId, quantity}],
spellId?, playerName?, playerPower?, playerWinRate?, needsReview, note?}`. Luật như khi nhập, dùng UUID thay mã.
`needsReview: false` cần đủ trang bị, phù hiệu, phụ trợ (ngọc tùy chọn) và ghi `reviewedAt/_by`; `needsReview: true` xóa thông tin duyệt và bỏ xác nhận
của lần chụp nếu đã xác nhận. Trả `{build, capture}` với `capture` là mục danh sách sau khi lưu. Version cũ trả 409
`BUILD_VERSION_CONFLICT`. Trang ngọc, bộ phù hiệu cũ không còn bộ nào dùng bị xóa.

**Thay hoặc bỏ ảnh của một bộ** — body `{expectedVersion, image}`; `image` cùng dạng một mục `images` khi nhập
(`{imageId, fileName, width, height, layout}`) hoặc `null` để bỏ ảnh. Ảnh phải được tải vào Tệp nguồn trước (kho riêng,
gọi theo SHA-256); `layout` là `PREPARE` và ảnh phải là ảnh chụp màn hình Chuẩn bị, tỉ lệ 20:9 (lệch tối đa 3%), nếu
không trả 422 `BUILD_INVALID`. Ảnh mới được thêm vào `images` của lần chụp nếu chưa có; lần chụp giữ mọi ảnh đã có,
nên bỏ ảnh khỏi một bộ không xóa tệp. Nội dung và trạng thái duyệt của bộ không đổi; `version` của bộ tăng 1 khi ảnh
đổi. Trả `{build, capture}` như khi sửa bộ; version cũ trả 409 `BUILD_VERSION_CONFLICT`.

**Xác nhận lần chụp** — body `{expectedVersion}`; trả mục danh sách. Còn bộ chờ duyệt trả 409 `BUILD_REVIEW_OPEN`. Lần
chụp đã xác nhận thì không đổi gì và trả 200.

**Xóa** — `expectedVersion` bắt buộc; trả 204, xóa ảnh, tướng, bộ của lần chụp và trang ngọc, bộ phù hiệu không còn dùng.

### Công khai

`GET /builds?hero={mã}&region={thị trường}` — không cần đăng nhập; chỉ nhận hai tham số này. Mã tướng lạ trả 404
`BUILD_HERO_NOT_FOUND`. Với mỗi `sourceKind`, lấy lần chụp **đã xác nhận** mới nhất ở thị trường đó có tướng này và trả
các bộ không chờ duyệt, gộp theo `contentKey` theo thứ tự xuất hiện:

```json
{
  "heroId": "…", "heroCode": "toro", "regionCode": "VN", "markets": ["ID", "TH", "TW", "VN"],
  "sources": [{
    "captureId": "…", "sourceKind": "PRO", "sourceLabel": "Đề cử Pro",
    "capturedAt": "2026-11-11T05:02:43Z", "sourceTimeZone": "Asia/Ho_Chi_Minh", "patchCode": "…",
    "result": "COLLECTED",
    "builds": [{
      "contentKey": "…", "positions": [1, 3],
      "items": [{ "slot": 1, "itemId": "…", "code": "…" }],
      "enchantments": [{ "slot": 1, "enchantmentId": "…", "code": "…" }],
      "arcanaPageId": "…", "arcana": [{ "arcanaId": "…", "code": "…", "quantity": 10 }],
      "arcanaPageUse": { "builds": 27, "heroes": 17 },
      "spellId": "…", "spellCode": "…"
    }]
  }]
}
```

`markets` là mọi thị trường mà lần chụp mới nhất có bộ của tướng này, kể cả thị trường đang hỏi, để Wiki đọc đủ
các nơi rồi cộng lại. `positions` là các thứ tự trong danh sách game có cùng bộ. `arcanaPageUse` đếm bộ và tướng dùng trang ngọc này trong
mọi lần chụp đã xác nhận. Bộ không có ngọc trả `arcanaPageId: null`, `arcana: []`, `arcanaPageUse: null`. Không trả tên người chơi, chiến lực, tỷ lệ
thắng, ghi chú hay ảnh dẫn chứng.
Tướng không có lần chụp xác nhận nào trả `sources: []`. Tên và icon lấy từ `reference-catalog` theo UUID.

## Build máy tạo (ADR-103)

Admin: đọc cần `catalog:read`; nhập và xóa cần `hero:write`; duyệt, bỏ, đổi món cần `hero:publish` vì build đã duyệt ra
Wiki ngay. Audit `MACHINE_BUILDS_IMPORTED`, `MACHINE_BUILD_REVIEWED`, `MACHINE_BUILDS_APPROVED`, `MACHINE_BUILDS_DELETED`.
Mã lỗi thuộc `BuildErrorCode`: 404 `MACHINE_RUN_NOT_FOUND`, 404 `BUILD_NOT_FOUND`, 404 `BUILD_HERO_NOT_FOUND`, 409
`MACHINE_RUN_EXISTS`, 409 `BUILD_VERSION_CONFLICT` (`context.currentVersion`), 422 `BUILD_INVALID` (`context.unknownCodes`
khi nhập, `context.unknownIds` khi duyệt).

```http
GET    /api/wiki/v1/admin/machine-build-runs?page=0&size=20
POST   /api/wiki/v1/admin/machine-build-runs
GET    /api/wiki/v1/admin/machine-build-runs/{runId}
PUT    /api/wiki/v1/admin/machine-build-runs/{runId}/builds/{buildId}
POST   /api/wiki/v1/admin/machine-build-runs/{runId}/approvals
DELETE /api/wiki/v1/admin/machine-build-runs/{runId}?expectedVersion=1
GET    /api/wiki/v1/machine-builds?hero=ata&region=VN&patchVariantId=…
```

**Danh sách** trả `PageSlice` mới tạo trước; mỗi mục có `id`, `code`, `patchVariantId`, `patchCode`, `method`, `madeAt`,
`note`, số build theo trạng thái (`waiting`, `approved`, `rejected`) và `version`.

**Nhập** (201, trả chi tiết), mọi build vào ở trạng thái chờ duyệt:

```json
{
  "code": "s1-2027-may-tao-1", "patchCode": "2027-s1", "method": "habit-and-numbers-1",
  "madeAt": "2027-01-02T03:40:00Z", "note": "…",
  "items": [{
    "item": "giap-gaia", "fresh": false, "suits": "TOUGHNESS", "guards": "MAGICAL",
    "use": { "vi-VN": "Giáp phép và nhiều máu. Bị đánh thì tự hồi máu, máu càng thấp hồi càng mạnh.", "en-US": "…" }
  }],
  "builds": [{
    "hero": "ata", "damageKind": "PHYSICAL", "place": "SUPPORT", "ownBuilds": 9,
    "kit": { "basicShare": 21, "ranged": false, "healthScales": true },
    "like": ["y-bneth", "thane", "mina"], "previous": ["…"],
    "picks": [{
      "item": "dai-dia-ma-nhan", "fresh": false, "ownCount": 3, "ownTotal": 9,
      "like": [{ "hero": "y-bneth", "count": 8, "total": 10 }],
      "damage": 17, "toughness": 34, "sources": ["max-health", "passive"],
      "next": [{ "item": "dai-dia-hoi-huyet", "share": 24 }],
      "rankBefore": null, "rankAfter": null
    }],
    "tries": [{ "item": "hercule-thinh-no", "replaces": "giap-ho-menh", "rankBefore": 21, "rankAfter": 7, "damage": 2, "toughness": 1 }],
    "swaps": [{ "against": "PHYSICAL_DAMAGE", "out": "giap-gaia", "in": "khien-huyen-thoai", "damage": 9, "toughness": 8 }]
  }]
}
```

- Tướng, trang bị và patch gọi bằng mã; patch phải có đúng một biến thể. Mã lạ trả 422, không build nào được lưu.
- `items` tả từng trang bị mà các build nhắc tới, mỗi món một lần; tả hai lần trả 422. `use` là một câu cho mỗi ngôn ngữ, tối đa
  300 ký tự. `part` là `BOOTS`, `JUNGLE` hoặc `SUPPORT` cho món có chỗ riêng trong build. `suits` là lối đánh hợp với món
  (`BASIC_ATTACKS`, `ATTACK_AFTER_ABILITY`, `ABILITIES`, `COOLDOWN`, `CONTROL`, `TOUGHNESS`, `DAMAGE_AND_TOUGHNESS`, `SURVIVAL`,
  `PENETRATION`), `guards` là loại sát thương món đỡ (`PHYSICAL`, `MAGICAL`, `BOTH`). Ba trường này bỏ trống được.
- `kit` là cách đánh của tướng: phần trăm sát thương từ đòn thường, đánh xa hay không, sát thương có theo máu của mình không.
- `picks` đủ 6 món theo thứ tự mua. `ownCount`/`ownTotal` là số build thật của chính tướng có món đó; `like` là các tướng
  có bộ chiêu giống. `damage`, `toughness` là phần trăm món đó thêm vào; `sources` là nguồn lớn nhất của phần đó (mã chỉ
  số, hoặc `passive`).
- `next` là món đứng sau: món thường so bằng `damage` và `toughness` khi thay vào, giày và trang bị đi rừng hay trợ thủ so
  bằng `share` (phần trăm lượt chọn).
- `fresh` là món mới ra ở phiên bản này; `rankBefore`, `rankAfter` là hạng theo con số ở bản trước và bản này.
- `tries` là món mới hoặc vừa đổi đáng thử; `swaps` là món đổi khi gặp `PHYSICAL_DAMAGE`, `MAGICAL_DAMAGE`, `TRUE_DAMAGE` hoặc `TANKS`.

**Duyệt một build** nhận `{ expectedVersion, status, items, note }`, `items` là 6 mã trang bị (UUID) theo thứ tự mua, cho phép
trùng món. **Duyệt nhiều build** nhận `{ "builds": [{ "buildId": "…", "expectedVersion": 1 }] }`, tối đa 600, được hết hoặc
không build nào. Cả hai trả `{ run, builds }` với các build vừa đổi.

**Đọc công khai** trả build đã duyệt của phiên bản mới nhất mà ngữ cảnh đọc đã tới; `seasonId`, `patchVariantId` tùy chọn, bản
thử nghiệm chỉ trả khi được nêu đúng. `run` là null và `builds` rỗng khi chưa có build, hoặc khi thị trường đã có lần chụp
được xác nhận của tướng từ phiên bản đó trở đi. `items` chỉ tả các món mà những build được trả nhắc tới; chi tiết của Admin trả
mọi món của lần tạo.

```json
{
  "heroId": "…", "heroCode": "ata",
  "run": { "patchVariantId": "…", "patchCode": "2027-s1", "madeAt": "2027-01-02T03:40:00Z" },
  "items": [{ "itemId": "…", "fresh": false, "part": null, "suits": "TOUGHNESS", "guards": "MAGICAL", "use": { "vi-VN": "…" } }],
  "builds": [{ "damageKind": "PHYSICAL", "place": "SUPPORT", "items": ["…"], "made": { "ownBuilds": 9, "picks": ["…"] } }]
}
```

## Thống kê đấu hạng (ADR-025, ADR-068)

API admin ở mục này; người đọc xem bản chụp đã xác nhận qua `GET /heroes/{heroId}/ranking`,
`GET /hero-rankings`, `GET /hero-ranking-series` và `GET /heroes/{heroId}/ranking/series` ở mục Đánh giá tướng.
Mapping dùng `ApiPaths.ADMIN` và `version="1"`. Đọc cần `catalog:read`; nhập, sửa giá trị, xác nhận,
xóa cần `hero:write`. Audit `HERO_RANKING_SNAPSHOT_IMPORTED`, `HERO_RANKING_VALUE_REVIEWED`,
`HERO_RANKING_SNAPSHOT_CONFIRMED`, `HERO_RANKING_SNAPSHOT_DELETED`. Mã lỗi thuộc `HeroErrorCode`:
404 `HERO_RANKING_SNAPSHOT_NOT_FOUND`, 404 `HERO_RANKING_VALUE_NOT_FOUND`, 409 `HERO_RANKING_SNAPSHOT_EXISTS`,
409 `HERO_RANKING_VERSION_CONFLICT` (`context.currentVersion`), 409 `HERO_RANKING_REVIEW_OPEN` (`context.needsReview`),
422 `HERO_RANKING_INVALID` (`context.unknownHeroCodes` khi có mã tướng lạ).

```http
GET    /api/wiki/v1/admin/ranking-snapshots?region=VN&mode=RANKED_ELITE&page=0&size=20
POST   /api/wiki/v1/admin/ranking-snapshots
GET    /api/wiki/v1/admin/ranking-snapshots/{snapshotId}
DELETE /api/wiki/v1/admin/ranking-snapshots/{snapshotId}?expectedVersion=1
PUT    /api/wiki/v1/admin/ranking-snapshots/{snapshotId}/heroes/{heroId}/values/{metric}
POST   /api/wiki/v1/admin/ranking-snapshots/{snapshotId}/confirm
```

**Danh sách** trả `PageSlice` mới chụp trước; `region`, `mode` tùy chọn, `size` 1–100 (mặc định 20). Mỗi mục:

```json
{
  "id": "…", "code": "vn-ranked-elite-20261111-0705", "regionCode": "VN",
  "modeCode": "RANKED_ELITE", "modeLabel": "Đấu hạng (Tinh Anh trở lên)", "periodLabel": null,
  "capturedAt": "2026-11-11T00:07:49Z", "sourceTimeZone": "Asia/Ho_Chi_Minh",
  "confirmedAt": null, "heroCount": 130, "valueCount": 1170, "needsReviewCount": 10, "version": 1
}
```

**Nhập** (201, trả chi tiết). Body là phần `snapshot` của `ranking-manifest.json`:

```json
{
  "code": "vn-ranked-elite-20261111-0705", "regionCode": "VN", "modeCode": "RANKED_ELITE",
  "modeLabel": "Đấu hạng (Tinh Anh trở lên)", "periodLabel": null, "capturedAt": "2026-11-11T00:07:49Z",
  "sourceTimeZone": "Asia/Ho_Chi_Minh", "sourceRun": "ranking-20261111-070528-451", "sourceNote": "…",
  "images": [{ "imageId": "<sha256>", "board": "RATES", "pageNo": 1, "fileName": "…-page-1.png", "width": 2400, "height": 1080 }],
  "heroes": [{
    "heroCode": "toro", "nameOnScreen": "Toro", "roleOnScreen": "TANK", "ratesPosition": 1, "figuresPosition": 110,
    "values": [
      { "metric": "WIN_RATE", "number": 49.42, "tier": null, "readText": "49,42%",
        "needsReview": false, "note": null, "source": { "imageId": "<sha256>", "x": 955, "y": 410, "width": 190, "height": 112 } }
    ]
  }]
}
```

Quy tắc: `code` slug; `regionCode` `^[A-Z]{2,16}$`; `modeCode` `^[A-Z][A-Z0-9_]*$`; `sourceTimeZone` là múi giờ IANA;
ảnh không trùng `imageId` hay `(board, pageNo)`; tướng không trùng; mã tướng phải
tồn tại (mã cũ trong alias được chấp nhận và lưu theo UUID). Mỗi chỉ số tối đa một lần mỗi tướng và chỉ dùng trường của
loại mình: `tier` (`T0`–`T9`) cho `TIER`, `number` cho phần còn lại (`COUNTER_*` đã bỏ, gửi lên là chỉ số lạ, 422); tỷ lệ trong 0–100,
chỉ số mỗi trận ≥ 0. Giá trị rỗng phải có `needsReview: true`. `source` tùy chọn; nếu có, `imageId` phải nằm trong
`images` và vùng nằm trong ảnh. Trùng `code` trả 409 `HERO_RANKING_SNAPSHOT_EXISTS`.

**Chi tiết** trả các trường của danh sách cộng `sourceRun`, `sourceNote`, `createdAt`, `images` như khi nhập và
`heroes` theo `ratesPosition` (tướng không có ở bảng Tỷ lệ xếp cuối):

```json
{
  "heroId": "…", "heroCode": "toro", "nameOnScreen": "Toro", "roleOnScreen": "TANK",
  "ratesPosition": 1, "figuresPosition": 110,
  "values": [{
    "metric": "WIN_RATE", "number": 49.42, "tier": null,
    "readText": "49,42%", "needsReview": false, "note": null,
    "source": { "imageId": "…", "x": 955, "y": 410, "width": 190, "height": 112 },
    "reviewedAt": null, "version": 1
  }]
}
```

**Duyệt một giá trị** — body `{expectedVersion, number?, tier?, needsReview, note?}`. Trường giá trị theo loại
chỉ số như khi nhập; bỏ trống trường giá trị nghĩa là giá trị rỗng, chỉ được khi
`needsReview: true`. `needsReview: false` ghi `reviewedAt/_by` (xác nhận nếu giá trị không đổi, sửa nếu đổi);
`needsReview: true` xóa thông tin duyệt và bỏ xác nhận của bản chụp nếu bản đã xác nhận. `note` thay ghi chú cũ.
Trả `{value, snapshot}` với `snapshot` là mục danh sách sau khi lưu. Version cũ trả 409 `HERO_RANKING_VERSION_CONFLICT`.

**Xác nhận bản chụp** — body `{expectedVersion, openValues?}`; trả mục danh sách. Còn giá trị chờ duyệt trả 409
`HERO_RANKING_REVIEW_OPEN`, trừ khi `openValues` bằng đúng số đang chờ: biên tập viên đã thấy và chấp nhận để trống, các
giá trị đó vẫn chờ duyệt và người đọc nhận `null` (ADR-068). Bản đã xác nhận thì không đổi gì và trả 200.

**Xóa** — `expectedVersion` bắt buộc; trả 204 và xóa mọi ảnh, tướng, giá trị của bản.

So sánh hai bản chụp làm ở Admin bằng hai lần đọc chi tiết, khớp theo `heroId`.

## Đánh giá tướng (ADR-029)

Đặc điểm nằm trong phần kỹ năng, nhận định nằm trong hồ sơ của bản nháp tướng; hai endpoint admin riêng đổi chúng,
trả 200 với composition revision mới nhất như các section PUT. Mapping admin dùng `ApiPaths.ADMIN`, công khai dùng
`ApiPaths.ROOT`, cùng `version="1"`. Ghi cần `hero:write`; audit `HERO_TRAITS_UPDATED`, `HERO_NOTES_UPDATED`.

```http
PUT    /api/wiki/v1/admin/heroes/{heroId}/drafts/{draftId}/traits
PUT    /api/wiki/v1/admin/heroes/{heroId}/drafts/{draftId}/notes
GET    /api/wiki/v1/heroes/{heroId}/ranking?region=VN&mode=RANKED_ELITE
GET    /api/wiki/v1/hero-rankings?region=VN
GET    /api/wiki/v1/hero-ranking-series?region=VN&snapshots=16
GET    /api/wiki/v1/heroes/{heroId}/ranking/series?snapshots=16
GET    /api/wiki/v1/hero-traits?region=VN
```

**Đặc điểm** — body `{expectedDraftVersion, traits, changeNote?}`; `traits` là danh sách đầy đủ, rỗng là xóa hết:

```json
{
  "expectedDraftVersion": 7,
  "traits": [
    { "code": "HARD_CC", "skillKeys": ["skill-1-1"],
      "translations": [{ "locale": "vi-VN", "detail": "Hào hoa (choáng 0.75 giây)" }] },
    { "code": "DASH", "skillKeys": ["skill-2-1"], "translations": [] }
  ],
  "changeNote": "Duyệt đặc điểm"
}
```

Quy tắc: tối đa 40 đặc điểm; `code` thuộc 34 mã của ADR-029 (mã lạ trả 400), không trùng; `skillKeys` tối đa 20, phải
là kỹ năng của phần kỹ năng hiện tại của bản nháp (có thể rỗng, khóa lặp lại được gộp); `translations` tối đa 30,
locale chuẩn không trùng, `detail` 1–300 ký tự. Sai trả 422 `HERO_INVALID_CONTENT`. Server sắp đặc điểm theo thứ tự
cố định, kỹ năng và locale theo thứ tự chữ, bỏ khoảng trắng hai đầu. Không đổi gì thì không tạo phiên bản kỹ năng mới.
`expectedDraftVersion` cũ trả 409 `HERO_REVISION_VERSION_CONFLICT`.

**Nhận định** — body `{expectedDraftVersion, locale, strengths?, weaknesses?, counterTips?, changeNote?}`; mỗi ô tối
đa 4.000 ký tự, chữ trống hoặc bỏ trống là xóa ô đó. `locale` phải có sẵn trong hồ sơ của bản nháp, không thì 422
`HERO_INVALID_CONTENT`.

`PUT .../skills` và `PUT .../profile` (kể cả khi nhập dữ liệu) giữ đặc điểm và nhận định đang có: `traits` gửi kèm bị bỏ
qua, khóa kỹ năng không còn trong bộ kỹ năng mới bị bỏ khỏi đặc điểm, nhận định của locale bị xóa khỏi hồ sơ mất theo.

**Đọc công khai.** Phần kỹ năng đã xuất bản (hero detail, section resource) có `traits` theo thứ tự cố định:
`[{code, skillKeys, detail, actualLocale, fallbackApplied}]`, dòng chi tiết chọn locale như tên kỹ năng; đặc điểm chưa
có dòng chi tiết trả `detail: null`, `actualLocale: null`, `fallbackApplied: false`. Hồ sơ có `strengths`,
`weaknesses`, `counterTips` của bản dịch đã chọn, chưa viết thì `null`.

**Không xếp hạng (29/11/2026).** `GET /hero-traits` không còn `rank`; hai endpoint
`/admin/hero-trait-orders` và lỗi `HERO_TRAIT_ORDER_CONFLICT` của ADR-040 đã bỏ, V098 xóa thứ tự đã lưu.

**Số liệu đấu hạng** — không cần đăng nhập; chỉ nhận `region` (mặc định `VN`, `^[A-Z]{2,16}$`) và `mode` (mặc định
`RANKED_ELITE`, `^[A-Z][A-Z0-9_]*$`); giá trị sai mẫu hay tham số lạ đều trả 400 `INVALID_QUERY_PARAMETER` như mọi
endpoint khác. Đọc bản chụp **đã xác
nhận** mới nhất của thị trường và chế độ:

```json
{
  "snapshot": {
    "code": "vn-ranked-elite-20261111-0705", "regionCode": "VN", "modeCode": "RANKED_ELITE",
    "modeLabel": "Đấu hạng (Tinh Anh trở lên)", "periodLabel": null,
    "capturedAt": "2026-11-11T00:07:49Z", "sourceTimeZone": "Asia/Ho_Chi_Minh", "heroes": 130
  },
  "entry": {
    "heroId": "…", "heroCode": "toro", "tier": "T0", "winRate": 49.42, "pickRate": 24.1, "banRate": null,
    "figures": [{ "metric": "DAMAGE_TAKEN", "value": 32452.0, "rank": 5, "of": 128 }]
  }
}
```

Giá trị còn chờ duyệt trả `null`; chỉ số chờ duyệt có `value` và `rank` `null`. `rank` là 1 cộng số tướng có giá trị
lớn hơn, `of` là số tướng có giá trị của chỉ số đó. Không trả
`readText`, ghi chú, ảnh dẫn chứng. Chưa có bản đã xác nhận thì `snapshot` và `entry` là `null`; bản không có tướng
(hoặc id lạ) thì `entry` là `null`. Dạng của tướng (ADR-024) đọc theo id của dạng.

**Bảng xếp hạng của mọi tướng** — không cần đăng nhập; chỉ nhận `region` (mặc định `VN`, cùng mẫu như trên), chế độ
luôn là `RANKED_ELITE`; giá trị sai mẫu hay tham số lạ (kể cả `mode`) trả 400 `INVALID_QUERY_PARAMETER`. Đọc cùng bản
chụp đã xác nhận mới nhất và cùng các giá trị đã duyệt như endpoint của một tướng, nên hai endpoint luôn khớp nhau.
Wiki dùng nó để sắp xếp và lọc danh sách tướng theo bậc và tỉ lệ:

```json
{
  "snapshot": {
    "code": "vn-ranked-elite-20261111-0705", "regionCode": "VN", "modeCode": "RANKED_ELITE",
    "modeLabel": "Đấu hạng (Tinh Anh trở lên)", "periodLabel": null,
    "capturedAt": "2026-11-11T00:07:49Z", "sourceTimeZone": "Asia/Ho_Chi_Minh", "heroes": 130
  },
  "entries": [
    { "heroId": "…", "heroCode": "toro", "tier": "T0", "winRate": 49.42, "pickRate": 24.1, "banRate": null }
  ]
}
```

`snapshot` giống hệt `snapshot` của endpoint một tướng. `entries` gồm mọi tướng mà endpoint một tướng trả `entry` khác
`null` (tướng có ít nhất một giá trị đã duyệt), với `tier`, `winRate`, `pickRate`, `banRate` như `entry` đó; giá trị
còn chờ duyệt là `null`. Thứ tự theo vị trí trên bảng tỉ lệ của game (`ratesPosition`), tướng không có vị trí ở cuối.
Không trả chỉ số theo trận, `readText`, ghi chú hay ảnh dẫn chứng. Dạng của tướng (ADR-024) có mục riêng
theo id của dạng. Không phân trang: mỗi tướng của game có tối đa một mục. Chưa có bản đã xác nhận thì `snapshot` là
`null` và `entries` rỗng.

**Chuỗi theo thời gian của một thị trường** (ADR-068) — không cần đăng nhập; nhận `region` (mặc định `VN`) và `snapshots`
(1–52, mặc định 16: số bản chụp mới nhất). Chế độ luôn là `RANKED_ELITE`; tham số sai trả 400.

```json
{
  "markets": [{ "regionCode": "VN", "snapshots": 2, "latestAt": "2026-12-22T09:00:00Z" }],
  "snapshots": [{ "code": "vn-ranked-elite-20261111-0705", "capturedAt": "2026-11-11T00:07:49Z", "heroes": 130 },
                { "code": "vn-ranked-elite-20261222-1600", "capturedAt": "2026-12-22T09:00:00Z", "heroes": 131 }],
  "heroes": [{
    "heroId": "…", "heroCode": "airi", "role": "ASSASSIN",
    "tier": ["T3", "T2"], "winRate": [49.42, 51.02], "pickRate": [3.1, 5.4], "banRate": [0.2, null],
    "damageDealt": [62434.26, 64011.5], "kills": [6.1, 6.4], "gold": [702.4, 710.1],
    "damageTaken": [32452, 31020], "assists": [7.2, 7.0]
  }]
}
```

`snapshots` xếp từ cũ đến mới và có đủ trường như `snapshot` ở trên (ví dụ đã lược bớt). Mỗi mảng của một tướng có đúng một
chỗ cho mỗi bản chụp, cùng thứ tự; `null` khi bản chụp không có tướng hoặc giá trị còn chờ duyệt. `role` là vai trò trên
bản chụp mới nhất có tướng. `heroes` theo mã tướng; dạng (ADR-024) có mục riêng. `markets` là mọi thị trường có bản chụp
đã xác nhận, dù hỏi thị trường nào. Thị trường chưa có bản nào thì `snapshots` và `heroes` rỗng.

**Chuỗi theo thời gian của một tướng** — không cần đăng nhập; chỉ nhận `snapshots` như trên, tính riêng cho từng thị
trường. Trả `{markets: [{regionCode, snapshots, hero}]}` với `snapshots` và `hero` như endpoint trên, thị trường theo thứ
tự chữ cái, chỉ gồm thị trường có tướng. Id lạ hoặc tướng chưa có số liệu trả `markets` rỗng.

**Tướng theo đặc điểm** — không cần đăng nhập; chỉ nhận `region` (mặc định `VN`). Trả
`{region, traits:[{code, heroes:[{id, code}]}]}` cho cả 34 mã theo thứ tự cố định, tính từ phiên bản người đọc đang
thấy của từng tướng trong thị trường. Liệt kê tướng thường và từng dạng; tướng chứa các dạng không có trong danh sách.

## Tệp nguồn riêng tư và dung lượng R2 (ADR-030)

Mọi endpoint dưới đây nằm trong `/api/wiki/v1/admin`. Đọc cần
`catalog:read`; ghi cần `media:write`. Danh sách trả `PageSlice` (mục 46; `size` tối đa 100 trừ khi ghi khác). Query
string được whitelist. Response chứa URL ký sẵn mang `Cache-Control: no-store`; backend không ghi URL này vào log.

### Bộ tệp

- `GET /admin/source-collections` — query `category,q,page,size`. `q` tìm không phân biệt hoa thường trong mã và tên.
  Mục: `{id, code, category, label, note, capturedOn, fileCount, totalBytes, updatedAt, version}`; `totalBytes` cộng
  bytes của từng tệp trong bộ. Sắp xếp theo thứ tự loại ở ADR-030 mục 4, rồi `capturedOn` mới trước (null cuối), rồi mã.
- `GET /admin/source-collections/{collectionId}` — một mục như trên; không có thì trả 404 `SOURCE_COLLECTION_NOT_FOUND`.
- `POST /admin/source-collections` — body `{code, category, label, note?, capturedOn?}`; trả 201 cùng mục. Mã trùng trả
  409 `SOURCE_COLLECTION_CODE_TAKEN`.
- `PUT /admin/source-collections/{collectionId}` — body `{expectedVersion, label, note?, capturedOn?}`. Mã và loại không
  đổi được. Version cũ trả 409 `SOURCE_COLLECTION_VERSION_CONFLICT`.
- `POST /admin/source-collections/{collectionId}/delete` — body `{expectedVersion}`; trả 204. Xóa bộ cùng mọi dòng tệp
  và phiên upload của bộ. Bytes vẫn còn, thành mồ côi nếu không còn chỗ nào trỏ tới.

### Tệp trong bộ

- `GET /admin/source-collections/{collectionId}/files` — query `prefix,q,page,size` (`size` tối đa 200). `prefix` là thư
  mục, ví dụ `raw/shop`, và lấy mọi tệp bên dưới; `q` tìm trong đường dẫn. Mục:
  `{id, path, sha256, sizeBytes, contentType, createdAt, updatedAt, version}`, sắp xếp theo đường dẫn.
- `GET /admin/source-files/{fileId}` — mục trên, cùng `collection {id, code, category, label}`, `otherPlaces` (tối đa 20
  tệp khác cùng bytes: `{fileId, collectionCode, path}`) và `usages` (các module báo qua `SourceFileUsageProvider`:
  `{ownerDomain, ownerType, ownerId, ownerName, role}`).
- `POST /admin/source-files/{fileId}/delete` — body `{expectedVersion}`; trả 204. Chỉ xóa dòng tệp.

### Tải lên

1. `POST /admin/source-collections/{collectionId}/uploads` — body
   `{path, sha256, sizeBytes, contentType, replace?: {fileId, expectedVersion}}`.
   - Bytes đã có: trả 200 `{status: "STORED", file}`; tệp được ghi hoặc thay ngay, không cần upload.
   - Cùng đường dẫn đã trỏ đúng bytes này: trả 200 `{status: "STORED", file}` và không đổi gì.
   - Còn lại: trả 201 `{status: "UPLOAD_REQUIRED", upload: {uploadId, method, uploadUrl, headers, expiresAt}}`.
   - Đường dẫn đã có trong bộ với bytes khác mà không gửi `replace` thì trả 409 `SOURCE_FILE_PATH_TAKEN`, context
     `{fileId, sha256, version}`. `replace` sai tệp hoặc version cũ trả 409 `SOURCE_FILE_VERSION_CONFLICT`.
   - Đường dẫn sai quy tắc (02, phần ADR-030) trả 400 `INVALID_REQUEST` với lỗi field `SOURCE_FILE_PATH_INVALID`.
     Loại ngoài danh sách trả 415 `SOURCE_FILE_TYPE_NOT_ALLOWED`. Quá `wiki.sources.max-upload-size` trả 413
     `SOURCE_FILE_TOO_LARGE` với context `maxBytes`.
2. Client `PUT` bytes tới `uploadUrl` kèm đúng `headers`, không qua backend.
3. `POST /admin/source-uploads/{uploadId}/complete` — trả 200 `{file}`. Backend đọc stream để tính SHA-256, kiểm tra
   kích thước và chữ ký ảnh, rồi copy sang `sources/<sha256>` và xóa key tạm.
   - Gọi lại sau khi đã xong trả đúng tệp cũ.
   - Chưa có object tạm thì trả 409 `SOURCE_UPLOAD_NOT_UPLOADED`; phiên vẫn chờ và thử lại được.
   - Bytes không khớp khai báo trả 409 `SOURCE_UPLOAD_REJECTED`, context `reason` là `SHA256_MISMATCH`,
     `SIZE_MISMATCH` hoặc `TYPE_MISMATCH`. Phiên bị từ chối vĩnh viễn.
   - Quá hạn trả 409 `SOURCE_UPLOAD_EXPIRED`. Đang có lượt complete khác trả 409 `SOURCE_UPLOAD_IN_PROGRESS`.
   - Bytes cùng SHA-256 đang bị xóa trả 409 `SOURCE_OBJECT_BUSY`; phiên vẫn chờ, thử lại sau.
- `GET /admin/source-uploads/{uploadId}` — `{uploadId, collectionId, path, state, errorCode, expiresAt, fileId}`.

Hạn URL upload và hạn complete dùng chung cấu hình của Media (`wiki.media.upload-url-validity`,
`wiki.media.upload-session-validity`).

### Xem và tải về

- `POST /admin/source-files/links` — body `{sha256: [...]}`, 1–200 giá trị không trùng. Trả
  `{items: [{sha256, url, expiresAt, contentType, sizeBytes}], missing: [...]}`; SHA-256 không có trong danh mục nằm ở
  `missing`. Quá 200 trả 400 `SOURCE_LINK_LIMIT_EXCEEDED`.
- `POST /admin/source-collections/{collectionId}/links` — body `{paths: [...]}`, 1–200 đường dẫn. Trả
  `{items: [{path, sha256, url, expiresAt, contentType, sizeBytes}], missing: [...]}`. Dùng để đọc manifest của một bộ.
- `POST /admin/source-files/{fileId}/download-link` — trả `{url, expiresAt}`; URL buộc tải về với tên tệp gốc.

URL sống `wiki.sources.link-validity` (mặc định 10 phút) và chỉ dùng cho `GET`. CORS của bucket chỉ mở cho origin Admin.

### Bytes mồ côi

- `GET /admin/source-objects/orphans` — query `page,size`. Mục `{sha256, sizeBytes, contentType, firstPath, createdAt,
  state}`: bytes không còn tệp nào trỏ tới và không module nào báo đang dùng, kể cả dòng đang `DELETING`.
- `POST /admin/source-objects/{sha256}/delete` — trả 204 sau khi xóa object và dòng. Còn tệp hoặc nơi dùng thì trả 409
  `SOURCE_OBJECT_IN_USE`, context `{files, usages}`. Không có thì trả 404 `SOURCE_OBJECT_NOT_FOUND`. Gọi lại khi dòng
  còn `DELETING` thì làm tiếp.

### Dung lượng

`GET /admin/storage/summary` — không có query parameter.

```json
{
  "generatedAt": "2026-11-14T10:00:00Z",
  "bytesPerGigabyte": 1000000000,
  "freeTier": { "storageBytes": 10000000000, "classAOperations": 1000000, "classBOperations": 10000000 },
  "prices": { "storageUsdPerGigabyteMonth": 0.015, "classAUsdPerMillion": 4.5, "classBUsdPerMillion": 0.36 },
  "thresholds": { "warning": 0.8, "critical": 0.95 },
  "buckets": [
    { "role": "MEDIA_ASSETS", "bucket": "aov-media-assets", "files": 6886, "bytes": 1079600000,
      "groups": [{ "key": "HERO_SKIN_ART", "files": 3749, "bytes": 652700000 }] },
    { "role": "SOURCES", "bucket": "aov-source-private", "files": 0, "bytes": 0,
      "orphanFiles": 0, "orphanBytes": 0, "groups": [] },
    { "role": "STAGING", "bucket": "aov-media-private", "files": 4, "bytes": 1200000, "groups": [] }
  ],
  "storage": { "source": "DATABASE", "bytes": 1080800000, "share": 0.108, "level": "OK" },
  "operations": { "source": "ESTIMATE", "month": "2026-11", "classA": 3250, "classB": 3250,
    "classAShare": 0.00325, "classBShare": 0.000325, "classALevel": "OK", "classBLevel": "OK" },
  "months": [{ "month": "2026-11", "files": 1625, "bytes": 293900000, "classA": 3250, "classB": 3250 }],
  "cloudflare": { "state": "NOT_CONFIGURED" }
}
```

- `role`: `MEDIA_ASSETS` (Media công khai), `SOURCES` (tệp nguồn), `STAGING` (upload đang chờ trong bucket riêng tư).
- `groups`: theo `semantic_type` với Media, cộng nhóm `SIZED_COPIES` (bản thu nhỏ, ADR-055) khi đã có; theo loại chức
  năng với tệp nguồn. Bytes nằm trong bộ của hai loại được
  đếm ở cả hai nhóm, nhưng chỉ một lần trong tổng bucket.
- `level`: `OK`, `WARNING` (từ ngưỡng `warning`), `CRITICAL` (từ ngưỡng `critical`), `OVER` (quá 100% mức miễn phí).
- `months`: 12 tháng gần nhất theo lịch UTC, cộng Media và tệp nguồn tải lên trong tháng; thao tác là ước lượng.
- `cloudflare.state`: `NOT_CONFIGURED`, `OK` hoặc `UNAVAILABLE`. Khi `OK` có thêm `checkedAt`, `buckets`
  (`{bucket, objects, bytes, pendingUploads}`) và `operations` (`{from, to, classA, classB, free}`). Khi đó `operations`
  lấy số của Cloudflare với `source: "CLOUDFLARE"`. `storage` lấy số lớn hơn giữa database và tổng Cloudflare, ghi
  `source` theo số được chọn: Cloudflare có cả bytes ngoài danh mục nhưng chỉ cập nhật dung lượng theo chu kỳ, nên lượt
  vừa tải vẫn được tính ngay. Số Cloudflare được cache 15 phút.

`GET /admin/storage/sized-copies` — không có query parameter. Tiến độ bản thu nhỏ của các version còn bytes (ADR-055):

```json
{
  "enabled": true, "widths": [128, 256, 384, 768, 1536],
  "versions": 6886, "done": 4210, "waiting": 2673, "failed": 3,
  "files": 21050, "bytes": 512300000
}
```

- `done`: version đã có bản ở đúng các bề rộng này; `waiting`: worker còn phải làm hoặc thử lại; `failed`: worker đã thôi
  thử sau `max-failures` lần hỏng (xem log `Could not make the sized copies of media version …`).
- `files`: số bản đang lưu, tính theo các bề rộng hiện tại; `bytes`: tổng bytes của chúng.

`POST /admin/storage/estimates` — body `{target: "MEDIA" | "SOURCES", files: [{sha256?, sizeBytes}]}`, 1–20.000 tệp.

```json
{
  "target": "SOURCES",
  "files": 262, "bytes": 259500000,
  "knownFiles": 0, "knownBytes": 0,
  "newFiles": 262, "newBytes": 259500000,
  "classA": 524, "classB": 524,
  "storageBytesAfter": 1340300000, "storageShareAfter": 0.134, "level": "OK"
}
```

- `knownFiles`, `knownBytes`: tệp có SHA-256 đã nằm trên R2.
- Với `SOURCES`, tệp đã biết không tốn dung lượng hay thao tác. Với `MEDIA`, tệp đã biết vẫn tính vào `newBytes`, vì
  asset mới lưu bản riêng; Admin cảnh báo trùng trước khi tải.
- Mỗi tệp mới tính 2 thao tác lớp A (PUT, CopyObject) và 2 lớp B (HeadObject, GetObject lúc complete). Đọc lại để
  đối chiếu là việc của client và không nằm trong số này.
- Quá 20.000 tệp trả 400 `STORAGE_ESTIMATE_LIMIT_EXCEEDED`.

### Ảnh chiêu trên Wiki

Không có endpoint mới. Chi tiết tướng công khai đã trả ảnh thư viện icon kỹ năng trong `skillMedia` cho kỹ năng chưa
gắn icon (mục 7, "Skills"); Wiki chỉ dùng `skillMedia` và `skillStateMedia`, không đọc ảnh từ `resources/`.

### Mã lỗi mới của Media

```text
SOURCE_COLLECTION_NOT_FOUND         404
SOURCE_COLLECTION_CODE_TAKEN        409
SOURCE_COLLECTION_VERSION_CONFLICT  409  context.currentVersion
SOURCE_FILE_NOT_FOUND               404
SOURCE_FILE_PATH_TAKEN              409  context.fileId, context.sha256, context.version
SOURCE_FILE_VERSION_CONFLICT        409  context.currentVersion
SOURCE_FILE_TYPE_NOT_ALLOWED        415  context.contentType
SOURCE_FILE_TOO_LARGE               413  context.maxBytes
SOURCE_UPLOAD_NOT_FOUND             404
SOURCE_UPLOAD_NOT_UPLOADED          409
SOURCE_UPLOAD_EXPIRED               409  context.expiresAt
SOURCE_UPLOAD_REJECTED              409  context.reason
SOURCE_UPLOAD_IN_PROGRESS           409
SOURCE_OBJECT_NOT_FOUND             404
SOURCE_OBJECT_IN_USE                409  context.files, context.usages
SOURCE_OBJECT_BUSY                  409
SOURCE_LINK_LIMIT_EXCEEDED          400  context.max
STORAGE_ESTIMATE_LIMIT_EXCEEDED     400  context.max
```

## Slug công khai theo ngôn ngữ (28/11/2026, ADR-039)

Mỗi mục công khai có tối đa một slug hiện tại cho mỗi ngôn ngữ Wiki (`vi-VN`, `en-US`) và giữ mọi slug cũ. Backend
chỉ trả slug; Wiki tự dựng đường dẫn từ từ mục và slug (ADR-039). Các câu trả lời công khai khác chưa có slug. Mọi
đường dẫn dưới đây nằm dưới `/api/wiki/v1`.

### Công khai

GET `/slugs`
- Không nhận query; tham số nào cũng trả 400 `INVALID_QUERY_PARAMETER`.
- Trả `{entries: [{kind, id, code, slugs, retired, aliases}]}`, sắp theo `kind` rồi `code`:
  - `kind`: `arcana`, `enchantment`, `hero`, `item`, `mode`, `spell` hoặc `term`.
  - `id`: UUID của mục; `null` với thuật ngữ.
  - `code`: mã ổn định, luôn phân giải ở mọi ngôn ngữ. Với thuật ngữ là `reference_key`.
  - `slugs`: slug hiện tại theo locale, chỉ các locale đã có. Locale không có thì client dùng `code`.
  - `retired`: slug cũ theo locale, cũ trước. Chúng vẫn dẫn về mục.
  - `aliases`: định danh khác vẫn phân giải, theo thứ tự chữ. Hiện chỉ có mã cũ của tướng (`hero.hero_code_alias`).
- Chỉ có mục công khai:
  - Tướng không phải dạng (trang dạng dùng slug của tướng chứa dạng và `form_key`) và mục kho mà người đọc thấy được
    một revision `PUBLISHED`: revision của patch mà một khu vực đang mở của ruleset đã tới, hoặc revision không có
    patch (mục kho: chỉ baseline, như đọc danh mục hiện tại).
  - Mục chỉ có revision của patch mà lịch phát hành còn chờ thì chưa có mặt. Slug của nó đã được giữ từ lúc xuất bản,
    và nó có mặt khi lịch phát hành tới hạn.
  - Chế độ chơi có revision `PUBLISHED`; thuật ngữ `kind = term` mà trang Thuật ngữ liệt kê (`inGlossary` khác
    `false`).
  - Mục chưa có slug nào vẫn có mặt.
- Cache: chính sách public của mục 51 (ETag, `max-age=60`, 304 khi `If-None-Match` khớp). Redis giữ câu trả lời trong
  vùng `PUBLIC_CATALOGS`. Mỗi lần ghi slug có audit `PUBLIC_SLUG`, làm tăng epoch, nên lần đọc sau thấy ngay. Khóa
  cache gồm patch đang hiệu lực ở mọi khu vực mở, nên khi một lịch phát hành tới hạn, lần đọc kế tiếp đọc lại ngay,
  không chờ TTL.

```json
{
  "entries": [
    {"kind": "hero", "id": "…", "code": "wukong", "slugs": {"en-US": "wukong", "vi-VN": "ngo-khong"},
     "retired": {}, "aliases": ["ngo-khong"]},
    {"kind": "spell", "id": "…", "code": "cap-cuu", "slugs": {"en-US": "heal", "vi-VN": "cap-cuu"},
     "retired": {}, "aliases": []},
    {"kind": "term", "id": null, "code": "sat-thuong-vat-ly",
     "slugs": {"en-US": "physical-damage", "vi-VN": "sat-thuong-vat-ly"}, "retired": {}, "aliases": []}
  ]
}
```

### Quản trị

| Loại | Đường dẫn | Quyền đổi |
|---|---|---|
| Tướng | `/admin/heroes/{heroId}/slugs` | `hero:publish` |
| Trang bị | `/admin/items/{id}/slugs` | `item:publish` |
| Bảng ngọc | `/admin/arcana/{id}/slugs` | `arcana:publish` |
| Phụ trợ | `/admin/spells/{id}/slugs` | `spell:publish` |
| Phù hiệu | `/admin/enchantments/{id}/slugs` | `enchantment:publish` |
| Chế độ chơi | `/admin/game-modes/{id}/slugs` | `gamemode:publish` |
| Thuật ngữ | `/admin/reference-terms/{referenceKey}/slugs` | `hero:write`, như khi lưu cấu hình tham chiếu |

GET `<đường dẫn>`
- Cần `catalog:read`. Không nhận query. Admin trả `Cache-Control: no-store`.
- Trả `{entries: [{locale, current, retired: [{slug, retiredAt}]}]}`: một dòng cho mỗi ngôn ngữ Wiki, `vi-VN` trước
  `en-US`. `current` là `null` khi ngôn ngữ chưa có slug. `retired` cũ trước.
- Mục không tồn tại: 404 `HERO_NOT_FOUND`, `ITEM_NOT_FOUND`, `ARCANA_NOT_FOUND`, `SPELL_NOT_FOUND`,
  `ENCHANTMENT_NOT_FOUND`, `GAME_MODE_NOT_FOUND`; thuật ngữ: 404 `REFERENCE_TERM_NOT_FOUND` khi cấu hình không có mục
  `term` với khóa đó. Dạng và mục chưa xuất bản vẫn đọc được, các dòng không có slug.

PUT `<đường dẫn>/{locale}`
- Body `{slug}`, `slug` bắt buộc. Có hiệu lực ngay, không qua nháp. Trả cùng dạng như GET.
- Thứ tự kiểm tra: locale, dạng của slug, khóa mục (tướng, mục kho, chế độ: dòng identity `FOR UPDATE`; thuật ngữ: dòng
  cấu hình tham chiếu), mục có được đặt slug không, slug đã bị chiếm chưa.
- Mỗi lần đổi chạy trong transaction riêng. Lần tạo slug không khóa mục, nên nó hay một lần đổi khác có thể commit một
  dòng trùng sau bước kiểm tra. Khi lần ghi chạm ràng buộc unique, service chạy lại một lần trong transaction mới. Lần
  chạy lại thấy dòng đó: trả `*_SLUG_TAKEN` có `takenBy`, hoặc coi slug mà lần tạo vừa giao cho chính mục là slug hiện
  tại và cho nó thôi dùng như mọi slug hiện tại.
- Kết quả:
  - Slug đang là slug hiện tại: không đổi gì, không ghi audit.
  - Slug cũ của chính mục: dùng lại slug đó, slug hiện tại thôi dùng.
  - Slug mới: slug hiện tại (nếu có) thôi dùng, slug mới thành slug hiện tại.
- Audit `HERO_SLUG_CHANGED`, `ITEM_SLUG_CHANGED`, `ARCANA_SLUG_CHANGED`, `SPELL_SLUG_CHANGED`,
  `ENCHANTMENT_SLUG_CHANGED`, `GAME_MODE_SLUG_CHANGED`, `REFERENCE_SLUG_CHANGED`. Aggregate `PUBLIC_SLUG`, id là id của
  mục (thuật ngữ: id của cấu hình tham chiếu). Metadata `kind`, `locale`, `slug`, `change` (`CREATE` hoặc
  `REVIVE`), `previous` khi trước đó có slug hiện tại; thuật ngữ có thêm `referenceKey`.
- Lỗi:

| Status | Mã | Khi |
|---|---|---|
| 400 | `INVALID_REQUEST` | Thiếu `slug`, `slug` là `null` hoặc body có field lạ |
| 400 | `HERO_SLUG_INVALID`, `ITEM_SLUG_INVALID`, `ARCANA_SLUG_INVALID`, `SPELL_SLUG_INVALID`, `ENCHANTMENT_SLUG_INVALID`, `GAME_MODE_SLUG_INVALID`, `REFERENCE_SLUG_INVALID` | Slug rỗng, sai dạng `^[a-z0-9]+(-[a-z0-9]+)*$`, dài quá 120 ký tự hoặc giống UUID. `context.violation`: `INVALID`, `TOO_LONG` hoặc `UUID_SHAPED` |
| 404 | `*_NOT_FOUND` như GET | Không có mục |
| 409 | `HERO_SLUG_TAKEN`, `ITEM_SLUG_TAKEN`, `ARCANA_SLUG_TAKEN`, `SPELL_SLUG_TAKEN`, `ENCHANTMENT_SLUG_TAKEN`, `GAME_MODE_SLUG_TAKEN`, `REFERENCE_SLUG_TAKEN` | Mục khác cùng loại giữ slug đó trong cùng ngôn ngữ, hiện tại hay đã thôi dùng; hoặc slug là mã của mục khác cùng loại (tướng: cả mã cũ; thuật ngữ: `reference_key` của thuật ngữ khác). `context`: `locale`, `slug`, `takenBy` (mã hoặc `reference_key` của mục kia; không có khi lần chạy lại cũng chạm ràng buộc unique) |
| 422 | `HERO_INVALID_CONTENT`, `ITEM_INVALID_CONTENT`, `ARCANA_INVALID_CONTENT`, `SPELL_INVALID_CONTENT`, `ENCHANTMENT_INVALID_CONTENT`, `GAME_MODE_INVALID_CONTENT` | Locale ngoài `vi-VN`, `en-US`; mục chưa xuất bản; tướng là một dạng |
| 422 | `REFERENCE_INVALID_LOCALE` | Thuật ngữ, locale ngoài `vi-VN`, `en-US` |
| 422 | `REFERENCE_INVALID_SETTINGS` | Thuật ngữ mà trang Thuật ngữ không liệt kê (`inGlossary: false`) |

- Mô tả OpenAPI nằm trên các interface `*SlugsApi` (`HeroSlugsApi`, `ItemSlugsApi`, `ArcanaSlugsApi`, `SpellSlugsApi`,
  `EnchantmentSlugsApi`, `GameModeSlugsApi`, `TermSlugsApi`). Hai endpoint của tướng cũng có trong hợp đồng viết tay
  `src/main/resources/contracts/hero-authoring.openapi.json` (`heroSlugs`, `setHeroSlug`; schema `HeroSlugs`,
  `HeroSlugLocale`, `HeroSlugRetired`, `SetHeroSlug`).

### Mã mới không trùng slug

Mã luôn dẫn tới mục ở mọi ngôn ngữ, nên mã mới không được là slug mà mục khác cùng loại đang giữ, hiện tại hay đã thôi
dùng, ở bất kỳ ngôn ngữ nào. Hai loại khác nhau vẫn có thể có mã trùng slug của nhau.

| Tạo | Status | Mã |
|---|---|---|
| Tướng (`POST /admin/heroes`; mã đã đổi theo `CharacterCodes`) | 409 | `HERO_CODE_EXISTS` |
| Trang bị, bảng ngọc, phụ trợ, phù hiệu | 409 | `ITEM_CONFLICT`, `ARCANA_CONFLICT`, `SPELL_CONFLICT`, `ENCHANTMENT_CONFLICT` |
| Chế độ chơi | 409 | `GAME_MODE_CODE_TAKEN` |
| Thuật ngữ: `PUT /admin/reference-settings` thêm mục `kind = term` mà cấu hình chưa có | 422 | `REFERENCE_INVALID_SETTINGS`, `context.referenceKey` (khóa mới), `context.takenBy` (`reference_key` của thuật ngữ giữ slug) |

Thuật ngữ được thêm lại vào cấu hình giữ slug của chính nó. Khóa mà cấu hình đã có không bị kiểm tra lại, nên lưu
cấu hình không hỏng vì một mục có sẵn.

### Slug do service tạo

Slug ban đầu không đi qua API (quy tắc ở ADR-039). Service tạo slug còn thiếu khi khởi động và trong transaction xuất
bản (tướng, ảnh trang phục, bốn module kho, chế độ chơi) hoặc lưu cấu hình tham chiếu (thuật ngữ). Mục chỉ có revision
của patch mà lịch phát hành còn chờ cũng được tạo slug ngay, từ tên nó được xuất bản; mục đã công khai chỉ lấy tên từ
revision người đọc thấy được. Mỗi lần tạo có thêm
dòng ghi một audit: `HERO_SLUGS_FILLED`, `ITEM_SLUGS_FILLED`, `ARCANA_SLUGS_FILLED`, `SPELL_SLUGS_FILLED`,
`ENCHANTMENT_SLUGS_FILLED`, `GAME_MODE_SLUGS_FILLED`, `REFERENCE_SLUGS_FILLED`. Actor là service
`urn:wikiaov:system` / `public-slugs`, aggregate `PUBLIC_SLUG`, id `00000000-0000-0000-0000-000000000000`, metadata
`{kind, created}`.

### Mã lỗi mới

```text
HERO_SLUG_INVALID             400  context.violation
HERO_SLUG_TAKEN               409  context.locale, context.slug, context.takenBy
ITEM_SLUG_INVALID             400  context.violation
ITEM_SLUG_TAKEN               409  context.locale, context.slug, context.takenBy
ARCANA_SLUG_INVALID           400  context.violation
ARCANA_SLUG_TAKEN             409  context.locale, context.slug, context.takenBy
SPELL_SLUG_INVALID            400  context.violation
SPELL_SLUG_TAKEN              409  context.locale, context.slug, context.takenBy
ENCHANTMENT_SLUG_INVALID      400  context.violation
ENCHANTMENT_SLUG_TAKEN        409  context.locale, context.slug, context.takenBy
GAME_MODE_SLUG_INVALID        400  context.violation
GAME_MODE_SLUG_TAKEN          409  context.locale, context.slug, context.takenBy
REFERENCE_SLUG_INVALID        400  context.violation
REFERENCE_SLUG_TAKEN          409  context.locale, context.slug, context.takenBy
REFERENCE_TERM_NOT_FOUND      404
```

## Mức dịch nội dung (04/12/2026, ADR-048)

Cho thẻ Dịch của trang Admin "Ngôn ngữ": mỗi mục người đọc mở được có những trường chữ nào, mỗi trường đã viết ở ngôn ngữ nào. Nội
dung viết tiếng Việt trước, nên một trường cần bản dịch ở ngôn ngữ X khi nó đã có chữ tiếng Việt mà X chưa có.

GET `/admin/translation-coverage`
- Cần `catalog:read`. Không nhận query; tham số nào cũng trả 400 `INVALID_QUERY_PARAMETER`.
- Trả `{locales, entries}`:
  - `locales`: mọi ngôn ngữ có chữ ở ít nhất một mục, `vi-VN` trước, `en-US` sau, còn lại theo thứ tự chữ.
  - `entries`: theo `area` rồi theo thứ tự của từng danh mục. Mỗi mục `{area, ownerId, ownerCode, partKey, name,
    revisionId, fields}`.
- `area` và mục được đếm:
  - `HERO_PROFILE`, `HERO_SKILL`, `HERO_SKIN`: hồ sơ, từng chiêu, từng trang phục trong revision người đọc đang thấy của
    mỗi tướng. Dạng của tướng là tướng riêng nên có mục riêng. `partKey` là `skill_key` hoặc `skin_key`.
  - `ITEM`, `ARCANA`, `ENCHANTMENT`, `SPELL`: revision người đọc đang thấy của mỗi mục kho. Phụ trợ có chữ riêng cho từng
    mục tiêu: `partKey` là `target_key`, `null` với chữ chính.
  - Revision người đọc đang thấy (25/12/2026): `PUBLISHED` của bản cập nhật mới nhất mà một khu vực đang mở đã tới, rồi
    `publication_sequence` lớn nhất. Revision của bản còn trên máy chủ thử nghiệm (ADR-052) chỉ được đọc khi mục chưa có
    bản nào khác. Danh sách `GET /admin/skins` chọn cùng cách.
  - `TERM`: thuật ngữ `kind = term` của cấu hình tham chiếu, theo `display_order`. Cấu hình không có revision nên
    `revisionId` là `null`; `ownerCode` là `reference_key`.
  - `GAME_MODE` (25/12/2026, ADR-086): chữ của chế độ đã xuất bản, của cẩm nang và bản đồ đã xuất bản. Mỗi phần của tài liệu
    là một mục: `ownerId` và `ownerCode` là chế độ; `partKey` là `null` với tên và mô tả của chế độ, `rules[2]`,
    `specialItems[14]`, rồi `auto-chess`, `auto-chess/units[3]`, `map`, `map/objects[2]`. `key` của trường là chỗ của câu
    trong phần đó, như `body` hay `tiers[1].effect`. Câu lặp lại trong một tài liệu chỉ có mặt ở chỗ đầu tiên.
  - Bản nháp không được đếm: bản dịch được tính khi đã xuất bản.
- `name` là tên tiếng Việt, không có thì tên tiếng Anh, không có nữa thì mã. `revisionId` là revision đã đọc, để Admin mở
  đúng trình sửa.
- `fields`: `[{key, source, written, copied}]`, theo thứ tự trình sửa hiển thị. Trường không ngôn ngữ nào có chữ bị bỏ
  qua.
  - `source` (22/12/2026): chữ để dịch từ đó, là chữ tiếng Việt; không có thì của ngôn ngữ đứng đầu `written`.
  - Hồ sơ tướng: `name`, `title`, `summary`, `lore`, `strengths`, `weaknesses`, `counterTips`. Chiêu: `name`,
    `description`, `summary`, `variantCondition`. Trang phục: `name`, `description`, `acquisitionNote`. Mục kho: `name`,
    `summary`, `description`, `effects` (tên và mô tả các hiệu ứng, mỗi hiệu ứng một dòng). Thuật ngữ: `name`,
    `description`.
  - `written`: các ngôn ngữ có chữ của riêng nó, gồm cả `vi-VN`. Chữ trắng tính là không có.
  - `copied`: các ngôn ngữ có chữ giống hệt tiếng Việt (sau khi bỏ khoảng trắng đầu cuối) mà chữ đó có dấu tiếng Việt.
    Người đọc ngôn ngữ đó cũng không đọc được, nên Admin coi là còn thiếu. Tên viết giống nhau ở mọi ngôn ngữ, như
    `Airi`, vẫn là `written`.

```json
{
  "locales": ["vi-VN", "en-US", "th-TH", "zh-TW"],
  "entries": [
    {"area": "HERO_PROFILE", "ownerId": "…", "ownerCode": "airi", "partKey": null, "name": "Airi",
     "revisionId": "…", "fields": [
       {"key": "name", "source": "Airi", "written": ["vi-VN", "en-US"], "copied": []},
       {"key": "title", "source": "Ninja rồng", "written": ["vi-VN"], "copied": ["en-US"]}]},
    {"area": "SPELL", "ownerId": "…", "ownerCode": "cap-cuu", "partKey": null, "name": "Cấp cứu",
     "revisionId": "…", "fields": [
       {"key": "name", "source": "Cấp cứu", "written": ["vi-VN", "en-US", "zh-TW"], "copied": []}]}
  ]
}
```
