# ADR-055 — Bản thu nhỏ của ảnh làm sẵn, không đổi cỡ qua Cloudflare

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-12

## Bối cảnh

Wiki xin ảnh Media đúng cỡ khung vẽ qua Cloudflare Image Transformations (`/cdn-cgi/image/width=…/assets/…` trên
`img.athahub.com`). Gói miễn phí chỉ có 5.000 lượt đổi cỡ mới mỗi tháng (mỗi cặp ảnh và bề rộng là một lượt). Đầu tháng
12/2026 hết lượt: bản mới trả lỗi 9422 và ảnh vỡ. PR #289 thêm `onerror=redirect` để người đọc được đưa về ảnh gốc, nhưng
khi đó trang tải ảnh gốc nặng, và hạn mức vẫn hết mỗi tháng: Wiki xin tới 6 bề rộng mỗi ảnh, riêng ảnh trang phục
(khoảng 1.100 trang phục, mỗi cái 3–5 cỡ) đã có thể vượt 5.000.

Wiki xin đổi cỡ ở khoảng 50 chỗ, ba nhóm:

- ảnh lớn (ảnh bìa, splash trang phục và tướng, ảnh bản cập nhật, ảnh chế độ chơi, nền Sổ sứ mệnh, banner trang chủ) vẽ ở
  384–1536px;
- ảnh thẻ (ảnh dọc tướng và trang phục, ảnh phần thưởng, ảnh bản đồ) vẽ ở 128–400px;
- icon (trang bị, phù hiệu, ngọc, phép bổ trợ, chiêu, mặt tướng, huy hiệu bậc, icon bản đồ) vẽ ở 20–96px, ảnh gốc vốn nhỏ.

Stream và Admin tải ảnh gốc.

Các cách đã xét: trả tiền Cloudflare (0,50 USD mỗi 1.000 lượt thêm, chủ dự án chưa chọn); máy chủ ảnh đổi cỡ theo yêu
cầu trên VPS (thêm một dịch vụ, mỗi lần cache trượt tốn CPU của VPS); Worker Cloudflare (cũng tính lượt đổi cỡ, và có hạn
mức yêu cầu riêng); làm sẵn các bản lúc tải lên và lưu trên R2.

## Quyết định

- **wiki-service làm sẵn bản thu nhỏ của mọi version** ở các bề rộng cố định `wiki.media.copies.widths` = 128, 256, 384,
  768, 1536 (bỏ 64 của danh sách cũ: icon vẽ nhỏ dùng chung bản 128). Mỗi bản là
  `assets/{assetId}/{versionId}/w{width}.webp` trong bucket ảnh công khai, `Cache-Control: public, max-age=31536000,
  immutable`, phục vụ thẳng từ R2 qua custom domain như ảnh gốc. Đuôi `.webp` giữ cho Cloudflare cache theo mặc định.
- **Không bao giờ phóng to**: bề rộng từ cỡ ảnh gốc trở lên là ảnh ở cỡ gốc. Icon vốn nhỏ chỉ được chuyển sang WebP (hoặc
  giữ bytes gốc nếu WebP không nhẹ hơn, hoặc nếu ảnh gốc đã là WebP), không có bản nhỏ hơn cỡ vẽ của nó. Nhờ vậy mọi bề
  rộng của mọi ảnh luôn có tệp, và Wiki dựng địa chỉ bản thu nhỏ chỉ từ địa chỉ ảnh gốc, không cần biết cỡ ảnh hay đổi
  API nào: `/assets/{a}/{v}.{ext}` → `/assets/{a}/{v}/w{width}.webp`.
- **Mã hoá**: WebP lossy chất lượng 0,82, giữ trong suốt, qua `com.github.usefulness:webp-imageio` (libwebp kèm sẵn cho
  Linux, Windows, macOS; Apache 2.0). Ảnh được giải mã một lần, PNG/JPEG đọc ở độ phân giải vừa đủ (gấp đôi bản lớn
  nhất), bản nhỏ hơn thu từ bản trước (giảm nửa nhiều bước rồi bicubic). Ảnh không giải mã được ở máy chủ (JPEG CMYK, WebP
  động) thì mọi bề rộng là bytes gốc. `PictureCut` vẫn từ chối WebP như trước.
- **Worker nền**: một luồng riêng, làm từng ảnh, nghỉ 200 ms giữa hai ảnh. Sau mỗi version mới (`MediaIngestion`: tải
  lên, nhập, cắt ảnh) worker được gọi ngay; mỗi phút nó tìm version còn thiếu, ảnh đang hiển thị trước rồi mới tới mới
  nhất. Version lưu trước thay đổi này được làm dần theo cách đó, không cần công cụ riêng. Hỏng thì ghi lên version, thử
  lại sau 30 phút, thôi sau 5 lần. `MEDIA_COPIES_ENABLED=false` tắt worker.
- **Ghi nhận trên version** (V113): `copy_widths`, `copy_bytes`, `copy_tried_at`, `copy_failures`, chỉ ghi bằng UPDATE
  riêng không tăng `lock_version`. Đổi danh sách bề rộng thì mọi version khác danh sách được làm lại.
- **Xóa**: xóa ảnh hoặc một phiên bản xóa kèm bản thu nhỏ (các bề rộng cấu hình và các bề rộng đã ghi) và purge URL của
  chúng. Worker kiểm tra lại sau khi ghi; version bị xóa giữa chừng thì nó tự xóa các bản vừa ghi.
- **Theo dõi**: `GET /admin/storage/sized-copies` (tiến độ), nhóm `SIZED_COPIES` trong `GET /admin/storage/summary`;
  Admin hiện cả hai ở Hệ thống > Dung lượng.
- **Wiki**: `VITE_IMAGE_RESIZE=copies` lấy bản thu nhỏ (`@aov/ui/lib/sized-image`, cùng danh sách bề rộng). Mặc định của
  `images.yml` là `copies` từ khi mọi ảnh cũ đã có bản thu nhỏ; `cloudflare` chỉ còn để quay lại cách cũ nếu cần. Bản thu nhỏ chưa
  có thì `WikiImage` thử ảnh gốc một lần như trước.
- **Backup**: `media-backup` bỏ qua bản thu nhỏ (`/assets/*/*/**`); sau khi khôi phục R2, xóa `copy_widths` để worker
  làm lại (infra/README.md).
- Bỏ `CloudflareResizedCopies` và `MEDIA_WARM_WIDTHS` (gọi trước Cloudflare sau khi tải lên).

## Hệ quả

- Không còn hạn mức đổi cỡ nào; ảnh mới có bản thu nhỏ vài giây sau khi tải lên.
- R2 lưu thêm 5 tệp mỗi version, mỗi tệp một lượt ghi lớp A khi làm. Ảnh lớn thêm khoảng bằng chính nó (bản 1536 hoặc cỡ
  gốc chiếm phần lớn), icon chỉ vài KB; tổng cộng ước chừng không quá dung lượng ảnh gốc hiện có, vẫn trong 10 GB miễn
  phí khi kho gốc còn dưới vài GB. Số thật hiện ở trang Dung lượng.
- Mỗi version tốn CPU một lần (vài trăm ms tới vài giây với ảnh lớn), bộ nhớ tối đa một ảnh giải mã (ảnh 40 triệu điểm
  ảnh khoảng 160 MB), trong giới hạn 1,5 GB của wiki-service.
- Bản thu nhỏ là WebP chất lượng cố định; Cloudflare từng gửi AVIF cho trình duyệt hỗ trợ, nhẹ hơn một chút.
- Admin vẫn tải ảnh gốc. Stream dùng các bản này cho logo và biểu tượng từ ADR-074 (`StoredPicture`).
