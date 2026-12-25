# ADR-053 — Ngày ra mắt của tướng và trang phục

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-09

## Bối cảnh

Chủ dự án muốn thư viện Trang phục trên Wiki xem theo tháng, năm ra mắt thay vì theo patch, muốn có ngày ra mắt của tướng
và trang phục, và muốn ảnh bìa của thư viện giới thiệu các trang phục mới ra mắt.

Dữ liệu hiện có không trả lời được câu "ra mắt khi nào":

- Trang phục nằm trong snapshot tướng có phiên bản; bộ chọn phiên bản và hàng "Trang phục mới ở bản X" so danh mục của
  hai patch, nhưng phần lớn trang phục được nhập một lần vào bản gốc không có ngày, nên hàng này gần như luôn trống.
- Thay đổi theo patch có `introducesHero` cho khoảng 20 tướng từ năm 2021, ngày là ngày phát hành patch ở thị trường.
  Tướng cũ hơn và mọi trang phục không có ngày nào.
- Các tướng và trang phục không ra mắt cùng lúc ở mọi nơi: Đài Loan thường có trước, Việt Nam, Thái Lan, Indonesia
  theo sau vài tuần tới vài tháng. Bảng trên Fandom dùng ngày sớm nhất của bất kỳ khu vực nào, nên không đúng với Liên
  Quân Việt Nam.

## Quyết định

- Thêm bảng `hero.hero_release`: một dòng cho mỗi tướng (`skin_key` null) hoặc trang phục, mỗi thị trường
  (`region_code`), gồm ngày, độ chính xác của ngày (`DAY`, `MONTH`, `YEAR`, dùng lại `HeroHistoryDatePrecision`), liên kết
  nguồn và ghi chú nội bộ. Ngày theo tháng hoặc năm lưu ngày 1 của tháng hoặc năm.
- Tướng nhiều dạng (ADR-024, Flowborn) ghi ngày ra mắt **cho từng dạng**, vì mỗi dạng ra một lúc (Flowborn Xạ thủ
  08/04/2026, Pháp sư 23/04/2026 ở Việt Nam). Mỗi dạng là một tướng riêng nên dòng dùng `hero_id` của dạng; tướng chứa
  các dạng không có dòng riêng. Trang tướng Wiki và Admin mở từng dạng nên đọc và sửa đúng ngày của dạng đang xem.
- Ngày là dữ liệu biên tập theo thị trường như giá cửa hàng (ADR-016 không đổi): sửa có hiệu lực ngay, không cần bản
  nháp, có `expectedVersion` và audit `HERO_RELEASE_SAVED`, `HERO_RELEASE_REMOVED`, `HERO_RELEASES_IMPORTED`. Aggregate
  `HERO_RELEASE` làm mới cache danh mục.
- **Ngày của một thị trường chỉ lấy từ nguồn của thị trường đó.** Wiki đọc thị trường của trang (mặc định `VN`). Ngày
  của Đài Loan hay Fandom không được ghi thay cho Việt Nam; nếu muốn giữ thì ghi vào dòng của thị trường đó. Trang phục
  chưa có nguồn Việt Nam hiện ở mục "Chưa rõ ngày".
- Thứ tự nguồn cho Việt Nam: bài viết hay ghi chú cập nhật của Garena Liên Quân (ngày, `DAY`); ngày phát hành patch ở
  Việt Nam có `introducesHero` (`DAY`); lịch mùa xếp hạng cho trang phục thưởng hạng (`DAY` hoặc `MONTH`); video đầu tiên
  nhắc tới trang phục trên hai kênh chính thức Việt Nam (`MONTH`, vì video giới thiệu có thể ra trước hoặc sau vài
  ngày). Fandom, Liquipedia và nguồn khu vực khác chỉ dùng để đối chiếu và ghi vào ghi chú khi lệch.
- Nhập hàng loạt qua `POST admin/hero-releases/import`: tối đa 500 dòng một lần trong một transaction, dòng đã ghi chỉ
  bị sửa khi `replace` là `true`, nên chạy lại một lần nhập không ghi đè chỗ biên tập viên đã sửa tay.
- API công khai: danh mục trang phục thêm `release` cho mỗi trang phục; lịch sử tướng thêm `release` của tướng theo
  tham số `region`; `GET /hero-releases?region=` trả ngày ra mắt của mọi tướng (mỗi dạng một dòng) cho thư viện tướng.
  Ghi chú nội bộ không ra ngoài.
- Wiki:
  - Thư viện Trang phục bỏ bộ chọn patch và hàng "Trang phục mới ở bản X", luôn đọc danh mục hiện tại.
  - Thêm cách xếp **Ngày ra mắt** (`?sort=release`): mỗi tháng một mục, mới nhất trước, thanh nhảy theo năm, trang phục
    chưa rõ ngày ở cuối.
  - Ảnh bìa giới thiệu trang phục ra mắt gần nhất; hàng "Mới ra mắt" dưới ảnh bìa thay hàng theo patch. Khi chưa có ngày
    nào, ảnh bìa giữ cách chọn theo ngày như trước.
  - Xem trang phục hiện tháng ra mắt và liên kết "Nguồn".
  - Thư viện tướng thêm cách xếp **Ngày ra mắt** (`?sort=release`): mới nhất trước, mỗi năm một thẻ mở đầu, thẻ tướng
    hiện ngày thay dòng vai trò, tướng chưa rõ ngày ở cuối. Tướng nhiều dạng lấy ngày của dạng ra sớm nhất. Khung xem
    nhanh có dòng "Ra mắt"; đầu trang tướng có "Ra mắt" cạnh giá, kèm liên kết nguồn, theo dạng đang xem.
  - Lịch sử tướng (ADR-044) dùng ngày ra mắt đã ghi cho mốc ra mắt: thay ngày tính từ patch nếu có, thêm mốc ra mắt nếu
    chưa có. Dấu ấn biên tập `RELEASE` hoặc `REPLACED` vẫn đứng trên cùng.
- Mỗi ngày ghi **nhiều nguồn** theo loại (bài cập nhật, bài viết chính thức, video kênh chính thức, đối chiếu, khác),
  nguồn chính trước, kèm ghi chú ngắn nguồn cho thấy gì, để người duyệt mở lại từng nguồn. Nguồn đối chiếu (khu vực
  khác, Fandom) được ghi nhưng không bao giờ là nguồn Wiki hiện cho người đọc.
- Mỗi ngày có **dấu duyệt** (`reviewed_at` và người duyệt). Ngày nhập hàng loạt hay sửa không kèm dấu duyệt nằm ở
  "Chờ duyệt"; biên tập viên đối chiếu nguồn rồi bấm Duyệt. Wiki vẫn hiện ngày chờ duyệt, dấu duyệt chỉ để quản lý.
- Admin: trang Trang phục của tướng có ô sửa ngày ra mắt của tướng và của từng trang phục, cạnh cách nhận và giá. Trang
  "Ngày ra mắt" (Sổ nhân vật) liệt kê mọi tướng và trang phục của thị trường theo Chờ duyệt, Đã duyệt, Chưa có ngày, có
  nguồn từng dòng, nút Duyệt và sửa ngay tại chỗ.

## Hệ quả

- Thư viện có thể xem theo tháng, năm ngay cả khi danh mục chỉ có một bản gốc không ngày.
- Độ phủ phụ thuộc nguồn: video chính thức Việt Nam phủ khoảng một nửa số trang phục; trang phục bậc A, thưởng hạng và
  sổ sứ mệnh cũ thường thiếu nguồn và nằm ở "Chưa rõ ngày" cho tới khi được bổ sung.
- Thêm migration `V110`, API Admin `admin/heroes/{heroId}/releases`, `admin/hero-releases/import`, mã lỗi
  `HERO_RELEASE_NOT_FOUND`, `HERO_RELEASE_CONFLICT`.
- Bộ chọn patch vẫn có ở trang tướng và kho trang bị; chỉ thư viện Trang phục thôi đọc theo patch.

## Sửa đổi 2026-12-22: ngày ra mắt nằm trong bảng Trang phục

Trang "Ngày ra mắt" của Admin liệt kê từng ngày thành một thẻ riêng, và mỗi ngày mới phải mở form bốn phần dù thường chỉ
biết tháng và một link. Tên tiếng Anh và bậc của cùng trang phục đó lại điền ở trang khác. Khi Admin gom từ 26 còn 12
trang, chủ dự án chọn một bảng chung.

- `/skins` thay `/release-dates`: mọi trang phục gom theo tướng, ngày, bậc và tên tiếng Anh điền ngay trong ô, lọc theo
  phần còn thiếu, duyệt cả tướng một lượt. Địa chỉ cũ tự chuyển.
- Ngày gõ kèm link nguồn được ghi là đã duyệt, vì người gõ vừa đọc nó ở đó; ngày không có nguồn vào "Chờ duyệt". Loại
  nguồn đoán theo trang của link và sửa được trong form đầy đủ.
- `GET /admin/skins` trả mọi trang phục đã xuất bản trong một lần, thay cho việc đọc hết các trang của API công khai.
