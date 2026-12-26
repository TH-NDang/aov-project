# ADR-079 — Tầm nhìn và thế đứng trên bản đồ 5v5

**Trạng thái:** Đề xuất (chờ chủ dự án chọn chỗ lưu thế đứng)  
**Ngày:** 2026-12-24

## Bối cảnh

Chủ dự án muốn (24/12/2026) bản đồ cho thấy phần sáng, phần tối: trụ và lính nhìn được tới đâu, đặt tượng tướng lên thì
vùng đó sáng ra sao, để ghi lại cách các đội giữ tầm nhìn trong giải.

Game không công bố bán kính tầm nhìn. Bán kính ở đây đo ngày 25/12/2026 trong thao trường bản Việt Nam: chụp cùng một góc máy
hai lần, một lần có tướng, trụ hay lính chiếu sáng và một lần không, rồi lấy điểm giữa của mép sáng. Đơn vị là phần trăm cạnh bản
đồ. Thao trường của bản Indonesia không vẽ vùng tối nên không đo được ở đó.

| Thứ nhìn được | Bán kính | Ghi chú |
|---|---|---|
| Tướng | 12 | 13 chỗ đứng cho 11,7 đến 12,4; Tel'Annas, Taara, Krixi, Nakroth và Helen đứng cùng một chỗ cho 11,6 đến 11,7; lên cấp 15 không đổi |
| Lính | 11,8 | lính đánh xa ở hai chỗ cho 11,5 và 12 |
| Trụ | 9 | ba trụ ngoài và trụ giữa đường Caesar cho 8,8 đến 9; trụ trong nằm trong vòng của nhà chính nên không tách ra được |
| Nhà chính | 33,7 | một vòng tròn lớn phủ cả nhà, năm góc máy cho 33,6 đến 33,8 |

Mép giữa sáng và tối rộng khoảng 1,5 đơn vị. Số đo ngày 24/12 (12,2; 12; 9,1; 32, mép 2,8) lấy từ ít ảnh hơn và đã được thay.

## Quyết định

- **Luật nhìn là mã thuần ở `packages/ui/src/lib/map-sight.ts`**, không dính tới cách vẽ. Đầu vào là công trình còn
  đứng, lính của mô phỏng và các tướng đã cắm; đầu ra là một lưới sáng tối 288×288 chung cho hai phe, và mỗi tướng đang bị lộ, đang
  nấp hay không. Hai kiểu xem 3D và bản vẽ phẳng dùng chung lưới đó.
- **Vách đá không chắn tầm nhìn**, đúng với ảnh đo: vòng sáng chạy tiếp sau vách (thử hai vách ngày 25/12/2026).
- **Bụi cỏ giấu người.** Bụi không có ai của một phe đứng trong thì với phe đó chỉ còn sáng một phần, và tướng địch trong đó không bị
  thấy dù nằm trong bán kính. Đã thử trong thao trường: hình nộm trong bụi biến mất khi tướng đứng ngoài cách 2 đơn vị, hiện lại khi
  tướng vào cùng bụi. Game vẫn để mặt đất chỗ bụi sáng; bản đồ làm tối bớt để người đọc biết chỗ đó có thể có người nấp.
- **Vùng sáng của phe xanh, phe đỏ hoặc cả hai** (25/12/2026, chủ dự án yêu cầu). Nút đám mây trên bản đồ làm tối chỗ không nhìn tới. Rê vào
  nút là hiện ba lựa chọn; bấm nút là bật với lựa chọn lần trước, ban đầu là cả hai phe. Màn hình cảm ứng không rê được nên lần bấm đầu
  vừa bật vừa mở ba lựa chọn. Chỉ có sáng và tối, không nhuộm màu phe lên mặt đất; một chấm nhỏ trên đám mây cho biết đang nhìn bằng mắt
  phe nào. Lính đi qua chỗ tối thì chỗ đó sáng lên theo từng bước.
- **Nhìn bằng mắt một phe thì tướng và lính địch trong chỗ tối biến mất**, như trong trận. Ghim vừa cắm vào chỗ tối còn hiện một nhịp rồi mới
  mờ hẳn, để người đọc không tưởng cú bấm bị hụt; dải năm chỗ vẫn giữ tướng đó. Sáng cùng ngày đã thử chỉ có một vùng sáng chung cho hai
  phe, nhưng như vậy không trả lời được câu hỏi chính khi bàn chiến thuật: bên kia có thấy mình không.
- **Ai thấy ai thì ghi ngay trên tướng** (25/12/2026, chủ dự án yêu cầu). Tướng đứng trong tầm nhìn của tướng, lính, trụ hay nhà chính bên
  kia có vòng nhấp nháy và chữ “Bị lộ” màu của phe địch. Tướng trong bụi cỏ mà bên kia không có ai cùng bụi thì mờ đi một nửa. Dấu này tính
  lại khi kéo ghim, khi lính đi ngang và khi trụ vỡ, không cần bật sương mù.
- **Bấm lên bản đồ là cắm một tướng, chưa cần chọn là ai.** Nút tướng trên bản đồ đẩy lên một dải năm chỗ cho mỗi phe; chỉ khi dải mở thì bấm
  bản đồ mới là cắm, còn lại vẫn là mở thẻ. Chọn tướng sau bằng cách bấm vào ghim. Hai tướng trùng nhau trong một phe thì đổi chỗ cho nhau.
  Mỗi tướng chỉ có từ một cú bấm vào đúng chỗ của nó: chỗ trống trong dải chỉ chọn phe rồi chờ bấm bản đồ, và bấm đúp vẫn là một tướng.
  Trước đó nút "+" tự cắm ở chỗ đứng của một vai và bấm đúp trên mô hình 3D cho hai mắt; chủ dự án báo cắm một mắt mà thấy hai
  (24/12/2026). Chỉ phím Enter còn cắm như vậy, vì người dùng bàn phím không trỏ được vào bản đồ.
- **Ghim không đứng trong vách đá.** Bấm hay kéo vào vách thì ghim sang chỗ trống gần nhất, vì trong game không ai đứng ở đó được.
- **Mỗi phe cắm tối đa năm tướng, kèm một ghi chú 280 chữ. Tất cả nằm trong địa chỉ trang** (`?sight=`, `?blue=`, `?red=`, `?note=`).
  Chép liên kết là gửi được cả thế đứng; không cần tài khoản, không thêm bảng dữ liệu, không ai phải duyệt nội dung.
  `sight` ghi `blue`, `red` hoặc `both` theo vùng sáng đang xem; giá trị khác đọc như `both`.
- **Chỗ chưa chọn tướng gọi là B1 tới B5 và R1 tới R5** (25/12/2026, chủ dự án yêu cầu), theo Blue và Red, giống nhau ở mọi ngôn ngữ. Trước đó
  mọi ghim trống mang cùng một hình mũ nên không nói với nhau được đang nhắc ghim nào.
- **Đường, khu vực và vùng trụ bắn tự ẩn khi có sương mù** rồi hiện lại sau đó, để chỗ sáng chỗ tối dễ đọc.

## Hệ quả

- Con số là đo từ ảnh, sai khoảng 0,3 đơn vị. Game đổi tầm nhìn thì phải đo lại và sửa `REACH`.
- Thao trường luôn vẽ tướng địch dù ở xa, nên chưa kiểm được trong trận thật địch có biến mất đúng ở mép sáng không.
- Mắt tinh linh chưa được tính vì chưa đo được bán kính.
- Thế đứng chỉ sống trong liên kết. Muốn gắn vào một ván đấu của giải thì ván đó lưu chính chuỗi địa chỉ này, nên phần đã làm không
  phải bỏ.

## Phương án đã cân nhắc

- **Lưu thế đứng vào ván đấu ngay từ đầu:** cần bảng mới, quyền sửa và trang nhập trong Admin, trong khi chưa biết cách ghi nào hợp với
  người dùng.
- **Phải chọn tướng rồi mới đặt được:** bản đầu làm vậy, chủ dự án thấy chậm khi chỉ muốn thử một chỗ đứng.
- **Chỉ xem tầm nhìn, không cắm tướng:** không ghi lại được chiến lược giữ tầm nhìn, trái với mục tiêu ban đầu.
- **Cho vách đá chắn tầm nhìn:** không đúng với ảnh đo trong game.
