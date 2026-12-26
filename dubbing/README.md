# Lồng tiếng video

Chương trình lấy lời trong một video tiếng Việt, dịch, tạo giọng mới bằng tiếng Anh, Thái, Indonesia hoặc Trung (Đài Loan), rồi
xuất ra đường tiếng cho YouTube, video đã lồng tiếng và phụ đề. Tất cả chạy trên máy của mình, trừ bước dịch gọi Claude.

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
```

Tệp xuất nằm cạnh video: `video.en.mp4`, `video.en.m4a`, `video.en.srt`. Thêm `--consent` nghĩa là chủ giọng đã đồng ý.

## Ghi lời: tên và số

Máy nghe kèm một danh sách khoảng 430 tên (tướng, trang bị, phép bổ trợ, phù hiệu, đội tuyển, giải đấu, từ trong trận) ở
`dub/names.json`, nghe thêm một lượt không có danh sách để không đoán ra tên không ai nói, rồi Claude so hai lượt và sửa lại tên, số,
tiếng lóng theo cả đoạn. Chỗ Claude phải đoán hiện **Chưa chắc** dưới câu: bấm
**Nghe** để nghe lại tiếng gốc, sửa chữ hoặc bấm **Đúng rồi**.

- Tên chưa có trong danh sách: thêm ở **Cài đặt > Tên riêng**, mỗi dòng một tên, sau dấu hai chấm là chữ máy hay ghi nhầm
  (`FPT: em p, ép pê`). Danh sách này nằm ở `~/.dub/names.txt` và dùng cho mọi video.
- Video đã ghi lời từ trước: mở video, **Cài đặt > Lời video này > Ghi lại**. Bản dịch và giọng cũ của video đó mất.
- Có tướng, đội hay đội hình mới thì sửa `dub/names.json`. `vi` là cách viết, `also` là cách gọi khác, `en`/`th`/`id`/`zh` là tên ở
  nước đó, `players` là tuyển thủ (chỉ gửi cho Claude, không đưa vào bộ nghe vì nhiều tên trùng từ thường).

## Ba loại giọng

| | Giống người nói | Gần giống | Giọng có sẵn |
|---|---|---|---|
| Tiếng | Anh, Thái, Indonesia, Trung | Anh | Anh, Indonesia |
| Bộ tạo giọng | VoxCPM2, 2,8 GB | Pocket TTS, 98 MB | Supertonic, 129 MB |
| Cần | Khoảng 4 GB bộ nhớ trống | Dưới 1 GB | Dưới 1 GB |
| Một giây giọng mất | Khoảng 5 giây (bộ xử lý 4 nhân) | Dưới 1 giây | Dưới 1 giây |

**Giống người nói** chạy bằng thư viện CrispASR chưa có chữ ký, nên Windows bật Smart App Control chặn nó; chương trình tự nhận ra và
ghi **Windows chặn**. Đừng tắt lớp bảo vệ đó: dùng hai giọng kia, hoặc để máy khác tạo giọng bằng `DUB_VOICE_URL`.

Đổi giọng của một video đã thêm: mở video, vào **Cài đặt**, chọn ở dòng **Giọng video này**. Câu nói bằng giọng khác hiện
**Giọng cũ** và được tạo lại khi bấm **Tạo giọng**.

Bộ tạo giọng chỉ tải một lần, vào `~/.dub/models`. Tải đứt thì lần sau tải tiếp phần còn thiếu.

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
- Máy có card NVIDIA: tải bản CUDA của [CrispASR](https://github.com/CrispStrobe/CrispASR/releases/tag/v0.8.61) và trỏ
  `DUB_CRISPASR_LIB` tới tệp thư viện trong đó. **Chưa thử.**

## Cấu hình

Đọc từ môi trường, rồi `dubbing/.env`, rồi `~/.dub/.env`.

| Biến | Mặc định | Dùng để |
|---|---|---|
| `DUB_HOME` | `~/.dub` | Nơi giữ video và kết quả |
| `DUB_MODELS` | `$DUB_HOME/models` | Nơi giữ các bộ xử lý đã tải |
| `DUB_THREADS` | nửa số luồng, từ 2 đến 8 | Số luồng được dùng |
| `DUB_PASSWORD` | trống | Mật khẩu vào trang, và giữa hai máy |
| `DUB_VOICE_URL` | trống | Máy khác tạo giọng giống người nói |
| `DUB_TRANSLATE_MODEL` | `claude-opus-5-6` | Mô hình dịch; mô hình này cần tài khoản cho lưu dữ liệu 30 ngày |
| `DUB_CRISPASR_LIB` | trống | Thư viện CrispASR bản CUDA hoặc Vulkan |
| `DUB_FFMPEG`, `DUB_FFPROBE` | tìm trong `PATH` | FFmpeg ở chỗ khác |

## Quyền và nhãn

- Chỉ làm giọng giống một người khi người đó đồng ý. Chương trình hỏi trước khi bắt đầu và không bỏ qua được.
- Dùng tệp gốc do kênh gửi, không tải video từ YouTube.
- Khi đăng, bật nhãn nội dung do AI tạo. Giọng **Giống người nói** có dấu AI không nghe thấy; đừng gỡ. Hai giọng kia không có dấu
  đó.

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
├── names.py      Tên trong game và tên riêng (`names.json`, `~/.dub/names.txt`)
├── voice.py      Ba bộ tạo giọng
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

Giấy phép: VoxCPM2 Apache 2.0, Silero VAD và CrispASR MIT, Pocket TTS CC BY 4.0 (ghi nguồn Kyutai), Supertonic OpenRAIL-M (có điều
khoản sử dụng).

**Bộ ghi lời Zipformer-30M là CC BY-NC-ND 4.0, không cho dùng thương mại.** Dùng thử cho mình thì được; trước khi làm video có thu
tiền phải đổi sang bản Apache 2.0 `sherpa-onnx-zipformer-vi-int8-2025-04-20` (thử 25 câu: nghe đúng 29/61 tên thay vì 40/61) hoặc xin
phép tác giả.
