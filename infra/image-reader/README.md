# image-reader

Dịch vụ đọc ảnh của trình ghi trận (ADR-045). Nhận một ảnh, danh mục của trận và (nếu có) hai đội cùng tuyển thủ của họ, trả
lại tướng (cả tướng bị cấm, vẽ xám), trang bị, phù hiệu, phụ trợ tìm thấy trong ảnh; logo đội; và khi ảnh có chữ thì tên bảng
ngọc, tên đội, tên tuyển thủ kèm đường họ đi. Không gọi AI bên ngoài, chạy hoàn toàn trên CPU của máy chủ.

## Cách tìm

Không có bố cục màn hình nào được viết sẵn: biểu tượng ở chỗ nào, cỡ nào trong ảnh cũng được tìm.

1. **Dò thô** (`reader/net.py`): ảnh được thu nhỏ nhiều lần sao cho một ô vuông cỡ biểu tượng còn 10 điểm ảnh, làm mờ nhẹ.
   Mỗi ô (cách nhau 2 điểm ảnh) được so với mọi biểu tượng trong một graph ONNX: nét vẽ chiếu lên 32 trục chính của các biểu
   tượng, màu trung bình và độ tương phản, theo không gian màu Lab. Ô cao điểm hơn các ô quanh nó là ứng viên.
2. **Khung khác** (chỉ tướng bị cấm, xem dưới): ứng viên xám thử mọi ô cắt khác của chân dung.
3. **Khớp tinh** (`reader/matcher.py`): mỗi ứng viên được dời và đổi cỡ một chút, so ở 28 điểm ảnh với các biểu tượng gần nhất.
4. **Kiểm tra**: ô đã khớp được so với mọi ảnh của danh mục, cả trang phục của tướng. Chỉ giữ khi điểm cao nhất từ 0,76 trở
   lên và hơn thứ khác (trừ thứ vẽ giống hệt, như các bậc của một phụ trợ) ít nhất 0,15. `sure` khi điểm từ 0,82 và hơn
   0,25; thứ giống nó nằm trong `alternatives`.

**Tướng cấm**: màn hình cấm chọn vẽ tướng bị cấm bằng màu xám, thường tối hơn, có khi gạch chéo. Tùy giải, ô cấm là đầu tướng
hoặc một ô vuông cắt từ chân dung của tướng, nên mỗi tướng được dò thêm theo hai cách. Mỗi cách có ứng viên riêng và chỉ khớp ở
chỗ ảnh xám (từ 90% điểm ảnh gần như không màu) và cần điểm từ 0,8; tướng tìm theo cách này trả `"grey": true`.

- Bản xám của đầu tướng và đầu trang phục, so như biểu tượng màu.
- Khi tướng có `portrait`: chân dung được cắt thành khoảng 150 ô vuông (cạnh từ 0,44 đến 0,98 bề ngang; lệch trái, giữa, lệch
  phải; từ đỉnh xuống một phần năm chiều cao), so chỉ theo độ sáng. Bước dò thô dùng 5 ô cắt của mỗi tướng;
  ứng viên rồi thử mọi ô cắt khác của chân dung đó, mỗi ô ở đúng chỗ nó phải nằm (bước 2), vì mỗi giải cắt một kiểu.

Trên 60 khung hình cấm chọn của giải VN (1280×720), bộ đọc nhận 435/478 lượt cấm (chỉ với đầu tướng xám: 289), số lượt chọn nhận
được không đổi (521/600). Tướng xám ở bảng "LAST PICK" của thể thức fearless cũng được nhận. Tướng có ô cấm vẽ bằng ảnh khác cả
đầu lẫn chân dung (như Marja) vẫn chưa nhận được. Có chân dung, một khung 1920×1080 mất khoảng 3 giây với 2 luồng; bộ mẫu của
một danh mục dựng lần đầu mất khoảng 10 giây và dùng khoảng 370 MB lúc dựng.

Trang bị so phần vuông ở giữa (bỏ khung), tướng, phụ trợ, phù hiệu so phần tròn ở giữa vì màn hình thường cắt tròn. Ảnh lớn hơn
1920 điểm ảnh được thu về 1920; biểu tượng nhỏ nhất được tìm là 18 điểm ảnh hoặc 1,65% cạnh dài. Một khung 1440×810 mất khoảng
một giây với 4 luồng.

Chữ đọc bằng [Indra OCR](https://github.com/datalab-to/indra) (`reader/text.py`), chỉ khi yêu cầu có `"text": true`, rồi so
với tên của bảng ngọc, đội và tuyển thủ, không dấu, không phân biệt hoa thường, sai một hai chữ vẫn nhận; tên từ 4 ký tự trở
xuống phải đúng hẳn, tên chỉ có một chữ cái (như biệt danh "X") không được tìm (`reader/names.py`). Số như `x10` trên cùng dòng
thành `count`. Khi có tuyển thủ, ảnh được đọc thêm một lần xoay ngang, vì nhiều màn hình viết tên tuyển thủ dọc theo thẻ, từ dưới
lên.

Bộ dò chữ đọc ảnh ở hai cỡ: cỡ riêng của nó (cạnh dài 1024) và cạnh dài 2048. Ở cỡ 1024, tên tuyển thủ trên thẻ (cao 10–15 điểm
ảnh trong ảnh rộng 1280–1920) bị thu nhỏ tới mức không dò được; chữ tiêu đề đậm thì lại đọc tốt hơn ở cỡ 1024. Dòng của cả hai cỡ
đều giữ, một tên đọc hai lần ở cùng chỗ chỉ tính một. Phần chữ mất khoảng 1–2 giây cho một ảnh 1280–1920 với 2 luồng.

**Logo đội** (`reader/logos.py`): màn hình hay vẽ logo một màu trắng hoặc đen trên nền bất kỳ, nên logo được so bằng sáng tối:
theo đường viền (phần không trong suốt) và theo hình của chính nó đặt trên nền xám, đảo sáng tối cũng tính. Logo cao từ 20 điểm
ảnh (hoặc 3% chiều cao ảnh) tới 40% chiều cao, điểm từ 0,8; mỗi đội giữ tối đa 3 chỗ, `sure` từ 0,88.

**Đường của tuyển thủ** (`reader/lanes.py`): năm dấu đường (Caesar, Rừng, Giữa, Rồng, Trợ thủ) vẽ lại theo dấu của trang, được
dò ở mọi cỡ từ 12 điểm ảnh. Mỗi tên tuyển thủ đọc được ghép với một dấu gần nhất (trong 8 lần cạnh dấu), mỗi dấu một tên, sao
cho tổng khoảng cách nhỏ nhất; tuyển thủ ghép được trả `"lane"`. Chỉ dấu cùng bộ với dấu rõ nhất ảnh mới được ghép: cùng cỡ (lệch
không quá 1,3 lần) và điểm kém không quá 0,2. Trong bộ đó, dấu yếu hơn tính như nằm xa hơn (mỗi 0,1 điểm kém bằng nửa cạnh dấu),
nên một vệt áo hay góc bảng điểm nằm sát tên không giành tên của dấu thật trên thẻ.

## API

`GET /health` trả `{"status": "UP"}`.

`POST /read`, JSON:

```json
{
  "image": "<base64 của PNG, JPEG hoặc WebP>",
  "things": [
    {"kind": "hero", "id": "…", "name": "Valhein", "icons": ["<đầu tướng>", "<đầu trang phục>", "…"],
     "portrait": "<chân dung>"},
    {"kind": "item", "id": "…", "name": "…", "icons": ["<biểu tượng>"]},
    {"kind": "arcana", "id": "…", "name": "Hủy Diệt"},
    {"kind": "team", "id": "…", "name": "Saigon Phantom", "names": ["SGP"], "icons": ["<logo>", "<logo nền tối>"]},
    {"kind": "player", "id": "…", "name": "Lai Bâng", "names": ["…"]}
  ],
  "text": true
}
```

`kind` là `hero`, `item`, `enchantment`, `spell` (tìm theo biểu tượng), `arcana`, `player` (tìm theo tên) hoặc `team` (theo
logo và tên). `names` (tối đa 12) là các tên khác của một thứ: tên viết tắt, biệt danh. Biểu tượng đầu tiên của một thứ được dò
khắp ảnh; các biểu tượng sau (trang phục) chỉ dùng ở bước kiểm tra, nên không làm chậm bước dò. Mọi logo của một đội đều được dò.
`portrait` chỉ dành cho tướng, không bắt buộc: có nó thì tướng bị cấm vẽ bằng ô cắt từ chân dung cũng được tìm.

Trả lời:

```json
{
  "found": [
    {"kind": "hero", "id": "…", "box": [x, y, rộng, cao], "score": 0.91, "sure": true,
     "alternatives": [{"kind": "hero", "id": "…"}], "by": "icon"},
    {"kind": "arcana", "id": "…", "box": [x, y, rộng, cao], "score": 0.97, "sure": true, "alternatives": [],
     "by": "text", "text": "Hủy Diệt x10", "count": 10},
    {"kind": "hero", "id": "…", "box": […], "score": 0.84, "sure": true, "alternatives": [], "by": "icon", "grey": true},
    {"kind": "team", "id": "…", "box": […], "score": 0.9, "sure": true, "alternatives": [], "by": "icon"},
    {"kind": "player", "id": "…", "box": […], "score": 0.95, "sure": true, "alternatives": [], "by": "text",
     "text": "LAI BANG", "lane": "MID"}
  ],
  "width": 1440, "height": 810, "missingIcons": 0,
  "timings": {"templates": 0.01, "icons": 0.93, "logos": 0.3, "text": 1.2, "lanes": 0.5, "total": 3.0}
}
```

Mỗi lần chỉ đọc một ảnh; lần thứ hai chờ, quá 60 giây thì trả 503. Biểu tượng tải một lần rồi giữ trong RAM (tối đa 4000), chỉ từ
các địa chỉ trong `ICON_PREFIXES` (Compose đặt bằng `MEDIA_PUBLIC_BASE_URL`), không theo chuyển hướng. Bộ biểu tượng đã dựng của
hai danh mục gần nhất được giữ lại, nên chỉ lần đọc đầu của một patch mới phải tải và dựng.

| Biến | Ý nghĩa |
|---|---|
| `PORT` | Cổng, mặc định 8096 |
| `READER_THREADS` | Số luồng CPU cho một lần đọc, mặc định số lõi tối đa 4 |
| `ICON_PREFIXES` | Địa chỉ gốc được tải biểu tượng, cách nhau bằng dấu phẩy; trống thì mọi địa chỉ https |
| `INDRA_OCR_MODEL_DIR` | Thư mục model OCR; image đặt sẵn `/opt/indra-ocr` |

## Chạy và kiểm tra

```bash
cd infra/image-reader
python -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python -m unittest discover --start-directory tests --top-level-directory .
.venv/bin/python server.py
```

Test dùng biểu tượng, logo, thẻ tuyển thủ và màn hình tự vẽ (`reader/samples.py`), không cần ảnh của game.
`python server.py --self-check` tìm biểu tượng tự vẽ và đọc hai chữ tự vẽ bằng model OCR (một chữ viết ngang, một chữ viết dọc
từ dưới lên) rồi thoát; workflow `image-reader` chạy nó trong image với giới hạn của Compose.
Lần đầu chạy ngoài image, Indra tải model (khoảng 70 MB) từ Hugging Face.

## License

Mã của Indra OCR theo Apache 2.0. Model của nó (các tệp `.onnx`, `.npz`, `.json` trong `/opt/indra-ocr`) theo license
OpenRAIL-M sửa đổi của Datalab: dùng miễn phí cho nghiên cứu, cá nhân và công ty có vốn và doanh thu dưới 5 triệu USD, không
được dùng để cạnh tranh với API của Datalab. Bản license nằm cạnh model trong image và trong gói (`MODEL_LICENSE`). Vượt mức đó
thì phải mua license hoặc thay phần đọc chữ.
