# ADR-112 — Giới hạn chỉ số lấy từ phép thử trong game

**Trạng thái:** Chấp nhận  
**Ngày:** 2027-01-02

## Bối cảnh

Ngày 02/01/2027 chủ dự án đưa một câu trả lời của Google AI về "giá trị giới hạn các thuộc tính" và muốn Wiki có phần này,
rõ hơn, sau khi vào game kiểm từng số, kèm các trường hợp khác và các lưu ý. Các nguồn công khai là bài từ 2017 đến 2024,
chép lẫn nhau. Wiki mới có bốn giới hạn lấy từ bài của Học viện Liên Quân (V086), chưa nói phần vượt đi đâu và các nguồn
cộng với nhau ra sao.

## Phép thử

Game Việt 1.64.1.14, Thao trường, tướng cấp 15, đọc ở bảng Thông số trong trận hoặc tính từ máu bị trừ.

| Chỉ số | Google AI | Đo được | Cách đo |
|---|---|---|---|
| Giảm hồi chiêu | 40% | 40% | 2 đến 6 Khiên huyền thoại đều ghi 40%; chiêu 40 giây còn 24. Phép bổ trợ (120) và trang bị kích hoạt (90) giữ nguyên |
| Tốc đánh | 200% | 200% | 6 Gươm sấm sét (231% trên giấy) và chiêu 2 của Triệu Vân (242%) đều ghi 200% |
| Số đòn đánh mỗi giây | không có | khoảng 2.5 | Quay phim Tel'Annas, Valhein, Violet: 127% còn chậm hơn, từ 147% tới 200% đều như nhau |
| Tốc chạy | 800 | 800 | 860 trên giấy ghi 800. (gốc + điểm) × (1 + tổng %) khớp 12 lần đọc, không có đoạn cộng ít dần |
| Làm chậm | thấp nhất 120 | tới 140 chưa bị chặn | Phần trăm làm chậm trừ vào cùng tổng phần trăm, điểm làm chậm trừ vào gốc. Annette tính ra 817, bị chậm 50% còn 602; nếu phần vượt 800 mất đi thì chỉ còn 585 |
| Tỷ lệ chí mạng | 100% | 100% có tác dụng | Bảng vẫn ghi 149%. Elsu đổi 150% thành 450 công, Quillen thành 200% sát thương chí mạng |
| Sát thương chí mạng | 200% | gốc 200% | 1 Thánh kiếm 2.37 lần, 2 Thánh kiếm 2.39 lần |
| Hút máu | 100% | 100% | 4 đến 6 Quỷ kiếm; 75% cộng 60% từ chiêu. Đòn 454 sau giáp hồi 454 |
| Hút máu phép | 48% | 100% | 4 đến 6 Quyền trượng Rhea. Chiêu diện rộng hồi 50% dù trúng một mục tiêu |
| Kháng hiệu ứng | 35% | 60% | Giày 35%, thêm chiêu cuối của Lữ Bố 20% là 55%, thêm của Max 30% là 60%. Giày và Song đao không cộng nhau. Với 35%, choáng ngắn đi 38 đến 41% theo phim, ba lần đọc |
| Xuyên giáp | 100% | 100% | Elsu 60% cộng Diệt thần cung 40%. Muramasa và Diệt thần cung chỉ lấy món cao hơn |
| Giáp, giáp phép thấp nhất | 0 | 0 | 250 điểm xuyên lên 149 giáp; trừ 200 lên 80 giáp phép |
| Miễn thương | không có | 90% | Omen 60% cộng Thương khung kiếm 40% còn nhận 10%; Max 20% cộng 40% còn nhận 40%. Giáp và Giày hộ vệ nhân riêng |

Xuyên giáp: trừ điểm trước, phần trăm tính trên phần còn lại, cho cả vật lý lẫn phép (bài của Học viện nói ngược lại cho
phép; đo 1628, tính theo điểm trước 1627, theo phần trăm trước 1725).

Mới đo một lần, nên coi là gần chắc: mức 60% của kháng hiệu ứng, mức 90% của miễn thương và lượng máu hồi ở 100% hút máu.

Chưa đo được: tốc chạy có bị chặn ở 120 như bản cũ hay không, kháng hiệu ứng với hất tung, đẩy lùi và kéo, tốc đánh vượt 200%
rồi bị giảm (Thao trường không có cách nào giảm tốc đánh).

## Quyết định

- Wiki có trang riêng "Giới hạn chỉ số" (`/stat-limits`, `/vi/gioi-han-chi-so`), nhóm Lối chơi. Nội dung nằm trong code
  (`src/lib/stat-limits/`), không vào cơ sở dữ liệu: mỗi dòng là một câu đã thử, đổi khi có người thử lại, không đổi theo
  patch.
- Trang ghi ngày thử và bản đang chơi lúc đó. Khi thị trường có bản mới hơn, dòng này tự nói là chưa thử lại. Câu nào chưa
  chắc mang dấu riêng: "mới thử một lần", "theo chữ trong game", "theo nguồn khác" hoặc "suy luận". Câu không có dấu là đã
  thử nhiều lần.
- Câu gọi trang bị và tướng bằng mã (`{item:…}`, `{hero:…}`), tên đọc từ danh mục theo ngôn ngữ người đọc. Danh sách nội
  tại trùng tên đọc từ cửa hàng hiện tại, không viết tay.
- V141 thêm giới hạn hút máu 100%, hút máu phép 100%, kháng hiệu ứng 60% vào `hero.stat_rule`, để trang Build dừng ở đúng
  mức. Giới hạn biên tập viên đã đặt thì giữ nguyên.
- Trang Build không chặn tỷ lệ chí mạng của Elsu và Quillen ở 100% (`statsPastLimit`), vì bộ chiêu của họ vẫn dùng phần vượt.

## Hệ quả

- Số đổi theo bản cập nhật thì phải thử lại bằng tay rồi sửa `TRIED_DAY`, `TRIED_VERSION` và câu liên quan. Đổi lại người
  đọc biết số nào đáng tin tới đâu.
- Giới hạn có ở hai nơi: trang này và `hero.stat_rule`. Kiểm thử của migration giữ các số ở cơ sở dữ liệu, kiểm thử
  `stat-limits.test.ts` giữ các số trên trang; sửa một nơi thì sửa nơi kia.
