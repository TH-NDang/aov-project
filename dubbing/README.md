# Lồng tiếng video

Chương trình lấy lời trong một video, dịch, tạo giọng mới bằng tiếng khác, rồi xuất ra đường tiếng cho YouTube, video đã lồng tiếng và
phụ đề. Video gốc nói tiếng Việt, Anh, Thái, Indonesia hoặc Trung (Đài Loan), và lồng được sang bốn tiếng còn lại. Tất cả chạy trên máy
của mình, trừ bước dịch gọi Claude.

Vì sao làm như vậy: [ADR-088](../backend/docs/adr/ADR-088-trinh-long-tieng-video.md).

## Chạy trên máy

Cần có [uv](https://docs.astral.sh/uv/) (tự tải Python) và [FFmpeg](https://ffmpeg.org/). Lần đầu cần thêm Node.js 22 trở lên và pnpm để
dựng giao diện; bản đóng gói sẵn thì không cần.

```powershell
cd dubbing
uv run -m dub
```

Trình duyệt tự mở <http://127.0.0.1:8790>. Bấm **Mở video mẫu** để thử màn sửa mà chưa phải tải gì. Ctrl+C là tắt.

Windows bật Smart App Control chặn bản Python mà uv tự tải ("An Application Control policy has blocked this file"). Cài một bản có
chữ ký rồi chạy lại: `winget install Python.Python.3.13`, xóa thư mục `.venv` nếu đã có.

Dịch cần khóa Claude API. Dán khóa vào **Cài đặt > Dịch bằng Claude**, chương trình thử khóa rồi ghi vào `~/.dub/.env` trên máy.
Không dùng giao diện thì đăng nhập một lần:

```powershell
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

hoặc ghi `ANTHROPIC_API_KEY=...` vào tệp `~/.dub/.env`. Chưa có khóa thì vẫn lấy lời, tự gõ bản dịch và tạo giọng được.

Bước nào hỏng hoặc bị dừng thì bấm **Thử lại**, chương trình chạy tiếp từ bước đó, không làm lại phần đã xong. Lỗi được ghi vào
`~/.dub/errors.log`.

### Không cần giao diện

```powershell
uv run -m dub video.mp4 --to en th --consent       # giọng giống người nói
uv run -m dub video.mp4 --to en --voice near --consent   # gần giống người nói, tiếng Anh, nhanh
uv run -m dub video.mp4 --to en --voice light      # giọng có sẵn, nhanh
uv run -m dub video.mp4 --voice light --speaker minh-triet   # video nước ngoài sang tiếng Việt, tự nhận biết tiếng
```

Tệp xuất nằm cạnh video: `video.en.mp4`, `video.en.m4a`, `video.en.srt`. Thêm `--consent` nghĩa là chủ giọng đã đồng ý.

## Video tiếng nước ngoài

Chọn video xong, chương trình tự nhận biết **Tiếng trong video** trong vài giây (lần đầu tải thêm 160 MB). Video nước ngoài thì đích là
tiếng Việt và giọng có sẵn, video tiếng Việt thì đích là tiếng Anh. Bấm tiếng khác để đổi, không cần đợi nhận biết xong. Không ai nói,
hoặc nói một thứ tiếng ngoài năm tiếng này, thì chương trình để bạn chọn. Lỡ bắt đầu với sai tiếng thì mở video, vào **Cài đặt > Lời
video này > Ghi lại** và chọn lại. Ở lệnh, bỏ `--from` là tự nhận biết.

Bộ nhận biết là Whisper base, nghe tới tám đoạn 30 giây rải khắp video, đủ chắc thì dừng. Thử với người thật nói (FLEURS) ghép tiếng
game làm nền, có lúc to hơn giọng: video dài thì đúng hết; video 41 giây thì đúng 97 trên 98, video còn lại trình để bạn chọn.

Lời tiếng Anh, Thái, Indonesia và Trung do Qwen3-ASR 0.6B ghi (tải 987 MB lần đầu, cần khoảng 1,8 GB bộ nhớ trống). Bộ này không cho
biết từng từ nói lúc nào, nên giờ của mỗi câu được ước theo độ dài chữ và chỗ nghỉ: thử bốn video mẫu lệch dưới nửa giây, trừ vài
câu. Câu nào lệch thì kéo trên dải thời gian.

Bản dịch tiếng Việt viết số và tên tắt như phụ đề ("AIC 2026", "chiêu 3-2", "40%"); giọng tự đọc ra lời. Muốn đọc khác thì viết hẳn
bằng chữ. Cách đọc nằm ở `dub/vietnamese.py`.

## Ghi lời: tên và số

Với video tiếng Việt, máy nghe kèm một danh sách khoảng 430 tên (tướng, trang bị, phép bổ trợ, phù hiệu, đội tuyển, giải đấu, từ trong trận) ở
`dub/names.json`, nghe thêm một lượt không có danh sách để không đoán ra tên không ai nói, rồi Claude so hai lượt và sửa lại tên, số,
tiếng lóng theo cả đoạn. Chỗ Claude phải đoán hiện **Chưa chắc** dưới câu: bấm
**Nghe** để nghe lại tiếng gốc, sửa chữ hoặc bấm **Đúng rồi**.

- Tên chưa có trong danh sách: thêm ở **Cài đặt > Tên riêng**, mỗi dòng một tên, sau dấu hai chấm là chữ máy hay ghi nhầm
  (`FPT: em p, ép pê`). Danh sách này nằm ở `~/.dub/names.txt` và dùng cho mọi video.
- Video đã ghi lời từ trước: mở video, **Cài đặt > Lời video này > Ghi lại**. Bản dịch và giọng cũ của video đó mất.
- Có tướng, đội hay đội hình mới thì sửa `dub/names.json`. `vi` là cách viết, `also` là cách gọi khác, `en`/`th`/`id`/`zh` là tên ở
  nước đó, `players` là tuyển thủ (chỉ gửi cho Claude, không đưa vào bộ nghe vì nhiều tên trùng từ thường).

## Các giọng

| | Tiếng | Bộ tạo giọng | Bộ nhớ trống | Một giây giọng mất |
|---|---|---|---|---|
| Giống người nói | Việt | VieNeu v3 Turbo, 624 MB | Khoảng 1,2 GB | Dưới 1 giây |
| Giống người nói | Anh, Thái, Indonesia, Trung | VoxCPM2, 2,8 GB | Khoảng 2,5 GB, có card thì 1 GB | 2 đến 4 giây, có card thì hơn 1 giây |
| Gần giống | Anh | Pocket TTS, 98 MB | Dưới 1 GB | Dưới 1 giây |
| Giọng có sẵn | Việt: sáu giọng nam nữ ba miền | VieNeu v3 Turbo, chung với trên | Khoảng 1,2 GB | Dưới 1 giây |
| Giọng có sẵn | Anh, Indonesia | Supertonic, 129 MB | Dưới 1 GB | Dưới 1 giây |

Mọi giọng chạy trên ONNX Runtime hoặc sherpa-onnx, là hai thư viện Windows cho chạy khi bật Smart App Control. Không cần tắt lớp bảo
vệ nào.

**Giống người nói** ở bốn tiếng nước ngoài: tải xong, chương trình đổi tệp 2,8 GB thành dạng nó dùng (dưới một phút, 3,8 GB đĩa) rồi xóa tệp
đã tải. Phần lớn bộ nhớ của giọng này nằm trong tệp trên đĩa, máy thiếu chỗ thì hệ điều hành tự nhả ra và giọng chỉ chậm đi. Chữ
phồn thể được đổi sang giản thể trước khi đọc, vì bộ giọng đọc sai nhiều chữ phồn thể; lời và phụ đề giữ nguyên.

Trên Windows, giọng này tự chạy bằng card đồ họa rời có từ 3 GB bộ nhớ (đã thử với RTX 2050 4 GB: nhanh gấp khoảng 2,7 lần, dùng 1,8 GB của
card), không cần cài gì thêm. Không có card, hoặc card đang bận, thì bộ xử lý làm như cũ.

### Nhiều giọng cho một video

Trong trang sửa, phần **Các bản giọng** (trên điện thoại: bấm tên giọng ở hàng ngôn ngữ) là các trình nghe, mỗi giọng một trình cho cả
video. **Thêm giọng** tạo thêm một giọng bên cạnh các giọng đang có, không dịch lại nên không tốn token. Bấm nghe một giọng là chuyển sang
giọng đó ở đúng giây đang nghe; giọng đang nghe cũng là giọng được xuất.

Từng câu có thể lấy từ giọng khác: chọn câu rồi chọn ở **Các lần đọc câu này**. Lựa chọn đó được nhớ riêng cho từng giọng, và Hoàn tác được.

Bộ tạo giọng chỉ tải một lần, vào `~/.dub/models`. Tải đứt thì lần sau tải tiếp phần còn thiếu.

## Tổng kết thời gian và tiền

Mỗi video có bảng **Tổng kết**: từng bước mất bao lâu, bao nhiêu token Claude và khoảng bao nhiêu tiền. Trang chủ có bảng chung cho mọi
video. Lệnh không giao diện in cùng số liệu ở dòng cuối.

- Chỉ chia câu và dịch gọi Claude; các bước khác chạy trên máy, không tốn tiền. Lần chạy lỗi hay bị dừng cũng được tính.
- Thời gian là lúc máy thật sự làm, không tính lúc chờ hàng đợi, tải bộ xử lý hay máy ngủ.
- Tiền là ước tính: số token Claude báo về nhân với giá ghi trong `dub/costs.py` (kèm ngày xem giá), đổi ra đồng theo `DUB_DONG`. Số thật ở
  [Claude Console](https://platform.claude.com/).
- Video làm từ trước khi có phần này không có số liệu cũ.

## Đưa lên máy chủ

Dựng từ thư mục gốc của repo:

```bash
docker build -f dubbing/Dockerfile -t aov-dubbing .
docker run -d --name dubbing -p 127.0.0.1:8790:8790 -v dubbing-data:/data \
  -e DUB_PASSWORD=... -e ANTHROPIC_API_KEY=... aov-dubbing
```

- Mở ra ngoài máy thì bắt buộc có `DUB_PASSWORD`; đặt sau proxy có HTTPS để mật khẩu không đi trần.
- Chương trình có một hàng đợi và một mật khẩu chung, hợp cho một nhóm nhỏ, chưa phải dịch vụ nhiều người dùng.
- Máy chủ yếu (như VPS 7 GB đang chạy Wiki) chỉ nên giữ giao diện. Để máy khác tạo giọng: chạy chính chương trình này trên máy đó
  với cùng `DUB_PASSWORD`, rồi đặt `DUB_VOICE_URL=https://may-tao-giong` ở máy chủ.

## Cấu hình

Đọc từ môi trường, rồi `dubbing/.env`, rồi `~/.dub/.env`.

| Biến | Mặc định | Dùng để |
|---|---|---|
| `DUB_HOME` | `~/.dub` | Nơi giữ video và kết quả |
| `DUB_MODELS` | `$DUB_HOME/models` | Nơi giữ các bộ xử lý đã tải |
| `DUB_THREADS` | nửa số luồng, từ 2 đến 8 | Số luồng được dùng |
| `DUB_CARD` | tự tìm | `0` để giọng giống người nói không dùng card đồ họa |
| `DUB_PASSWORD` | trống | Mật khẩu vào trang, và giữa hai máy |
| `DUB_VOICE_URL` | trống | Máy khác tạo giọng giống người nói |
| `DUB_TRANSLATE_MODEL` | `claude-opus-5-6` | Mô hình dịch; mô hình này cần tài khoản cho lưu dữ liệu 30 ngày |
| `DUB_DONG` | tỷ giá ghi trong `dub/costs.py` | Một đô la Mỹ là bao nhiêu đồng, cho bảng Tổng kết |
| `DUB_FFMPEG`, `DUB_FFPROBE` | tìm trong `PATH` | FFmpeg ở chỗ khác |

## Quyền và nhãn

- Chỉ làm giọng giống một người khi người đó đồng ý. Chương trình hỏi trước khi bắt đầu và không bỏ qua được.
- Dùng tệp gốc do kênh gửi, không tải video từ YouTube.
- Khi đăng, bật nhãn nội dung do AI tạo. Tệp xuất ra có ghi chú "The voice in this file was made by AI." trong phần thông tin tệp; đừng gỡ.
  Trong tiếng thì không giọng nào có dấu AI ẩn.
- Lồng tiếng Việt cho video của kênh nước ngoài cũng cần kênh đó cho phép dịch và đăng lại, dù dùng giọng có sẵn.

## Bên trong

```text
dub/
├── cli.py        Lệnh `dub`
├── app.py        Trang và API (FastAPI)
├── jobs.py       Hàng đợi; việc nặng chạy ở tiến trình con để dừng được ngay và trả lại bộ nhớ
├── worker.py     Tiến trình con
├── work.py       Các bước: tách, nghe, dịch, tạo giọng, xuất
├── split.py      Tách giọng khỏi nền
├── listen.py     Tìm chỗ nói, ghi lời
├── translate.py  Chia câu và dịch bằng Claude
├── costs.py      Giá token, tỷ giá, thời gian và tiền của từng bước
├── names.py      Tên trong game và tên riêng (`names.json`, `~/.dub/names.txt`)
├── voice.py      Các bộ tạo giọng
├── vieneu.py     Giọng tiếng Việt, chạy thẳng trên ONNX Runtime (sáu giọng có sẵn ở `speakers.npz`)
├── vietnamese.py Cách đọc số, tên tắt và âm của từng từ
├── voxcpm.py     Giọng giống người nói ở bốn tiếng nước ngoài, chạy thẳng trên ONNX Runtime
├── voxcpm_files.py  Đổi tệp đã tải thành dạng đó (đồ thị ở `voxcpm.zip`, dựng bằng `tools/voxcpm_graphs.py`)
├── fit.py        Khớp giọng với chỗ trống
├── media.py      FFmpeg
├── store.py      Mỗi video một thư mục với `project.json`
└── sample/       Video mẫu
```

Giao diện ở `frontend/apps/dubbing`. Sửa giao diện: chạy `uv run -m dub --no-open`, rồi `pnpm --filter @aov/dubbing dev` trong
`frontend/` và mở <http://localhost:5177>. Dựng lại bản dùng thật: `pnpm --filter @aov/dubbing build`.

```powershell
uv run pytest        # không tải bộ xử lý nào, không gọi Claude
uv run ruff check .
uv run ruff format .
```

Giấy phép: VoxCPM2, VieNeu-TTS (cả sáu giọng có sẵn), MOSS Audio Tokenizer, SEA-G2P và Qwen3-ASR Apache 2.0, Silero VAD và Whisper base MIT, bảng chữ giản thể của OpenCC Apache 2.0, Pocket TTS CC BY 4.0 (ghi nguồn Kyutai), Supertonic OpenRAIL-M (có điều
khoản sử dụng).

**Bộ ghi lời Zipformer-30M là CC BY-NC-ND 4.0, không cho dùng thương mại.** Dùng thử cho mình thì được; trước khi làm video có thu
tiền phải đổi sang bản Apache 2.0 `sherpa-onnx-zipformer-vi-int8-2025-04-20` (thử 25 câu: nghe đúng 29/61 tên thay vì 40/61) hoặc xin
phép tác giả.
