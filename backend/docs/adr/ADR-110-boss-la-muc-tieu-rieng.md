# ADR-110 — Boss từ phút 15 là một mục tiêu riêng

**Trạng thái:** Chấp nhận  
**Ngày:** 2027-01-02

## Bối cảnh

Từ phút 15, hang Caesar hoặc hang Rồng có một trong ba con: Caesar bạo chúa, Rồng bạo chúa, King Kong. Caesar và Rồng
thường đã rời bản đồ từ phút 14. Dòng thời gian của ván (`timeline.events`) chỉ có `DARK_SLAYER`, `ABYSSAL_DRAGON`,
`TURRET`, `BASE`, `OTHER`, nên các con đó nằm chung với Tà thần. Ngày 02/01/2027 chủ dự án muốn chúng thành mục tiêu
riêng, cả trong phần đọc từ video; năm 2026 trước rồi 2025.

Phát sóng đếm boss theo hai cách:

- Thanh của chính trò chơi (giải Đài Loan, Thái Lan, APL 2026) cộng boss vào ô Tà thần.
- Thanh riêng của AIC 2026 và của Đấu Trường Danh Vọng Mùa Đông 2026 (từ vòng 10) mở thêm một ô boss cạnh đồng hồ đúng lúc
  15:00, và đẩy các ô còn lại ra ngoài. Hai kiểu thanh trước đó của Đấu Trường Danh Vọng cũng cộng boss vào ô Tà thần.

853 ván năm 2026 có mục tiêu từ các lần đọc video dày tháng 11/2026. Lần đọc đó không biết các ô đổi chỗ lúc 15:00.

## Quyết định

- **`BOSS` là một loại mục tiêu** của `timeline.events`, cho cả ba con. Ghi con nào thì chưa làm: thanh của trò chơi không
  cho biết. Thống kê cuối ván đã có `bosses` từ trước (ADR-061).
- **Mốc 15:00 quyết định**: Tà thần được đếm từ 15:00 trở đi là boss. Ô đếm nằm ở đâu thì tuỳ thanh, và thanh riêng đổi chỗ
  các ô ở đúng mốc này.
- **Bộ đọc video ghi cả mục tiêu** (`counters.py`): trụ, Rồng, Tà thần, boss của mỗi đội, từ các khung mỗi 15 giây đã giữ để
  đọc giao tranh (ADR-102). Số đếm chỉ tăng nên khớp cả ván một lượt như số mạng. Mỗi lần tăng thành một mốc ở giữa khung
  cuối còn số cũ và khung đầu có số mới. Ô nào đọc được ở dưới 60% số khung thì bỏ mục tiêu của cả ván.
- **Trụ đổ sau khung cuối** lấy từ số trụ của đội trên bảng thống kê cuối ván, chỉ khi chắc chắn. Khoảng một phần sáu số
  bảng tính nhà chính là một trụ của đội thắng (có bảng ghi 10 trụ, trong khi mỗi đội có 9). Nhà chính chỉ bị đánh được
  khi một đường đã hết cả 3 trụ, nên phần chắc chắn của đội thắng là số trên bảng trừ 1, hoặc đủ 3. Đội thua không phá
  nhà chính, nên số của đội đó dùng nguyên. Trụ có thể là nhà chính thì để trống.
- **Mục tiêu giúp giao tranh**: pha hai đội ngang mạng nghiêng về đội lấy mục tiêu ngay sau đó.
- **Chỉ điền vào chỗ trống**, mã `auto-o1`, `auto-o2`… để không trùng mã của giao tranh. Ngoại lệ: ván có mục tiêu của lần đọc tháng 11 (mã `v…`) mà không có gì từ 15:00
  thì nhận thêm phần từ 15:00, trừ mốc lần đọc cũ đã ghi ngay trước 15:00.
- **Ván đã ghi được sửa bằng migration V075**, cả bản nháp lẫn bản đang hiện: Tà thần từ 15:00 thành `BOSS`; 30 mốc của 26 ván
  Đấu Trường Danh Vọng, đọc nhầm khi các ô vừa đổi chỗ, bị xoá. Mã có `BOSS` và dữ liệu có `BOSS` lên cùng một lúc, vì bản
  dịch vụ cũ không đọc được nội dung ván có loại mục tiêu lạ.

## Đánh đổi

- Giây của một mục tiêu lệch tới khoảng 8 giây, thêm nữa khi phát sóng chiếu lại đúng lúc đó; lúc không có khung nào trong hơn
  45 giây thì mốc nằm ở khung đầu tiên thấy số mới.
- Các ván Đấu Trường Danh Vọng từ vòng 10 mất mục tiêu sau 15:00 cho tới khi được đọc lại từ khung hình.
- Thanh kiểu mới phải thêm vị trí các ô vào `ROWS` trong `counters.py`.

## Kiểm chứng

- 55 ván năm 2026 có khung suốt ván: 965 mục tiêu, trong đó 22 boss. Xem bằng mắt cả 22 lần trên khung trước và khung sau: đúng
  đội, đúng lúc số tăng.
- So với lần đọc dày tháng 11 ở các ván dùng thanh của trò chơi: 67/67 Rồng và 71/71 Tà thần có cùng đội và cùng lúc, thêm 4 lần
  tháng 11 bỏ sót; 187/195 trụ, phần thiếu nằm sau khung cuối của ván.
- Số trụ trên bảng so với lần đọc dày từng giây hay vài giây ở 587 đội thắng và 587 đội thua của giải Đài Loan và Thái
  Lan: đội thắng bằng nhau hoặc bảng nhiều hơn đúng 1 (101 lần), trừ 3 ván thanh không đọc được; đội thua bằng nhau, trừ 2 đội.
- Bản đồ nhỏ ở lúc số đếm tăng: 105 trong 110 lần Rồng có tướng ở hang Rồng, 101 trong 105 lần Tà thần có tướng ở hang
  Caesar. Boss ở cả hai hang.
- Số mạng đọc từ 55 ván đó không đổi so với trước khi thêm mục tiêu.
- Migration chạy thử trên nội dung của 4.168 ván năm 2025–2026: 232 ván đổi, 243 boss, 30 mốc bị xoá, các mốc trước 15:00 giữ nguyên.
  `BossObjectivesMigrationIntegrationTest` kiểm tra lại trên cơ sở dữ liệu thật.
