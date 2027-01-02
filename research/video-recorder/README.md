# Ghi trận từ video

Đọc ván đấu từ video phát sóng trên YouTube: thứ tự cấm chọn, giờ bắt đầu và tạm dừng của ván trong video, lối đi
trang bị của từng tuyển thủ theo thời gian, tên tuyển thủ trên thẻ chọn tướng và trên bảng người chơi trong trận
(kèm phép bổ trợ và phù hiệu chính), các pha giao tranh và mục tiêu mỗi đội lấy. Kết quả chỉ điền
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
| `RECORDER_FIGHT_FRAMES` | Thư mục các khung hình giữ lại để đọc giao tranh | `cache/fights` trong `RECORDER_DATA` |
| `YOUTUBE_COOKIES_KEEP` | Đặt trên VPS (file cookie là bản sao riêng, gắn đọc-ghi): sau mỗi lần gọi thành công, cookie YouTube vừa làm mới được ghi đè lại vào file, mỗi lần một tiến trình | không ghi lại |
| `YTDLP_JS_RUNTIME` | Trình chạy JavaScript yt-dlp dùng (`node` hoặc `deno`) | `node` |

File cookie không bao giờ được in ra hay chép vào repo: mỗi lần gọi yt-dlp chỉ thấy một bản sao trong thư mục tạm, xoá
ngay sau đó. Dùng nhẹ tay: mỗi lần một luồng, nghỉ giữa các video (`--rest`).

## Các bước

| Lệnh | Làm gì |
|---|---|
| `python scan.py <videoId>` | Đọc đồng hồ trận mỗi 60 giây video, tìm các ván, giờ bắt đầu (đồng hồ 0:00) và tạm dừng, ghép với ván trong cơ sở dữ liệu theo thời lượng |
| `python run_build.py <videoId> [--games=id,...]` | Đọc lối đi trang bị của các ván đã có giờ bắt đầu. Bảng trang bị đứng lệch vài điểm ảnh so với các khung đã biết, hoặc chỉ hiện từng lúc, thì khung được dời tới chỗ đọc được nhiều món nhất, mỗi đội một cột riêng, rồi đặt lại theo đúng chỗ các món đang đứng; lệch nguyên một ô hay nguyên một hàng cũng được dời về (`board_fit.py`) |
| `python run_many.py "<tên giải>" ... [--rest=20]` | Như trên cho mọi ván có giờ bắt đầu của các giải; chạy lại thì bỏ qua ván đã đọc |
| `python run_unread.py <videoId> [--games=id,...] [--parts=draft,build,panel]` | Ván chưa ghi: tìm giờ bắt đầu, đọc cuối lượt cấm chọn (`RECORDER_DRAFT=turns` để đọc cả thứ tự), tên tuyển thủ trên thẻ, lối đi trang bị và bảng người chơi trong trận; `--parts` chỉ đọc lại các phần đó, giữ các phần khác của lần trước. Chạy lại một video dừng giữa chừng (hết bộ nhớ, YouTube từ chối) thì bỏ qua các ván đã đọc xong |
| `python run_panel.py "<tên giải>" ... [--rest=20] [--limit=N]` | Ván đã có giờ bắt đầu và thời lượng (ghi tay hay lần đọc trước): chỉ đọc bảng người chơi trong trận, ra `out/panel/<ván>.json`; chạy lại thì bỏ qua ván đã đọc |
| `python run_band.py <videoId> [--games=id,...] [--again]` | Đấu Trường Danh Vọng từ nửa sau mùa Đông 2026: đọc bảng ngọc chiếu ở đáy hình đầu ván (`arcana_band.py`), giữ các khung có bảng trong `out/band/frames/<ván>/` và ra `out/band/<ván>.json`; chạy lại thì bỏ qua ván đã đọc. `--kept` đọc lại các khung đã giữ, không tải video |
| `python run_stats.py <videoId> [--games=id,...] [--again]` | Ván 2026: tìm bảng thống kê chiếu sau khi ván kết thúc (`end_stats.py`, ADR-061), đọc số của hai đội và của từng tuyển thủ, giữ các khung có bảng cùng chữ đã đọc trong `out/stats/frames/<ván>/` và ra `out/stats/<ván>.json`; chạy lại thì bỏ qua ván đã đọc. `--kept` đọc lại các khung đã giữ (dùng chữ đã lưu, không đọc chữ lại), không tải video |
| `python run_finals_mvp.py <videoId> [--game=id] [--until=3000] [--again]` | Trận chung kết: tìm người nhận FMVP trong phần trao giải sau ván cuối (`finals_mvp.py`), ra `out/finals_mvp/<ván>.json` kèm các khung hình để người quản trị xem lại; không ghi gì vào giải |
| `python export_games.py <file> "<tên giải>" ...` | Trên laptop: xuất các ván của các giải, kèm giờ loạt trận và đội hình hai đội (cả người ngồi trong ván mà đội hình của giải bỏ sót), cho `RECORDER_GAMES` |
| `python derive.py <file kết quả> ...` | Tính lại lối đi từ dữ liệu thô đã lưu, không tải lại video |
| `python run_fights.py "<tên giải>" ... [--rest=20] [--limit=N] [--kept] [--again]` | Giao tranh và mục tiêu (trụ, Rồng, Tà thần, boss) của các ván đã có giờ bắt đầu mà chưa có: đọc tỉ số, các ô đếm và bản đồ nhỏ trên một khung mỗi 15 giây, ra `out/fights/<ván>.json`. Ván đã có khung giữ sẵn (kể cả do `run_build.py` giữ) thì không tải gì; `--kept` chỉ đọc các ván đó; chạy lại thì bỏ qua ván đã đọc. `--kept --again` đọc lại cả ván đã đọc khi bộ đọc tốt hơn hay thống kê cuối ván mới có |
| `python fights_all.py <thư mục kết quả cũ>` | Giao tranh từ các lần tỉ số mạng tăng trong kết quả đọc trước đây |
| `python patches.py` | Gom mọi kết quả thành `out/patches.jsonl`: mỗi ván một dòng các phần có thể điền. Ô tuyển thủ mà dữ liệu ván ghi cho người khác với video được liệt kê vào `out/seat_conflicts.jsonl` (kèm nguồn: thẻ chọn hay bảng trong trận) để người quản trị xem, không sửa. Ván tìm thấy trong video được ghép với ván trong dữ liệu theo thời lượng nên có thể ghép nhầm: khi phần lớn tướng đọc được trên thẻ chọn (ít nhất 6) không có trong lượt chọn của ván ghi, ván đó không được điền gì và được liệt kê vào `out/wrong_records.jsonl`; riêng khi bảng trong trận vẫn thấy từ 6 tuyển thủ của hai đội trên đúng tướng của ván ghi thì chỉ bỏ phần cấm chọn |
| `python apply_fills.py check\|apply [giải]` | Trên VPS: điền phần còn trống vào ván thật, có sổ ghi để chạy tiếp. Phần điền được nắn theo quy tắc của máy chủ: mỗi món chỉ một lần trong lối lên đồ (lần mua lại bị bỏ), tối đa 6 món giữ cuối trận, giao tranh và tạm dừng nằm trong thời lượng ván, giây của lượt cấm chọn không lùi và nằm trước giờ bắt đầu, tướng của đội hình phải có trong lượt chọn của đội. Ván máy chủ vẫn từ chối vì nội dung được ghi vào `ledger.refused.jsonl` và giữ nguyên; lỗi khác (quyền, xung đột phiên bản) dừng lần chạy. Lần ghi sau dùng sổ riêng (`FILLS_LEDGER`) và chỉ ra sổ các lần trước (`FILLS_EARLIER`, cách nhau bằng `:`): phần nào lần trước đã điền vào một ván thì không điền lại, để phần người quản trị đã xoá vẫn trống. Giao tranh và mục tiêu đọc lại tốt hơn (`again`) chỉ thay bản cũ khi ván còn giữ đúng những gì lần đọc trước đã ghi; ai đã sửa hay xoá thì giữ nguyên |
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
  Ảnh trang bị của Wiki sắc hơn nhiều so với ô chỉ khoảng 27 điểm ảnh trên video, nên được làm mờ trước khi so. Game đã
  vẽ lại một số món (khiên hỗ trợ có ba kiểu hình qua các năm) và đã gỡ một số món khác; bộ đọc so cả ảnh cũ mà Wiki
  giữ, cả các món đã gỡ trong danh sách của những bản cập nhật cũ, và cả ảnh trung bình lấy từ các buổi phát trong
  `RECORDER_DATA/items/known/<id món>/*.png`. Ảnh lấy từ video chỉ giữ ở máy, không đưa vào Git. Hàng của tướng đã bị hạ
  hiện màu xám được so theo độ sáng. Hai món càng giống nhau thì khoảng cách điểm cần có giữa chúng càng nhỏ.
  Ô chưa đủ chắc nhưng nhiều lần đọc liền nhau đều nghiêng về cùng một món thì vẫn được nhận là món đó.
  Người chơi có đổi dạng khiên hỗ trợ giữa trận, nên một danh sách có vài khiên nâng cấp khác nhau là bình thường.
  Đo ngày 01/01/2027 trên 62 ván từ 2021 đến 2026 không dùng để chỉnh bộ đọc (13.585 ô có món): đọc đúng 98,7%, để ngờ
  1,0%, sai 0,2%. Mọi chỗ sai đều là khiên hỗ trợ và đã có thêm ảnh mẫu sau lần đo. Bộ đọc trước đó đọc đúng 70% trên
  cùng các khung hình.
- **Giao tranh** (`kill_score.py`, `score_line.py`, `fights.py`, `small_map.py`, ADR-102): từ một khung mỗi 15 giây.
  Đồng hồ và số mạng hai đội ở đỉnh hình được cắt ra, tô đen trên nền trắng rồi đưa thẳng cho bộ đọc chữ (bộ tìm chữ
  hay bỏ sót số một chữ số). Có ba kiểu: "7 - 2" ở giữa; thanh của chính trò chơi, số xanh và số đỏ hai bên "VS"; hai số
  đó sát chữ "KILL". Thanh của trò chơi chỉ có một kiểu chữ nên chữ số còn được so thêm với mẫu (`score_digits.txt`).
  Số mạng chỉ tăng, nên từ các lần đọc của một ván, bộ đọc tìm dãy không giảm ít mâu thuẫn nhất: một số đọc sai lẻ loi
  hay bị hình che không thành mạng. Tổng mạng trong thống kê cuối ván (của đủ năm người, không thì của đội) được dùng để chốt số cuối,
  nên các mạng sau khung cuối cũng được tính. Số của đội trên bảng của giải Đài Loan (`DOUBTED`) không dùng: số 8 ở đó đôi
  khi bị đọc thành 9 hay 1.
  Mỗi mạng nằm giữa khung cuối còn số cũ và khung đầu có số mới, lấy điểm giữa. Các mạng cách nhau không quá 24 giây là
  một pha, cần ít nhất 2 mạng; pha mở 8 giây trước mạng đầu như các pha ghi tay. Chỗ đánh là nơi tướng hai đội đứng gần
  nhau nhất trên bản đồ nhỏ quanh lúc có mạng: bản đồ được tìm theo hình con sông ở góc trái trên, tướng theo vòng xanh,
  đỏ, hay lục (tướng mà camera đi theo). Không có bản đồ thì rồng hay Caesar lấy ngay sau đặt pha ở hang tương ứng.
  Khung có đồng hồ lệch giờ là chiếu lại, bị bỏ. Các phần của khung cần cho việc này (thanh tỉ số, bản đồ nhỏ, bảng đáy)
  được giữ trong `cache/fights/<ván>/`, khoảng 85 KB một khung, cả khi `run_build.py` đọc trang bị; đọc lại không cần
  tải video. Đo ngày 02/01/2027 trên 1.972 khung của 242 ván thuộc 7 giải 2025–2026: trên 98% số đọc được khớp diễn biến
  ván. Giả lập khung mỗi 15 giây trên 854 ván từng đọc dày cho 88% số pha có đúng các mạng như khi đọc dày.
- **Mục tiêu** (`counters.py`, ADR-110): trụ, Rồng, Tà thần và boss mỗi đội đã lấy, từ các ô đếm hai bên đồng hồ của cùng
  các khung đó. Chỗ của từng ô ghi trong `ROWS`, theo kiểu thanh và theo giây của ván: thanh riêng của AIC và của Đấu
  Trường Danh Vọng mở thêm ô boss lúc 15:00 và đẩy các ô khác ra ngoài; thanh của trò chơi cộng boss vào ô Tà thần, nên
  Tà thần từ 15:00 là boss. Số đếm khớp cả ván một lượt như số mạng. Ván có ô đọc được ở dưới 60% số khung thì không ghi
  mục tiêu nào; nhật ký có tỉ lệ đọc được của từng ô (`counters`). Trụ
  đổ sau khung cuối lấy từ thống kê cuối ván (`sure_towers`): khoảng một phần sáu số bảng tính nhà chính là một trụ của đội
  thắng, nên trụ cuối của đội thắng bị bỏ khi nó có thể là nhà chính. Ván đã có giao tranh mà thiếu mục tiêu được đọc lại khi
  còn khung giữ sẵn, không tải video vì mục tiêu. Dịch vụ từ trước ADR-110 không nhận `BOSS`: cập nhật nó trước khi
  chạy `apply_fills.py`.
- **Bảng người chơi trong trận** (`observer_panel.py`): từ 2020, phát sóng hiện bảng của trò chơi dọc hai mép hình, đội
  xanh bên trái, đội đỏ bên phải; mỗi người một dòng tên (thường có tên đội phía trước, như "SGP Jiro") trên một hàng
  gồm ảnh tướng ở mép ngoài, phù hiệu chính cấp 3 và phép bổ trợ. Bộ đọc lấy 10 khung trải đều trong ván (bỏ phút đầu
  và nửa phút cuối, cộng thêm các lần tạm dừng), đọc chữ trên cả dải bảng một lượt (cắt riêng từng tên thì quá nhỏ),
  rồi so ảnh dưới mỗi tên với 5 tướng của đội đó. Năm ảnh tướng của một đội đứng thẳng cột, nên một ảnh khớp rõ (từ 0,75)
  cho biết chỗ của bốn ảnh kia, và mỗi hàng chỉ được so tại chỗ đó. Năm hàng của bảng cách đều nhau: dòng chữ của đài phát
  ở phía trên hay dưới bảng không đúng nhịp đó thì bỏ. Một hàng đứng yên một độ cao suốt ván, nên điểm khớp được lấy trung
  bình qua các khung, rồi cả năm hàng được chia cho năm tướng một lượt sao cho tổng điểm cao nhất; hàng nào đổi sang tướng
  khác mà tổng điểm gần như không giảm thì để trống. Nhờ vậy tướng mặc trang phục, vốn không khớp ảnh nào, vẫn được nhận
  nhờ bốn tướng còn lại. Đo ngày 02/01/2027 trên 143 ván từ 2021 đến 2026: cả 1.355 hàng đọc được đều có tướng, 1.273
  hàng khớp tuyển thủ đang ghi, 80 hàng chưa ghi tuyển thủ, và ở 2 hàng khác thì khung hình cho thấy chỗ ghi cũ sai.
  Nhiều đài viết tên đội đỏ bằng màu đỏ sẫm mà bộ tìm chữ bỏ sót. Khi một bên chưa đủ năm dòng, dải bảng được đọc thêm
  lần nữa trên kênh màu sáng nhất; hàng vẫn thiếu thì lấy độ cao của đội bên kia (hai bảng đứng đối xứng) và chỉ nhận khi
  ảnh tướng ở đó khớp rõ, nên một hàng không đọc được tên vẫn có phép bổ trợ và phù hiệu.
  Bảng của game cắt ảnh tướng sát mặt hơn ảnh của Wiki; ảnh cắt từ buổi phát để so thêm nằm trong
  `RECORDER_DATA/panel-heads/known/<id tướng>/*.png`, chỉ giữ ở máy, không đưa vào Git. Tên được so với danh sách tuyển
  thủ của đội trong giải, bỏ tên đội phía trước, và thử lại khi bộ đọc chữ lẫn số với chữ ("NT22" là NTzz).
  Phát sóng năm 2020 và đầu 2021 lật ngang ảnh tướng của đội đỏ, nên với đội đỏ bộ đọc so cả ảnh đã lật và giữ chiều hợp
  hơn cho cả bảng.
  Từ cuối 2022 phù hiệu chính đứng ngay cạnh ảnh tướng. Hình của Wiki được vẽ lên màu nền của bảng rồi mới so, vì nếu chỉ
  so phần bên trong hình thì khiên, quạt sáng và kim cương cùng màu vàng gần như không phân biệt được. Trước đó mỗi đài tự
  vẽ phù hiệu trong một vòng tròn ở chỗ riêng (mép trong của bảng, ngoài bảng, hay phía ngoài ảnh tướng), có giải năm 2021
  không hiện phù hiệu. Khi chỗ cạnh ảnh tướng đọc được chưa tới một nửa số hàng, bộ đọc tìm vòng tròn quanh các hàng ở vài
  khung, và chỉ nhận một chỗ khi đủ nhiều hàng cùng có phù hiệu rõ ở đó. Ảnh cắt từ vòng tròn của các đài nằm trong
  `RECORDER_DATA/emblems/known/<id phù hiệu>/*.png`, cũng chỉ giữ ở máy. Phù hiệu và phép game đã gỡ (như Cả lợi và hại đầu
  năm 2021) được lấy từ danh sách của các bản cập nhật cũ. Phép bổ trợ là biểu tượng tròn ở chỗ cố định
  cạnh mặt tướng nên chỉ so phần trong vòng tròn tại chỗ đó, nhờ vậy đọc được cả khi phép đang hồi (biểu tượng tối đi dưới
  một vòng mảnh). Biểu tượng này trên sóng nhỏ hơn ảnh tướng khá nhiều (0,6 đến 0,86 cạnh ảnh tướng); thiếu cỡ nhỏ thì
  Thanh tẩy bị bỏ trống hoặc nhận nhầm. Không suy phép từ vị trí: người đi rừng không phải lúc nào cũng cầm Trừng trị, một đội có thể có hai
  người cầm, và hai tuyển thủ có thể đổi vai trò cho nhau trong một ván. Không đọc được thì để trống.
  Phép bổ trợ chỉ so với các phép Wiki có ở bản cập nhật đang áp dụng trong khu vực của ván vào ngày ván đấu: Thanh tẩy
  trên sóng có nền xanh đậm, khác ảnh nền xanh lá của Wiki, nên khi so với mọi phép nó hay bị nhận là Dịch chuyển, phép
  chỉ có từ bản 29/09/2026. Cấm trụ và Bất tử đã gỡ mà Wiki chưa biết ngày, nên không nằm trong danh sách của bản nào; bộ
  đọc lấy chúng từ kho lưu của Wiki và so ở mọi bản, vì các giải năm 2021 có Cấm trụ và thiếu nó thì ô đó bị nhận là Bộc
  phá. Không biết ngày, bản hay không đọc được Wiki thì so với mọi phép.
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

- **Bảng trong ván của Đấu Trường Danh Vọng mùa Đông 2026** (`aic.py`: `DTDV_BOARD`, `DTDV_MIDDLE_BOARD`,
  `DTDV_BIG_BOARD`): mùa này vẽ ba kiểu bảng tuyển thủ sát đáy hình qua các vòng, đọc như bảng AIC ở chỗ cố định của
  từng kiểu. Từ năm 2026 bộ đọc thử mọi kiểu bảng và lấy kiểu đọc ra nhiều tuyển thủ nhất; khi đã biết đội hình hai đội,
  kiểu nào chỉ khớp dưới 3 tên là bảng khác (các kiểu có thể vẽ ảnh tướng ở cùng chỗ). Chưa đủ 10 người thì đọc cả bảng
  bên hông và giữ bên cho nhiều hơn. Kiểu bảng có ảnh tướng ở giữa không đọc phép bổ trợ (biểu tượng quá nhỏ, Trừng trị
  bị lẫn với Dịch chuyển); kiểu bảng lớn chỉ đọc tên tuyển thủ (Trừng trị bị lẫn với Cấp cứu, Trói buộc với Đấu khí hay
  Thần quang).

- **Bảng trong ván của AIC 2026 Wildcard** (`aic.py`: `AIC_WILDCARD_BOARD`): phù hiệu chính nhỏ nằm trên cấp tướng ở mép
  ngoài, rồi vàng và điểm, tên trên thanh máu, chiêu cuối rồi phép bổ trợ, trang bị, ảnh tướng ở giữa (cùng chỗ với kiểu
  bảng giữa của Đấu Trường Danh Vọng). Phù hiệu ở đây chỉ khoảng 14 điểm ảnh nên ngoài hình dạng còn so màu
  (`emblem_hue`): chỉ so với các phù hiệu cùng màu với giữa ô, màu lưng chừng giữa hai nhánh thì bỏ trống.

- **Bảng ngọc Đấu Trường Danh Vọng** (`arcana_band.py`): từ nửa sau mùa Đông 2026, khoảng 20 đến 45 giây sau khi ván
  bắt đầu, một dải ở đáy hình hiện bảng ngọc của một đội rồi của đội kia, mỗi người một cột theo đường: ảnh tướng,
  đường, tên, rồi ba hàng đỏ, tím, xanh. Khung có dải được nhận ra nhờ phần nền giống nhau ở mọi dải
  (`arcana_band.png`, kênh alpha đánh dấu các điểm đó). Mỗi hàng có một hoặc hai loại ngọc, mỗi loại ghi tên các chỉ
  số bằng tiếng Việt: chữ đọc được (bỏ dấu) được so với tên các ngọc cấp 3 cùng màu trong kho, kể cả cách viết tắt của
  dải ("Tỉ lệ chí mạng", "ST chí mạng", "Máu"), và số dòng phải đúng số chỉ số của loại đó, đứng giữa hàng. Số viên
  trên chấm xanh quá nhỏ cho bộ đọc chữ, nên hàng có hai loại được chia sao cho cộng lại đủ 10 và khớp rõ nhất với mẫu
  số trong `arcana_band_digits.png`. Đội là đội có ít nhất ba tên tuyển thủ trên dải; tướng theo ảnh, còn lại theo
  đường của dữ liệu ván. Danh sách ngọc được tải lại mỗi ngày (`catalog.arcana`), vì bản lưu của danh mục không cập
  nhật ngọc mới. `patches.py` lấy các ngọc này làm phần điền `arcana`, chỉ vào ô còn trống.

- **Bảng thống kê cuối ván** (`end_stats.py`, ADR-061): mọi giải 2026 chiếu một bảng sau khi ván kết thúc, ngay lập tức
  (RPL) hoặc sau phần chiếu lại và bình luận (tới khoảng 350 giây). `run_stats.py` xem các khung khoá từ 10 giây trước
  giờ kết thúc tới 480 giây sau, đọc chữ ở giữa hình thu nhỏ một nửa; khung nào có cột chữ K/D/A, GOLD và ít nhất bốn
  chữ (TOWER, DRAGON, SLAYER, BOSS) là bảng. Kiểu chữ của GCS Mùa Xuân 2026 làm bộ đọc thấy K/D/A thành R/D/A, nên cách
  đọc đó cũng được tính. Ván sau trong cùng video được xem từ 40 giây trước chỗ bảng của ván trước.
  Mỗi khung bảng được đọc cả hình và bốn phần tư phóng to; tối đa bốn khung. Số của đội đứng cùng hàng với chữ, đội trái
  bên trái, đội phải bên phải; vàng ghi đủ (`47,942`, `28.337`) hoặc theo nghìn (`46.2k`). Tuyển thủ là các dòng ba số
  K/D/A, chia hai cột năm hàng; sát thương gây ra và nhận vào là hai số theo nghìn đứng cùng một khoảng cách với hàng
  của mọi tuyển thủ (trên hàng ở bảng này, dưới ở bảng khác). Một số được đọc nhiều lần (hai cỡ, các phần tư): chỉ lần
  đọc có chữ k hoặc dấu thập phân được tính, vì bộ đọc hay nhầm chữ k thành số 1, và các lần đọc phải khớp nhau. Ở bảng
  mà số đứng cuối thanh, chỗ của số phải theo độ lớn của nó. Khung đọc được dưới 60% số sát thương thì bỏ cả sát thương
  của khung đó: chữ số nghiêng của Đấu Trường Danh Vọng Mùa Xuân 2026 bị đọc sai (112k thành 12k) mà các khung vẫn khớp
  nhau. Các khung bỏ phiếu: một số chỉ được giữ khi quá nửa số khung đọc ra nó và ít nhất hai khung. K/D/A của hai đội
  phải đối nhau (hạ gục bên này là số chết bên kia), K/D/A năm tuyển thủ phải cộng đúng của đội; khi chỉ một hàng có
  cách đọc khác (ở một khung nào đó) làm tổng khớp thì lấy cách đọc đó, không thì bỏ. Đội và tuyển thủ theo tên trong
  đội hình; một tên đọc sai thì lấy người còn lại trong năm người ván ghi; đội không có đội hình trong dữ liệu vẫn được
  số của đội. Bộ đọc chữ không thấy một chữ số đứng riêng ở một số bảng (trụ, Rồng, Tà thần của Mùa Xuân), các ô đó để
  trống.

  TEPL chiếu bảng riêng của đài thay cho bảng trên: dải VICTORY và DEFEAT ở trên cùng (nhận ra ở dải đó, thu nhỏ một
  nửa), dưới là hai cột năm tuyển thủ. Trang đầu ghi K/D/A và vàng của từng người (`0 / 4 / 4 / 4692`, đôi khi bộ đọc
  mất một dấu gạch), trang sau ghi sát thương gây ra và nhận vào đủ số (`41870`), cột trái là gây ra. Một số của hàng
  phải được ít nhất hai lần đọc trong khung cho ra; lần đọc K/D/A bắt đầu xa chỗ bắt đầu của cột là đã mất số đầu nên
  bị bỏ. Mỗi trang được bỏ phiếu trên các khung của chính trang đó, và khung được đọc tới khi cả hai trang đã hiện
  (tối đa tám khung). Bảng không có hàng của đội: K/D/A của đội là tổng của năm người và K/D/A hai đội phải đối nhau,
  vàng của đội để trống; vàng của từng người vào `gold` của tuyển thủ. `apply_fills.py` điền `sideStats` và
  `playerStats` vào đội và ghế của tuyển thủ chưa có thống kê.
- **FMVP của trận chung kết** (`finals_mvp.py`, tìm bằng `finals_look.py`): phần trao giải đến sau ván cuối từ vài phút
  tới gần một giờ, và phát sóng nói tên FMVP theo hai cách. Một là một khung chữ có cả tên giải lẫn tên người ("FINAL
  MVP", dưới là "SRY", ở AIC 2026). Hai là tấm séc ghi "FMVP OF PRO LEAGUE", còn tên người hiện thật lớn trên màn hình
  sân khấu cách đó vài giây (RPL 2026). `run_finals_mvp.py` xem khung khoá thu nhỏ mỗi 5 giây; gặp chữ của giải, hoặc
  tên một tuyển thủ đứng một mình, thì đọc kỹ mỗi 2 giây quanh đó, và dừng khi đã chắc. Khung chỉ có tên một tuyển thủ
  của hai đội mới tính; khung có nhiều tên là đội hình hay bảng điểm. Chữ nhỏ (dưới 3,3% chiều cao khung) bỏ qua, vì đó
  là tên trên áo của những người đứng chụp ảnh. Tên đứng cùng khung với chữ của giải có sức nặng bằng ba khung khác. Tên
  phải đọc được ở ít nhất ba khung và ít nhất gấp đôi người thứ hai mới ghi là chắc: ở chung kết ĐTDV Mùa Đông 2026, một
  khán giả giơ bảng viết tay "FMVP SINDHU" lướt qua đúng một khung. Tên trên màn hình sân khấu có khi đọc sai vài chữ
  ("TEAWWV" là Deawwy): khi không đọc rõ tên nào, chương trình gợi ý người có tên giống nhất và luôn ghi là chưa chắc.
  MVP của một ván, một vòng hay cả mùa là giải khác nên không tính. Người trùng tên với một chữ trong tên giải ("Summer"
  ở RPL Summer) không nhận ra được bằng cách này.

## Ảnh mẫu

Bốn ảnh mẫu (`arcana_band.png`, `arcana_band_digits.png`, `aic_digits.png`, `punish_upgraded.png`) cắt từ màn hình game và
sóng giải nên không nằm trong git. Kéo về đúng chỗ cạnh các tệp `.py` từ bộ tệp nguồn `anh-cong-cu-doc-anh`, chạy trong
`frontend/apps/admin-aov` khi backend dev đang chạy với R2:

```sh
pnpm sources:sync pull --collection anh-cong-cu-doc-anh --to ../../../research --apply
```

Thiếu ảnh thì bộ đọc dừng và báo tên ảnh thiếu (`kept_pictures.py`), không âm thầm bỏ qua phần đó; các kiểm thử cần ảnh
tự bỏ qua, kể cả trên GitHub. Sửa bố cục thì kéo ảnh về rồi chạy kiểm thử trên máy. Ảnh mẫu mới: thêm vào bộ bằng
`sources:sync push`, không đưa vào git.

## Kiểm thử

```powershell
python -m unittest discover --pattern "test_*.py"
```
