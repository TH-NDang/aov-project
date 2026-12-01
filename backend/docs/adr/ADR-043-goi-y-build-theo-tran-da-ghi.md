# ADR-043 — Gợi ý build theo các ván đã ghi

**Trạng thái:** Chấp nhận (chủ dự án yêu cầu ngày 01/12/2026; mở PR và merge khi CI xanh)  
**Ngày:** 2026-12-01

## Bối cảnh

- Trình ghi ván của Admin (04 mục "Trang bị đã lên") ghi phụ trợ, phù hiệu, bảng ngọc và trang bị của từng tuyển thủ, mỗi
  thứ chọn từ cả danh mục. Cùng một tướng thường lên gần như cùng một bộ qua nhiều giải, nên người ghi chọn lại cùng các món
  ở mỗi ván.
- Chủ dự án muốn mỗi phần có gợi ý: trước hết theo chính tướng đó ở các ván đã ghi, món được dùng nhiều trận đứng đầu; tướng
  chưa ai ghi thì lấy các tướng liên quan; vẫn không có thì theo tính chất của tướng. Trang bị và bảng ngọc chỉ gợi ý cấp 3.
  Trước mắt chỉ dùng trong trình ghi để thao tác nhanh hơn, sau này dùng lại cho phần hiện build công khai.
- Ván nằm trong jsonb `tournament.game.content` (tuyển thủ ở `sides[].participants[]`). Lúc viết có khoảng 2.000 ván và
  không có bảng nào tách riêng phụ trợ, phù hiệu, ngọc hay trang bị.
- Wiki đã mô tả tướng: lớp (`roles`, như `MARKSMAN`), đường (`positions`) ở `/api/wiki/v1/heroes`, và đặc điểm bộ kỹ năng
  ở `/api/wiki/v1/hero-traits`. `community-service` đã đọc danh mục của ván từ Wiki qua `WikiCatalogSource`.

## Quyết định

**Logic ở `community-service`, capability `tournament/internal/suggestions`.** Phần `domain` (`BuildSuggester`) là hàm
thuần: nhận các lượt ghi (`SeatLoadout`), mô tả tướng (`HeroKit`) và tập món được phép (`SuggestionPool`), trả
`BuildSuggestion`. Không phụ thuộc Spring hay cơ sở dữ liệu, nên phần công khai sau này gọi lại được mà không chép logic.

**Ba nguồn, mỗi phần tự lùi.** Với mỗi phần (phụ trợ, phù hiệu, bảng ngọc, trang bị), nguồn đầu tiên có dữ liệu thắng:

1. `HERO`: các ván của chính tướng đó, mỗi ván tính 1.
2. `RELATED`: tối đa 8 tướng giống nó (độ giống từ 0,6) đã có người ghi phần này, gần nhất trước. Độ giống chỉ khác 0 khi
   chung ít nhất một lớp; tính bằng tỉ lệ trùng (Jaccard) của lớp (trọng số 0,5), đặc điểm bộ kỹ năng (0,3) và đường (0,2),
   bỏ phần mà một trong hai tướng chưa có. Mỗi ván tính bằng độ giống của tướng trong ván.
3. `NATURE`: mọi ván còn lại, tính 1 khi chung lớp và thêm 1 khi cùng đường của ván đang ghi. Tướng Wiki chưa mô tả chỉ
   khớp theo đường.
4. Không có gì thì `NONE`, Admin không hiện dải gợi ý của phần đó.

Phần này có thể lấy từ tướng đó trong khi phần khác lùi xuống tướng giống; ví dụ đã ghi phụ trợ nhưng chưa ghi trang bị.

**Xếp hạng.** Điểm (tổng trọng số) giảm dần, rồi số ván, rồi ván ghi gần nhất. Mỗi món ghi số ván (`games`) đã lấy nó. Giữ
tối đa 4 phụ trợ, 15 phù hiệu, 9 ngọc và 12 trang bị. Phù hiệu được đếm theo cả ô (chính hay phụ) và cấp; ngọc kèm màu và số
viên mà nhiều bảng nhất dùng. Thêm tối đa hai bộ trọn vẹn (`combos`): cả năm phù hiệu với ba ô chính, hay cả bảng ngọc đủ
30 viên, mỗi bộ đếm số ván lấy đúng bộ đó.

**Chỉ món của danh mục ván.** Món phải có trong danh mục của ván đang ghi (mùa, patch, khu vực như trang ghi đang dùng); bảng
ngọc và trang bị chỉ nhận cấp 3. Món lạ hay cấp thấp bị bỏ trước khi chọn nguồn, nên không giữ tướng ở nguồn `HERO` khi nó
chỉ có món không được gợi ý.

**Đọc ván đã ghi.** `RecordedSeats` đọc từng tuyển thủ có tướng của mọi ván chưa xóa bằng `jsonb_to_recordset`. Trang bị lấy
từ `build`; ván chưa có `build` thì lấy các ô đã biết của mọi ảnh chụp. `RecordedLoadouts` giữ bản trong bộ nhớ và mỗi lần
hỏi chỉ đọc lại các ván có `updated_at` đổi (từ 500 ván đổi thì đọc lại hết). Ván đang ghi (`gameId`) bị loại khỏi nguồn.
Mô tả tướng của Wiki giữ 10 phút cho mỗi khu vực; Wiki lỗi thì dùng danh sách trống 60 giây, gợi ý lùi về theo đường.

**API.** `GET /admin/build-suggestions?heroId=&lane=&gameId=&region=&locale=&seasonId=&patchVariantId=&includeUnscoped=`
(`tournament:read`) trả `{heroId, lane, roles, spells, enchantments, arcana, items}`, mỗi phần là
`{basis, games, heroes, picks [{id, games, primary?, tier?, color?, count?}], combos? [{picks, games}]}`. Tham số khác trả 400.
Đọc danh mục và Wiki trước, rồi mới mở giao dịch chỉ đọc để đọc ván, nên không giữ kết nối cơ sở dữ liệu khi gọi HTTP.

**Admin.** Trình ghi gọi một lần cho mỗi tướng và đường (giữ 5 phút, không làm mới sau mỗi lần ghi). Mỗi phần có dải "Gợi ý"
viền đứt, dòng nguồn ngắn ("4 trận của Valhein", "Tướng giống: Violet, Yorn", "Theo vai trò: Xạ thủ · Đường Rồng") và các ô
bấm một lần:

- Phụ trợ: 3 phụ trợ đầu.
- Phù hiệu: 3 phù hiệu chính cấp 3, và nút "Cả bộ" ghi cả năm ô (hỏi trước khi thay bộ đã ghi).
- Bảng ngọc: ngọc cấp 3, mỗi màu tối đa 2, và nút "Cả bảng" (hỏi trước khi thay bảng đã ghi).
- Trang bị: 8 món cấp 3 chưa có trong danh sách; món không còn ô trống mở danh mục và hỏi bán món nào. Danh mục có nhóm
  "Gợi ý" ngay dưới "Đã thấy".

## Hệ quả

- Không có bảng mới, không migration, không thêm secret. Gợi ý chỉ đọc, không ghi gì vào ván.
- Bản trong bộ nhớ thuộc từng tiến trình `community-service`; mỗi lần hỏi vẫn đọc mốc `updated_at` của mọi ván (một truy vấn
  nhỏ). Khi số ván lớn hơn nhiều, có thể thay bằng bảng tổng hợp mà không đổi API hay `BuildSuggester`.
- Độ giống phụ thuộc vào lớp, đường và đặc điểm Wiki ghi cho tướng. Đổi bộ đặc điểm (như ADR-040 và các bản sau) đổi tướng
  nào được coi là giống, không cần sửa code.
- Các ngưỡng (0,6; 8 tướng; số món giữ lại) là hằng số trong `BuildSuggester`, chỉnh khi người ghi thấy gợi ý chưa sát.
- Phần công khai sau này cần endpoint riêng (không cần token) và quyết định có gồm ván chưa công bố hay không; ADR này chưa
  mở endpoint công khai.

## Kiểm chứng

`BuildSuggesterTest` kiểm thứ tự theo số ván và ván gần nhất, món ngoài danh mục không giữ tướng ở nguồn `HERO`, trọng số của
tướng giống, lùi về lớp hoặc đường, tướng Wiki chưa mô tả, `NONE`, mỗi phần lùi riêng, bộ phù hiệu và bảng ngọc trọn vẹn.
`WikiCatalogTest` kiểm mô tả tướng ghép lớp, đường với đặc điểm và được giữ lại. `TournamentApiIntegrationTest` kiểm API chỉ
trả trang bị cấp 3 của tướng ở ván khác, bỏ ván đang ghi và từ chối tham số lạ. Phía Admin, `esports-suggestions`,
`esports-loadout` và `esports-build-editor` kiểm dòng nguồn, các ô gợi ý, nút "Cả bộ"/"Cả bảng" và món gợi ý khi đủ sáu ô.
