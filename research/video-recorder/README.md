# Ghi trận từ video

Đọc ván đấu từ video phát sóng trên YouTube: thứ tự cấm chọn, giờ bắt đầu và tạm dừng của ván trong video, lối đi
trang bị của từng tuyển thủ theo thời gian, tên tuyển thủ trên thẻ chọn tướng và trên bảng người chơi trong trận
(kèm phép bổ trợ và phù hiệu chính), và các pha giao tranh. Kết quả chỉ điền
vào ô còn trống của ván, ở dạng bản nháp; không đổi gì đã có và không xuất bản.

Công cụ chỉ tải khung hình khoá (keyframe) đầu mỗi đoạn DASH bằng yêu cầu theo khoảng byte, khoảng 250 KB một khung ở
1080p, nên một ván tốn 10 đến 40 MB thay vì vài trăm MB. Hình được đọc bằng bộ đọc ảnh ở `infra/image-reader`.

## Cài đặt

```powershell
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt
```

Cần `ffmpeg` trên PATH và một trình chạy JavaScript cho yt-dlp (`node` mới hoặc gói `deno`).

Biến môi trường:

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `RECORDER_DATA` | Thư mục bộ nhớ đệm và kết quả (`cache/`, `out/`) | `.local-state/video-recorder` trong repo |
| `RECORDER_READER` | Thư mục bộ đọc ảnh | `infra/image-reader` trong repo |
| `YOUTUBE_COOKIES` | Mẫu đường dẫn tới các file cookie YouTube (định dạng Netscape), dùng lần lượt | không dùng cookie |
| `AOV_WIKI` | Gốc API Wiki công khai để lấy danh mục tướng, trang bị | `http://localhost:8080` |
| `AOV_WIKI_HISTORY` | Gốc API Wiki để đọc lịch sử tướng (tên cũ, ảnh cũ), khi Wiki của danh mục không có, như bản sao trên laptop (`https://athahub.com`) | như `AOV_WIKI` |
| `AOV_DB_CONTAINER` | Container PostgreSQL của bản sao dữ liệu trên laptop | `wiki-service-postgres-1` |
| `RECORDER_GAMES` | File JSON các ván do `export_games.py` xuất trên laptop, cho máy không có cơ sở dữ liệu như VPS (`scan.py`, `run_many.py`, `run_unread.py` đều đọc) | đọc từ cơ sở dữ liệu |
| `YOUTUBE_COOKIES_KEEP` | Đặt trên VPS (file cookie là bản sao riêng, gắn đọc-ghi): sau mỗi lần gọi thành công, cookie YouTube vừa làm mới được ghi đè lại vào file, mỗi lần một tiến trình | không ghi lại |
| `YTDLP_JS_RUNTIME` | Trình chạy JavaScript yt-dlp dùng (`node` hoặc `deno`) | `node` |
| `AOV_DB_USER` | Tài khoản của cơ sở dữ liệu `community` trong container (`community` trên máy chủ) | `wiki` |
| `AOV_WIKI_OFFLINE` | Đặt trên GitHub Actions: danh mục chỉ đọc từ bản gửi kèm các ván, thiếu thì báo lỗi ngay thay vì gọi Wiki | gọi Wiki |
| `AOV_WIKI_DAY` | Ngày của lịch sử tướng trong bộ nhớ đệm, là ngày máy chủ đọc danh mục | hôm nay |
| `RECORDER_R2_*` | Bucket R2 trao đổi giữa máy chủ và GitHub Actions (`r2.py`, mục dưới) | không có |

File cookie không bao giờ được in ra hay chép vào repo: mỗi lần gọi yt-dlp chỉ thấy một bản sao trong thư mục tạm, xoá
ngay sau đó. Dùng nhẹ tay: mỗi lần một luồng, nghỉ giữa các video (`--rest`).

## Các bước

| Lệnh | Làm gì |
|---|---|
| `python scan.py <videoId>` | Đọc đồng hồ trận mỗi 60 giây video, tìm các ván, giờ bắt đầu (đồng hồ 0:00) và tạm dừng, ghép với ván trong cơ sở dữ liệu theo thời lượng |
| `python run_build.py <videoId> [--games=id,...]` | Đọc lối đi trang bị của các ván đã có giờ bắt đầu |
| `python run_many.py "<tên giải>" ... [--rest=20]` | Như trên cho mọi ván có giờ bắt đầu của các giải; chạy lại thì bỏ qua ván đã đọc |
| `python run_unread.py <videoId> [--games=id,...] [--parts=draft,build,panel]` | Ván chưa ghi: tìm giờ bắt đầu, đọc cuối lượt cấm chọn (`RECORDER_DRAFT=turns` để đọc cả thứ tự), tên tuyển thủ trên thẻ, lối đi trang bị và bảng người chơi trong trận; `--parts` chỉ đọc lại các phần đó, giữ các phần khác của lần trước. Chạy lại một video dừng giữa chừng (hết bộ nhớ, YouTube từ chối) thì bỏ qua các ván đã đọc xong |
| `python run_panel.py "<tên giải>" ... [--rest=20] [--limit=N]` | Ván đã có giờ bắt đầu và thời lượng (ghi tay hay lần đọc trước): chỉ đọc bảng người chơi trong trận, ra `out/panel/<ván>.json`; chạy lại thì bỏ qua ván đã đọc |
| `python export_games.py <file> "<tên giải>" ...` | Trên laptop: xuất các ván của các giải, kèm giờ loạt trận và đội hình hai đội, cho `RECORDER_GAMES`; `--running` thay cho tên giải lấy các giải đang chạy |
| `python run_running.py [plan\|read\|fills] [--limit=6] [--rest=60] [--budget=240]` | Trên GitHub Actions: chia video cho các tài khoản YouTube, đọc các ván chưa ghi của giải đang chạy, rồi chạy `patches.py` (mục dưới) |
| `python exchange.py send\|fetch\|store\|receive` | Trao đổi ván và kết quả giữa máy chủ và GitHub Actions qua bucket R2 riêng (mục dưới) |
| `python derive.py <file kết quả> ...` | Tính lại lối đi từ dữ liệu thô đã lưu, không tải lại video |
| `python fights_all.py <thư mục kết quả cũ>` | Giao tranh từ các lần tỉ số mạng tăng trong kết quả đọc trước đây |
| `python patches.py` | Gom mọi kết quả thành `out/patches.jsonl`: mỗi ván một dòng các phần có thể điền. Ô tuyển thủ mà dữ liệu ván ghi cho người khác với video được liệt kê vào `out/seat_conflicts.jsonl` (kèm nguồn: thẻ chọn hay bảng trong trận) để người quản trị xem, không sửa. Ván tìm thấy trong video được ghép với ván trong dữ liệu theo thời lượng nên có thể ghép nhầm: khi phần lớn tướng đọc được trên thẻ chọn (ít nhất 6) không có trong lượt chọn của ván ghi, ván đó không được điền gì và được liệt kê vào `out/wrong_records.jsonl`; riêng khi bảng trong trận vẫn thấy từ 6 tuyển thủ của hai đội trên đúng tướng của ván ghi thì chỉ bỏ phần cấm chọn |
| `python apply_fills.py check\|apply [giải]` | Trên VPS: điền phần còn trống vào ván thật, có sổ ghi để chạy tiếp. Phần điền được nắn theo quy tắc của máy chủ: mỗi món chỉ một lần trong lối lên đồ (lần mua lại bị bỏ), tối đa 6 món giữ cuối trận, giao tranh và tạm dừng nằm trong thời lượng ván, giây của lượt cấm chọn không lùi và nằm trước giờ bắt đầu, tướng của đội hình phải có trong lượt chọn của đội. Ván máy chủ vẫn từ chối vì nội dung được ghi vào `ledger.refused.jsonl` và giữ nguyên; lỗi khác (quyền, xung đột phiên bản) dừng lần chạy. Lần ghi sau dùng sổ riêng (`FILLS_LEDGER`) và chỉ ra sổ các lần trước (`FILLS_EARLIER`, cách nhau bằng `:`): phần nào lần trước đã điền vào một ván thì không điền lại, để phần người quản trị đã xoá vẫn trống |
| `python show_build.py <đầu mã ván>` | In lối đi trang bị đã đọc, kèm tên trang bị |
| `python side_check.py` | Trên laptop: liệt kê vào `out/side_check.jsonl` các ván mà tên tuyển thủ đọc trên thẻ phần lớn thuộc đội ghi ở bên kia (có thể ghi đảo bên), để người quản trị xem; không sửa gì |
| `python faces.py sheet` | Gom ảnh thẻ chọn và ảnh tròn tướng cấm mà bộ đọc không nhận ra tướng thành các tấm `out/faces_sheet_<k>.png`, mỗi ảnh một số, kèm ảnh tướng mà dữ liệu ván để lại cho thẻ đó nếu chỉ còn một |
| `python faces.py name <số> <mã tướng>` / `faces.py guesses <số> ...` | Giữ ảnh đó làm ngoại hình cũ của tướng được đặt tên (hoặc tướng đoán bên cạnh), trong `faces/known/<id tướng>/`; bộ đọc so cả ảnh này từ lần sau |
| `python grab.py <videoId> <giây> [đầu:cuối:bước]` | Lưu khung hình để soi bằng mắt |

## Cách đọc

- **Giờ bắt đầu**: mỗi khung đọc được đồng hồ cho một độ lệch (giây video trừ đồng hồ). Các khung cùng độ lệch là một
  quãng chơi; độ lệch tăng là tạm dừng, đồng hồ đứng yên giữa hai quãng cho biết tạm dừng ở giây nào. Lệch tối đa 1 giây
  trên các ván đã ghi tay.
- **Cấm chọn**: lượt theo thứ tự cố định của trò chơi (`TURNS`). Tướng cấm giữ chỗ từ mép ngoài vào; tướng chọn lấp thẻ
  từ mép ngoài theo thứ tự chọn rồi mới xếp theo đường ở cuối. Tướng "rê chuột" rồi bị thay trên cùng thẻ được bỏ. Với
  ván chưa ghi, bộ đọc chỉ so với 18 tướng ván đó đã có (từ Liquipedia). Có buổi chiếu camera tuyển thủ vài phút giữa
  cấm chọn và ván: khi khung thường (11 phút trước giờ bắt đầu) đọc được ít lượt, bộ đọc tìm sớm hơn tới 25 phút, không
  trước lúc ván trước kết thúc. Giây của một lượt sớm hơn các lượt trước nó bị để trống thay vì ghi sai. Một số ván
  W26 vẽ cấm chọn đè lên camera tuyển thủ: thẻ chọn là ảnh tướng lớn, không có biểu tượng. Sau khi khoá, mỗi đội được
  xếp thẻ theo đường từ mép ngoài (trên, rừng, giữa, rồng, hỗ trợ), nên thẻ cuối cho biết tướng theo đường trong dữ liệu
  ván; thẻ ở các khung trước được so với thẻ cuối để biết tướng nào lên thẻ nào, lúc nào. Mùa Xuân 2026 (S26) vẽ kiểu
  khác: một dải mười thẻ sát đáy hình, ảnh tuyển thủ đổi thành ảnh tướng khi chọn, tên tuyển thủ viết dọc mép trái mỗi
  thẻ; cách đọc giống hệt, chỉ khác chỗ đặt thẻ (`CAM_LAYOUTS` trong `draft.py`), và tên dọc được đọc để ghi tuyển thủ.
  Vì thẻ không có biểu tượng tướng, cấm chọn kiểu này chỉ được nhận ra nhờ hàng cấm: nếu khung đầu tiên đã có tướng bị
  cấm, bộ đọc lùi thêm từng 2 phút (tối đa ba lần) để không mất các lượt đầu.
- **Chỉ đọc cuối cấm chọn (mặc định của `run_unread.py` từ 13/12/2026)**: đọc từng lượt tốn khoảng 100 khung mỗi ván,
  gần 80% thời gian đọc một ván, chỉ để biết thứ tự và giây của từng lượt; người quản trị tự kéo thứ tự. Nay lượt nhìn
  thô đi ngược từ giờ bắt đầu, mỗi lần 6 khung, và dừng khi đã qua cấm chọn (đã qua 80 giây không có 6 tướng trước
  khung đầu của nó, và hai khung không thấy từ 2 tướng). Khung mịn, mỗi 6 giây, chỉ đọc từ 96 giây trước khung thô cuối
  có cấm chọn tới khi khoá (khoảng 25 khung): đủ để thấy lượt chọn cuối và lúc thẻ được xếp theo đường, điều cấm chọn
  đè camera cần để biết đường. Nếu các khung đó thấy dưới 12 tướng của ván, cấm chọn đã xong sớm hơn lượt nhìn thô
  cho biết: đọc thêm từng 60 giây trước đó, tối đa bốn lần. Kết quả có `"turnOrder": "cards"`: các lượt giữ tướng lúc
  khoá (tướng cấm theo chỗ, tướng chọn theo thẻ), không đúng thứ tự chọn và không có giây; thẻ và tên tuyển thủ như
  trước; giờ bắt đầu cấm chọn là khung thô đầu tiên thấy từ 2 tướng, và lượt nhìn thô được giữ (`coarse`) để tính
  lại. Khi ghi, ván chỉ nhận vùng cấm chọn (bắt đầu, khoá, không lượt) nếu chưa có gì, và
  đội chưa có danh sách cấm thì lấy tướng cấm đọc được (bỏ tướng đã có trong ván, tối đa 4). Cấm chọn đè camera vẫn kiểm
  tra thẻ lúc bắt đầu cấm, trên các khung thô từ giờ bắt đầu tới khung mịn đầu: thẻ đã đủ năm tướng từ khung đầu là
  hình đứng yên, không phải cấm chọn. Có phát sóng mà hình thẻ khớp kiểu camera nhưng lệch một ô (thẻ nằm theo hàng
  tướng): cách đọc camera thấy nhiều tướng hơn mà ghép tướng và tên sai người. Vì vậy khi cách đọc camera thắng, bộ đọc
  đọc tên ở khung khoá theo cả hai cách (camera, hàng tướng) và giữ cách nêu được nhiều tuyển thủ hơn; ghi chú
  `players named: …` cho biết hai con số.
- **Ván trước 2026 chỉ có mốc khoá (ADR-059, từ 13/12/2026)**: với ván trước 2026, lượt nhìn thô dừng ngay khi gặp
  cuối cấm chọn (hai khung từ 6 tướng cách nhau không quá 80 giây, hay hai khung của cấm chọn hai cột), không đi tiếp qua
  cả cấm chọn để tìm giờ bắt đầu; bớt khoảng 20 khung mỗi ván. Kết quả không có `startSecond`, chỉ có `lockedSecond`, và
  khi ghi ván chỉ nhận mốc khoá. Việc đọc thêm từng 60 giây trước khung mịn đầu vẫn như trên. Ván từ 2026 vẫn đọc cả
  hai mốc.
- **Cấm chọn hai cột (2020–2021)**: phát sóng ĐTDV 2020 và RPL 2021 vẽ cấm chọn thành hai cột dọc hai mép hình, đội
  xanh bên trái. Mỗi cột có năm hàng chọn, lấp từ trên xuống theo thứ tự chọn: trước lượt là tên tuyển thủ, sau lượt là
  ảnh tướng ở mép ngoài và tên tướng viết trên tên tuyển thủ. Tướng cấm là ảnh tròn cạnh nhãn "BAN" (giai đoạn 1 ở
  trên, giai đoạn 2 giữa hàng 3 và 4), về phía giữa hình (VN) hay về phía mép (Thái Lan). Với giải đến 2021, khi biểu
  tượng tướng không tìm ra cấm chọn, bộ đọc đọc chữ của hai cột (`column_draft.py`) trên các khung của lượt nhìn thô,
  rồi một khung mỗi 5 giây quanh các khung có cấm chọn. Lượt của một tướng chọn là khung đầu tiên tên nó hiện trong
  hàng; tướng hiện rồi bị thay ở cùng hàng là rê chuột. Sau lượt cuối, đội đổi tướng giữa các tuyển thủ: tướng giữ
  lượt của nó, còn tuyển thủ lấy theo hàng mới. Ảnh tròn được so với ảnh tướng (cả ảnh cũ), có màu, ở vài mức phóng
  to, trên khung cuối, rồi tính giây trên các khung trước; ảnh không chắc được lưu vào `faces/unread/<ván>/ban-…png`
  để người quản trị đặt tên. Ván trước 2021 thường không ghi tướng cấm: lượt cấm đọc được vẫn giữ, và khi điền cấm
  chọn, đội chưa có danh sách cấm lấy các tướng cấm trong lượt của đội (khi công bố, máy chủ đòi mọi tướng cấm trong
  lượt có trong danh sách cấm của đội).
- **Tướng ghi bằng tên, ngoại hình cũ**: ván nhập từ Liquipedia (phần lớn 2017–2019, và The Joker, Batman, Payna đến
  2023) ghi tướng bằng tên, không có mã. Bộ đọc đổi tên ra tướng trong danh mục (bỏ dấu, hoa thường, kiểu dấu nháy,
  dấu cách; bảng tên nhập của Admin; tên cũ trong lịch sử tướng như The Joker là Stuart, Batman là Kaine) để so, và khi
  ghi thì dùng đúng cách ván đó gọi tướng. Ngoài ảnh hiện tại, bộ đọc so cả ảnh đại diện cũ trong lịch sử tướng và ảnh
  người quản trị đã đặt tên (`faces/known/`). Thẻ chọn không nhận ra tướng được lưu ảnh vào `faces/unread/<ván>/`
  để người quản trị đặt tên (`faces.py`).
- **Trang bị**: theo năm của giải: từ 2026 giữ món cấp 2 và cấp 3; 2021–2025 chỉ giữ món cấp 3, đọc bảng mỗi 30 giây;
  trước 2021 không đọc trang bị, chỉ cấm chọn và tên tuyển thủ. Đọc 6 ô của mỗi hàng trên bảng tuyển thủ mỗi 15 giây. Một món mới cấp 2 hoặc 3 là một bước, ghi các món
  thành phần vừa mất, món bị thay hoặc bán, và món mua lại sau một quãng (đổi giày giữa trận là thật, đã đối chiếu khung
  hình). Bảng kết thúc ván bổ sung món mua sau lần đọc cuối. Ngoài bảng chuẩn W26, bộ đọc biết bảng chỉ số các vòng
  đầu W26 (tỉ số, vàng và trang bị hai đội ở giữa); ảnh tướng trên bảng này quá nhỏ cho bộ tìm biểu tượng nên được so
  thẳng với 10 tướng của ván tại chỗ cố định. Phù hiệu Quả cầu băng sương đặt sẵn trang bị cùng tên vào ô từ đầu ván, nên
  món này chỉ là một bước khi có từ giây 400 trở đi.
- **Giao tranh**: các mạng cách nhau không quá 20 giây là một pha, cần ít nhất 2 mạng; rồng hay Caesar lấy ngay sau đặt
  pha ở hang tương ứng.
- **Bảng người chơi trong trận** (`observer_panel.py`): từ 2020, phát sóng hiện bảng của trò chơi dọc hai mép hình, đội
  xanh bên trái, đội đỏ bên phải; mỗi người một dòng tên (thường có tên đội phía trước, như "SGP Jiro") trên một hàng
  gồm ảnh tướng ở mép ngoài, phù hiệu chính cấp 3 và phép bổ trợ. Bộ đọc lấy 10 khung trải đều trong ván (bỏ phút đầu
  và nửa phút cuối, cộng thêm các lần tạm dừng), đọc chữ trên cả dải bảng một lượt (cắt riêng từng tên thì quá nhỏ),
  rồi so ảnh dưới mỗi tên với 5 tướng của đội đó. Tướng mặc trang phục có thể không khớp ảnh nào: khi bốn tướng kia của
  đội đã rõ và chỉ còn một dòng tên là tuyển thủ của đội, tướng còn lại thuộc dòng đó. Tên được so với danh sách tuyển
  thủ của đội trong giải, bỏ tên đội phía trước, và thử lại khi bộ đọc chữ lẫn số với chữ ("NT22" là NTzz). Phù hiệu và
  phép bổ trợ được so qua phần trong suốt của biểu tượng (phù hiệu là hình vẽ trên nền bảng, phép bổ trợ hình tròn).
  Mỗi khung bỏ một phiếu; cần ít nhất 2 khung và 60% số phiếu của tướng đó đồng ý. Một tuyển thủ đọc được trên hai
  tướng cùng đội thì bỏ cả hai. Tuyển thủ chỉ điền vào ô chưa có ai (ô đã có người khác được liệt kê để xem); phép bổ
  trợ và phù hiệu chính chỉ từ 2021, điền vào ô còn trống, phù hiệu ghi là một phần của bộ (`PARTIAL`) với ghi chú
  "Phát sóng chỉ hiện phù hiệu chính cấp 3.".

- **AIC 2026** (`aic.py`): chung kết thế giới 2026 vẽ mọi màn hình theo kiểu riêng, nên có bộ đọc riêng theo chỗ cố
  định. Cấm chọn là dải mười thẻ sát đáy hình, nhận ra nhờ mép ngoài của mười thẻ mang màu hai đội; thẻ đã chọn là ảnh
  tướng của Wiki, tướng cấm xám và bị gạch chéo nên được so từng phần với ảnh tướng, bỏ hai đường chéo, và chia cho bốn
  ô của đội sao cho khớp nhất. Giữa cấm chọn và ván, hai màn hình thay nhau, mỗi người một ô xếp theo đường: một màn
  hiện đủ năm phù hiệu, một màn hiện bảng ngọc dưới dạng chỉ số tiếng Anh của từng loại ngọc. Màu cộng bộ chỉ số cho
  biết ngọc cấp 3; số viên nằm trên chấm tròn, chỉ đọc khi một màu có từ hai loại (một loại là đủ 10), chọn cách chia
  cộng lại đủ 10 và khớp rõ nhất với mẫu số trong `aic_digits.png`. Đủ năm phù hiệu hoặc đủ ba màu 10 viên thì ghi là
  `KNOWN`, thiếu thì `PARTIAL`. Trong ván, bảng tuyển thủ nằm sát đáy hình, mỗi đội năm hàng theo đường: phép bổ trợ,
  phù hiệu chính, trang bị, tên và ảnh tướng ở giữa.

## Đọc giải đang chạy trên GitHub Actions

Workflow `.github/workflows/running-tournaments.yml` đọc video của các giải đang chạy trên máy của GitHub (ADR-060).
athahub chỉ mở cho IP của chủ dự án nên máy GitHub không đọc được ván, cũng không ghi được gì lên site. Máy chủ và GitHub
để tệp cho nhau trong một bucket R2 riêng, `aov-recorder-exchange` (`exchange.py`, `r2.py`):

1. **Máy chủ gửi ván** (`aov-recorder-send.timer`, 3 giờ một lần): `exchange.py send` lấy các giải đang chạy giống bảng
   "Tự cập nhật từ YouTube" (từ 1 ngày trước ngày đầu tới 3 ngày sau ngày cuối theo giờ Việt Nam, giải không tắt "Tự đọc"),
   xuất ván của chúng như `export_games.py`, kèm danh mục Wiki cùng biểu tượng, rồi gửi lên `inbox/bundle.tar.gz`. Danh
   mục chỉ đọc lại mới ở lần gửi đầu mỗi ngày; không có ván thì không đọc danh mục; gói không đổi so với lần trước thì
   không gửi. Unit chạy ở mức ưu tiên thấp (`Nice=10`, đĩa `idle`) để không tranh với site và các luồng đọc video.
2. **GitHub đọc video** (chạy tay ở tab Actions, lịch tự chạy đang tắt), ba job nối nhau:
   - `plan`: `exchange.py fetch` lấy ván và trạng thái các lần trước, rồi `run_running.py plan` chia các video cần đọc
     (ván đã có link video, chưa có giờ bắt đầu, từ năm 2026) cho các tài khoản YouTube đã đặt cookie: video sớm nhất
     cho tài khoản 1, video sau cho tài khoản 2, rồi 3, rồi quay lại 1. Tài khoản không được chia video nào thì không
     có job.
   - `read`: một job cho mỗi tài khoản, chạy song song trên máy riêng của GitHub, mỗi job chỉ có cookie của tài khoản
     mình. `run_running.py read` đọc phần video của nó như `run_unread.py`: tối đa 6 video, nghỉ 60 giây giữa hai video,
     không mở video mới sau 240 phút. Video đang phát hay YouTube còn đang xử lý thì để lần sau. YouTube từ chối một tài
     khoản thì chỉ job đó dừng (đỏ, trang tóm tắt ghi lý do), các tài khoản khác đọc tiếp. `exchange.py store
     --account=N` giữ những gì job đó đọc trong `state/account-N.tar.gz`.
   - `fills`: chạy cả khi một tài khoản lỗi. Lấy lại ván và phần đọc của mọi tài khoản (bản mới nhất của mỗi tệp thắng),
     `run_running.py fills` chạy `patches.py` và gộp tóm tắt các tài khoản, rồi `exchange.py store` gửi `patches.jsonl`
     cùng các danh sách bên cạnh về `outbox/latest.tar.gz` và giữ kết quả đọc, lượt quét đồng hồ của các ván còn gửi
     trong `state/state.tar.gz` để lần sau không đọc lại.
3. **Người điền trên máy chủ** (bằng `root`), như `apply_fills.py` vẫn làm (trong `importer_access.sh grant`/`revoke`):

   ```bash
   cd /opt/aov-project/research/video-recorder
   set -a; . /etc/aov/recorder-exchange.env; set +a
   python3 exchange.py receive /var/lib/aov-recorder/received
   FILLS_PATCHES=/var/lib/aov-recorder/received/out/patches.jsonl FILLS_LEDGER=/var/lib/aov-recorder/fills.jsonl \
     python3 apply_fills.py check
   ```

   rồi `apply` thay cho `check`. `patches.jsonl` gồm mọi ván đã đọc của các giải còn gửi, nên lần sau sổ `fills.jsonl`
   bỏ qua ván đã điền. Ảnh thẻ chọn mà bộ đọc không nhận ra nằm trong `received/faces/unread/` (`faces.py`).

Workflow không tạo ván, không ghi tỷ số, không công bố gì: nó chỉ đọc các ván đã có (thường nhập từ Liquipedia) cùng link
video của chúng.

**Tách khỏi các luồng đọc trên máy chủ và laptop.** Các luồng đó đọc ván trước năm 2026 (ADR-059), còn workflow chỉ đọc
ván từ năm 2026 của giải đang chạy, nên hai bên không bao giờ giữ cùng một ván hay một video. Dữ liệu của bên gửi nằm
riêng trong `/var/lib/aov-recorder`, sổ điền riêng `fills.jsonl`, và `apply_fills.py` chỉ điền ô trống. Cookie của
GitHub nên là tài khoản Google khác với mọi tài khoản các luồng kia đang dùng: một tài khoản bị YouTube hỏi lại hay
đổi cookie thì chỉ phía đó dừng. Trên mỗi lần đẩy mã vào các thư mục này, workflow chỉ kiểm tra bộ đọc cài và nạp được, không cần secret.

### Cài một lần

1. **Cloudflare**: tạo bucket R2 `aov-recorder-exchange` (Standard, không custom domain, không bật `r2.dev`), rồi một R2 API
   token quyền "Object Read & Write" chỉ cho bucket đó.
2. **Secret của kho trên GitHub** (Settings → Secrets and variables → Actions). `gh secret set <TÊN>` hỏi giá trị, nên giá
   trị không nằm trong lịch sử lệnh:

   | Secret | Giá trị |
   |---|---|
   | `RECORDER_R2_ACCOUNT_ID` | Account ID của Cloudflare |
   | `RECORDER_R2_ACCESS_KEY_ID` | Access Key ID của token trên |
   | `RECORDER_R2_SECRET_ACCESS_KEY` | Secret Access Key của token trên |
   | `YT_COOKIES_B64` | base64 của `cookies.txt` (định dạng Netscape) của tài khoản YouTube thứ nhất |
   | `YT_COOKIES_B64_2`, `YT_COOKIES_B64_3` | Không bắt buộc: cookie của tài khoản thứ hai, thứ ba; có bao nhiêu tài khoản thì chia video cho bấy nhiêu job |

   ```bash
   base64 -w0 cookies.txt | gh secret set YT_COOKIES_B64 --repo TH-NDang/aov-project
   ```

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("cookies.txt")) | gh secret set YT_COOKIES_B64 --repo TH-NDang/aov-project
   ```

   Tài khoản thứ hai, thứ ba làm y như vậy với tên `YT_COOKIES_B64_2`, `YT_COOKIES_B64_3`, mỗi tài khoản một tệp cookie
   xuất riêng. Xoá secret của một tài khoản thì lần sau chia video cho các tài khoản còn lại.

   Xoá `cookies.txt` sau đó. Workflow giải mã cookie vào một tệp chỉ tài khoản của job đọc được, không in ra, xoá ở bước
   cuối dù job lỗi; yt-dlp chỉ thấy bản sao trong thư mục tạm (`ytsource.py`). Nên xuất cookie từ một cửa sổ ẩn danh rồi
   đóng cửa sổ đó, để YouTube không thay cookie, và nên dùng tài khoản Google phụ vì máy GitHub là máy trung tâm dữ liệu.
   GitHub không ghi lại cookie đã làm mới, nên cookie sẽ hết hạn: khi lần chạy dừng vì YouTube từ chối, xuất lại và đặt
   lại secret. Tên bucket khác thì đặt biến `RECORDER_R2_BUCKET` của kho (Variables).
3. **Máy chủ**: tệp `/etc/aov/recorder-exchange.env` (quyền `600`, chủ `root`) chứa `RECORDER_R2_ACCOUNT_ID=`,
   `RECORDER_R2_ACCESS_KEY_ID=`, `RECORDER_R2_SECRET_ACCESS_KEY=` của cùng token, rồi:

   ```bash
   sudo cp /opt/aov-project/infra/systemd/aov-recorder-send.* /etc/systemd/system/
   sudo systemctl daemon-reload && sudo systemctl start aov-recorder-send.service
   journalctl -u aov-recorder-send.service -n 20
   ```

   Lần gửi đầu ổn thì bật timer: `sudo systemctl enable --now aov-recorder-send.timer`. Unit đọc Wiki qua
   `https://athahub.com` và cơ sở dữ liệu qua `docker exec aov-stack-postgres-1`; khác thì đổi `AOV_WIKI`,
   `AOV_DB_CONTAINER` trong tệp env trên.

Kho mã công khai nên log của workflow ai cũng xem được: job không tải artifact nào lên, chỉ in số ván và mã video. Pull
request từ fork không nhận secret.

## Kiểm thử

```powershell
python -m unittest discover --pattern "test_*.py"
```
