# ADR-072 — Giá tướng và trang phục theo khu vực

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-23

## Bối cảnh

Chủ dự án nêu (23/12/2026): giá vàng và quân huy của tướng có thể khác nhau giữa các khu vực, và có trang phục Việt Nam
không có nhưng nơi khác có, hoặc ngược lại. Đối chiếu bài chính thức của Garena Đài Loan cho thấy giá khác thật: Dyadia,
Billow và Dolia ở Việt Nam là 28888 vàng hoặc 599 quân huy, ở Đài Loan là 20888 hoặc 590; Bonnie 18888 hoặc 539 so với
20888 hoặc 590.

`hero.hero_shop_price` và `hero.hero_skin_acquisition` đã khóa theo `region_code` từ đầu, nhưng chỉ có dữ liệu Việt Nam,
Admin khóa cứng thị trường Việt Nam, và không nơi nào nói được "thị trường này chưa từng có": `NOT_OPEN` là hiện không
bán, còn thiếu dòng là chưa ai kiểm tra. Trang phục chưa có ở Việt Nam vì vậy đứng trong Wiki như trang phục Việt Nam.

Đã cân nhắc cho người đọc đổi cả Wiki sang khu vực khác. Khi đó mọi mục khác (patch, trang bị, số liệu) cũng phải có dữ
liệu của khu vực đó, và phần lớn trang sẽ trống. Chủ dự án chọn giữ Wiki theo Việt Nam và chỉ thêm giá nơi khác.

## Quyết định

- **Wiki vẫn đọc theo một thị trường.** Mỗi thị trường giữ giá niêm yết và cách nhận riêng, theo mốc ngày như trước. Thị
  trường chưa có giá thì ghi "Chưa có giá"; không bao giờ lấy giá nơi khác điền vào.
- **Thêm trạng thái `NOT_RELEASED`** cho giá tướng và cách nhận trang phục (V124): thị trường này chưa từng có. Khác với
  `NOT_OPEN` và với việc không có dòng. Tướng `NOT_RELEASED` không được kèm giá.
- **Mỗi mốc có link nguồn** (`source_url`), để biên tập viên kiểm lại. API công khai trả link, Wiki chưa hiện.
- **Trang phục là một danh mục chung.** Danh mục trả `markets: {released, notReleased}` suy ra từ mốc đã duyệt mới nhất của
  từng thị trường và ngày ra mắt (ADR-053): mọi cách nhận, kể cả `UNKNOWN` ("có, chưa rõ cách nhận"), hoặc ngày ra mắt
  không sau hôm nay là đã có; `NOT_RELEASED` là chưa có; ngày ra mắt thắng khi hai bên trái nhau. Thị trường không nằm
  trong danh sách nào là chưa ai kiểm tra, và Wiki không nói gì về nó.
- **Nhãn trên Wiki:** "Chưa có ở Việt Nam" khi thị trường đang đọc là `NOT_RELEASED`. "Chỉ có ở Việt Nam" chỉ khi cả ba thị
  trường còn lại đều đã xác nhận là chưa có, vì thiếu dữ liệu không phải là bằng chứng.
- **Nguồn dữ liệu (V125):** đọc từ cửa hàng trong game của từng nơi ngày 24/12/2026: Thái Lan 115 tướng, Đài Loan 116,
  Indonesia 117, lấy giá gốc khi thẻ đang giảm giá. Tướng tài khoản đã có thì cửa hàng ẩn giá, nên các mốc đó để trống. 47
  giá Đài Loan có trong bài chính thức `moba.garena.tw`, khớp với game cả 47, và mốc giữ link bài đó.
- **Chỉ một loại tiền:** Đài Loan bán năm tướng bằng vàng hoặc đá quý thay cho quân huy, và bán Lữ Bố chỉ bằng quân huy.
  Mốc chỉ ghi loại tiền có thật; đá quý nằm trong ghi chú vì Wiki chưa có loại tiền này.
- **Việt Nam được đối chiếu lại cùng ngày:** tài khoản đã có mọi tướng nên cửa hàng ẩn giá, nhưng vẫn xếp theo giá. Hai cách
  xếp (vàng, quân huy) khớp với mọi giá đang lưu và xác định thêm giá của 8 tướng nằm giữa các tướng cùng giá.

## Đánh đổi

- Giá là giá trong game vào ngày 24/12/2026. Cửa hàng đổi giá sau đó thì Wiki chậm hơn game cho tới khi có mốc mới trong
  Admin; không có nguồn nào để tự cập nhật.
- Trang chi tiết tướng đọc giá của mọi thị trường trong một lần, nhiều hơn vài dòng so với trước. `GET /hero-prices` vẫn chỉ
  trả một thị trường, nên thư viện và cách xếp theo giá không đổi.
- Sự kiện, trang bị và số liệu của khu vực khác không thuộc quyết định này.

## Kiểm chứng

- `HeroShopTest`: giá nơi khác là mốc đã duyệt mới nhất của nơi đó, thị trường thiếu giá bị bỏ, không ghi giá cho tướng
  `NOT_RELEASED`, link nguồn sai bị từ chối.
- `SkinMarketsTest`, `PublicSkinCatalogTest`: đã có, chưa có, chưa rõ; ngày ra mắt thắng `NOT_RELEASED`.
- `DomainCoreIntegrationTest`, `HeroFormsIntegrationTest`: hợp đồng API trên Postgres thật.
- V124 và V125 chạy trên Postgres 16 cùng mọi migration trước đó, với tướng và trang phục mẫu.
- `apps/aov-wiki/tests/skin-markets.test.ts`, `market-order.test.ts`, `hero-order.test.ts`: nhãn, thứ tự khu vực, nhóm "Chưa
  ra mắt" khi xếp theo giá.
- `apps/admin-aov/tests/destructive-confirmations.test.tsx`, `hero-skins-view.test.tsx`: mỗi khu vực giữ giá và phần đang sửa
  của riêng nó.
