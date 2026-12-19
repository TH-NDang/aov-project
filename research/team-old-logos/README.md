# Logo cũ của các đội từ Liquipedia

51 logo cũ của 30 đội, lấy từ mục Gallery > Logos trên trang đội của Liquipedia ngày 16/12/2026. Chúng được đưa vào
Media rồi ghi vào `formerLogos` của từng đội, để trang đội trên Stream có mục "Logo cũ"
(xem "Logo cũ của đội" trong [04-QUAN-LY-THI-DAU-VA-PAGE.md](../../backend/docs/04-QUAN-LY-THI-DAU-VA-PAGE.md)).

## Dữ liệu

- `old-logos.json`: mỗi đội có mã đội trên site (`code`), tên và trang đội trên Liquipedia, và các logo, cũ trước. Mỗi logo có tên file trong zip, SHA-256, chú thích gốc (`caption`), trang tệp trên Liquipedia (`filePage`)
  và phần đã đọc từ chú thích: `label` (tên đội hồi đó khi chú thích nêu, như Monori Bacon), `usedFrom`, `usedUntil`.
- "prior to October 3rd, 2018" thành `usedUntil` `2018-10-03`; "(2020-22)" thành 2020 đến 2022. Logo "New Logo" bắt đầu từ
  ngày logo trước nó thôi dùng. Logo AWC có `label` "AWC" và năm của giải.
- Tên đội hồi đó chỉ ghi khi chú thích nêu. Tên trong tên file (như GIGABYTE Marines của GAM Esports, Swing Phantom
  của Saigon Phantom) không được coi là tên đội.
- `maybeCurrent: true`: logo có thể là logo đội đang dùng (Bacon Time từ 2023, logo "New Logo", logo AWC 2021). Khi
  nhập, logo nào giống logo hiện tại của đội thì bỏ, vì mục "Logo cũ" chỉ giữ logo đội đã thôi dùng.
- Bikertopia Esports trên Liquipedia là đội `bro-esports` trên site. Một số đội AWC dùng chung ảnh AWC 2021
  (Team Thailand và Thailand Wildcard, …): ảnh chỉ tải lên một lần theo SHA-256, mỗi đội ghi riêng.
- Ảnh không nằm trong repo; zip `logo-doi-cu-liquipedia.zip` do chủ dự án tải.

## Bản quyền và ghi nguồn

Liquipedia ghi các logo có bản quyền, có thể là nhãn hiệu, và dùng theo fair use: ảnh độ phân giải thấp, chỉ để nhận ra
đúng đội. Site dùng chúng đúng như vậy. Mỗi ảnh lên Media với nguồn "Liquipedia" (loại cộng đồng) là trang tệp của ảnh,
kèm chú thích gốc; `sourceUrl` của logo cũ cũng là trang tệp đó, nên trang đội hiện "Nguồn: liquipedia.net".

## Nhập

Nhập chạy trong Admin đã đăng nhập, sau khi bản có `formerLogos` đã triển khai:

1. Đọc từng đội theo `code`, bỏ logo `maybeCurrent` giống logo hiện tại của đội.
2. Tải mỗi ảnh còn lại lên Media một lần theo SHA-256 (loại `OTHER`).
3. Ghi `formerLogos` của đội theo thứ tự trong `old-logos.json` (cũ trước), giữ nguyên phần còn lại của bản ghi.

Đội đã có `formerLogos` thì không ghi lại. Muốn gỡ, ghi `formerLogos` rỗng cho đội qua API; ảnh vẫn ở Media.
