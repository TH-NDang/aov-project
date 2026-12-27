# ADR-092 — Chế độ chia sẻ build

**Trạng thái:** Đề xuất  
**Ngày:** 2026-12-26

## Bối cảnh

Link build đã có ảnh xem trước (ADR-066), nhưng người gửi không chọn được gì: ảnh luôn là hình mặc định của tướng với đủ
mọi phần. Người nhận mở link thì vào thẳng trang ráp build, nơi mọi ô đều bấm sửa được, trong khi họ chỉ muốn đọc. Chủ
dự án muốn phần chia sẻ phong phú hơn, như chọn trang phục của tướng, và có trang riêng cho build được chia sẻ
(26/12/2026).

## Quyết định

- **Cách hiện của build nằm trong link**, sau chính build đó (`src/lib/build-look.ts`):
  - `show=` kể các phần hiện trên ảnh ngoài sáu món: `set`, `slots`, `spell`, `stats`; `items` khi chỉ hiện sáu món;
  - `names=` kể các phần có tên dưới hình trên ảnh: `items` và bốn phần trên; `none` khi không phần nào. Vắng mặt nghĩa là
    theo lệ của khổ ảnh;
  - `skin=` là khoá trang phục; `name=` là tên build do người gửi đặt, một dòng, tối đa 40 ký tự;
  - `note=` là ghi chú của người gửi, một dòng, tối đa 80 ký tự; `day=` là ngày của phiên bản game lúc chia sẻ
    (`2026-12-10`). Link giữ ngày đó khi game lên bản mới, nên trang đọc nói được build đã cũ.
- **Có `show=` thì link mở ra trang để đọc**: ảnh trang phục, tên build, cả build kèm chỉ số sau lắp, nút "Mở trong
  Build" đi tiếp tới trang ráp với đúng các món. Link cũ và link chép từ thanh địa chỉ không có `show=` nên vẫn mở trang
  ráp. Trang đọc hiện đủ build dù ảnh giấu bớt phần nào.
- **Chia sẻ trang tách khỏi chia sẻ build**: nút Chia sẻ cùng hàng tên trang luôn gửi link trang Build, dù trên bảng đang
  có gì, ảnh là thẻ của mục Build (ADR-067): hàng ô đồ đang lắp, quanh nó là phù hiệu, phụ trợ và ngọc. Nút Chia sẻ build
  nằm trên bảng build, cạnh tướng của build.
- **Ảnh vẫn do `share-cards` vẽ**, nên bảng chia sẻ hiện đúng ảnh mà ứng dụng chat sẽ hiện, không vẽ lần thứ hai bằng
  CSS. Ảnh ngang 1200×630 là ảnh của link; ảnh dọc 1080×1350 (`tall=1`) chỉ để tải về đăng bảng tin.
- **Ảnh dành chỗ cho build, tên tướng để nhỏ**: tên build làm tiêu đề, ghi chú ngay dưới; mặt tướng, tên tướng và tên
  trang phục nằm trên một thẻ nhỏ ở góc ảnh, vì dòng tiêu đề của link đã nói tên tướng. Phiên bản đứng cạnh logo.
- **Người gửi chọn phần nào kèm tên** (27/12/2026): trang bị, phù hiệu, phụ trợ, ngọc, chỉ số. Lúc đầu ảnh ngang không ghi
  tên nào vì vào ứng dụng chat nó chỉ rộng khoảng 300 điểm ảnh; ảnh dọc ghi tên món và chỉ số. Mỗi khổ giữ lựa chọn riêng:
  của ảnh ngang đi theo link, của ảnh dọc chỉ nằm trong địa chỉ ảnh. Ngọc gọi bằng chỉ số của nó, bỏ màu và cấp vì hình đã
  nói. Khi các hàng cao hơn chỗ trống thì cả khối thu nhỏ cùng nhau, và ảnh tướng của khổ dọc nhường chỗ.
- **Ảnh lớn phủ hết khung, mặt tướng không bị che**: tướng không chọn trang phục hiện ảnh ngang (`SPLASH`) của chính tướng,
  đọc từ `/heroes/{id}` khi vẽ vì danh sách tướng chỉ có ảnh chân dung. Chân dung được game cắt ra từ ảnh ngang quanh khuôn
  mặt, nên `face-place.mts` dò chân dung nằm ở đâu trên ảnh ngang để biết mặt tướng ở đâu, cho cả trang phục. Không dò ra
  thì lấy giữa ảnh. Tướng không có ảnh ngang mới dùng chân dung.
- **Chép ảnh** đưa ảnh đang xem vào bộ nhớ tạm dưới dạng PNG, loại ảnh duy nhất mọi trình duyệt đều nhận, để dán thẳng vào
  khung chat. Trình duyệt không chép được ảnh thì không có nút này. Trên điện thoại, danh sách ứng dụng của máy thay cho các
  mạng xã hội.
- **Trang phục phải là của tướng đó**: service đối chiếu với danh sách trang phục công khai. Dạng của một tướng mặc được
  trang phục riêng của nó và trang phục chung mọi dạng (ADR-024). Không khớp thì bỏ, tướng hiện hình mặc định.
- **Chỉ số trên ảnh tính bằng đúng hàm của trang** (`loadout-stats.ts`, `build-loadout.ts`), đọc `/hero-stats`,
  `/hero-stat-rules` và `/hero-kits` cùng lúc với kho đồ. Không đọc được thì ảnh vẫn vẽ, chỉ thiếu hàng chỉ số và không
  được giữ lại.
- **Tên build và ghi chú là chữ của người gửi**, nên được lọc ký tự ẩn và ký tự điều khiển, cắt độ dài, và thoát ký tự HTML như mọi
  chữ khác trong thẻ mô tả. Trang có build trong địa chỉ vốn không cho máy tìm kiếm đọc.

## Phương án khác

- **Mặt tướng đứng cạnh tên build**, hoặc **trang phục phủ cả ảnh với build ở chân**: đã vẽ thử cả hai cùng kiểu đang
  dùng; chủ dự án chọn kiểu tên tướng ở góc ảnh (26/12/2026).
- **Mã QR trên ảnh dọc** để người xem ảnh mở được build: chưa làm, vì link dài khoảng 400 ký tự cho ra mã rất dày; nên
  chờ khi có link ngắn.
- **Lưu build đã chia sẻ vào database, link ngắn**: link gọn hơn, nhưng cần quyền ghi cho người chưa đăng nhập, dọn dữ
  liệu cũ và chặn phá. Link hiện dài khoảng 400 ký tự, ứng dụng chat vẫn nhận.
- **Vẽ ảnh ngay trong trình duyệt**: không tốn máy chủ khi xem thử, nhưng ảnh của link vẫn phải do service vẽ, nên sẽ có
  hai bản vẽ dễ lệch nhau.
- **Mọi link build đều mở trang đọc**: người lưu link để sửa tiếp build của mình phải bấm thêm một lần.

## Hệ quả

- Mỗi lần đổi trang phục, chữ hay phần hiện là một ảnh mới; chữ chỉ được vẽ khi người gõ dừng 0,45 giây. Giới hạn 12 ảnh
  cùng lúc và 120 lượt một phút của ADR-066 vẫn giữ nguyên.
- Font của ảnh chỉ có chữ Latin: tên build và ghi chú bằng chữ khác hay biểu tượng cảm xúc còn trong tiêu đề và trên
  trang, không có trong ảnh.
- Image `aov/web` chứa thêm `gameplay-art.svg` của `@aov/ui`, để ảnh dùng đúng hình chỉ số của trang.

## Kiểm chứng

- `tests/build-look.test.ts`: đọc và viết cách hiện, phần kèm tên của mỗi khổ ảnh, lọc tên và ghi chú, ngày của phiên bản, chọn chỉ số để kể.
- `tests/share-server.test.ts`: thẻ mô tả có tên, ghi chú và trang phục, ký tự HTML trong tên, trang phục của tướng khác, dạng của
  tướng, phần nào được hỏi ảnh, ảnh ngang của tướng, cỡ ảnh dọc, lúc thiếu danh sách trang phục hay chỉ số.
- `tests/face-place.test.ts`: tìm ra chỗ chân dung được cắt, và không nhận bừa khi hai ảnh khác nhau.
- `tests/image-jobs.test.ts`: service chạy được với đúng các file có trong image.
- Chưa thử với ứng dụng chat thật: athahub.com đang chỉ mở cho địa chỉ IP của chủ dự án.
