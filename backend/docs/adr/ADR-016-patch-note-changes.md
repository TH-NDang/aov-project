# ADR-016 — Ghi thay đổi tướng từ ghi chú cập nhật và suy ra dữ liệu patch cũ

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-10-29

## Bối cảnh

Dữ liệu tướng chủ yếu được thu thập ở mùa/patch hiện tại. Change set hiện bắt buộc một revision
GAME_PATCH đã xuất bản làm đích, còn import PATCH_UPDATE cần snapshot trước đó; thiếu dữ liệu của
patch cũ thì báo INSUFFICIENT_DATA. Vì vậy không thể ghi thay đổi của các patch đã qua trong mùa dù
ghi chú cập nhật chính thức đã nêu rõ từng thay đổi, và trang mùa/patch không hiển thị được các thay
đổi đó.

Các dòng thay đổi đã có khóa chỉ số/kỹ năng cùng giá trị cũ và mới, đủ để mô tả thay đổi mà không
cần snapshot đầy đủ của tướng ở patch đó.

## Quyết định

- Change set của tướng có nguồn `sourceKind`:
  - `SNAPSHOT`: như hiện tại, đích là revision GAME_PATCH đã xuất bản đúng variant; giá trị chỉ
    số/vai trò/ảnh được đối chiếu với snapshot nguồn và đích.
  - `PATCH_NOTES`: ghi từ ghi chú cập nhật chính thức. Không bắt buộc revision nguồn hoặc đích; bắt
    buộc `sourceUrl` HTTP(S). Dòng STAT và SKILL phải có cả giá trị cũ và mới. Khóa chỉ số và kỹ năng
    phải thuộc snapshot đã xuất bản mới nhất của tướng trong cùng ruleset khi tướng đã có snapshot.
    Không nhận dòng VISUAL vì thay đổi ảnh cần asset thật.
- Mỗi tướng/variant vẫn tối đa một change set; change set vẫn bất biến sau khi ghi.
- Danh mục theo mùa/patch đếm cả change set từ ghi chú. Tên tướng lấy từ revision đích khi có; không
  có thì lấy snapshot chưa hủy mới nhất của tướng trong ruleset.
- Không suy luận BUFF/NERF từ dấu của giá trị; người biên tập chọn tính chất từng dòng.
- Dữ liệu tướng tại một patch được suy ra khi đọc, không lưu thành snapshot:
  - có revision đã xuất bản đúng patch: dùng revision đó (quan sát);
  - có revision đã xuất bản trước patch: áp xuôi giá trị mới của các change set trong khoảng
    `(mốc trước, patch]`;
  - chỉ có revision sau patch: áp ngược giá trị cũ của các change set trong khoảng `(patch, mốc sau]`
    theo thứ tự giảm dần.
  Giá trị bị chạm được đánh dấu suy ra, kèm change set; phần còn lại giữ như bản neo và đánh dấu chưa
  xác minh. Kỹ năng chỉ trả giá trị theo trường đã ghi vì nội dung kỹ năng là mô tả tự do.

### Bổ sung ngày 2026-11-03: chọn mốc quan sát

Có thể chọn rõ `anchorRevisionId` để dùng baseline mới suy ngược dù tướng đã có mốc cũ. Mốc được chọn
phải đã xuất bản, thuộc đúng tướng/ruleset và có patch xác định; mốc nháp, đã hủy, khác phạm vi hoặc
không rõ patch bị từ chối. Khi bỏ tham số, API giữ thuật toán tự động nêu trên. Admin mặc định chọn
DATA_BASELINE đã xuất bản ở patch mới nhất, cho phép chọn bản khác hoặc quay về tự động; lựa chọn
mốc độc lập với patch đang xem. Không xóa snapshot cũ và không coi dữ liệu OCR chưa duyệt là mốc.

### Bổ sung ngày 2026-11-11: xem tướng ở mốc cũ trên wiki công khai

Phần lớn tướng chỉ được thu thập đầy đủ ở patch mới nhất, nên khi người đọc chọn một patch cũ hơn, API công khai
không tìm thấy revision ở hoặc trước mốc đó và wiki báo không tìm thấy tướng. Người đọc mất luôn thay đổi của tướng ở
patch đó dù ghi chú cập nhật đã được ghi.

- Khi chọn mốc lịch sử (`seasonId` hoặc `patchVariantId`), `/heroes`, `/heroes/{id}`, `/heroes/{id}/manifest` và
  `/skins` dùng revision đã xuất bản ở hoặc trước mốc như trước. Nếu tướng chưa có revision như vậy, dùng revision đã
  xuất bản có patch sớm nhất sau mốc (quan sát sau). Quan sát sau phải cùng ruleset, đã đến thời điểm công bố và
  không vượt patch đang có hiệu lực của thị trường; quan sát chưa xác định patch không được dùng làm quan sát sau.
- Mục dùng quan sát sau có `laterObservation: {patchVariantId, patchCode}`. Wiki phải ghi rõ nội dung được ghi nhận
  ở patch đó, không trình bày như dữ liệu quan sát tại mốc đang xem. Thay đổi của từng patch vẫn đọc từ lịch sử
  thay đổi của tướng.
- Không áp ngược giá trị của change set vào nội dung công khai: mô tả kỹ năng là văn bản tự do. Bản suy ra theo
  trường vẫn là màn Admin `patch-view`.
- Change set có `introducesHero=true` đánh dấu patch tướng ra mắt. Ở mốc trước patch đó, tướng không xuất hiện và
  không dùng quan sát sau. Mỗi tướng có tối đa một change set ra mắt trong một ruleset; không nhận khi tướng đã có
  revision đã xuất bản có patch trước patch ra mắt. Tướng không có change set ra mắt được coi là đã có từ trước mọi
  patch đã ghi của ruleset.
- Đánh giá tổng thể có thêm `RELEASE` (Ra mắt), chỉ dành cho change set ra mắt; các dòng thay đổi giữ bộ tính chất
  cũ.
- Mọi thị trường dùng bộ quy tắc chung cho toàn bộ lịch sử, nên ghi được lịch phát hành của patch cũ hơn ngày thiết
  lập thị trường; Admin ghi lịch phát hành ngay trong patch.
- Wiki công khai chỉ trình bày thay đổi đã ghi thành change set (từ ghi chú cập nhật hoặc đối chiếu snapshot có người
  biên tập chọn tính chất). Khác biệt tự so giữa hai snapshot đã xuất bản không hiện ra công khai, kể cả đánh dấu
  cũ/mới trong mô tả kỹ năng, bảng thông số và chỉ số: khác biệt đó có thể chỉ là sửa câu chữ, chính tả hoặc cách ghi.
  Patch không có change set của tướng hiện là "ghi chú cập nhật không nhắc đến tướng". Admin vẫn so sánh snapshot
  khi biên tập.
- Chọn patch cũ trên trang tướng chỉ đổi phần kỹ năng (mô tả, bảng thông số, ảnh kỹ năng) theo revision của mốc đó.
  Hồ sơ, đánh giá, chỉ số cơ bản, vai trò, giá, trang phục và ảnh tướng giữ theo dữ liệu hiện tại: dữ liệu cũ của các
  phần này thường thiếu hoặc chỉ khác cách ghi, còn thay đổi thật đã nằm trong ghi chú cập nhật của patch. API công
  khai vẫn trả revision theo mốc như trước; wiki ghép phần kỹ năng của mốc vào dữ liệu hiện tại.

### Bổ sung ngày 2026-11-12: mô tả trước khi đổi của dòng cơ chế

Ghi chú cập nhật của một lần làm lại thường chỉ mô tả cơ chế mới, không có giá trị cũ để so, và tướng thường chưa có
revision ở patch trước đó. Nguồn khác, ví dụ một bản cũ của trang wiki bên ngoài, có thể cho biết kỹ năng làm gì trước
khi đổi, nhưng change set đã ghi thì bất biến.

- Mỗi dòng MECHANIC có thể có thêm tối đa một mô tả "trước khi đổi": văn bản người biên tập tự viết và link HTTP(S) của
  nguồn. Mô tả lưu ở bảng riêng `hero.hero_mechanic_change_previous`, chỉ thêm, không sửa hay xóa; dòng cơ chế và
  change set giữ nguyên.
- Ghi được sau khi change set đã ghi, cần quyền `patch:write`. Mô tả này không phải dữ liệu đã quan sát: không suy ra
  số liệu, không tạo snapshot và không đổi kết quả `patch-view`.
- Lịch sử thay đổi (Admin và công khai) trả `previous: {description, sourceUrl, recordedAt}` trên dòng cơ chế, `null`
  khi chưa ghi.
- Nguồn bên ngoài có giấy phép riêng (Liquipedia dùng CC BY-SA): người biên tập viết lại bằng lời của mình, không chép
  nguyên văn, và luôn ghi nguồn; giao diện hiện link nguồn cạnh mô tả.

### Bổ sung ngày 2026-11-27: sửa tại chỗ change set đã ghi

Dữ liệu patch hiện vẫn đang được nhập và chưa công bố chính thức; người biên tập cần sửa lỗi gõ hoặc dòng ghi sai mà
không phải ghi lại từ đầu. Chủ dự án chọn cách dễ thao tác trước: sửa ghi đè tại chỗ, không giữ lịch sử từng lần sửa.

- PUT `admin/hero-changes/{changeSetId}` (quyền `patch:write`) thay dòng thay đổi, tóm tắt của các locale được gửi và
  link nguồn; tướng, patch, nguồn, revision, cờ ra mắt, đánh giá tổng thể và vị trí trong patch giữ nguyên.
- Trigger `hero.guard_change_history` vẫn chặn mọi UPDATE/DELETE, trừ transaction đã bật cờ
  `hero.change_history_rewrite`; chỉ lần sửa này bật cờ. Mỗi lần sửa có audit `HERO_PATCH_CHANGE_EDITED`.
- Công tắc `wiki.hero.change-edits` (biến môi trường `HERO_CHANGE_EDITS`, mặc định `true`). Khi dữ liệu công bố chính
  thức, đặt `false` để khóa lại: lần sửa trả 409 `HERO_PATCH_CHANGE_LOCKED`, change set trở lại bất biến như quyết
  định gốc. Nếu sau này cần sửa có lịch sử, thêm phiên bản change set thay cho công tắc này.

### Bổ sung ngày 2026-11-27: link nguồn dùng chung của patch

Trang ghi chú cập nhật chính thức liệt kê mọi thay đổi của patch trên một trang, nên dán cùng một link cho từng tướng
là thừa. Một patch cũng thường có nhiều trang nguồn: bản tiếng Việt, bản của thị trường khác, bản máy chủ thử nghiệm.

- Mỗi variant có tối đa 10 link nguồn chung, mỗi link có nhãn (ngôn ngữ, thị trường hoặc mô tả ngắn) và ngôn ngữ tùy
  chọn, theo thứ tự biên tập viên chọn. Danh sách được thay cả cụm.
- Change set `PATCH_NOTES` vẫn cần nguồn, nhưng là link riêng hoặc link chung của patch. Link riêng chỉ dùng khi một
  thay đổi đến từ trang khác các trang chung.
- Trang patch công khai hiện các link chung thay cho một link suy ra từ change set.

### Bổ sung ngày 2026-11-28: bỏ link riêng của từng tướng

Chủ dự án muốn nguồn chỉ nằm ở patch: các link "Từ ghi chú cập nhật" của từng tướng được đưa lên thành link chung,
mỗi địa chỉ một lần.

- V085 thêm mọi `source_url` khác nhau của change set `PATCH_NOTES` vào `patch.variant_source` của variant đó, sau các
  link đã có, theo thứ tự ghi nhận đầu tiên, tối đa 10 link. Nhãn và ngôn ngữ suy từ tên miền (lienquan.garena.vn là
  Việt Nam, rov.in.th là Thái Lan, máy chủ thử nghiệm ghi thêm "Thử nghiệm"; bài Indonesia có đuôi "en" là bản tiếng
  Anh nên ngôn ngữ là `en`); tên miền khác dùng chính tên miền làm nhãn.
  Cột `source_url` của change set giữ nguyên, không xóa dữ liệu.
- Admin không còn ô link riêng cho tướng và không hiện link nguồn trên từng dòng tướng. Patch chưa có link chung thì
  form ghi thay đổi mời thêm link chung trước khi lưu. Change set cũ chưa có link chung giữ link riêng khi sửa.
- Trang tướng công khai dẫn tới link chung của patch theo ngôn ngữ người đọc, link riêng chỉ là dự phòng.

### Bổ sung ngày 2026-11-28: nguồn theo thị trường

Link nguồn chung ghi thêm thị trường của bài (tùy chọn) và mỗi patch có tối đa 20 link, xem ADR-038.

### Bổ sung ngày 2026-12-02: đưa số liệu đã ghi vào mô tả kỹ năng

Change set `PATCH_NOTES` chỉ lưu dòng thay đổi, không có bước nào cập nhật mô tả kỹ năng của revision đã xuất bản.
Vì vậy sau một patch, trang tướng vẫn hiện mô tả và bảng thông số của bản cũ dù ghi chú cập nhật đã được ghi (13 tướng
của patch 17/11 và 26/11/2026). Đây là thiếu sót thiết kế, không phải lỗi. Chủ dự án chọn: có bản mới thì Admin tạo
nháp với số mới để duyệt rồi đăng; patch cũ thì wiki suy ra số khi đọc và ghi rõ là suy ra.

- Giá trị của dòng SKILL được đọc theo các dạng đang ghi: `A + B*(rank-1) + C*chỉ số`, `A - B*(rank-1)`,
  `A + B/cấp chiêu + C công vật lý`, `A + B/cấp` (theo cấp tướng), khoảng `A–B (+C …)`, danh sách `a/b/c…` và số đơn
  có đơn vị. Giá trị không đọc được (câu chữ, "12% máu của Zip") được để lại cho người biên tập.
- Viết giá trị mới (hoặc cũ khi suy ngược) vào: mọi ngôn ngữ của mô tả (số gốc, số theo cấp trong ngoặc, phần trăm
  của chỉ số trong thẻ màu), hàng của bảng cấp có đúng các số cũ, và phần hồi chiêu/năng lượng của ảnh chụp nguồn.
  Chỉ thay khi số cũ xuất hiện đúng một chỗ; nhiều chỗ hoặc không thấy thì báo, không đoán. Dòng cơ chế (làm lại,
  thêm hiệu ứng) không có số để thay, luôn để người biên tập viết.
- Admin: `GET /admin/heroes/{heroId}/revisions/{revisionId}/skill-text` liệt kê các patch sau revision có dòng kỹ
  năng hoặc cơ chế, kết quả từng dòng (`APPLIED`, `UNCHANGED`, `NOT_FOUND`, `AMBIGUOUS`, `NOT_READ`, `NO_SKILL`) và
  `newest` cho biết revision có phải bản người đọc đang thấy ở patch mới nhất không.
  `POST .../skill-text/draft` với `patchVariantId` tạo nháp GAME_PATCH tại patch đó từ revision đang thấy, đã viết số
  của mọi patch tới đó. Người biên tập sửa phần còn lại rồi xuất bản như mọi nháp; không có gì được xuất bản tự động.
- Wiki công khai: đọc ở patch trước bản quan sát (quan sát sau) thì phần kỹ năng được suy ngược theo các change set
  trong khoảng và có `derivedSkillText: {applied, unapplied, mechanics}`; đọc ở patch sau mà mô tả chưa theo kịp thì
  có `skillTextBehind: {patchVariantId, patchCode}`. Điều này thay cho câu "không áp ngược giá trị của change set vào
  nội dung công khai" của bổ sung 2026-11-11, chỉ với số liệu kỹ năng; các phần khác giữ nguyên quy tắc cũ.
- Bước viết lại câu chữ bằng Claude (như dịch bài viết) có thể gắn sau vào nháp này; cách tạo nháp không phải đổi.

### Bổ sung ngày 2026-12-03: xóa hẳn link riêng của từng tướng

Chủ dự án muốn bỏ hẳn link nguồn riêng của từng tướng để sau này không ai nhầm nó với link chung của patch.

- V105 đưa mọi địa chỉ change set tướng còn giữ vào `patch.variant_source` của variant nếu patch chưa có, nhãn và ngôn
  ngữ suy như V085: cả cột `source_url` (mọi `source_kind`) lẫn dòng "Nguồn: <link>" mà tóm tắt cũ ghi cho cùng mục
  đích. Dòng "Nguồn: <link>" rời tóm tắt, phần chữ còn lại giữ nguyên; tóm tắt chỉ có dòng đó thì giữ để không rỗng.
  Migration dừng nếu một địa chỉ không đưa lên được (không phải link http(s) hoặc patch vượt 20 link) thay vì bỏ mất.
  Sau đó cột `hero.hero_patch_change_set.source_url` bị xóa.
- Dữ liệu thật trước V105 (3/12/2026): 963/988 change set có link riêng, đều đã nằm trong link chung của patch; 24
  tóm tắt có dòng "Nguồn:" cũng đã có trong link chung.
- API ghi và sửa change set tướng không còn trường `sourceUrl` (gửi lên trả 400 `UNKNOWN_FIELD`), lịch sử thay đổi
  không trả `sourceUrl`. Change set `PATCH_NOTES` cần patch có ít nhất một link chung, thiếu thì 422.
- Admin không gửi link riêng nữa, kể cả khi sửa change set cũ: patch chưa có link chung thì mời thêm link chung.
- Wiki chỉ dẫn link chung của patch; trang patch chỉ còn dùng link của bản ghi kho (trang bị, phụ trợ, ngọc, phù hiệu)
  làm dự phòng khi patch chưa có link chung. Nguồn của mô tả cơ chế trước khi đổi (`previous.sourceUrl`) giữ nguyên.

## Hệ quả

- Ghi được thay đổi của các patch đã qua mà không cần thu thập lại toàn bộ dữ liệu tướng.
- Wiki mở được mọi tướng đã ra mắt ở mọi patch đã công bố của mùa, kèm thay đổi của patch đó, dù dữ liệu tướng
  được thu thập ở mùa hoặc patch nào.
- Kết quả suy ra chỉ đúng khi ghi chú cập nhật đầy đủ; giao diện phải hiển thị rõ nguồn suy ra và
  phần chưa xác minh, không trình bày như dữ liệu đã quan sát.
- Bảng `hero.hero_patch_change_set` thêm `source_kind`, `source_url` và cho phép revision đích null
  với nguồn `PATCH_NOTES`. Dữ liệu cũ mặc định là `SNAPSHOT`. Cột `source_url` bị xóa ở V105 (2026-12-03).
- Trang bị, phụ trợ, bảng ngọc và phù hiệu chưa áp dụng quyết định này; mở rộng sau theo cùng mô hình.
