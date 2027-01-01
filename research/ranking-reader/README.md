# Đọc bảng thống kê đấu hạng từ ảnh chụp

Biến một lượt chụp **Bảng Phân Bậc Tướng** (Đấu hạng, Tinh Anh trở lên) của app
[aov-mobile-collector](https://github.com/TH-NDang/aov-mobile-collector) thành tệp `ranking-manifest.json` để nhập ở
Admin → Thống kê đấu hạng (ADR-025, ADR-068). Không dùng AI: chữ số so với mẫu chữ của game, tướng nhận ra bằng chân
dung.

## Các file

| File | Việc |
|---|---|
| `board.py` | Đọc một ảnh: tìm các hàng, cắt chữ số, chân dung và chữ vai trò, bỏ hàng bị mờ ở mép bảng. |
| `read_run.py` | Đọc cả lượt chụp: gộp các ảnh chồng nhau, giữ giá trị khi các ảnh đọc giống nhau, đánh dấu chờ duyệt khi không chắc, ghi tệp nhập. |
| `capture.py` | Chụp cả hai bảng qua adb khi điện thoại nối với máy tính, cho bản game của mọi khu vực. |
| `learn.py` | Tạo lại các tệp mẫu từ một lượt đã có người kiểm tra. |
| `glyphs.npz` | Mẫu chữ số và dấu của game. |
| `faces.png`, `faces.json` | Chân dung nhỏ của từng tướng (không nằm trong git) và mã tướng theo thứ tự. |
| `roles/<khu vực>.npz` | Hình sáu chữ vai trò của khu vực đó. |
| `test_ranking_reader.py`, `fixtures/` | Kiểm thử trên các ảnh thật (không nằm trong git) và các trường hợp gộp giá trị. |

`faces.png` và `fixtures/` là ảnh của game nên nằm trong bộ tệp nguồn riêng `anh-cong-cu-doc-anh`. Kéo về trước khi chạy,
trong `frontend/apps/admin-aov` và khi backend dev đang chạy với R2; chưa kéo thì các kiểm thử đọc ảnh tự bỏ qua:

```sh
pnpm sources:sync pull --collection anh-cong-cu-doc-anh --to ../../../research --apply
```

## Chạy

```bash
python3 read_run.py <thư-mục-hoặc-ZIP-của-lượt> --region VN --updated 2026-12-20 --out ranking-manifest.json
python3 -m unittest
```

Lệnh in số tướng, số ảnh, từng giá trị chờ duyệt (`?`) và mọi điều bất thường của cả bảng (`!`): tổng tỷ lệ chọn phải
gần 1000% (10 tướng mỗi trận), tỷ lệ thắng bình quân theo lượt chọn phải gần 50%, bảng Chỉ số phải giảm dần theo sát
thương. Có dòng `!` thì mã thoát là 1: xem lại trước khi nhập.

`--updated` là ngày ở dòng "Thời gian cập nhật" trên trang ngay trước bảng đầy đủ. Bảng cộng số liệu của **7 ngày trước
ngày đó** (theo ô "?" của game), và có thể chậm hơn ngày chụp vài hôm, nên số liệu được ghi theo ngày này. Muốn so trước
và sau một bản cập nhật cho rõ thì chụp vào đúng ngày ra bản, rồi chụp lại khi bảng đã cập nhật sau ngày đó ít nhất 7 ngày.

`--names` là tệp JSON `{mã tướng: tên trên game}`; không có thì tên trên game ghi bằng mã tướng. `--captured` là thời
điểm chụp khi lượt không có `run.json`.

Ba chân dung "thắng nhiều khi gặp" và bậc T0–T4 game tự ghi ở bảng Tỷ lệ không vào tệp nhập (chủ dự án chọn bỏ ngày
22/12/2026).

## Chụp qua adb

App aov-mobile-collector chỉ đọc được chữ của bản Việt Nam. Với các bản khác (và cả bản Việt Nam khi điện thoại nối với
máy tính), mở bảng rồi để `capture.py` cuộn và chụp:

```bash
python3 capture.py <thư-mục-mới> --serial <mã-điện-thoại> --package com.garena.game.kgvn
```

`--package` là gói của bản game đang mở. Trước mỗi lần chạm, script xem game đó có đang ở trước không và dừng hẳn khi không:
điện thoại là máy riêng, chủ máy có thể cầm lên bất cứ lúc nào.

Đường tới bảng giống nhau ở mọi bản (vị trí tính theo phần của màn hình ngang): nút cạnh Túi đồ ở sảnh (0,084; 0,89) →
Cộng đồng (0,33; 0,38) → mũ tướng ở thanh bên (0,08; 0,35, bản Thái Lan là 0,48 vì có thêm một mục) → ghi lại ngày cập
nhật → bảng đầy đủ (0,52; 0,08) → ô chế độ (0,56; 0,20), chọn dòng thứ ba. Script không bấm gì ngoài nút đổi bảng, kéo lùi
lại khi cuộn quá tay, và dừng khi màn hình không phải bảng này.

## Khi có tướng mới hoặc thêm khu vực

- **Tướng mới:** chân dung lạ được báo bằng dòng `!`. Nhập và sửa tay lượt đó trong Admin, rồi chạy
  `python3 learn.py <lượt> <manifest đã sửa> --faces` để thêm chân dung, và đưa `faces.png` mới vào bộ tệp nguồn bằng
  `sources:sync push … --replace`.
- **Khu vực mới:** chữ số dùng chung, chữ vai trò khác theo ngôn ngữ. Chạy
  `python3 learn.py <lượt đầu của khu vực> <manifest của khu vực khác> --roles TH` để tạo `roles/TH.npz`: tướng nhận ra
  bằng chân dung, vai trò lấy theo manifest kia. Thêm chữ của chế độ thứ ba vào `MODE_LABELS` trong `read_run.py`.

## Khác nhau giữa các khu vực

| | Việt Nam | Thái Lan | Đài Loan | Indonesia |
|---|---|---|---|---|
| Chế độ thứ ba | Đấu hạng (Tinh Anh trở lên) | โหมดจัดอันดับ (ระดับ Commander ขึ้นไป) | 排位賽（星耀以上） | Ranked (Master dan atas) |
| Bảng đầy đủ | Bảng xếp hạng đầy đủ | อันดับทั้งหมด | 完整榜單 | Daftar lengkap |
| Đổi bảng | Đổi bảng xếp hạng | สลับอันดับ | 切換榜單 | Ganti daftar |
| Ngày cập nhật | 20/12/2026 | 20/12/2569 (Phật lịch) | 2026/12/21 | 20/12/2026 |
| Số | 130.189,10 | 130,189.10 | 130,189.10 | 130.189,10 |

Commander là bậc giữa Diamond và Conqueror, tức là Tinh Anh. Master của bản Indonesia cũng nằm dưới Conqueror nên coi là
cùng bậc; game không ghi rõ. 星耀 của bản Đài Loan cũng được coi là Tinh Anh (bậc sau 鑽石, Diamond) theo cách ấy.

Bản Đài Loan cần VPN. Từ mạng ở Việt Nam game dừng ở 89% với mã 154140716 vì máy chủ `124.108.137.226` không trả lời ở cổng
8085 và 8080; bản cài không cũ (1.64.1.14 là bản mới nhất ngày 23/12/2026). Bật Proton VPN gói miễn phí trên điện thoại (nó
tự chọn Singapore) thì game vào thẳng sảnh. Chụp xong thì tắt VPN.

Bảng không đổi đúng 7 ngày một lần: sau bảng ngày 20/12 (Đài Loan 21/12) là bảng ngày 26/12 ở cả ba nơi đã xem, nên hai
tuần liền nhau có thể chung một hai ngày.

## Độ đúng

Lượt ngày 11/11/2026 (83 ảnh, 130 tướng): 1170 giá trị khớp cả với bản đọc và kiểm tra tay; 10 giá trị chờ duyệt là hai
hàng Billow và Quillen của bảng Chỉ số, không có trên ảnh nào. Mẫu chữ và chân dung được tạo từ chính lượt này, nên lượt
sau mới là phép thử thật.

Lượt ngày 22/12/2026 (bảng ngày 20/12): Việt Nam, Thái Lan và Indonesia mỗi nơi 130 tướng, không giá trị nào chờ duyệt;
tổng tỷ lệ chọn 1003,34%, 1002,17% và 1003,54%, tỷ lệ thắng bình quân 50,01%, 50,01% và 50,05%.

Lượt ngày 23/12/2026 của Đài Loan (bảng ngày 21/12, 88 ảnh): 130 tướng, không giá trị nào chờ duyệt, tổng tỷ lệ chọn
1000,84%, tỷ lệ thắng bình quân 50,02%.

Lượt ngày 28/12/2026 (bảng ngày 26/12, mỗi nơi 90 ảnh): Việt Nam, Thái Lan và Đài Loan mỗi nơi 130 tướng, không giá trị nào
chờ duyệt; tổng tỷ lệ chọn 1003,31%, 1002,49% và 1000,78%, tỷ lệ thắng bình quân 50,01%, 50,01% và 50,02%. So với tuần
trước, tỷ lệ chọn và cấm tương quan từ 0,995 trở lên, tỷ lệ thắng từ 0,98 trở lên.
