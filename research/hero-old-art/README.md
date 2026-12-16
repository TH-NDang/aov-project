# Ảnh tướng cũ từ Liquipedia

`import-old-art.py` đưa 37 ảnh cũ của 29 tướng, lấy từ thẻ "Old Arts" trên trang tướng của Liquipedia ngày 16/12/2026,
vào Media rồi ghi thành dấu ấn "Ngoại hình mới" trong mục Lịch sử của từng tướng
([ADR-044](../../backend/docs/adr/ADR-044-lich-su-tuong.md), bổ sung 16/12/2026).

## Dữ liệu

- `old-art.json`: mỗi tướng (mã tướng trong danh mục), trang Liquipedia của tướng và các dấu ấn. Mỗi ảnh có tên file
  trong zip, SHA-256, loại (`DEFAULT` lên Media là ảnh nền, `SKIN` là ảnh trang phục), chú thích hiện trên Wiki, nhãn gốc
  trên Liquipedia và trang tệp trên Liquipedia.
- Ảnh không nằm trong repo. Công cụ đọc thẳng từ zip `anh-tuong-cu-liquipedia.zip` mà chủ dự án đã tải, không giải nén
  ra đĩa, và dừng nếu một ảnh khác SHA-256 trong `old-art.json`.
- Liquipedia không ghi ngày vẽ lại, trừ Arthur và Veera có khoảng năm. Các tướng khác có một dấu ấn "Chưa rõ ngày" gom
  ảnh mặc định và trang phục cũ. Arthur có dấu ấn năm 2018 và 2022, Veera năm 2019 và 2022, mỗi dấu ấn kèm ảnh dùng tới
  lần vẽ lại đó.
- Chú thích ảnh mặc định là "Mặc định" (kèm khoảng năm nếu có). Trang phục giữ tên tiếng Anh như Liquipedia ghi
  (Nightmare, Sentinel…) vì chưa đối chiếu chắc chắn với tên tiếng Việt; biên tập viên đổi được trong Admin.

## Bản quyền và ghi nguồn

Liquipedia ghi ảnh thuộc © Tencent Games, all rights reserved, và được dùng cho dự án phi lợi nhuận theo tuyên bố của
Tencent. Mỗi ảnh lên Media với chủ sở hữu "Tencent Games", nguồn "Liquipedia" (loại cộng đồng) là trang tệp của ảnh, và
ghi chú nhắc lại giấy phép. Nút nguồn của ảnh trên Wiki hiện đúng thông tin này.

## Chạy

Cần backend đã có migration `V116` (dấu ấn ngoại hình cũ không ngày). Từ thư mục gốc dự án:

```powershell
python -m unittest discover -s research/hero-old-art -p "test_*.py"
python research/hero-old-art/import-old-art.py --zip "đường-dẫn/anh-tuong-cu-liquipedia.zip"
```

Lệnh thứ hai kiểm zip, đọc danh mục và lịch sử tướng rồi in việc sẽ làm, không ghi gì. Thêm `--apply` để tải ảnh và ghi
dấu ấn; `--hero airi` (lặp được) để chạy thử một vài tướng.

Với bản đã triển khai, chạy từ máy của người có quyền, đặt khóa của client `wiki-importer` vào
`WIKI_IMPORTER_CLIENT_SECRET` trong shell của mình (công cụ không in hay lưu khóa), rồi thêm
`--backend https://athahub.com --keycloak https://athahub.com/idp` và host tải lên của object storage bằng
`--upload-host` (xem `backend/wiki-service/infra/cloudflare/README.md`).

## Chạy lại và hoàn tác

Dấu ấn tướng đã có (cùng loại, cùng trang nguồn, cùng ngày) được bỏ qua, nên chạy lại không tạo bản trùng.
`.local-state/old-art.json` giữ ảnh đã tải theo SHA-256 và upload dở dang để chạy tiếp; `.local-state/old-art.jsonl`
ghi từng dấu ấn đã tạo. Muốn gỡ, xóa dấu ấn trong Admin (mục "Lịch sử đáng nhớ" của tướng); ảnh vẫn ở Media.

`MediaUploader` không gắn với tướng: logo cũ của các đội có thể dùng lại nó với loại ảnh và nguồn của mình.
