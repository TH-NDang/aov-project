# ADR-088 — Trình lồng tiếng video

**Trạng thái:** Đề xuất  
**Ngày:** 2026-12-25

## Bối cảnh

Chủ dự án muốn sau này hợp tác với kênh Trải Nghiệm Game: lấy lời từ video của họ, dịch, rồi tạo giọng ở tiếng khác với tốc độ và
cảm xúc hợp với bản gốc, ưu tiên dịch vụ tự chạy. Bản thử ngày 25/12/2026 cho thấy làm được trọn việc trên một bộ xử lý 4 nhân.
Chủ dự án yêu cầu một trình chạy bằng một lệnh, dùng trên máy trước rồi mới đưa lên máy chủ, giao diện và thao tác làm trước.

Hai điều kiện ràng buộc:

- Laptop thường chỉ còn 1–2 GB bộ nhớ trống và có card RTX 2050 4 GB. VPS có 7 GB, còn khoảng 2 GB trống, không có card.
- Kết quả máy làm ra luôn cần người sửa: tên tướng nghe sai, câu dịch dài hơn chỗ trống, một câu đọc chưa đúng ý.

## Quyết định

1. **Một chương trình riêng ở `dubbing/`, không thuộc hai backend.** Nó không đọc và không ghi dữ liệu của Wiki hay Stream, không
   có trong `infra/compose.yaml`, và tắt đi thì không trang nào đổi. `uv run -m dub` mở trang trên trình duyệt; `uv run -m dub video.mp4`
   làm trọn việc không cần giao diện.
2. **Python cho phần xử lý**, vì các bộ tách giọng, ghi lời và tạo giọng chỉ có thư viện sẵn ở đó. Không dùng PyTorch: sherpa-onnx và
   ONNX Runtime chạy mô hình đã nén, nên cài đặt nhẹ và không cần card.
   Riêng bước tách giọng gọi thẳng ONNX Runtime: chạy qua sherpa-onnx nó giữ 5–8 GB bộ nhớ, gọi thẳng cần khoảng 1,5 GB.
3. **Giao diện là một app trong `frontend/`** (`@aov/dubbing`), dùng `@aov/ui` như ba app kia. Bản dựng nằm trong gói Python nên máy
   chủ chỉ chạy một tiến trình.
4. **Việc nặng chạy ở tiến trình con**, từng việc một. Bấm Dừng là tắt tiến trình đó, có hiệu lực ngay và trả lại bộ nhớ. Để yên một
   phút thì tiến trình con tự tắt.
5. **Mỗi video là một thư mục** có `project.json` và các tệp tiếng, không có cơ sở dữ liệu. Chép thư mục là chép cả công việc.
6. **Sửa theo từng câu.** Mỗi lần tạo giọng giữ lại thành một bản chọn được. Sửa chữ hay đổi cách nói không xóa giọng cũ, chỉ đánh dấu
   là giọng cũ. Mọi thay đổi đều hoàn tác được.
7. **Dịch bằng Claude**, mặc định Opus 5.6, đổi bằng `DUB_TRANSLATE_MODEL`. Mỗi câu gửi kèm số giây được phép và nhận về thêm một câu
   ngắn hơn. Claude cũng chia lời thành câu, vì ngắt theo chỗ nghỉ hơi thì sai với người nói nhanh. Không có Claude thì lời vẫn được
   ngắt theo chỗ nghỉ và người dùng tự gõ bản dịch.
8. **Khớp thời gian theo thứ tự:** thử lại, câu ngắn hơn, tăng tốc tối đa 1,12 lần cho giọng tự nhiên. Quá mức đó thì giao diện báo;
   không bao giờ nhanh hơn 1,25 lần. Bản đầu dài quá mức 1,25 thì chuyển thẳng sang câu ngắn hơn, và một lần đọc đã dài bằng bản tốt
   nhất thì dừng giữa chừng, vì với giọng giống người nói mỗi lần đọc thử tốn vài chục giây. (Bổ sung 27/12/2026.)
9. **Giọng giống người nói phải có sự đồng ý.** Ô đồng ý bắt buộc ở giao diện, ở API và ở lệnh. Tệp xuất ra
   ghi trong phần thông tin rằng giọng do AI tạo, và bước xuất nhắc bật nhãn AI.
10. **Mặc định chỉ máy này mở được.** Mở ra ngoài bắt buộc có mật khẩu. Máy khác có card có thể tạo giọng thay qua `DUB_VOICE_URL`.

11. **Tên và số được sửa ở hai chỗ.** Bộ nghe chạy hai lượt, một lượt ưu tiên danh sách tên trong game và một lượt không: ưu
    tiên tên thì nghe đúng nhiều tên hơn nhưng có lúc đoán ra tên không ai nói. Claude nhận cả hai lượt, cùng danh sách đó, cách nói số và tiếng
    lóng, rồi sửa theo cả đoạn. Claude báo từ nào nó phải đoán để người dùng nghe lại, không tự chọn cho khớp danh sách. Người dùng
    thêm tên riêng một lần cho mọi video. (Bổ sung 26/12/2026.)
12. **Giọng thứ ba "Gần giống"** (Pocket TTS, chỉ tiếng Anh) chạy trên sherpa-onnx. Windows bật Smart App Control chặn thư viện chưa ký
    của giọng giống người nói lúc đó; tắt lớp bảo vệ đó không phải là cách. Từ mục 15 giọng giống người nói không còn bị chặn, giọng này
    ở lại vì nhẹ và nhanh hơn nhiều. (Bổ sung 26/12/2026.)
13. **Video gốc nói được năm thứ tiếng, và tiếng Việt là một đích.** Mỗi video ghi tiếng gốc của nó; video cũ coi là tiếng Việt. Lời
    tiếng nước ngoài do Qwen3-ASR ghi, có dấu câu nhưng không có giờ từng từ, nên giờ được ước theo độ dài chữ rồi khớp vào chỗ nghỉ.
    Tên trong game tra được cả hai chiều. Video nước ngoài mặc định dùng giọng có sẵn, vì ít khi đã hỏi ý người nói.
    (Bổ sung 27/12/2026.)
14. **Giọng Việt là VieNeu v3 Turbo, chạy bằng mã của mình trên ONNX Runtime.** Gói gốc kéo theo hai thư viện chưa ký mà Windows chặn
    (`sea_g2p`, `kaldi_native_fbank`). Hai phần đó được viết lại bằng Python theo mã nguồn mở của chúng, không chạy hay lách tệp bị chặn:
    âm của từng từ ra đúng như bản gốc trên 472 dòng thử, phần phổ âm lệch không quá 0,0006. Trọng số để nguyên trong tệp nên bộ nhớ riêng
    còn khoảng 300 MB thay vì 1.150 MB, đổi lại chậm hơn khoảng một phần sáu. (Bổ sung 27/12/2026.)
15. **Giọng giống người nói ở bốn tiếng nước ngoài (VoxCPM2) cũng chạy bằng mã của mình trên ONNX Runtime**, thay cho CrispASR mà Windows
    chặn. Tệp GGUF đã tải được đổi tại máy: `dub/voxcpm.zip` chứa đồ thị không có trọng số do `tools/voxcpm_graphs.py` dựng, trọng số
    lấy từ tệp đó. Ở 8 bit từng phần khớp bản gốc PyTorch (độ trùng hướng trên 0,99 ở mọi vị trí). Hai mô hình ngôn ngữ xuống 4 bit; phần vẽ tiếng
    đi 5 bước bậc hai thay vì 9 bước thường, lệch so với lời giải đúng gần ngang nhau (0,13 và 0,11). Trọng số nằm trong tệp đã sắp sẵn cho bộ xử lý nên bộ
    nhớ riêng khoảng 0,3 GB thay vì 2 GB. Kết quả trên 4 nhân: khoảng 2 giây cho một giây nói thay vì 5, độ giống 0,65–0,82 thay vì 0,6. Đổi lại
    tiếng không còn dấu AI ẩn mà CrispASR tự thêm. Câu chỉ dài khoảng hai giây trở xuống không kèm lời dặn cảm xúc: lời dặn dài hơn câu nên câu
    bị đọc sai ("First, armor." sai 6 trên 6 lần, bỏ lời dặn thì đúng 5 trên 6), cảm xúc khi đó lấy từ giọng gốc. (Bổ sung 27/12/2026.)
16. **Trên Windows giọng này tự dùng card đồ họa rời** từ 3 GB, qua `onnxruntime-ep-webgpu` của Microsoft: DLL có chữ ký nên Smart App
    Control cho chạy, cài thêm cạnh ONNX Runtime thường, không cần CUDA. Trên RTX 2050 một giây nói mất khoảng 1,25 giây thay vì 3,4, giọng
    nghe lại ngang nhau. Phần nghe giọng gốc và phần ra tiếng vẫn để bộ xử lý làm: đưa cả hai lên card thì còn 0,9 giây nhưng card đầy 3,9 GB và máy
    mất thêm 2 GB bộ nhớ. Card lỗi hay hết chỗ thì tự quay về bộ xử lý. (Bổ sung 27/12/2026.)
17. **Tiếng trong video được tự nhận biết trước khi hỏi gì khác.** Video được gửi ngay khi chọn và nằm ở `.received`, chưa phải dự án, cho
    tới khi bấm Bắt đầu. Whisper base (int8, 160 MB, khoảng 0,45 GB bộ nhớ, MIT) chạy bằng mã của mình trên ONNX Runtime, chỉ được hỏi
    đó là tiếng gì, và nghe thẳng tiếng gốc còn lẫn tiếng game. Xác suất của các đoạn được cộng lại nên đoạn không ai nói gần như không
    có phiếu. Việc này có hàng đợi riêng để không phải chờ video khác đang lồng. Không chắc thì nói là không chắc, không nhận ra thì để người dùng chọn.
    (Bổ sung 27/12/2026.)
18. **Thời gian, token và tiền được ghi ngay trong `project.json`**, cộng dồn theo bước, thứ tiếng và giọng. Token lấy từ `usage` của
    từng lần gọi, tính cả lần bị cắt hay lỗi giữa chừng và lần mô hình khác trả lời thay, mỗi lần theo giá của đúng mô hình đó. Giá và tỷ
    giá nằm trong mã kèm ngày xem, không gọi ra ngoài để hỏi; mô hình không có trong bảng giá thì nói là chưa rõ giá chứ không đoán. Video cũ
    không có số liệu và được nói rõ như vậy. (Bổ sung 27/12/2026.)
19. **Một thứ tiếng có thể có nhiều giọng, nhưng luôn có đúng một giọng đang dùng.** Nghe giọng nào là dùng giọng đó: danh sách câu, dòng thời
    gian và tệp xuất ra luôn khớp với tiếng đang nghe, không có trạng thái "nghe thử" riêng. Bản đọc của mọi giọng nằm chung trong câu
    như trước; mỗi giọng nhớ bản nó chọn ở từng câu, nên đổi qua lại không mất gì. Giọng mới được tạo ở nền và chỉ thành giọng đang dùng
    khi người dùng bấm nghe nó. (Bổ sung 27/12/2026.)

## Phương án đã cân nhắc

- **Thêm module vào backend Java.** Phải gọi ra tiến trình Python dù sao, và kéo mô hình vài GB vào máy chủ của Wiki.
- **Dịch vụ lồng tiếng trả tiền** (ElevenLabs, HeyGen). Nhanh và hay hơn ở vài thứ tiếng, nhưng trái yêu cầu tự chạy và giữ giọng của
  kênh ở bên thứ ba.
- **OmniVoice, IndexTTS-2.5, Fish S2, Qwen3-TTS.** Giấy phép không cho dùng thương mại hoặc thiếu tiếng Thái và Indonesia.
- **Bộ ghi lời khác** (thử 25 câu có tên và số, 26/12/2026): Zipformer-30M kèm danh sách tên sai 23% số từ và đúng 40/61 tên; không
  kèm danh sách 30% và 21/61. Zipformer Apache 2.0 kèm danh sách 30% và 29/61. Qwen3-ASR 0.6B 41% và Parakeet tiếng Việt 32%, đều nặng
  hơn nhiều.
- **Bộ ghi lời cho tiếng nước ngoài** (7 đoạn FLEURS mỗi tiếng, 26/12/2026). Qwen3-ASR 0.6B sai 9,7% chữ tiếng Thái, 12,6% từ tiếng
  Indonesia, 10,2% chữ tiếng Trung, 3,7% từ tiếng Anh. Whisper turbo sai 14,4%, 9,4% và 10,5% ở ba tiếng đầu, chậm hơn và cần tới 2,9 GB.
  Nemotron 3.5 nhanh nhưng tiếng Thái và Indonesia không dùng được.
- **Bộ nhận biết tiếng khác** (27/12/2026). Whisper tiny nhẹ hơn (103 MB) và đúng hết ở video dài, nhưng ở video 41 giây tiếng
  Thái có lúc nhầm sang tiếng Việt (2 trên 28) và phải nghe nhiều đoạn hơn mới chắc. Qwen3-ASR có sẵn cho video nước ngoài thì nặng
  987 MB, mất 15–20 giây và hay ghi tiếng Thái thành tiếng Quảng.
- **Supertonic 3 cho tiếng Việt.** Chậm và khó nghe ra lời.
- **Tính năng tự lồng tiếng của YouTube.** Miễn phí nhưng tiếng Việt chỉ sang được tiếng Anh, và không sửa được từng câu.

## Đánh đổi

- Repo có thêm một ngôn ngữ chạy thật (trước nay Python chỉ ở `research/`), một workflow CI và một app giao diện.
- Trên bộ xử lý 4 nhân, giọng giống người nói mất khoảng 2 giây cho mỗi giây nói: video 10 phút, một thứ tiếng, chạy khoảng 20 phút.
- Đồ thị của VoxCPM2 do mình dựng: mô hình ra bản mới thì phải dựng lại. Card chỉ được dùng trên Windows, chưa thử trên Linux hay macOS.
- Bộ ghi lời đang dùng không cho dùng thương mại (CC BY-NC-ND 4.0). Trước khi có thu tiền phải đổi sang bản Apache 2.0 kém chính xác
  hơn, hoặc xin phép.
- Giọng "Gần giống" chỉ hơi giống người nói (độ giống đo được 0,34; giọng giống người nói khoảng 0,7; giọng có sẵn 0,12).
- Một hàng đợi và một mật khẩu chung. Muốn mở cho nhiều kênh cùng dùng thì cần tài khoản và hàng đợi thật, bằng ADR khác.
- Video mẫu làm repo nặng thêm khoảng 4 MB.

## Kiểm chứng

- `dubbing/tests`: chương trình thật với bộ xử lý giả (tạo, sửa, dừng, hoàn tác, xuất, chặn trang lạ, mật khẩu), khớp thời gian, chia
  câu và dịch với máy chủ giả, tải tiếp khi đứt. Chạy trên Linux và Windows ở `dubbing.yml`, cùng bước dựng ảnh Docker.
- `frontend/apps/dubbing/tests`: sửa và hoàn tác, trạng thái từng câu, các giọng, bảng tổng kết, chữ hiển thị.
- Đã chạy thật trọn một video 45 giây bằng cả ba loại giọng trên bộ xử lý, và một video tiếng Thái sang tiếng Việt. Chưa chạy trên card, và
  chưa có người bản ngữ nghe.
