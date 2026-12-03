# image-reader

Dịch vụ đọc ảnh của trình ghi trận (ADR-045). Nhận một ảnh và danh mục của trận, trả lại tướng, trang bị, phù hiệu, phụ trợ
tìm thấy trong ảnh, và tên bảng ngọc khi ảnh có chữ. Không gọi AI bên ngoài, chạy hoàn toàn trên CPU của máy chủ.

## Cách tìm

Không có bố cục màn hình nào được viết sẵn: biểu tượng ở chỗ nào, cỡ nào trong ảnh cũng được tìm.

1. **Dò thô** (`reader/net.py`): ảnh được thu nhỏ nhiều lần sao cho một ô vuông cỡ biểu tượng còn 10 điểm ảnh, làm mờ nhẹ.
   Mỗi ô (cách nhau 2 điểm ảnh) được so với mọi biểu tượng trong một graph ONNX: nét vẽ chiếu lên 32 trục chính của các biểu
   tượng, màu trung bình và độ tương phản, theo không gian màu Lab. Ô cao điểm hơn các ô quanh nó là ứng viên.
2. **Khớp tinh** (`reader/matcher.py`): mỗi ứng viên được dời và đổi cỡ một chút, so ở 28 điểm ảnh với các biểu tượng gần nhất.
3. **Kiểm tra**: ô đã khớp được so với mọi ảnh của danh mục, cả trang phục của tướng. Chỉ giữ khi điểm cao nhất từ 0,76 trở
   lên và hơn thứ khác (trừ thứ vẽ giống hệt, như các bậc của một phụ trợ) ít nhất 0,15. `sure` khi điểm từ 0,82 và hơn
   0,25; thứ giống nó nằm trong `alternatives`.

Trang bị so phần vuông ở giữa (bỏ khung), tướng, phụ trợ, phù hiệu so phần tròn ở giữa vì màn hình thường cắt tròn. Ảnh lớn hơn
1920 điểm ảnh được thu về 1920; biểu tượng nhỏ nhất được tìm là 18 điểm ảnh hoặc 1,65% cạnh dài. Một khung 1440×810 mất khoảng
một giây với 4 luồng.

Tên bảng ngọc đọc bằng [Indra OCR](https://github.com/datalab-to/indra) (`reader/text.py`), chỉ khi yêu cầu có `"text": true`,
rồi so với tên trong danh mục không dấu, không phân biệt hoa thường, sai một hai chữ vẫn nhận (`reader/names.py`). Số như `x10`
trên cùng dòng thành `count`.

## API

`GET /health` trả `{"status": "UP"}`.

`POST /read`, JSON:

```json
{
  "image": "<base64 của PNG, JPEG hoặc WebP>",
  "things": [
    {"kind": "hero", "id": "…", "name": "Valhein", "icons": ["<đầu tướng>", "<đầu trang phục>", "…"]},
    {"kind": "item", "id": "…", "name": "…", "icons": ["<biểu tượng>"]},
    {"kind": "arcana", "id": "…", "name": "Hủy Diệt"}
  ],
  "text": true
}
```

`kind` là `hero`, `item`, `enchantment`, `spell` (tìm theo biểu tượng) hoặc `arcana` (tìm theo tên). Biểu tượng đầu tiên của
một thứ được dò khắp ảnh; các biểu tượng sau (trang phục) chỉ dùng ở bước kiểm tra, nên không làm chậm bước dò.

Trả lời:

```json
{
  "found": [
    {"kind": "hero", "id": "…", "box": [x, y, rộng, cao], "score": 0.91, "sure": true,
     "alternatives": [{"kind": "hero", "id": "…"}], "by": "icon"},
    {"kind": "arcana", "id": "…", "box": [x, y, rộng, cao], "score": 0.97, "sure": true, "alternatives": [],
     "by": "text", "text": "Hủy Diệt x10", "count": 10}
  ],
  "width": 1440, "height": 810, "missingIcons": 0,
  "timings": {"templates": 0.01, "icons": 0.93, "text": 1.2, "total": 2.1}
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

Test dùng biểu tượng và màn hình tự vẽ (`reader/samples.py`), không cần ảnh của game. `python server.py --self-check` tìm biểu
tượng tự vẽ và đọc một chữ tự vẽ bằng model OCR rồi thoát; workflow `image-reader` chạy nó trong image với giới hạn của Compose.
Lần đầu chạy ngoài image, Indra tải model (khoảng 70 MB) từ Hugging Face.

## License

Mã của Indra OCR theo Apache 2.0. Model của nó (các tệp `.onnx`, `.npz`, `.json` trong `/opt/indra-ocr`) theo license
OpenRAIL-M sửa đổi của Datalab: dùng miễn phí cho nghiên cứu, cá nhân và công ty có vốn và doanh thu dưới 5 triệu USD, không
được dùng để cạnh tranh với API của Datalab. Bản license nằm cạnh model trong image và trong gói (`MODEL_LICENSE`). Vượt mức đó
thì phải mua license hoặc thay phần đọc chữ.
