# Giải bộ ngọc của Đề cử Pro

Ở màn Chuẩn bị, mỗi ô ngọc của một bộ đề cử chỉ cho thấy màu, bậc (I/II/III), hình và số lượng ("x10"). Nhiều loại ngọc
dùng chung một hình, nên hình thôi không đủ biết là ngọc nào. Khi giữ vòng số ngọc ("70"/"90" ở hàng Ngọc), game hiện
bảng **Đặc tính cơ bản Ngọc** với tổng chỉ số của cả bộ. Các loại chung hình có chỉ số khác nhau, nên chỉ có một cách
chọn loại cho các ô mà cộng lại khớp với bảng.

Ảnh và chữ của bảng do app [aov-mobile-collector](https://github.com/TH-NDang/aov-mobile-collector) chụp từ v0.13.63
(mỗi đề cử thêm ảnh `<tướng>-<n>-ngoc.png`, chữ đọc được nằm ở `pro-progress.json` → `heroes[*].arcana["<n>"]`).

## Các file

| File | Việc |
|---|---|
| `katha-tw.tsv` | 90 ngọc (30 loại × 3 bậc) chép từ trang ngọc chính thức moba.garena.tw/game/katha ngày 11/12/2026: tên TW, id ảnh, chỉ số. |
| `arcana.py` | Đọc bảng trên, đổi tên chỉ số sang mã chung của Wiki (`physical-attack`, …), xếp nhóm cùng hình theo luật chỉ số như `arcana-symbols.ts`. |
| `solve.py` | Bộ giải: tìm các loại ngọc cho từng ô sao cho tổng khớp bảng (sai số 0,05 với số thập phân, 0,5 với số nguyên), tối đa 10 ngọc mỗi màu, cấp bộ = Σ bậc × số lượng. |
| `read_row.py` | Đọc hàng ngọc trong ảnh: vị trí ô, màu, bậc; số lượng lấy từ chữ app đọc ("x10"). |
| `from_run.py` | Chạy cả một lượt app xuất ra: đọc ảnh + chữ, điền ô còn thiếu, giải, ghi `arcana-solved.json`. |
| `test_solve.py` | 8 kiểm thử, gồm ảnh Kil'Groth của bạn và 300 bộ ngẫu nhiên. |

Ảnh Kil'Groth (`fixtures/`) cắt từ màn hình game nên nằm trong bộ tệp nguồn riêng `anh-cong-cu-doc-anh`, không nằm trong
git. Chưa kéo về (xem `resources/README.md`) thì hai kiểm thử cần ảnh tự bỏ qua.

## Chạy

```bash
python3 -m unittest test_solve            # kiểm thử
python3 solve.py trang.json               # giải từng bộ đã gõ tay (định dạng ở đầu solve.py)
python3 from_run.py <thư-mục-lượt-chạy> --catalog arcana-wiki.json --tier3
```

Thư mục lượt có thể là ZIP của chỉ một vài lần chạy (collector v0.13.67, "Lưu ZIP theo lần chạy"): `pro-progress.json`
vẫn có mọi tướng của lượt, `from_run.py` bỏ qua tướng không có thư mục trong đó và báo số tướng đã bỏ qua.

`--catalog` là danh sách ngọc của Wiki (`[{code, color, tier, stats: [{key, value}]}]`) để đổi đáp án sang mã ngọc
của Wiki; không có thì đáp án ghi bằng id ảnh TW.

`--tier3` thêm `page` cho mỗi đáp án: cùng các loại ngọc đó nhưng ở bậc III, ô cùng loại gộp lại. Màn Đề cử Pro hiện
ngọc theo kho của tài khoản đang chụp, nên loại nào tài khoản chỉ có bậc II thì hiện bậc II; bộ thật của tuyển thủ là
bậc III. `page` là thứ ghi vào Build đề cử.

Khi app đọc sai một số trên bảng ("+264" thay cho 26,4, "+49%" thay cho 4%) mà không bộ nào khớp, `from_run.py` thử thay
một (rồi hai) chỉ số bằng các số khác app đọc được trên cùng bảng, và ghi lại số đã thay ở `corrected`.

## Kết quả đã thử

- Ảnh Kil'Groth (cấp 70): ra đúng một đáp án, kể cả khi không dùng hình: Đỏ II Tốc đánh/Tỷ lệ chí mạng ×5, Đỏ II Tỷ
  lệ chí mạng/Sát thương chí mạng ×5, Tím III Tốc đánh/Tốc chạy ×10, Xanh II Công vật lý/Xuyên giáp ×10.
- 1000 bộ ngẫu nhiên theo luật game: 999 bộ ra đúng một đáp án, đáp án thật luôn có trong kết quả.

- Lượt chạy thật 12/12/2026 (30 tướng, 89 bộ, collector v0.13.64): 89/89 bộ ra đúng một đáp án (6 bộ nhờ sửa số đọc
  sai, đều khớp ảnh). Đã nhập vào Build đề cử thành lần chụp `vn-pro-20261212`, ngọc ghi bậc III.

## Bước sau

Khi có lượt chạy thật: giải, đối chiếu vài bộ với game, rồi ghi ngọc vào Build đề cử qua API Admin (`builds[].arcana:
[{code, quantity}]`, cùng định dạng file nhập build).
