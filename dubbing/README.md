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
uv run -m dub video.mp4 --to en --voice light      # giọng có sẵn, nhanh
```

Tệp xuất nằm cạnh video: `video.en.mp4`, `video.en.m4a`, `video.en.srt`. Thêm `--consent` nghĩa là chủ giọng đã đồng ý.

## Hai loại giọng

| | Giống người nói | Giọng có sẵn |
|---|---|---|
| Tiếng | Anh, Thái, Indonesia, Trung | Anh, Indonesia |
| Bộ tạo giọng | VoxCPM2, 2,8 GB | Supertonic, 129 MB |
| Cần | Khoảng 4 GB bộ nhớ trống | Dưới 1 GB |
| Một giây giọng mất | Khoảng 5 giây (bộ xử lý 4 nhân) | Dưới 1 giây |

Đổi giọng của một video đã thêm: mở video, vào **Cài đặt**, chọn ở dòng **Giọng video này**. Câu nói bằng giọng kia hiện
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
- Khi đăng, bật nhãn nội dung do AI tạo. Giọng giống người nói có dấu AI không nghe thấy; đừng gỡ.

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
├── voice.py      Hai bộ tạo giọng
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

Giấy phép: VoxCPM2 và Zipformer Apache 2.0, Silero VAD và CrispASR MIT, Supertonic OpenRAIL-M (có điều khoản sử dụng).
