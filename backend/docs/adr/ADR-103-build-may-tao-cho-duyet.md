# ADR-103 — Build máy tạo, duyệt trong Admin rồi mới lên Wiki

**Trạng thái:** Chấp nhận  
**Ngày:** 2027-01-02

## Bối cảnh

Trang tướng lấy build từ tab Đề cử Pro của game (ADR-026). Khi một phiên bản lớn vừa ra, các build đó vẫn là của bản
cũ: người chơi cần nhiều ngày ở đấu hạng, hoặc một cuối tuần thi đấu, mới có build đủ tốt. Ngày 02/01/2027 chủ dự án
muốn máy tự tạo được build phù hợp cho khoảng trống đó, hiểu được vì sao từng món được chọn, và tự duyệt build trước khi
người đọc thấy.

Cách máy chọn đã thử trên build thật của bản 24/12/2026 (số món giống trên 6): hai người chơi hàng đầu cùng một tướng
giống nhau 3,6; máy chưa từng thấy build của tướng đó 3,0; máy biết một nửa số build 3,9; chỉ đếm nửa số build ấy 4,0. Có
build thật thì đếm build thật tốt hơn, nên build máy tạo chỉ có ích ở những ngày đầu của phiên bản và cho tướng mới.

Món mới chưa có ai mua nên máy phải đoán tướng nào hợp và mua vào lúc nào. Thử trên bản 29/09/2026, coi Khiên thánh quang là
món chưa biết: máy đặt món này vào 19 tướng, tính theo build thật là 19,5; ở các tướng đó 54% build thật có món này, ở các
tướng còn lại 8%. Máy xếp nó ở món thứ 3,6, người chơi mua ở món thứ 4,1.

## Quyết định

- **Một lần tạo** (`build.machine_run`) là kết quả tính cho đúng một phiên bản, nhập từ một tệp JSON trong Admin. Việc
  tính nằm ngoài dịch vụ; dịch vụ không gọi AI và không tự tính.
- **Một build** là một cách chơi của tướng trong lần tạo: loại sát thương và nơi chơi (đi đường, đi rừng, trợ thủ). Tướng
  chơi được hai kiểu như Erin có hai build.
- **Lý do là dữ liệu, không phải câu chữ.** Mỗi món giữ số build thật có món đó, tướng giống có dùng, phần sát thương và
  độ trâu món đó thêm vào, nguồn của phần đó, món đứng sau và hạng trước và sau thay đổi. Mỗi build giữ cách đánh của tướng
  (`kit`): bao nhiêu phần sát thương đến từ đòn thường, đánh xa hay gần, có gây đau theo máu không. Câu chữ do giao diện
  viết từ các số ấy theo ngôn ngữ của người đọc (`packages/ui/src/lib/machine-build-words.ts`), nên Admin và Wiki nói giống
  nhau.
- **Mỗi trang bị của lần tạo có một câu nói nó làm gì** (`machine_run.items`), viết sẵn cho từng ngôn ngữ, kèm món đó hợp
  với lối đánh nào và đỡ loại sát thương nào. Câu này không suy ra được từ con số, và người đọc cần nó trước mọi lý do khác.
  Nó đi theo lần tạo vì một món đổi công dụng theo phiên bản.
- **Nói như người chơi nói với nhau.** Người đọc thấy cách đánh của tướng, sáu món theo thứ tự mua, rồi với từng món: nó làm
  gì, vì sao tướng này cần, có bao nhiêu người mua, muốn đau hơn hay trâu hơn thì mua gì. Phần trăm chỉ nằm trong bảng số ở
  cuối. Chênh dưới 5% coi là ngang nhau vì cách tính không chính xác tới mức đó.
- **Chỗ của món mới lấy theo món cũ cùng kiểu, cùng giá**, và người đọc được nói như vậy. Món mới đáng thử mà không vào sáu
  món thì đứng ngay dưới build, trước các cách đổi món khác: ở những ngày đầu đó là điều người đọc hỏi nhiều nhất.
- **Món nào cũng xem được thuộc tính tại chỗ.** Rê chuột hoặc chạm vào ảnh món là thấy món cho bao nhiêu chỉ số và có hiệu ứng
  gì, lấy từ mô tả trong game của đúng phiên bản. Lý do vẫn viết bằng lời, không lặp lại các con số này.
- **Mọi build vào ở trạng thái chờ duyệt.** Chỉ build đã duyệt ra API công khai. Người duyệt đổi được món; `made` giữ
  nguyên điều máy đã chọn, nên món người duyệt tự đổi được ghi là người duyệt chọn, không mượn lý do của máy.
- **Build thật luôn thắng.** Khi thị trường đã có lần chụp được xác nhận của tướng từ phiên bản đó trở đi, API trả rỗng và
  phần Build máy tạo tự rời trang tướng. Không ai phải gỡ tay.
- **Xem theo phiên bản.** Người đọc thấy build của phiên bản mới nhất mà trang đang đọc đã tới. Build cho bản còn ở máy chủ
  thử nghiệm chỉ hiện khi địa chỉ nêu đúng bản đó, và tự hiện ở trang thường khi bản ấy ra mắt ở thị trường.
- **Nói rõ nguồn gốc.** Phần này có tiêu đề riêng và một câu cho biết máy tính thử, không đứng chung với build của người chơi.

## Phương án không chọn

- Đưa vào `build.capture` như một nguồn thứ tư: lần chụp đòi ảnh dẫn chứng, thị trường và giờ chụp, phù hiệu, phụ trợ; build
  máy tạo không có các phần đó, còn lý do thì không có chỗ để.
- Lưu lý do thành đoạn văn: phải viết năm ngôn ngữ cho mỗi build và viết lại khi đổi cách nói.
- Lấy mô tả trang bị trong game làm câu "món này làm gì": dài, nhiều con số, không nói món đó hợp với ai.
- Bày phần trăm và hạng ngay trong lý do: bản đầu làm vậy, chủ dự án đọc thấy khó hiểu.
- Đưa thẳng lên Wiki: chủ dự án chọn duyệt trước.

## Hệ quả

- Mỗi lần tạo phải viết câu cho món mới và món vừa đổi công dụng; các món khác dùng lại câu cũ.
- Build máy tạo mới có sáu món. Phù hiệu, ngọc và phụ trợ chưa có.
- Cách tính chưa kể khống chế, làm chậm, giảm hồi máu, tầm đánh, dọn lính và đồng đội; ghi chú của lần tạo nói điều này.
- Trả lời cho người đọc đi theo khoảng cache của các API công khai khác, nên build vừa duyệt hay vừa bỏ có thể trễ trên
  trang đã mở.
