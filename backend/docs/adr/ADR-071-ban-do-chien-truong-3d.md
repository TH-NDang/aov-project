# ADR-071 — Bản đồ chiến trường 3D trên Wiki

**Trạng thái:** Chấp nhận  
**Ngày:** 2026-12-23

## Bối cảnh

Trang bản đồ của Wiki vẽ địa hình phẳng từ các đa giác dò tay, không giống bản đồ thật. Chủ dự án muốn (23/12/2026) bản
đồ là điểm nổi bật của trang: 3D, giống bản đồ trong game tới từng chi tiết, có cả hai cách vẽ (ảnh trong game phủ lên
địa hình và mô hình vẽ rõ nét), và các đối tượng trên bản đồ cũng là 3D. Bấm một nơi trên bản đồ thì thông tin nổi lên
cạnh nó, trang không bị đẩy.

Tệp của game không được vào mã nguồn ([ADR-030](ADR-030-tep-nguon-va-dung-luong-r2.md)). Kho ảnh (`img.athahub.com`)
không gửi header CORS, nên WebGL không đọc được ảnh lấy thẳng từ đó.

## Quyết định

- **Tự viết phần vẽ bằng WebGL2, không thêm thư viện 3D.** Trang chỉ cần một máy quay, một ánh sáng có bóng đổ và một mẻ
  tam giác; mã nằm trong `apps/aov-wiki/src/features/modes/map/relief/` và chỉ tải khi mở trang bản đồ.
- **Các đối tượng 3D dựng hoàn toàn bằng mã** (`relief/model/`), từ chính dữ liệu bản đồ đã xuất bản. Không có mô hình nào
  của game. Đối tượng có hình riêng theo mã; mã lạ thì theo ký hiệu (`glyph`); không có cả hai thì giữ biểu tượng trên bản
  đồ. Việc dựng chạy trong Web Worker, khoảng một giây, cùng lúc với việc tải ảnh nền đất (26/12/2026; trước đó nó đợi ảnh xong mới
  bắt đầu, dù chỉ cần lưới độ cao đã có sẵn trong dữ liệu).
- **Nền đất của mô hình là ảnh trong game đã xóa đồ vật** (`bareAssetId` của từng ảnh phủ). Bản đầu dựng cả nền đất bằng mã
  nhưng sai và thiếu chi tiết ở vách đá, hang và lòng sông (chủ dự án nhận xét 23/12/2026). Bản đồ chưa có ảnh nền trống thì
  nền đất vẫn dựng bằng mã như cũ.
- **Quái to đổi theo giờ trận.** Hang hiện con quái của thời điểm đang xem: dạng phút 8 thay dạng đầu trận, từ phút 15 là
  các boss ngẫu nhiên thay nhau hiện. Mô hình có hình cho từng dạng; kiểu ảnh trong game dùng ảnh tách nền của từng con
  (`relief.figures`), luôn quay mặt về người xem và đứng đúng chỗ chân trên bản đồ. Trụ, nhà chính và quái nhỏ cũng là ảnh
  tách nền, riêng cho từng phe (`side`), đặt trên nền đã xóa đồ vật; để chúng nằm sẵn trong ảnh phủ thì xoay bản đồ là bị kéo
  méo. Vách đá đứng trước vẫn che chúng. Quái có `patrol` thì từ giờ đó đứng trên
  đường đi tuần của nó thay vì trong hang. Quái có `leaves` thì hang trống từ giờ đó. Biểu tượng của quái to nằm trên đầu
  hình ở mọi góc nhìn, tên cũng tránh thân, để hình không bị che.
- **Ảnh phủ là nội dung, không phải mã.** Bản đồ có thêm `relief`: tối đa hai ảnh chụp trong game (mỗi ảnh kèm ma trận
  máy ảnh 12 số) và một lưới độ cao một byte mỗi điểm, nén base64. Admin chọn tệp địa hình rồi tải ảnh; script đo góc máy
  và độ cao chạy ngoài ứng dụng. Ảnh thứ hai chụp từ phía đối diện, tô những mặt ảnh đầu không thấy.
- **Ảnh phủ đi qua API của Wiki:** `GET /game-modes/{code}/map/relief-pictures/{assetId}` trả đúng tệp ảnh cùng nguồn gốc với
  trang. Chỉ ảnh nằm trong bản đồ đã xuất bản mới đọc được, nên đây không phải cổng đọc mọi tệp của Media. Module `media`
  mở hợp đồng `MediaFiles` cho việc này.
- **Lính là mô phỏng tính từ giờ trận và các trụ đã vỡ** (luật ở `packages/ui/src/lib/map-waves.ts`, từng con lính ở
  `map-march.ts`), không phải đoạn phim hay dữ liệu ghi sẵn. Mỗi con lính tự đi, dừng khi gặp địch trong tầm, chịu đòn rồi
  gục, nên chỗ giao nhau là kết quả chứ không đặt sẵn. Nhịp giao lấy theo bản đồ nhỏ của hai ván AIC 2026
  (24/12/2026, chủ dự án yêu cầu xem các giải), tốc độ theo thao trường và khớp hai ván đó. Cùng một giờ và cùng các trụ thì luôn ra cùng vị trí, nên kéo mốc giờ tới lui được. Người đọc phá hoặc dựng
  lại trụ ngay trong thẻ của nó; bản đồ chỉ ra chỗ hai bên gặp nhau và số lính siêu cấp mỗi đợt. Tướng không được tính, trừ việc hạ lính cho bên đẩy.
  Sáu loại lính và trụ vỡ cũng dựng bằng mã, vẽ một lượt cho cả đám và chỉ có bóng tròn dưới chân, để điện thoại vẽ kịp.
  Đúng tỉ lệ thì ở toàn cảnh mỗi con lính chỉ vài điểm ảnh, nên lúc đó lính được vẽ to hơn thật, tối đa 1,8 lần, và về đúng cỡ khi phóng to.
- **Chỗ lính gặp nhau đổi theo bên bị hạ lính** (24/12/2026, chủ dự án yêu cầu). Mỗi đường chọn riêng lính phe nào bị hạ. Trước đó chỉ chọn
  được một bên cho cả ba đường, nên trụ của bên kia không bao giờ có lính để bắn, và chủ dự án tưởng trụ xanh bị lỗi. Thẻ của vai không
  có lựa chọn này, vì chỉ vai có đường lính mới có nên năm vai mở ra không giống nhau. Lính của bên kia đi tiếp và gặp đợt sau của địch,
  xa nhất là tới trụ địch còn đứng hoặc tới nhà, nên mất thêm trụ là chỗ gặp nhau lùi thêm. Đoạn đường hai phe có thể gặp nhau được tô sáng.
- **Phá trụ và hạ lính nằm ngay trên thứ được bấm** (25/12/2026, chủ dự án yêu cầu). Bấm trụ thì thẻ có thanh máu và nút phá trụ; bấm
  lính thì cạnh tên nó có một thanh gươm "Hạ". Bấm lính đỏ là hạ lính đỏ, bấm lính xanh là hạ lính xanh, vì chỗ bấm đã nói rõ phe nào.
  Bản đầu có hai nút "Xanh dọn" và "Đỏ dọn"; người đọc phải nghĩ ngược (muốn lính đỏ chết thì bấm nút xanh), và chủ dự án không muốn dùng
  từ "dọn" ở đây. Một cú bấm hạ đúng nhóm lính đang đi sát nhau quanh con được bấm, tại giờ trận lúc đó, nên kéo giờ về trước là chúng
  sống lại. Từng có ô "Hạ luôn các đợt sau" để đẩy đường liên tục; chủ dự án bỏ ngày 26/12/2026 vì thừa, muốn đẩy tiếp thì bấm đợt
  sau. Trước đó cả hai nằm trong một mục riêng dưới bản đồ, vẽ lại ba
  đường với đủ các trụ, và chủ dự án thấy khó hiểu vì phải tìm trên hình nhỏ thứ đang đứng sẵn trên bản đồ. Cách đặt cả ba đường một lượt
  đã bỏ, muốn có thì bấm từng đường.
- **Dấu chỗ giao lấy từ lính đang đi** (24/12/2026, chủ dự án thấy chỗ giao bị lệch). Trước đó dấu và nhãn tính bằng một công thức
  riêng, đặt ở trụ mà bên đẩy tới được, trong khi lính trên bản đồ giao ở giữa đường rồi bên thắng mới đi vào trụ. Nay
  `map-fights.ts` cho lính của từng đường đi thử 66 giây kể từ đợt gần nhất rồi đọc lại chỗ hai phe đánh nhau, nên dấu không thể lệch
  với hình. Đường có bên đẩy có thể có hai chỗ giao; đường không ai đẩy chỉ có một dấu, ở giữa khoảng mà chỗ giao trôi qua. Nhãn nói bên đẩy giao trong trụ (chỗ giao nằm trong vòng trụ bắn), giao trước trụ, chỉ vào tầm trụ sau khi thắng ở giữa
  đường, hay đã tới nhà. Mỗi nhà chỉ có một nhãn dù cả ba đường cùng tới.
- **Lính đánh nhau theo số đo trong game** (25/12/2026, chủ dự án yêu cầu làm chỗ giao và lính tự hạ nhau chuẩn hơn). Bản đầu cho hai
  đợt cân nhau gục cùng lúc, nên lính dồn thành hàng dài và chỗ giao luôn đứng yên ở đúng giữa đường. Nay mỗi con có máu, sức đánh
  và tầm đánh riêng (`map-strength.ts`), chọn địch gần nhất và đánh tới khi nó gục. Số lấy từ bảng thông tin mục tiêu và thanh máu
  trong thao trường, từ 0:30 tới 15:20: lính đánh 1,6 giây một đòn, trụ bắn 1 giây một phát, máu và công tăng mỗi 30 giây, đòn lính
  lên lính mạnh khoảng 2,25 lần so với công thức giáp. Hai con cùng loại vẫn có nhịp đánh lệch nhau cố định theo tên, nên một bên
  thắng sớm hơn và chỗ giao trôi dần. Độ trôi khớp hai trận thao trường không ai đụng lính: khoảng 2 % đường tới phút 4, rồi 4 % và
  5 tới 8 % tới phút 9. Lính siêu cấp gặp một đợt thường trước cửa nhà đánh khoảng 16 giây, trận quay là 16 tới 17 giây. Hai số còn đoán:
  lính siêu cấp cường hóa chưa mở được bảng thông tin, và phát trụ lên pháo đo chưa chắc.
- **Mỗi đường một tốc độ lính** (24/12/2026). Chủ dự án nhớ rằng có bên lính đi nhanh hơn, nên khi chỉ còn trụ trong thì bên đó giao
  trong trụ, bên chậm giao ngoài trụ. Đo từng đợt lính trên bản đồ nhỏ của năm trận thao trường: hai phe đi như nhau (trung bình
  lệch dưới 0,2 giây), nhưng lính đường giữa tới giữa đường sớm hơn đường biên 0,6 tới 0,7 giây và từ phút 12 sớm hơn 2 giây. Trước đó
  cả ba đường dùng chung số trung bình của hai ván AIC 2026. Ngày 25/12/2026 đo lại trên ba trận khác, thêm mười hai đợt từ phút 15,
  tốc độ vẫn khớp. Ba trận đó có một tướng đẩy đường tới lúc chỉ còn trụ trong. Lính xanh sống sót đi tới trụ trước thì đợt đỏ sau
  gặp chúng ngay trong vòng trụ, ở đường biên thấy từ phút 9. Tướng dọn chậm (mỗi đợt 10 tới 25 giây) thì hai bên giằng co trước vòng,
  cách trụ 14 tới 34 đơn vị ở đường biên và 17 tới 23 ở đường giữa. Mô phỏng giữ trường hợp dọn nhanh (khoảng 6 giây một đợt): chỉ
  còn trụ trong thì hai bên giao ngay bên trong mép vòng của nó.
- **Trụ và lính giữ trụ** (25/12/2026, chủ dự án chỉ ra ba điều vô lý). Trụ chỉ bắn lính có khoảng cách thật tới nó không quá bán kính
  vòng; trước đó mọi con đã qua mép vòng đều là mục tiêu, nên trụ vừa dựng lại bắn cả lính ở sâu phía sau. Tướng của bên đẩy đứng
  ngoài vòng trụ địch, vì vào đó là ăn đạn trụ, nên chỉ với tới 2 đơn vị ở mép vòng; trước đó họ dọn cả lính đứng sát trụ, nên lính giữ
  trụ luôn thua dù có trụ bắn cùng. Nay
  hai đợt cân nhau gặp dưới trụ thì bên có trụ thắng, kể cả khi bên kia đang đẩy. Mất trụ ngoài, bên đẩy giao đợt đầu quanh 75 %
  đường rồi quanh 60 tới 65 %, gần với 73 tới 75 % và 57 % đo trên hai ván AIC 2026. Phá trụ thì lính đi tiếp từ chỗ đang đứng; dựng lại trụ
  hoặc bấm “Làm lại” thì cả ba đường tính lại từ đầu trận tới giờ đang xem, vì trụ coi như chưa từng vỡ, và lính lướt về chỗ mới trong
  1,4 giây. Con nào đã trúng đòn có thanh máu trên đầu như trong game, để thấy ai đang chịu đòn.
- **Trụ và nhà chính có máu** (25/12/2026, chủ dự án yêu cầu; đo lại đủ bốn loại ngày 26/12/2026). Số đọc ở bảng mục tiêu trong thao trường:
  trụ ngoài 6500 máu, trụ giữa 7750, trụ trong 9000, nhà chính 9000, giáp đều 250. Máu không tăng theo giờ. Công lúc đầu là 510 ở trụ ngoài
  và trụ giữa, 700 ở trụ trong, 600 ở nhà chính, từ 1:00 tăng 2,5 % mức đầu mỗi 30 giây tới 5:30 thì dừng ở mức cao hơn 25 %. Một
  phát lính xa lúc 3:42 lấy 43 tới 45, một phát nỏ lúc 8:20 lấy 324 tới 328; siêu lính lúc 17:23 lấy 1136, cứ 1,05 giây một phát. Mô phỏng dùng
  đúng các số đó. Trước 4:00 chỉ trụ ngoài được giảm sát thương. Nhà chính không bị lính nào đánh trong 8 giây thì hồi 36 máu mỗi giây, trụ thì
  không hồi. Một đòn của tướng lên trụ hoặc nhà chính gây tối đa 1000 sát thương (số 1000 hiện đúng bảy lần, của hai tướng) và không
  chí mạng; thẻ của trụ ghi mức này. Lính không bị chặn, và tướng tự đánh trụ thì chưa mô phỏng. Pháo chỉ chịu nửa phát trụ: bách khoa ghi 50 %, trên hình thấy 3 tới 6 % mỗi phát. Trụ hết máu thì tự vỡ và lính đi
  tiếp; một đường bị đẩy thường mất một trụ sau nửa phút tới một phút rưỡi, trận quay là 30 tới 48 giây; thỉnh thoảng trụ giữ được
  vài phút, nhất là sau phút 15, vì tướng tự đánh trụ thì chưa mô phỏng. Trụ do lính phá chỉ vỡ từ giờ đó trở đi, kéo
  mốc giờ về trước thì nó còn đứng. Nhảy tới một giờ bất kỳ thì trụ mới mất phần máu của đợt lính gần nhất, vì không ai biết trận
  trước đó ra sao; nhà chính thì còn đầy máu, nếu không nó vỡ ngay khi người đọc vừa phá trụ trong. Nhà chính hết máu thì lính dừng lại và bản đồ ghi bên thắng; đồng hồ vẫn chạy, vì người đọc có thể đang chạy nó theo
  trận của mình. Mỗi phát của trụ là một viên đạn riêng, và phần máu vừa mất nhạt màu trong chốc lát: trước đó tia sáng liên tục và
  thanh máu nhỏ khiến chủ dự án tưởng trụ bắn không mất máu.
- **Vùng trụ bắn được vẽ thành vòng tròn** (24/12/2026, chủ dự án thấy không rõ lính đã vào tầm trụ chưa). Vẽ mọi trụ còn đứng
  và hai nhà chính, vì tướng có thể băng trụ phía sau mà không qua trụ ngoài (chủ dự án yêu cầu; lúc đầu chỉ vẽ trụ đứng đầu mỗi
  đường). Lính thì vẫn chỉ bị trụ đứng đầu bắn, mất hết trụ thì tới nhà chính. Bán kính trụ là 7,9 đơn vị và nhà chính 9,5,
  đo từ vòng game vẽ trên đất khi tướng đứng trong tầm (25/12/2026, 27 ảnh thao trường, khớp qua máy quay đã dựng của bản đồ). Trụ
  ngoài, trụ giữa và trụ trong bằng nhau (7,8 tới 7,9). Tỉ lệ nhà chính trên trụ trùng với Vương Giả Vinh Diệu. Con lính gần nhất trong vòng bị bắn, có tia nối từ
  trụ như trong game. Hai đợt lính cân nhau gặp ở giữa đường, ngoài tầm của mọi trụ.
- **Đường và khu vực là hình vẽ trên mặt đất** (24/12/2026, chủ dự án yêu cầu), có tên và bấm vào được. Bề rộng của đường không nhập
  tay mà đo từ tuyến đi ra hai bên tới vách đá hay rừng gần nhất (`packages/ui/src/lib/map-grounds.ts`), nên sửa địa hình là đường
  đổi theo. Hình được tô vào ảnh ánh sáng của mặt đất nên uốn theo đồi và nằm dưới chân quái, trụ, không tô lên vách đá.
- **Các khu vực chia nhau một đường viền cong** (24/12/2026, chủ dự án thấy viền cũ méo và khựng, chọn kiểu nét mảnh trong ba
  kiểu). Hình dò tay có ít điểm, đè lên nhau và hở khe, nên `packages/ui/src/lib/map-territory.ts` chia mặt đất trên lưới
  200×200: mỗi ô thuộc đúng một hình, hai hình cạnh nhau dùng chung một viền, viền được làm tròn. Dữ liệu khu vực không đổi dạng.
- **Năm vai là biểu tượng nổi trên chỗ đứng của mình** (24/12/2026, chủ dự án yêu cầu, theo màn chia vai trong game). Bấm vào thì
  thẻ mở ra và một dải sáng vàng chạy từ nhà chính tới chỗ đó. Dải sáng vẽ trong cùng khung WebGL nên trụ và vách đá che được nó.
- **Đi rừng và Trợ thủ có nhiều chỗ để người chơi chọn** (24/12/2026, chủ dự án yêu cầu cho thấy đó là lựa chọn, không cố định).
  Mỗi chỗ một biểu tượng viền nét đứt, đứng thấp ngay trên bụi cỏ của chỗ đó. Khi mở, chỗ đang chọn có dải sáng, các chỗ còn lại giữ nét đứt vàng cùng đường nét đứt, và
  thẻ có hàng “Chọn 1 chỗ”. Đường tới từng chỗ do mã tìm quanh vách đá và trụ (`packages/ui/src/lib/map-roles.ts`), nên Admin chỉ
  đặt biểu tượng, dời biểu tượng là đường đổi theo. Bản đồ dịch sang một bên khi cần để thẻ không che chỗ nào.
- **Cả hai phe đều có đủ năm vai** (26/12/2026, chủ dự án yêu cầu). Biểu tượng mang màu của phe, bấm vào thì đường sáng chạy từ nhà
  của phe đó. Dữ liệu vẫn chỉ ghi chỗ của phe xanh: bản đồ xoay nửa vòng thì trùng với chính nó, nên chỗ của phe đỏ là điểm đối
  xứng qua tâm, và Admin không phải nhập hai lần. Hai bụi trên sông của Trợ thủ trùng nhau khi xoay, nên hai biểu tượng đứng cạnh nhau.
- **Boss ngẫu nhiên được rút như một trận thật** (24/12/2026, chủ dự án yêu cầu). Mở mốc 15:00 thì chỉ một con ra ở một hang, bấm xúc
  xắc để rút lại; mốc 20:00 là chính con đó đi tuần. Lúc chưa chọn giờ thì bản đồ vẫn hiện cả hai hang, để người đọc biết mọi khả năng.
- **Quái và lính hiện theo giờ khi bật “Hiện theo giờ trận”.** Lúc chưa chọn giờ nào thì bản đồ hiện đủ mọi thứ; khi đồng hồ chạy hoặc
  mở một mốc thì công tắc tự bật, trừ khi người đọc đã tự chọn. Bật công tắc khi trận chưa chạy
  thì đồng hồ tới 1:10, lúc lính ba đường đang đánh nhau, vì ở 0:00 bản đồ trống như bị lỗi. Trụ và quái rừng vì vậy là các hình rời, ẩn được từng con.
  “Hiện đủ” gồm cả boss đi tuần trên sông cạnh quái trong hai hang (24/12/2026, chủ dự án yêu cầu); đường đi của nó vẽ mờ khi
  chưa tới giờ.
- **Chọn thứ hiện trên bản đồ bằng bộ lọc bật tắt, không phải hàng tab** (24/12/2026, chủ dự án yêu cầu, theo cách làm của bản đồ
  HoYoLAB). Mỗi mục bật tắt độc lập: đang hiện thì vòng tròn nhỏ viền mảnh có tick và biểu tượng sáng, tắt thì vòng trống và biểu tượng
  mờ đi. Vòng không bao giờ tô đặc, để mắt nhìn vào biểu tượng chứ không vào ô chọn. Cả nhóm có nút mắt, cuối bảng có nút bỏ chọn hết. Bảng nằm bên trái bản đồ từ 1200px, đè lên
  bản đồ khi mở ở 900–1199px, là ngăn kéo dưới trên điện thoại. Nhóm Cơ chế và công tắc Tên khu vực đã bỏ; Đường, Khu vực và Bụi cỏ là
  mục của nhóm “Địa hình”, Gói máu và Mắt tinh linh nằm trong “Lính và công trình”. “Boss đi tuần” là một mục và một thẻ riêng, tham chiếu `mã.patrol`.
- **Dưới bản đồ không còn danh sách** (24/12/2026, chủ dự án yêu cầu khi bản đồ đã đủ nội dung). Mọi mục đọc trong thẻ mở từ bản
  đồ. Lính đang đi vì vậy cũng bấm được: trang tìm con lính gần chỗ bấm nhất và mở thẻ của loại đó.
- **Dưới bản đồ chỉ còn diễn biến trận** (24/12/2026, chủ dự án muốn phần này gọn hơn; 25/12/2026 bỏ nốt hai mục còn lại). Mỗi mốc của
  trận mang biểu tượng của quái hoặc vật thể xuất hiện lúc đó thay cho tên giai đoạn. Phá trụ, hạ lính và tầm nhìn làm thẳng trên bản đồ,
  nên dưới thanh thời gian chỉ có một câu nói điều đang xảy ra. Đã dựng thử ba nút có tên (Diễn biến, Phá trụ, Tầm nhìn) đứng cạnh nhau rồi
  bỏ, vì người đọc vẫn phải rời mắt khỏi bản đồ. Công tắc hiện theo giờ về đầu bộ lọc, nơi chọn thứ được hiện.
- **Tốc độ trận tăng giảm từng nấc** (25/12/2026, chủ dự án yêu cầu): ×1, ×2, ×5, ×10, ×20, một nút chậm lại và một nút nhanh hơn, tới đầu thì
  dừng. Trước đó là một nút nhỏ xoay vòng ×1, ×5, ×60; bấm lố một lần là trận vọt qua đúng mốc đang chờ xem. Muốn đi xa thì kéo thanh thời gian.
- **Lời của một mốc là dải thấp, có câu cần chú ý đứng đầu** (24/12/2026, chủ dự án nhận xét chữ thô, không biết nên chú ý
  điều gì và phải bấm nút X mới đóng được). Mỗi mốc có thêm `notice`, một câu tối đa 160 ký tự, đứng ngay dưới thanh thời gian; phần còn lại mở bằng “Xem thêm”. Mỗi đoạn trong `steps` là một dòng, bắt đầu
  bằng tên vật thể và dấu hai chấm thì có biểu tượng và mở được thẻ của vật thể đó. Hai cách khác đã dựng thử: ô chữ cố định
  dưới vạch thời gian làm bản đồ luôn thấp đi một phần ba, thẻ nhỏ chỉ vào mốc thì che đúng chỗ đang nói tới. Các mốc trên vạch cách
  đều nhau vì khoảng cách theo giờ làm mốc đầu trận chen nhau, nhất là trên điện thoại.
- **Boss phút 15 hiện ở cả hai hang** (24/12/2026, chủ dự án yêu cầu). Khi hiện tất cả, biểu tượng của hang Caesar và hang Rồng
  đều mang nhãn viền nét đứt “15:00” có đường chỉ trắng mảnh, như của mọi biểu tượng, xuống chỗ boss đứng, và boss thay phiên con quái của hang ở cả hai chỗ. Thẻ ghi “Hang Caesar hoặc hang Rồng”, mỗi hang
  có một dòng “Có thể ra ở đây” hoặc “Hoặc ở đây”. Nét đứt mang cùng nghĩa với chỗ đứng của Đi rừng và Trợ thủ: chưa chắc.
- **Boss đi tuần đi thật trên bản đồ** (24/12/2026, chủ dự án mô tả đường đi). Nó hiện ra ở cổng đường Caesar, nhảy tới bãi chim
  phía Caesar, đi bộ theo sông, nhảy qua đường giữa, đi tới bãi chim phía Rồng rồi quay lại. Đoạn nhảy là một điểm có `leap` trong
  `patrol`; nó vẽ bằng chấm tím và hai cổng, đoạn đi bộ là nét đứt trắng. Khi đồng hồ trận chạy từ phút 20 thì boss đi đúng tốc độ
  đã đo; lúc khác nó đi nhanh hơn để người đọc thấy trọn vòng (`packages/ui/src/lib/map-patrol.ts`). Bản đồ vẽ lại tối đa 25
  lần mỗi giây khi có boss đi, dừng khi khuất màn hình, và boss đứng yên với người đã chọn giảm chuyển động.
- **Thẻ của boss nằm ở góc dưới trái.** Đường tuần và hai hang trải khắp bản đồ nên thẻ cạnh biểu tượng luôn che một phần. Bản đồ lùi
  về toàn cảnh khi mở hai thẻ này.
- **Bật tắt không làm trang xê dịch** (24/12/2026, chủ dự án nhận xét giao diện bị giật). Bản đồ, thanh giờ và hàng lính giữ nguyên
  chiều cao ở mọi trạng thái; bảng bên cao hết khung và chỉ cuộn bên trong khi màn hình quá thấp. Vật thể đã có hình 3D thì
  biểu tượng chỉ hiện khi trỏ vào, dù đang hiện nhiều hay ít. Tên giữ chỗ cũ khi góc nhìn chưa đổi và chưa có gì đè lên.
- **Thẻ nổi có thanh tiêu đề trên cùng** (24/12/2026, chủ dự án yêu cầu): biểu tượng, tên và các nút nằm trong một thanh đứng yên
  khi cuộn, ảnh và nội dung ở dưới. Chỉ phần nội dung cuộn, nên thanh cuộn bắt đầu dưới thanh tiêu đề và hàng tab; nhóm có hơn ba dạng
  (lính) thì hàng tab cuộn cùng chữ để còn chỗ đọc. Ngăn kéo trên điện thoại cũng vậy. Hàng tab (các vai, các dạng của quái) nằm ngay dưới
  thanh đó, trên ảnh.
- **Thẻ kéo được, chữ chia thành ý ngắn** (24/12/2026, chủ dự án nhận xét nhiều chữ và thẻ che phần dưới). Trên máy tính kéo
  thẻ bằng thanh tiêu đề, nó nằm yên chỗ đã đặt cho tới khi đóng. Trên điện thoại kéo thanh đó để ngăn kéo thấp chỉ còn tên và
  số liệu, cao nửa màn hình, hoặc gần hết màn hình; kéo xuống nữa thì đóng. Giờ ra, làm mới và rời đi đứng đầu thành từng ô, dòng dài tách theo
  câu, con số in sáng, phần đầu hiện ba ý rồi “Xem thêm”, các phần dài phía sau gập lại (`map-prose.ts`). Lời của game giữ nguyên.
- **Thao tác bản đồ theo thói quen của các bản đồ trên mạng** (24/12/2026, chủ dự án yêu cầu, sau khi thấy phóng to rồi thì không
  xoay được). Ở toàn cảnh kéo là xoay, đã phóng to thì kéo là di chuyển, đổi được bằng nút. Trên máy tính, giữ Ctrl, Shift hay chuột
  phải rồi kéo thì luôn là xoay; Ctrl kèm lăn chuột, chụm trên bàn di chuột hay bấm đúp để phóng to. Trên điện thoại một ngón di chuyển, hai
  ngón chụm để phóng to, vặn để xoay, cùng kéo lên xuống để nghiêng; chạm đúp phóng to, chạm bằng hai ngón thu nhỏ, chạm đúp rồi
  kéo là phóng to bằng một tay (`relief/camera-gestures.ts`, `relief/camera-drag.ts`). Nút Xoay hay Di chuyển sáng theo phím và số
  ngón đang dùng, mỗi lời nhắc chỉ hiện một lần. Lần bấm đã mở một thẻ thì không tính là nửa đầu của bấm đúp. Một ngón kéo dọc ở toàn cảnh và
  lăn chuột không kèm Ctrl vẫn cuộn trang. Nút nhìn từ trên đã bỏ: kéo lên xuống khi xoay cũng tới góc đó.
- **Cổng dịch chuyển và Linh vũ thú là hai vật thể** (24/12/2026, chủ dự án yêu cầu), mỗi thứ một mục, một thẻ và một hình. Cổng mở từ
  phút 1 tới phút 8, Linh vũ thú không ra thêm từ phút 4 (`leaves`). Vòng đá của cổng thuộc nền đất nên vẫn còn sau phút 8, như trong game.
- **Người đọc đổi kiểu bằng công tắc** khi bản đồ có cả hai. Trình duyệt không vẽ được WebGL2 thì hiện bản vẽ phẳng, với
  cùng các nút, tên và thẻ.

## Đánh đổi

- Mô hình do mã vẽ nên giống về hình khối, vị trí và màu, không giống từng nét như tài nguyên gốc của game. Kiểu ảnh phủ bù
  phần đó nhưng mờ khi phóng rất gần và chỉ đẹp ở góc nhìn gần góc chụp.
- Vẽ hình một quái mới cần sửa mã. Trước khi có hình, quái đó vẫn hiện bằng biểu tượng.
- Mô phỏng lính cho biết nhịp ra lính, thành phần mỗi đợt và chỗ gặp nhau. Tốc độ, chỗ gặp nhau
  khi hai đợt cân nhau và khi một bên dọn xong trước đã đo trên hai ván giải; chỗ gặp nhau khi có lính siêu cấp chỉ đo trong thao
  trường. Thời gian một lần giao trong giải bị ảnh đại diện của tướng che nên chỉ biết khoảng 6 tới 12 giây. Luật đi của lính nằm trong mã, nên bản cập nhật đổi luật thì phải sửa mã; giờ ra lính vẫn
  lấy từ nội dung bản đồ.
- Ảnh tách nền là ảnh phẳng: xoay bản đồ thì con quái vẫn giữ mặt đã chụp. Muốn xem quái có khối thì dùng mô hình.
- Ảnh nền trống và lưới độ cao ghép từ khoảng 700 ảnh chụp gần trong thao trường, bằng script ngoài ứng dụng; chỗ bị che ở mọi
  ảnh thì tô theo đất xung quanh.
- Lưới độ cao được tới 640×640; bản 590×590 đang dùng làm nội dung bản đồ lớn thêm khoảng 464 KB trước khi nén. Lưới 320×320
  của bản đầu (137 KB) làm mép vách đá và bụi cỏ bị nhòe. Lưới nằm trong nội dung chứ không thành tệp riêng để
  nháp, xuất bản và lịch sử luôn đi cùng nhau.
- Thêm cho Wiki một đường trả ảnh qua ứng dụng; ảnh được trình duyệt giữ một ngày và có ETag theo phiên bản của tệp.

## Kiểm chứng

- `MapGuideContentRulesTest`: đoạn nhảy của `patrol`; giới hạn và lỗi của `relief`; ảnh phủ chưa tải lên thì chưa xuất bản được.
- `GameModeIntegrationTest`: không đọc được ảnh không thuộc bản đồ đã xuất bản.
- `apps/aov-wiki/tests/relief-view.test.ts`, `relief-ground.test.ts`, `map-model.test.ts`: máy quay, địa hình, hình của mọi
  đối tượng.
- `apps/aov-wiki/tests/map-layer-model.test.ts`: các nhóm và mục của bộ lọc, đếm vị trí, boss đi tuần tách khỏi hang của nó.
- `packages/ui/tests/map-waves.test.mjs`: giờ ra lính, thành phần từng đợt, tốc độ của từng đường, phá và dựng trụ, đoạn đường có thể giao, quái nào đã tới giờ.
- `packages/ui/tests/map-fights.test.mjs`: chỗ giao đọc từ lính đang đi: giữa đường khi hai bên cân nhau hoặc còn trụ ngoài, sâu hơn khi mất trụ, lính siêu cấp ép tới đâu.
- `packages/ui/tests/map-march.test.mjs`: lính đi, dừng, đánh và gục; chỗ giao theo số đo của giải; chạy tiếp từ trạng thái cũ.
- `packages/ui/tests/map-strength.test.mjs`: máu, đòn đánh và phát trụ của từng loại lính so với số đọc trong thao trường.
- `packages/ui/tests/map-patrol.test.mjs`: boss ra cổng, nhảy, đi bộ, quay đầu; cùng một giờ luôn ra cùng một chỗ.
- `packages/ui/tests/map-grounds.test.mjs`, `map-territory.test.mjs`: bề rộng đường theo vách đá, chỗ dừng trước nhà, chỗ đặt
  tên, viền chung giữa hai hình.
- `packages/ui/tests/map-roles.test.mjs`: chỗ đứng của từng vai, đường vòng qua vách đá và trụ, chỗ đang chọn và chỗ còn lại.
- `apps/aov-wiki/tests/map-labels.test.ts`: tên tránh biểu tượng, tên khu vực nhường chỗ, tên đứng yên khi góc nhìn chưa đổi.
- `apps/admin-aov/tests/map-editor.test.tsx`, `map-edit-model.test.ts`: chọn tệp địa hình, tải ảnh, lưu nháp.
- Ảnh chụp trang ở 1864px, 1366px, 1024px, 910px, 390px, 320px bằng bộ vẽ phần mềm của Chromium (24/12/2026). Chưa đo tốc độ
  trên điện thoại thật.
