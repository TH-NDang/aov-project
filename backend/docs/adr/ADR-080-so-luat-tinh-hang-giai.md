# ADR-080 — Sổ các luật tính hạng giải đã dùng

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-24

## Bối cảnh

Hạng giải đã qua ba cách trong một ngày: chép của Liquipedia, xếp theo đường tới giải quốc tế (ADR-076), chấm điểm (ADR-078).
Cách đang dùng còn tự đổi mốc khi tiền thưởng, luật hay số lượt cấm của giải quốc tế đổi. Người biên tập chỉ thấy điểm của một
giải, không biết điểm tính ra sao, mốc nào, từ bao giờ. Chủ dự án yêu cầu ngày 24/12/2026: ghi các luật tính vào một mục trong
Admin để hiểu cả những luật đã từng dùng.

## Quyết định

1. **Máy chủ giữ sổ luật** ở `tournament.tier_rule` (V060), mỗi dòng là một cách tính với `method`, lúc bắt đầu áp dụng, số giải
   đổi hạng khi nó tới. `method`: `SOURCE` (theo Liquipedia), `ROUTE` (ADR-076), `POINTS` (ADR-078).
2. **Dòng `POINTS` mang đủ con số đã dùng** (`rules`): điểm tối đa từng mục, điểm từng vai trò, ngưỡng từng hạng, cách đo các
   phần, mốc so sánh và các giải quốc tế mà mốc lấy từ đó. Số lấy từ chính `TierScoring` lúc chấm, không gõ lại ở nơi khác.
3. **Thêm dòng khi thước đo đổi.** Sau mỗi lần chấm, máy chủ so với dòng cuối: khác bất kỳ con số nào thì thêm dòng mới, kể cả
   khi mốc tự đổi vì có giải quốc tế mới hay khi người lập trình sửa điểm. Chỉ danh sách giải quốc tế đổi mà số giữ nguyên thì
   sửa dòng cuối.
4. **Admin đọc sổ ở trang "Cách tính hạng giải"** (`/tournaments/tiers`), mở từ menu ba chấm của Giải đấu và từ bảng hạng của một
   giải. Trang nêu luật đang dùng, mốc so sánh, trường hợp riêng, rồi các luật đã dùng với ngày bắt đầu, ngày kết thúc, lý do thôi
   dùng. Hai dòng `POINTS` liền nhau thì chỉ nêu con số đã đổi.
5. **Lời của `SOURCE` và `ROUTE` nằm trong Admin** (`model/tier-rules.ts`) vì hai cách đó đã xong, không có con số nào còn đổi.

## Phương án đã cân nhắc

- **Chỉ dẫn người biên tập tới ADR.** Không cần làm gì, nhưng ADR không biết mốc hôm nay và không ghi lúc mốc tự đổi.
- **Ghi lịch sử điểm của từng giải.** Trả lời được "giải này từng mấy điểm", nhưng nặng và vẫn thiếu luật đứng sau. Giải vẫn nhớ
  hạng ngay trước đó và lúc đổi (`tier_assessment`).

## Đánh đổi

- Đổi tên hoặc bỏ một mục, một vai trò thì các dòng `rules` cũ không đọc lại được; lúc đó phải có migration sửa sổ.
- Ngày 1/1 mọi giải mất 1 điểm năm mà sổ không có dòng mới, vì luật không đổi.

## Kiểm chứng

- `TierRuleBookTest`, `TierScoringTest`, `TournamentTiersIntegrationTest`; Admin `tier-rules.test.ts`,
  `competition-tier-sheet.test.tsx`.
