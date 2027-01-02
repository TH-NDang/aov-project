# Luật chọn build: trang bị, phù hiệu, bảng ngọc

Mọi chỗ cho chọn một phần của build (trang Build của Wiki, trang Build đề cử của Admin, phần ghi trận) đọc luật từ một chỗ chung trong `packages/ui/src/lib`. Đổi luật ở đó thì mọi nơi đổi theo. Chỗ chọn mới sau này cũng phải gọi các hàm này, không tự viết lại.

Nguyên tắc chung: **bộ chọn chỉ đưa ra thứ còn lắp được**. Thứ không lắp được thì không hiện, để mắt người dùng đi thẳng vào chỗ còn trống. Cái đã lắp vẫn hiện để gỡ ra được.

## Bảng ngọc: `@aov/ui/lib/arcana-page`

- Mỗi màu (đỏ, tím, xanh) có **10 ô**: `ARCANA_PAGE_SLOTS`. Bảng chỉ dùng ngọc cấp III: `ARCANA_PAGE_TIER`.
- Màu còn chỗ: bộ chọn đưa ra mọi ngọc của màu đó.
- Màu đã đủ 10: bộ chọn **không đưa ra ngọc mới** của màu đó, chỉ còn các ngọc đang lắp để bớt hoặc gỡ. Muốn đổi loại thì bớt một viên trước.
- Thêm ngọc thì chỉ lấp phần còn trống, không vượt 10 (`addArcana`, `fillArcana`).
- Bảng đọc từ nơi khác (đường dẫn, bộ đã lưu) được cắt về đúng luật (`fitArcanaPage`).

Hàm chính: `arcanaChoices` (bộ chọn đưa ra gì), `arcanaPlaced`, `arcanaRoom`, `openArcanaColor` (màu tiếp theo còn chỗ).

Tổng chỉ số của bảng (như bảng "Đặc tính cơ bản" của ngọc trong game) cộng ở một chỗ: `arcanaPageTotals` trong
`@aov/ui/lib/arcana-totals`; cấp của bảng (số trong vòng trước bảng ngọc của game, mỗi viên tính bằng bậc của nó, 30
viên bậc III là 90) là `arcanaPageLevel` ở cùng chỗ. Nơi nào hiện một bảng ngọc thì hiện tổng của nó. `ArcanaTotals`
(`@aov/ui/components/arcana-totals`) vẽ tổng thành một cột, mỗi chỉ số một dòng: hình và tên bên trái, số căn
thẳng bên phải. `ArcanaLevelRing` (`@aov/ui/components/arcana-level-ring`) vẽ lại vòng của game bằng nét (đo theo ảnh
màn Chuẩn bị, không dùng ảnh cắt), số giữa là cấp tính ra.

Một bảng ngọc hiện bằng **một thẻ chung**, `ArcanaPageCard` (`@aov/ui/components/arcana-page-card`), xếp như bảng Ngọc
của game: vòng cấp bên trái, các viên ngọc bên phải (viên rộng khoảng 0,78 bề ngang vòng, số viên "×10" nhỏ dưới viên,
chữ 12px vì giao diện không dùng chữ nhỏ hơn), tổng chỉ số ở dưới. Rê chuột, chạm hoặc bấm phím vào một viên thì mở
thẻ nhanh mà app đó dùng cho mọi món của build, có lối tới trang của viên ngọc (prop `peek`): Stream dùng thẻ "Xem trên
Wiki" như trang bị (chỉ số lấy từ danh mục giải đấu), Wiki và Admin dùng thẻ tham chiếu chung (`EntityReferencePopover`,
nút "Mở trang"). App nào không đưa thẻ thì viên ngọc chỉ hiện tên và chỉ số. Chỗ hẹp (hàng tuyển thủ, đầu ô ghi trận) chỉ đặt vòng cấp (`ArcanaRingMark`); rê, chạm hoặc
bấm phím vào vòng thì mở thẻ (`ArcanaPagePeek`). Bảng ngọc trong giải chỉ có hai trạng thái: **đã ghi hoặc chưa ghi**,
không có bảng ghi nửa chừng; chưa ghi thì vòng hiện "?" mờ.

Nơi dùng: Build đề cử trên Wiki và trong Admin đặt vòng trước các viên ngọc, rê vào vòng thì
hiện thẻ; lúc sửa bảng, Admin hiện vòng cạnh dòng "Tổng" luôn mở; trang Build của Wiki đặt vòng cạnh
bảng đang lắp, rê hoặc chạm vào vòng thì hiện tổng chỉ số, hiện thẻ này ở phần Tổng quan và cộng ngọc vào chỉ số của tướng (xem "Chỉ số tướng sau khi lắp"). Phần ghi trận của Admin (ô tuyển thủ ở đội hình và đầu ô: vòng, rê vào hiện thẻ; ô sửa bảng ngọc có
dòng tổng `ArcanaSum`) và Stream (đội hình của ván: vòng, `ArcanaPeek`; thẻ tuyển thủ của ván: thẻ đầy đủ) đọc `tier`
và `stats` của mục ngọc trong danh mục giải đấu (`arcanaPageOf` ở Stream).

## Trang bị: `@aov/ui/lib/build-items`

- Một tướng giữ **6 món**: `BUILD_ITEM_SLOTS`.
- Ba nhóm cửa hàng chỉ được giữ **một món**: giày (`toc-chay`), đồ đi rừng (`di-rung`), đồ phụ trợ (`phu-tro`). Danh sách ở `ONE_PER_BUILD_GROUPS`.
- Các món khác được giữ hai món giống nhau, như bộ đề cử trong game vẫn làm.
- Khi build đã có giày ở ô khác, bộ chọn không đưa ra đôi giày nào nữa, và tab nhóm giày cũng ẩn. Chọn lại chính ô đang giữ giày thì đổi được giày.
- Trong phần ghi trận, thứ được tính là món đang giữ lúc mua: món đã bán không tính, món ghép từ món cũ thì món cũ không tính. Muốn đổi giày thì đánh dấu bán đôi cũ trước.

- Hai nhóm mua dần từng cấp trong trận (`boughtInSteps`): giày và đồ đi rừng. Lộ trình lên đồ mặc định chỉ ghi món ghép
  của hai nhóm này.

Hàm chính: `itemFits`, `itemChoices`, `fitBuildSlots`, `boughtInSteps`.

Màn chọn đồ của trang Build trên Wiki (`build-shop.ts`):

- Hàng "Thường lên cho {tướng}" lấy từ build thường lên của tướng đó (ADR-026): món build chưa có và còn lắp được, nhiều
  người dùng trước, kèm phần trăm người chơi đã lên món đó. Tướng có nhiều cách chơi thì lấy cách giống build đang lắp nhất.
- Mỗi món cho biết các chỉ số nó cộng bằng icon, mỗi loại một icon. Chỉ số chỉ có khi hiệu ứng kích hoạt thì
  không hiện icon.
- Hàng icon dưới tên nhóm để lọc theo một chỉ số: chỉ còn các món cộng chỉ số đó, món cộng nhiều đứng trước, và mỗi món ghi
  luôn con số. Món chỉ cộng khi có điều kiện (ví dụ sau khi hạ gục) đứng cuối, không ghi số.
- Đồ thành phần gập lại dưới đồ hoàn chỉnh. Đang tìm theo tên, hoặc nhóm không có đồ hoàn chỉnh nào, thì mở sẵn.

Bằng chứng cho luật một món: 154 bộ "Đề cử" của game (lấy ngày 10/12/2026) có giày ở 151 bộ, đồ đi rừng ở 28 bộ, đồ phụ trợ ở 40 bộ, và không bộ nào có hai món cùng một trong ba nhóm này.

## Phù hiệu: `@aov/ui/lib/enchantment-set`

- 5 ô: ba ô đầu là cấp I, II, III của nhánh chính.
- Hai ô phụ lấy từ nhánh khác nhánh chính. Ô phụ đầu là cấp I. Ô phụ thứ hai là cấp II **cùng nhánh** với ô đầu, hoặc cấp I của **nhánh khác**.
- Ô phụ thứ hai chỉ mở khi ô đầu đã có phù hiệu.

Hàm chính: `secondaryOffer` (ô phụ đưa ra nhánh nào, cấp nào), `pairsWith` (hai ô phụ có đi với nhau không), `slotChoices`.

Trang Build trên Wiki (`build-enchantments.tsx`, luật ở `build-set.ts`) giữ khung hai hàng của game và lắp **từng chỗ một**:

- Chỉ có phù hiệu người đọc tự chọn, không ô nào được điền sẵn. Chọn nhánh thì nhánh đó đứng một mình cho tới khi lấy
  phù hiệu của nó.
- Lắp xong một chỗ đang trống thì bộ chọn sang chỗ trống kế tiếp. Đổi phù hiệu đang có thì bộ chọn đóng lại.
- Đổi nhánh chính thì ba bậc của nhánh cũ bị bỏ, nhánh phụ trùng nhánh chính mới cũng bị bỏ. Đổi nhánh phụ 1 làm phù hiệu
  phụ 2 sai bậc thì phù hiệu đó bị bỏ, nhánh của nó ở lại.
- Dấu x ở góc phù hiệu bỏ riêng nó; bỏ một nhánh là bỏ cả hàng của nhánh.
- Hai nhánh phụ chọn theo thứ tự nào cũng được. Bậc của ô phụ thứ hai tính theo hai nhánh đang chọn.
- `set=` ghi năm mã, ô trống để trống giữa hai dấu phẩy. Nhánh chưa có phù hiệu nào ghi bằng mã nhánh ở ô đầu của hàng.

Bộ chọn (`build-set-picker.tsx`) trên máy tính là danh sách kèm nội dung của mục đang đứng: phím lên xuống hoặc rê chuột đổi
mục, Enter hoặc bấm là lắp, Delete là bỏ.

Trên điện thoại (`build-set-strip.tsx`) không có vòng nhánh. Bộ chia thành hai thanh "Nhánh chính" và "Nhánh phụ", chỉ gồm
năm phù hiệu. Ngăn kéo có hai thanh đó ở trên, dưới là tên các nhánh để xem, rồi từng phù hiệu với đủ nội dung, chạm là lắp:

- Xem nhánh khác chưa đổi gì. Lấy một phù hiệu của nhánh đó thì hàng mới sang nhánh đó, theo luật đổi nhánh ở trên.
- Bỏ phù hiệu cuối cùng của một nhánh thì nhánh cũng hết, trừ khi phù hiệu phụ bậc II bên cạnh còn cần nó.

## Lộ trình lên đồ: `build-path.ts` của Wiki

Phần trang bị của trang Build trên Wiki có hai mục: "Chọn đồ" và "Lộ trình". Lộ trình là một danh sách phẳng, mỗi dòng một
lần mua kèm số vàng còn phải trả ở lần đó. Món ghép là một dòng riêng, không nằm trong món dùng nó, nên có thể mua món
ghép của món này rồi hoàn thiện món khác trước.

- **Thứ tự mua là thứ tự ô đồ**: kéo một món trong lộ trình là đổi ô của nó. Không lưu thứ tự ở chỗ thứ hai.
- Kéo một món xuống dưới thì món ghép của nó ở lại chỗ cũ; kéo lên trước món ghép của nó thì món ghép đi theo.
- **Mặc định** chỉ giày và đồ đi rừng có món ghép đứng trước; các món khác mua nguyên món. Người đọc thêm, bớt món ghép
  của bất kỳ món nào ở hàng "Mua trước" của món đó, rồi kéo món ghép tới chỗ muốn mua.
- Bước mua món lớn trừ giá những món ghép đã có trong túi, kể cả món ghép của món ghép, nên tổng các bước luôn bằng tổng
  giá sáu món.
- Món ghép không đứng sau món dùng nó.
- Dòng món ghép ghi "Lên" món kế tiếp dùng nó (`goesInto`), dòng món lớn ghi "Lên từ" kèm hình các món ghép đã mua trước.
- Đường dẫn chỉ ghi `path=` khi khác mặc định: mỗi ô một nhóm món ghép mua ngay trước món của ô đó, cách nhau bằng dấu
  phẩy, trong nhóm cách nhau bằng dấu chấm; `-` là không món ghép nào. Món ghép không món nào dùng tới thì bị bỏ khi đọc.
- Đổi hoặc bỏ một món thì phần còn lại của lộ trình giữ nguyên (`carryBuildPath`).
- Ảnh xem trước của link build không vẽ lộ trình, nên địa chỉ ảnh không mang `path=`.

Đổi cách tính thì sửa `build-path.ts` và `tests/build-path.test.ts`.

## Chỉ số tướng sau khi lắp: `loadout-stats.ts` của Wiki

Trang Build của Wiki cộng chỉ số gốc của tướng (`GET /hero-stats` và `GET /hero-stat-rules`) với trang bị, hiệu ứng luôn
có, phù hiệu cộng thẳng chỉ số và bảng ngọc. Luôn tính ở cấp 15: build đủ đồ là lúc trận đã muộn, tướng cấp thấp không có vàng để lắp hết. Chưa chọn
tướng thì chỉ hiện phần build cho thêm.

- **Chỉ số cộng thẳng**: gốc theo cấp + trang bị + hiệu ứng + ngọc. Phần trăm trên một chỉ số tính bằng điểm (như "+35%
  Công phép") nhân sau cùng: (gốc + cộng thêm) × (1 + tổng %). Tốc chạy cũng tính như vậy, đã đo trong
  Thao trường ngày 02/01/2027 (ADR-112).
- **Hiệu ứng luôn có** mới được cộng: không phải kích hoạt, không cộng dồn, không có thời gian hay hồi chiêu. Ba hiệu ứng
  chỉ có lúc giao tranh hay rời giao tranh mà dữ liệu không ghi rõ nằm ở `PASSING_EFFECTS`. Phần còn lại liệt kê riêng ở
  "Cộng dồn, có điều kiện", mức ghi là mức khi đủ cộng dồn. Hiệu ứng kích hoạt nằm ở mục "Trang bị kích hoạt".
- **Hiệu ứng duy nhất** chỉ tính một lần dù có ở nhiều món, lấy mức cao nhất.
- **Tăng theo cấp**: từ mức cấp 1 đến mức cấp 15, chia đều.
- **Tăng theo chỉ số khác** (như công phép theo máu) tính trên chỉ số đã lắp, dừng ở trần của hiệu ứng.
- **Thuộc tính chủ đạo**: 1 điểm là 1 Công vật lý hoặc 2 Công phép, theo loại công mà chiêu của tướng tăng theo nhiều hơn.
- **Xuyên giáp, xuyên giáp phép** có hai số riêng như bảng thuộc tính trong game: điểm và phần trăm, "85 | 20%".
- **Giáp, giáp phép** ghi kèm phần trăm sát thương chặn được, như trang tướng.
- **Trần** lấy từ `GET /hero-stat-rules` (tốc đánh, giảm hồi chiêu, tỷ lệ chí mạng, tốc chạy, hút máu, hút máu phép, kháng
  hiệu ứng); chạm trần thì ghi "tối đa", vượt trần thì ghi thêm "Giới hạn 200%, dư 22%". Elsu và Quillen không có trần tỷ
  lệ chí mạng vì bộ chiêu vẫn dùng phần vượt (`statsPastLimit`). Dấu i cạnh tên chỉ số nói chỉ số đó làm gì (câu đầu của thuật ngữ) và
  trần; chỉ số chưa có trần trong dữ liệu ghi "Chưa ghi nhận giới hạn" (điền thêm ở Admin, phần giới hạn chỉ số).
- **Phù hiệu**: dữ liệu chỉ có chữ, nên `enchantment-stats.ts` liệt kê bốn phù hiệu luôn cho chỉ số (Cường công, Cố thủ,
  Xuyên tâm, Bí quyết) kèm tên chỉ số, còn con số đọc từ chính câu mô tả, lấy mức cuối ("10–38" là 38). Bí quyết tăng
  công phép theo phần trang bị cho, không tính ngọc. Mô tả đổi khác cách viết này thì không cộng gì. Phù hiệu chỉ có tác
  dụng lúc giao tranh, cộng dồn hay có điều kiện không tính.
- **Chưa tính**: phần riêng cho tướng đánh xa hay đánh gần (dữ liệu tướng chưa ghi tầm đánh). Trang ghi rõ ngay tại chỗ.
- **Tổng quan** có tổng riêng của từng phần (`loadoutShares`): mỗi chỉ số cộng các nguồn của phần đó, điểm và phần trăm
  tách nhau ("+60 +5%"), và một mục chỉ số gốc cấp 15 của tướng.
- **Kích hoạt và bị động** (`build-pieces.tsx`, `build-effect-lines.ts`) nằm ngay trong từng món, từng phù hiệu ở Tổng
  quan: chỉ số, rồi cái phải bấm, rồi cái tự có tác dụng, kèm thời gian hồi. Hiệu ứng duy nhất mà nhiều món cùng có thì chỉ
  món mạnh nhất có tác dụng, đúng như cách cộng chỉ số; ở món còn lại nó mờ đi và ghi "Không cộng dồn với …".
- **Nguồn của một chỉ số** (mở dòng chỉ số ra): mỗi dòng mở thẻ xem nhanh của tướng, trang bị, phù hiệu hay bảng ngọc, có
  lối sang trang Wiki của mục đó (`build-source-card.tsx`). Máy tính: rê chuột vào là hiện, đi chuột vào thẻ được. Điện
  thoại: thẻ là một trang của ngăn kéo, có nút trở lại.

- **Ảnh chia sẻ build** (ADR-092) kể vài chỉ số chính, cộng bằng đúng các hàm trên (`mainStats` ở `build-loadout.ts`): máu,
  loại công mà build dựa vào, rồi những chỉ số build có cộng thêm theo thứ tự tốc đánh, chí mạng, xuyên giáp (của loại
  công đó), giảm hồi chiêu, giáp, giáp phép, hút máu, tốc chạy. Ảnh ngang năm chỉ số, ảnh dọc sáu.

Đổi cách tính thì sửa `loadout-stats.ts` và `tests/loadout-stats.test.ts`.

## Cảnh báo build không hợp tướng: `@aov/ui/lib/build-fit`

Khác các luật trên, đây **chỉ là cảnh báo**: không ẩn gì, không chặn gì, chỉ nói vì sao một món, một ngọc hay phụ trợ
trông lạc so với tướng (ADR-054). Chất tướng lấy từ `GET /hero-kits` của Wiki: chiêu nào tăng theo Công vật lý, Công
phép, chiêu nào gây sát thương vật lý, phép.

- **Món lặp từ 3 lần** (`REPEATED_ITEM_LIMIT`). Hai món giống nhau vẫn bình thường.
- **Chí mạng**: món cho tỷ lệ chí mạng bị cảnh báo khi tướng là đỡ đòn (không kiêm xạ thủ, sát thủ), là pháp sư tăng
  theo Công phép nhiều hơn, hoặc không có chiêu nào tăng theo Công vật lý. Xét riêng, kể cả khi món đó cũng cho Công vật
  lý mà tướng dùng (Mina với Thánh kiếm).
- **Món không hợp**: không chỉ số sát thương nào của món hợp tướng và món cho sát thương nhiều hơn máu, giáp, giáp phép.
  Công vật lý cần chiêu tăng theo nó; Công phép cần chiêu tăng theo nó, hoặc tướng là trợ thủ; xuyên giáp và hút máu cần
  sát thương vật lý; xuyên giáp phép và hút máu phép cần sát thương phép hoặc trợ thủ. Vì thế đỡ đòn lên đồ phép có nhiều
  máu không bị cảnh báo, Skud lên giày phép cũng không (có sát thương phép).
- **Ngọc**: chỉ xét chỉ số chính (nặng nhất sau khi quy đổi theo một món đầy đủ). Ngọc đỏ tốc đánh kèm chí mạng của
  Marja là ngọc tốc đánh nên không bị cảnh báo. Tốc đánh, tốc chạy, giảm hồi chiêu, máu, giáp không bao giờ bị cảnh báo.
- **Rừng và Trừng trị**: đồ đi rừng mà phụ trợ không phải Trừng trị; Trừng trị mà build đủ 6 món không có đồ đi rừng; đồ
  đi rừng cùng đồ trợ thủ.
- Chỉ xét món hoàn chỉnh: cấp III, hoặc giày. Món cấp thấp là đồ mua trên đường lên món khác.
- Món mua vì hiệu ứng không bị xét chỉ số: `BOUGHT_FOR_EFFECT` (Quả cầu băng sương, Liềm đoạt mệnh).

Hiện bằng `BuildFitNotes` (`@aov/ui/components/build-fit-notes`). Admin có nút "Giữ nguyên" ẩn một cảnh báo; trình
duyệt nhớ qua `useKeptFits` (`@aov/ui/hooks/use-kept-fits`), theo từng bộ hay từng ghế của ván. Cảnh báo về món khác vẫn
hiện lại. Đổi ngưỡng hay thêm luật thì sửa `build-fit.ts` và `packages/ui/tests/build-fit.test.mjs`, không viết luật riêng
ở từng nơi.

## Nơi dùng

| Nơi                  | Ngọc                                    | Trang bị                                                                      | Phù hiệu                             | Cảnh báo                            |
| -------------------- | --------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------ | ----------------------------------- |
| Wiki, trang Build    | `build-arcana.tsx`                      | `build-items.tsx`, `build-shop.ts`, `build-path-list.tsx`, `build-bench.tsx`, `build-model.ts` | `build-enchantments.tsx`             | `build-fit.tsx`                     |
| Admin, Build đề cử   | `build-arcana-page.tsx`                 | `build-pieces.tsx`                                                            | `EnchantmentSetBuilder` (dùng chung) | `build-set.tsx`, `use-build-fit.ts` |
| Admin, phần ghi trận | `arcana-editor.tsx`, `model/loadout.ts` | `item-picker.tsx`, `build-path.tsx`, `model/build.ts`                         | `enchantment-editor.tsx`             | `pages/tools/seat-fit.tsx`          |
| Stream, xem build    | `lib/build-view.ts`                     | `lib/build-view.ts`                                                           |                                      |                                     |

## Kiểm tra tự động

Lint "a build limit is declared once, in the shared build rules" (`packages/ui/lint/build-limits.ts`) chạy trong `lint` của cả bốn gói. Nó báo lỗi khi một file khác ba file trên khai báo lại một giới hạn:

- hằng số dạng số mang tên có `STONE`, `ARCANA`, `SLOT` hoặc `HELD`;
- một danh sách có từ hai mã nhóm `toc-chay`, `di-rung`, `phu-tro` trở lên;
- một hàm `pairsWith` khác.

Gặp lỗi này thì import giới hạn từ file chung thay vì khai báo lại.
