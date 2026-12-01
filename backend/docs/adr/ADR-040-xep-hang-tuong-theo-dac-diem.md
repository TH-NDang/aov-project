# ADR-040 — Xếp hạng tướng theo từng đặc điểm: biên tập viên tự sắp thứ tự đầy đủ

**Trạng thái:** Bị thay ngày 29/11/2026: chủ dự án bỏ phần xếp hạng, đặc điểm chỉ còn là nhãn (ADR-029)  
**Ngày:** 2026-11-28, sửa 2026-11-29  
**Bổ sung:** ADR-029 (bước 2, đặc điểm có hay không)

## Bị thay (29/11/2026)

Tối 29/11/2026 chủ dự án nghĩ lại: thứ tự do một người tự sắp là ý kiến riêng quá để làm hạng cho người đọc. Quyết
định mới: bỏ hẳn phần hạng; chủ dự án và Claude xem lại từng tướng theo thứ tự chữ cái và sửa nhãn.

- Bỏ: bảng `hero.hero_trait_order` (V098 xóa bảng cùng các thứ tự đã lưu), `rank` trong `GET /hero-traits`, hai
  endpoint `/admin/hero-trait-orders`, lỗi `HERO_TRAIT_ORDER_CONFLICT`, trang Admin "Thứ tự đặc điểm", huy chương và
  hạng `#n` trên Wiki.
- Giữ: đặc điểm là nhãn của kỹ năng; mục Đánh giá có phần tổng hợp, nay gom theo nhóm; bấm nhãn mở danh sách tướng có
  đặc điểm, nay theo thứ tự chữ cái (ADR-029, bước 2).
- Cùng lúc thêm 11 nhãn nhịp chiêu và lối chơi (ADR-029). Phần dưới đây giữ lại làm lịch sử.

## Bối cảnh

Chủ dự án (28/11/2026) thấy mục Đánh giá chưa hợp: đặc điểm nên là **nhãn của kỹ năng**, thấy ngay trong mục kỹ năng;
trang tướng có **phần tổng hợp**; và với mỗi nhãn, người đọc biết **tướng đứng thứ mấy** trong các tướng có nhãn đó.

Dữ liệu lúc đó (máy chủ Việt Nam): chưa tướng nào có nhận định, chưa có bản chụp đấu hạng đã xác nhận, nên mục Đánh giá
chỉ hiện danh sách đặc điểm. Số tướng có mỗi đặc điểm: Lướt 94, Khống chế cứng 89, Tự hồi máu 64, Miễn khống 48, Đẩy
kéo 44, Lá chắn 41, Giảm sát thương 30, Sát thương chuẩn 29, Theo % máu 20, Soi tầm nhìn 20, Không thể bị chọn 16,
Hồi máu đồng đội 13, Theo máu đã mất 11, Giảm giáp 11, Che chắn đồng đội 10, Tăng lực đồng đội 10, Hồi sinh 9, Tàng hình
7, Câm lặng 7, Giải khống 6, Qua tường 2, Toàn bản đồ 2. Một đặc điểm chỉ là có hoặc không, nên 94 tướng có Lướt đều
ngang nhau: không có gì để xếp hạng.

ADR-029 đã bỏ điểm tự tính theo công thức vì trọng số tự đặt cho kết quả trái với người chơi (Florentino cơ động hơn
Nakroth). Thứ hạng trong một đặc điểm vẫn là một nhận định, nên cần người quyết.

## Các phương án

- **A — Máy tự xếp từ dữ liệu bộ kỹ năng.** Không phải nhập gì, nhưng thô và nhiều tướng bằng nhau, đúng điều ADR-029
  đã tránh.
- **B — Mức 1–5 do biên tập viên chấm, máy xếp trong cùng mức.** Ít việc hơn, nhưng thứ tự trong cùng mức vẫn do máy.
  Bản đầu của ADR này làm theo B.
- **C — Biên tập viên sắp thứ tự đầy đủ cho từng đặc điểm (chọn).** Chính xác nhất; khoảng 580 cặp tướng và đặc điểm,
  có đặc điểm 94 tướng, nên trang sắp phải nhanh và máy xếp sẵn phần chưa sắp.

Chủ dự án chọn C ngày 29/11/2026 và sẽ tự cung cấp thứ tự, có thể bổ sung nhãn sau.

## Quyết định

### Dữ liệu

- Bảng `hero.hero_trait_order` (V094): `trait_code`, `hero_id`, `position` từ 1, `updated_at`; khóa
  `(trait_code, hero_id)`, `UNIQUE (trait_code, position)` kiểm khi kết thúc transaction. Là giá trị **hiện tại**, không
  thuộc phiên bản kỹ năng: thứ tự so sánh các bộ kỹ năng của hôm nay giữa các tướng, và biên tập viên sắp cả đặc điểm
  trên một màn hình mà không phải mở bản nháp của từng tướng. Đổi có hiệu lực ngay, như mặc định chung của chỉ số
  (ADR-036).
- Mỗi lần lưu thay **cả thứ tự** của một đặc điểm. Tướng mất đặc điểm ở bản cập nhật thì dòng vẫn còn nhưng không được
  đọc (danh sách tướng của một đặc điểm lấy từ phiên bản đã xuất bản) và mất ở lần lưu kế tiếp của đặc điểm đó; có lại
  đặc điểm thì chờ được xếp lại giữa các tướng của lúc đó.

### Xếp hạng

- Trong một đặc điểm, chỉ **tướng đã xếp** có hạng: theo vị trí, đếm liền từ 1 trên các tướng đang có đặc điểm, không
  có hạng trùng.
- Tướng chưa xếp không có hạng và đứng sau, theo bộ kỹ năng: nhiều kỹ năng có đặc điểm hơn, có nội tại, khống chế lâu
  hơn (số giây lớn nhất trong dòng chi tiết tiếng Việt của `HARD_CC`, `DISPLACE`, `SILENCE`, ví dụ "Hào hoa (choáng
  0.75 giây)"), hồi chiêu cấp 1 ngắn hơn (nhỏ nhất trong các kỹ năng chủ động có đặc điểm, `cooldown.value` của ảnh
  chụp kỹ năng), rồi theo mã. Thứ tự này chỉ để biên tập viên bắt đầu, không bao giờ thành hạng cho người đọc.

### API

- `GET /hero-traits?region=VN` (ADR-029) thêm `rank` cho mỗi tướng (`null` khi chưa xếp); tướng đã xếp đứng trước.
- `GET /admin/hero-trait-orders?region=VN` (`catalog:read`): mỗi đặc điểm có `revision` của thứ tự đang lưu và các
  tướng người đọc đang thấy có nó, kèm `rank` và những gì máy đọc được (`skills`, `control`, `cooldown`). `skills` liệt kê từng kỹ năng mang
  đặc điểm với vị trí trong bộ (nội tại, chiêu 1–3) và tên tiếng Việt, để biên tập viên biết chiêu nào (sửa 29/11/2026).
- `PUT /admin/hero-trait-orders/{code}` (`hero:write`): `{heroes: [heroId...], revision}`, tối đa 200 tướng; tướng
  không có trong danh sách thành chưa xếp. `revision` khác thứ tự đang lưu thì 409 `HERO_TRAIT_ORDER_CONFLICT`. Ghi
  audit `HERO_TRAIT_ORDER_SET` với thứ tự trước và sau.

### Giao diện

- **Wiki, mục kỹ năng:** dưới tên kỹ năng là nhãn các đặc điểm kỹ năng đó mang: biểu tượng nhóm, tên ngắn, phần dòng
  chi tiết nói về kỹ năng này (như "choáng 0.75 giây"), và hạng `#72` khi có. Bấm nhãn mở bảng xếp hạng của đặc điểm.
- **Wiki, mục Đánh giá:** kiểu **Huy chương** (chủ dự án chọn 29/11/2026): ba đặc điểm tướng đứng cao nhất (hạng trên
  số tướng) thành thẻ huy chương, còn lại là ô nhỏ có hạng hoặc "–". Số liệu đấu hạng và nhận định giữ nguyên.
- **Bảng xếp hạng một đặc điểm:** mọi tướng có đặc điểm với hạng hoặc "–", tướng đang xem được tô và cuộn tới. Màn rộng
  là bảng nổi cạnh nút bấm, điện thoại là bảng trượt từ dưới lên.
- Tên đặc điểm có thêm tên ngắn cho nhãn (`shortVi`, `shortEn` trong `@aov/ui/lib/hero-traits`), tên đầy đủ dùng ở
  đầu bảng xếp hạng.
- **Admin, trang "Thứ tự đặc điểm":** chọn nhóm và đặc điểm; phần **Đã xếp** kéo bằng tay nắm (bàn phím: Space và mũi
  tên), gõ vị trí, nút lên/xuống, bỏ khỏi thứ tự; phần **Chờ xếp** theo bộ kỹ năng, nút "Xếp nốt N tướng theo gợi ý"
  đưa cả phần này xuống cuối. "Dán danh sách" nhận thứ tự viết sẵn, mỗi dòng một tên tướng. Lưu một lần cho cả đặc
  điểm. Trên điện thoại mỗi dòng có ô vị trí và nút ngay dưới tên, không cần kéo.

## Đánh đổi

- Thứ tự là nhận định của người sắp; trước khi sắp, người đọc chỉ thấy "–" thay cho hạng.
- Sắp đủ 23 đặc điểm tốn công (đặc điểm lớn nhất 94 tướng); xếp sẵn theo bộ kỹ năng và dán danh sách giảm phần này.
- Thứ tự không theo bản cập nhật: xem bản cũ của tướng vẫn thấy hạng của hôm nay. Sau mỗi bản cân bằng, biên tập viên
  xem lại các đặc điểm của tướng đổi; tướng mới có đặc điểm thì chờ ở phần Chờ xếp.
- Thêm một đặc điểm mới (nhãn mới) vẫn cần thêm mã vào danh sách mã của ADR-029 (23 mã từ V096) và ràng buộc của bảng.

## Kiểm chứng

- Kiểm thử đơn vị `TraitLadderTest`: chỉ tướng đã xếp có hạng, đếm liền từ 1; thứ tự bộ kỹ năng cho tướng chưa xếp;
  đọc số giây khống chế.
- Kiểm thử tích hợp `HeroEvaluationIntegrationTest`: bảng Admin có số giây khống chế và thứ tự gợi ý; lưu, đổi, rút
  ngắn thứ tự đổi hạng công khai; `revision` cũ trả 409; tướng lặp, thiếu `revision`, tướng lạ, mã lạ và thiếu quyền
  bị từ chối; lưu lại cùng thứ tự không ghi audit.
- Kiểm thử Wiki `hero-trait-standing.test.ts` và Admin `trait-order-model.test.ts` (di chuyển, bỏ, xếp nốt, đọc danh
  sách dán).
- Bản thử chạy trên dữ liệu thật của 128 tướng trên máy tính và điện thoại, ảnh trong thư mục chung của dự án
  `danh-gia-tuong/`.
