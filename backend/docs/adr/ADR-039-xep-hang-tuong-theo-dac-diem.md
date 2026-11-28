# ADR-039 — Xếp hạng tướng theo từng đặc điểm: mức 1–5 do biên tập viên chấm, máy gợi ý và xếp cùng mức

**Trạng thái:** Đề xuất (chờ chủ dự án chọn cách xếp hạng ngày 2026-11-28)  
**Ngày:** 2026-11-28  
**Bổ sung:** ADR-029 (bước 2, đặc điểm có hay không)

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
- **B — Mức 1–5 do biên tập viên chấm, máy gợi ý; cùng mức thì máy xếp (đề xuất).** Người quyết phần khó (tướng này
  lướt mạnh hơn tướng kia), máy chỉ làm phần dễ (tướng nhiều chiêu lướt hơn, hồi chiêu ngắn hơn đứng trước trong cùng
  mức). Một nút nhận gợi ý cho cả đặc điểm, rồi sửa chỗ sai.
- **C — Kéo thả thứ tự đầy đủ cho từng đặc điểm.** Chính xác nhất, nhưng khoảng 580 cặp tướng và đặc điểm, có đặc điểm
  94 tướng; giữ cho đúng sau mỗi bản cập nhật rất tốn công.

## Quyết định (theo phương án B)

### Dữ liệu

- Bảng `hero.hero_trait_tier` (V093): `trait_code`, `hero_id`, `tier` 1–5, `updated_at`; khóa `(trait_code, hero_id)`.
  Là giá trị **hiện tại**, không thuộc phiên bản kỹ năng: mức so sánh các bộ kỹ năng của hôm nay giữa các tướng, và
  biên tập viên cần chấm cả đặc điểm trên một màn hình mà không phải mở bản nháp của từng tướng. Đổi mức có hiệu lực
  ngay, như mặc định chung của chỉ số (ADR-036).
- Tướng mất đặc điểm ở bản cập nhật thì dòng mức vẫn còn nhưng không được đọc, vì danh sách tướng của một đặc điểm lấy
  từ phiên bản đã xuất bản. Có lại đặc điểm thì mức cũ hiện lại.

### Xếp hạng

- Trong một đặc điểm, chỉ **tướng đã có mức** được xếp hạng: mức cao trước; cùng mức thì theo bộ kỹ năng:
  1. nhiều kỹ năng có đặc điểm hơn,
  2. có nội tại (luôn có hiệu lực),
  3. khống chế lâu hơn, đọc số giây lớn nhất trong dòng chi tiết tiếng Việt của đặc điểm khống chế (`HARD_CC`,
     `DISPLACE`, `SILENCE`), ví dụ "Hào hoa (choáng 0.75 giây)",
  4. hồi chiêu cấp 1 ngắn hơn, lấy nhỏ nhất trong các kỹ năng chủ động có đặc điểm (`cooldown.value` của ảnh chụp kỹ
     năng).
  Hai tướng cùng mức và giống nhau cả bốn điều thì cùng hạng. Tướng chưa có mức không có hạng, đứng sau theo thứ tự
  của bộ kỹ năng.
- **Mức gợi ý** chia thứ tự theo bộ kỹ năng của mọi tướng có đặc điểm thành năm phần bằng nhau (phần đầu là mức 5);
  tướng có bộ kỹ năng đọc giống nhau nhận cùng mức. Gợi ý chỉ hiện ở Admin, không bao giờ thành hạng cho người đọc.

### API

- `GET /hero-traits?region=VN` (ADR-029) thêm `rank` và `tier` cho mỗi tướng (cả hai `null` khi chưa có mức); tướng có
  hạng đứng trước.
- `GET /admin/hero-trait-tiers?region=VN` (`catalog:read`): mỗi đặc điểm, các tướng người đọc đang thấy có nó, kèm
  `tier`, `suggestedTier`, `rank` và những gì máy đọc được (`skills`, `passive`, `control`, `cooldown`).
- `PUT /admin/hero-trait-tiers/{code}` (`hero:write`): `{changes: [{heroId, tier, previousTier}]}`, 1–200 thay đổi,
  `tier` 1–5 hoặc `null` để bỏ. `previousTier` là mức biên tập viên đã đọc; khác mức đang lưu thì 409
  `HERO_TRAIT_TIER_CONFLICT`. Ghi audit `HERO_TRAIT_TIERS_SET`.

### Giao diện

- **Wiki, mục kỹ năng:** dưới tên kỹ năng là nhãn các đặc điểm kỹ năng đó mang: biểu tượng nhóm, tên ngắn, phần dòng
  chi tiết nói về kỹ năng này (như "choáng 0.75 giây"), và hạng `#72` khi có. Bấm nhãn mở bảng xếp hạng của đặc điểm.
- **Wiki, mục Đánh giá:** phần tổng hợp các đặc điểm của tướng, đặc điểm tướng đứng cao nhất (hạng trên số tướng)
  trước. Kiểu hiển thị do chủ dự án chọn giữa "Huy chương" (ba đặc điểm đứng cao nhất thành thẻ huy chương, còn lại là
  ô nhỏ) và "Thang vị trí" (mỗi đặc điểm một dòng có thanh và dấu vị trí). Số liệu đấu hạng và nhận định giữ nguyên.
- **Bảng xếp hạng một đặc điểm:** mọi tướng có đặc điểm, hạng và mức, tướng đang xem được tô và cuộn tới. Màn rộng là
  bảng nổi cạnh nút bấm, điện thoại là bảng trượt từ dưới lên.
- Tên đặc điểm có thêm tên ngắn cho nhãn (`shortVi`, `shortEn` trong `@aov/ui/lib/hero-traits`), tên đầy đủ dùng ở
  đầu bảng xếp hạng.
- **Admin, trang "Mức đặc điểm":** chọn nhóm và đặc điểm, danh sách tướng theo thứ tự người đọc thấy, mỗi dòng có
  những gì máy đọc được, mức gợi ý và năm nút mức. Nút "Nhận gợi ý cho N tướng" điền mức gợi ý cho tướng chưa có mức;
  lưu một lần cho cả đặc điểm.

## Đánh đổi

- Mức là nhận định của người chấm; trước khi chấm, người đọc chỉ thấy "–" thay cho hạng.
- Mức không theo bản cập nhật: xem bản cũ của tướng vẫn thấy mức và hạng của hôm nay. Sau mỗi bản cân bằng, biên tập
  viên xem lại các đặc điểm của tướng đổi.
- Thứ tự cùng mức dùng bốn điều đọc được từ dữ liệu, không đo độ mạnh thật (tầm lướt, sát thương), nên hai tướng cùng
  mức có thể đứng sai thứ tự; biên tập viên tách mức nếu cần.
- Dòng chi tiết chưa ghi số giây thì không có thời gian khống chế; kỹ năng chưa có ảnh chụp thì không có hồi chiêu.

## Kiểm chứng

- Kiểm thử đơn vị `TraitLadderTest`: chỉ tướng có mức được xếp, mức trước bộ kỹ năng, cùng hạng khi giống hệt, thứ tự
  của bộ kỹ năng, mức gợi ý chia năm phần, đọc số giây khống chế.
- Kiểm thử tích hợp `HeroEvaluationIntegrationTest`: bảng Admin có mức gợi ý và số giây khống chế; đặt, đổi, bỏ mức
  đổi hạng công khai; mức đã đổi trước đó trả 409; mức ngoài 1–5, tướng lặp, tướng lạ, mã lạ và thiếu quyền bị từ chối;
  audit.
- Kiểm thử Wiki `hero-trait-standing.test.ts` và Admin `trait-tiers-model.test.ts`.
- Bản thử chạy trên dữ liệu thật của 128 tướng (thứ hạng giả) trên máy tính và điện thoại, ảnh trong thư mục chung của
  dự án `danh-gia-tuong/`.
