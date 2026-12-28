# Bảng thuật ngữ Việt–Anh

Dùng cho bản tiếng Anh của Wiki, Stream và của nội dung kho (`en-US`). Một khái niệm chỉ có một cách gọi tiếng Anh ở cả
giao diện lẫn nội dung; khi thêm chuỗi mới hãy tra bảng này trước.

## Nguyên tắc

- **Tên riêng trong game** (tướng, kỹ năng, trang phục, trang bị, ngọc, phù hiệu, phụ trợ, chế độ chơi) dùng tên trong bản
  tiếng Anh của Arena of Valor khi kiểm chứng được. Không tự dịch tên riêng: mục chưa kiểm chứng giữ tên tiếng Việt và
  nằm trong danh sách chờ duyệt.
- **Thuật ngữ chung** (chỉ số, vai trò, đường, hiệu ứng) dùng đúng chữ của bản tiếng Anh. Tên chỉ số viết hoa chữ đầu mỗi
  từ như trong game (`Attack Damage`), kể cả khi đứng trong mô tả.
- **Mô tả dài** dịch từ nội dung tiếng Việt của dự án, giữ nguyên con số, cơ chế và thẻ định dạng (`<color=…>`, `<muted>`).
- **Phụ trợ** theo cùng khuôn với bản tiếng Việt ([QUY-UOC-VIET.md](QUY-UOC-VIET.md), mục 5): mỗi tác dụng một dòng, rồi
  `Stores a charge every 45 seconds, up to 2 charges.` nếu có dự trữ, cuối cùng là `Cooldown: 90 seconds.`
- **Không dịch**: bài viết và bình luận của người dùng, tên đội, tên tuyển thủ.
- **Tên giải** trên Stream chỉ đổi những chữ có sẵn ở cả hai ngôn ngữ (`src/lib/event-words.ts`): mùa trong năm (Đông 2026,
  Winter 2026), hạng mục (Thăng hạng, Promotion) và hệ thống giải có hai tên thật (Đấu Trường Danh Vọng, Arena of Glory).
  Tên tắt của hệ thống giải là một cho mọi ngôn ngữ: AOG (không ghi ĐTDV), AIC, APL, RPL, GCS. Tên đã công bố nằm trong tooltip; tìm kiếm nhận cả hai cách gọi.
- Nguồn đối chiếu là các trang tra cứu ghi lại bản tiếng Anh của game, chưa phải tài liệu của nhà phát hành:
  [danh sách trang bị](https://samurai-gamers.com/arena-of-valor/aov-items-list/),
  [danh sách ngọc](https://samurai-gamers.com/arena-of-valor/arcana-list/),
  [danh sách phụ trợ](https://samurai-gamers.com/arena-of-valor/talent-list/),
  [bảng thuật ngữ](https://samurai-gamers.com/arena-of-valor/glossary/),
  [đường Dark Slayer](https://samurai-gamers.com/arena-of-valor/top-dark-slayer-lane/),
  [đường Abyssal Dragon](https://samurai-gamers.com/arena-of-valor/bot-lane-guide/). Đối chiếu ngày 13/11/2026.
- Tên riêng đã đối chiếu và tên còn chờ duyệt (trang bị, nội tại, phụ trợ, phù hiệu, ngọc, tướng, tên chiêu) nằm ở
  [TEN-RIENG-VIET-ANH.md](TEN-RIENG-VIET-ANH.md), kèm nguồn của từng nhóm.

Cột "Nguồn": **G** = có trong nguồn đối chiếu ở trên; **D** = cách dịch của dự án cho từ thông dụng, không phải tên riêng.

## Các mục của Wiki

| Tiếng Việt                                   | Tiếng Anh                           | Nguồn |
| -------------------------------------------- | ----------------------------------- | ----- |
| Tướng                                        | Hero                                | G     |
| Kỹ năng, chiêu                               | Ability                             | G     |
| Nội tại                                      | Passive                             | G     |
| Chiêu 1, chiêu 2, chiêu 3                    | Ability 1, Ability 2, Ability 3     | D     |
| Chiêu cuối                                   | Ultimate                            | G     |
| Danh hiệu (của tướng)                        | Title                               | G     |
| Trang phục                                   | Skin                                | G     |
| Bậc (trang phục)                             | Tier                                | D     |
| Kho trang bị                                 | Armory                              | G     |
| Trang bị                                     | Equipment (tên mục), item (một món) | G     |
| Phù hiệu                                     | Enchantment                         | G     |
| Bảng ngọc, ngọc                              | Arcana                              | G     |
| Phụ trợ                                      | Talent                              | G     |
| Chế độ chơi                                  | Game mode                           | D     |
| Thuật ngữ                                    | Glossary (trang), term (một mục)    | D     |
| Ghi chú cập nhật                             | Patch notes                         | D     |
| Bản cập nhật, phiên bản                      | Patch                               | D     |
| Mùa                                          | Season                              | D     |
| Thị trường dữ liệu                           | Game market                         | D     |
| Tăng sức mạnh / Giảm sức mạnh                | Buff / Nerf                         | D     |
| Điều chỉnh / Làm lại / Sửa lỗi               | Adjustment / Rework / Fix           | D     |
| Cân bằng / Mới / Đã gỡ                       | Balance / New / Removed             | D     |
| Nhãn ngắn trên thẻ: Tăng / Giảm / Điều chỉnh | Buff / Nerf / Tweak                 | D     |

## Vai trò và vị trí

| Tiếng Việt      | Tiếng Anh           | Viết tắt | Nguồn |
| --------------- | ------------------- | -------- | ----- |
| Đỡ đòn          | Tank                |          | G     |
| Đấu sĩ          | Warrior             |          | G     |
| Sát thủ         | Assassin            |          | G     |
| Pháp sư         | Mage                |          | G     |
| Xạ thủ          | Marksman            |          | G     |
| Trợ thủ         | Support             |          | G     |
| Đường Caesar    | Dark Slayer lane    | DSL      | G     |
| Rừng, đi rừng   | Jungle              | JUG      | G     |
| Đường giữa      | Mid lane            | MID      | G     |
| Đường Rồng      | Abyssal Dragon lane | ADL      | G     |
| Hỗ trợ (vị trí) | Support             | SUP      | G     |

"Caesar" là tên tiếng Việt của Dark Slayer và "Rồng" là Abyssal Dragon, nên không viết "Caesar lane" hay "Dragon lane".

## Chỉ số

| Tiếng Việt                    | Tiếng Anh                                         | Nguồn                |
| ----------------------------- | ------------------------------------------------- | -------------------- |
| Công vật lý                   | Attack Damage (AD)                                | G                    |
| Công phép                     | Ability Power (AP)                                | G                    |
| Máu, máu tối đa               | HP, Max HP                                        | G                    |
| Năng lượng, năng lượng tối đa | Mana, Max Mana                                    | G                    |
| Giáp                          | Armor                                             | G                    |
| Giáp phép                     | Magic Defense                                     | G                    |
| Tốc đánh                      | Attack Speed                                      | G                    |
| Tốc chạy                      | Movement Speed                                    | G                    |
| Giảm hồi chiêu                | Cooldown Speed                                    | G                    |
| Tỷ lệ chí mạng                | Critical Chance                                   | G                    |
| Sát thương chí mạng           | Critical Damage                                   | G                    |
| Hút máu                       | Life Steal                                        | G                    |
| Hút máu phép                  | Magic Life Steal                                  | G                    |
| Xuyên giáp                    | Armor Pierce                                      | G                    |
| Xuyên giáp phép               | Magic Pierce                                      | G                    |
| Hồi máu/5s                    | HP/5s                                             | G ("HP +30 / 5 sec") |
| Hồi năng lượng/5s             | Mana/5s                                           | G                    |
| Kháng hiệu ứng                | Resistance                                        | G                    |
| Thuộc tính chủ đạo            | Main attribute (Main Attribute khi là tên chỉ số) | D                    |
| Tầm đánh                      | Attack Range                                      | D                    |
| Hồi chiêu                     | Cooldown                                          | G                    |
| Tiêu hao năng lượng           | Mana cost                                         | D                    |
| Cấp tướng / cấp chiêu         | Hero level / ability level                        | D                    |

## Sát thương và hiệu ứng

| Tiếng Việt                             | Tiếng Anh                                                                                                      | Nguồn |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ----- |
| Sát thương vật lý / phép / chuẩn       | Physical damage / magic damage / true damage                                                                   | G     |
| Đánh thường                            | Normal attack                                                                                                  | G     |
| Đòn đánh cường hóa                     | Enhanced attack                                                                                                | D     |
| Chí mạng                               | Critical hit                                                                                                   | G     |
| Khống chế                              | Control effect, crowd control (CC)                                                                             | G     |
| Choáng                                 | Stun                                                                                                           | G     |
| Làm chậm                               | Slow                                                                                                           | G     |
| Hất tung                               | Knock up                                                                                                       | D     |
| Đẩy lùi                                | Knock back                                                                                                     | D     |
| Câm lặng                               | Silence                                                                                                        | G     |
| Áp chế                                 | Suppress                                                                                                       | D     |
| Trói chân                              | Root                                                                                                           | D     |
| Đóng băng                              | Freeze                                                                                                         | D     |
| Khiêu khích                            | Taunt                                                                                                          | D     |
| Miễn khống                             | Control immunity                                                                                               | D     |
| Miễn thương                            | Damage reduction khi có tỉ lệ ("10% miễn thương" = "10% damage reduction"); damage immunity khi miễn hoàn toàn | D     |
| Vô địch, bất khả xâm phạm              | Invincible                                                                                                     | D     |
| Không thể bị chọn làm mục tiêu         | Untargetable                                                                                                   | D     |
| Hóa đá                                 | Petrify                                                                                                        | D     |
| Tụ lực                                 | Charge up                                                                                                      | D     |
| Giải khống                             | Cleanse                                                                                                        | D     |
| Lá chắn                                | Shield                                                                                                         | G     |
| Hồi máu, hồi phục                      | Heal, recovery                                                                                                 | G     |
| Giảm hồi máu                           | Healing reduction                                                                                              | D     |
| Thiêu đốt                              | Burn                                                                                                           | G     |
| Ẩn thân, tàng hình / lộ diện           | Stealth / reveal                                                                                               | D     |
| Bùa lợi / bùa hại                      | Buff / debuff                                                                                                  | G     |
| Cộng dồn, tầng                         | Stack                                                                                                          | G     |
| Dấu ấn                                 | Mark                                                                                                           | D     |
| Dịch chuyển, lướt                      | Dash (lướt), blink (dịch chuyển tức thời)                                                                      | D     |
| Nội tại duy nhất                       | Unique Passive                                                                                                 | G     |
| Kích hoạt duy nhất, kích hoạt chủ động | Unique Active                                                                                                  | G     |

## Bản đồ và trận đấu

| Tiếng Việt                                  | Tiếng Anh                                   | Nguồn |
| ------------------------------------------- | ------------------------------------------- | ----- |
| Caesar                                      | Dark Slayer                                 | G     |
| Rồng                                        | Abyssal Dragon                              | G     |
| Trụ                                         | Tower                                       | G     |
| Nhà chính                                   | Core                                        | G     |
| Lính                                        | Minion                                      | G     |
| Xe công thành / Lính siêu cấp               | Siege Minion / Super Minion                 | G     |
| Quái rừng                                   | Monster (trong mô tả viết "jungle monster") | G     |
| Tế đàn                                      | Altar                                       | D     |
| Hồi máu (nút hồi phục có sẵn của mọi tướng) | Restore                                     | G     |
| Bụi cỏ                                      | Brush                                       | D     |
| Cổng dịch chuyển                            | Portal                                      | D     |
| Vàng                                        | Gold                                        | G     |
| Giao tranh                                  | Team fight                                  | G     |
| Hạ gục / bị hạ / hỗ trợ                     | Kill / death / assist (K/D/A)               | G     |

## Kho trang bị

| Tiếng Việt                                                            | Tiếng Anh                                 | Nguồn                                          |
| --------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------- |
| Nhóm Công / Phép / Thủ                                                | Attack / Magic / Defense                  | G                                              |
| Nhóm Tốc chạy / Đi rừng / Phụ trợ                                     | Movement / Jungling / Support             | G                                              |
| Công thức ghép                                                        | Recipe                                    | D                                              |
| Giá                                                                   | Price                                     | D                                              |
| Ngọc đỏ / tím / xanh                                                  | Red / Purple / Green Arcana               | G                                              |
| Cấp ngọc I, II, III                                                   | Level 1, 2, 3                             | G                                              |
| Bộc phá                                                               | Execute                                   | G                                              |
| Cấp cứu                                                               | Heal                                      | G                                              |
| Gầm thét                                                              | Roar                                      | G                                              |
| Ngất ngư                                                              | Daze                                      | G                                              |
| Thanh tẩy                                                             | Purify                                    | G                                              |
| Tốc biến                                                              | Flicker                                   | G                                              |
| Tốc hành                                                              | Sprint                                    | G                                              |
| Trừng trị                                                             | Punish                                    | G                                              |
| Cấm trụ                                                               | Disrupt                                   | G                                              |
| Suy nhược                                                             | Enfeeble                                  | chờ duyệt: chưa thấy trong nguồn đối chiếu     |
| Bất tử, Lá chắn sinh mệnh                                             | —                                         | chờ duyệt                                      |
| Vực Hỗn Mang / Tháp Quang Minh / Rừng Nguyên Sinh / Thành Khởi Nguyên | Lokheim / Veda / Afata / League of Humans | G (xác định qua các phù hiệu thuộc từng nhánh) |

Tên trang bị, ngọc, phù hiệu và tên chiêu của tướng được ghi ở [TEN-RIENG-VIET-ANH.md](TEN-RIENG-VIET-ANH.md), không lặp lại
ở đây.

## Chế độ chơi và Cờ Liên Quân

Tên chế độ lấy từ dữ liệu nên giữ nguyên; bảng này chỉ dành cho chữ của giao diện.

| Tiếng Việt                                                    | Tiếng Anh                               |
| ------------------------------------------------------------- | --------------------------------------- |
| Chế độ giải trí                                               | Casual mode                             |
| Cẩm nang                                                      | Guide                                   |
| Bách khoa                                                     | Encyclopedia                            |
| Quân cờ                                                       | Unit                                    |
| Phe / Nghề                                                    | Faction / Class                         |
| Đội hình                                                      | Lineup                                  |
| Chủ lực                                                       | Carry                                   |
| Bàn cờ / hàng chờ                                             | Board / bench                           |
| Hàng đầu / hàng giữa / hàng sau                               | Front row / middle row / back row       |
| Sao (1 sao, 2 sao)                                            | Star (1-star, 2-star)                   |
| Hiệp / giai đoạn                                              | Round / stage                           |
| Đối kháng / đánh quái                                         | PvP round / monster round               |
| Máu (của người chơi)                                          | HP                                      |
| Huy hiệu, ấn                                                  | Emblem                                  |
| Giá (quân cờ)                                                 | Cost                                    |
| Chúc phúc                                                     | Blessing                                |
| Thường / Huyền thoại (Sử thi) / Truyền thuyết (bậc chúc phúc) | Common / Epic / Legendary               |
| Nhiệm vụ                                                      | Quest                                   |
| Đầu trận / giữa trận / cuối trận                              | Early game / mid game / late game       |
| Dễ / vừa / khó                                                | Easy / medium / hard                    |
| Thích / lưu đội hình                                          | Like / save lineup                      |
| Đội hình đề xuất / đội hình cộng đồng                         | Recommended lineups / community lineups |

## Thi đấu (Stream)

| Tiếng Việt                    | Tiếng Anh                          |
| ----------------------------- | ---------------------------------- |
| Giải đấu                      | Tournament                         |
| Hệ thống giải                 | Tournament circuit                 |
| Mùa giải                      | Season                             |
| Vòng loại                     | Qualifier                          |
| Vòng bảng                     | Group stage                        |
| Vòng tròn                     | Round robin                        |
| Loại trực tiếp                | Single elimination                 |
| Vòng loại trực tiếp           | Playoffs                           |
| Suất đi tiếp                  | Advancing spot                     |
| Nhánh thắng / nhánh thua      | Upper bracket / lower bracket      |
| Tứ kết / bán kết / chung kết  | Quarterfinals / semifinals / final |
| Chung kết tổng                | Grand final                        |
| Trận, loạt đấu                | Match (một loạt BO3, BO5, BO7)     |
| Ván                           | Game                               |
| Đội, đội tuyển                | Team                               |
| Tuyển thủ                     | Player                             |
| Huấn luyện viên               | Coach                              |
| Đội hình (thành viên của đội) | Roster                             |
| Đội hình ra sân               | Lineup                             |
| Cấm chọn                      | Draft                              |
| Cấm / chọn                    | Ban / pick                         |
| Đội xanh / đội đỏ             | Blue side / red side               |
| Thắng / thua                  | Win / loss                         |
| Tỉ số                         | Score                              |
| Lịch thi đấu                  | Schedule                           |
| Kết quả                       | Results                            |
| Bảng xếp hạng                 | Standings                          |
| Tổng giải thưởng              | Prize pool                         |
| Vô địch / á quân              | Champion / runner-up               |
| Trực tiếp                     | Live                               |
| Thời lượng                    | Duration                           |
| Ban tổ chức                   | Organizer                          |

## Cộng đồng và tài khoản (Stream)

| Tiếng Việt                                         | Tiếng Anh                                     |
| -------------------------------------------------- | --------------------------------------------- |
| Bảng tin                                           | Feed                                          |
| Đang được nói tới                                  | Talked about                                  |
| Xem tiếp                                           | Up next                                       |
| Tự phát                                            | Autoplay                                      |
| Nhà sáng tạo vừa đăng                              | New from creators                             |
| Kênh chính thức                                    | Official channels                             |
| Khám phá                                           | Explore                                       |
| Trang (của tổ chức, đội, tuyển thủ)                | Page                                          |
| Tổ chức                                            | Organization                                  |
| Bài viết                                           | Post                                          |
| Bình luận                                          | Comment                                       |
| Thích                                              | Like                                          |
| Theo dõi / đang theo dõi / người theo dõi          | Follow / following / followers                |
| Thông báo                                          | Notifications                                 |
| Chính thức                                         | Official                                      |
| Kênh chính thức                                    | Official channel                              |
| Nội dung cũ (video đăng trước khi tướng đổi chiêu) | Outdated                                      |
| Phát trực tiếp                                     | Go live                                       |
| Quản lý trang                                      | Manage page                                   |
| Đại diện (của trang)                               | Representative                                |
| Quản trị chính / biên tập viên / kiểm duyệt viên   | Owner / editor / moderator                    |
| Lời mời                                            | Invitation                                    |
| Hồ sơ                                              | Profile                                       |
| Tài khoản                                          | Account                                       |
| Đăng nhập / đăng xuất                              | Sign in / sign out                            |
| Ảnh đại diện / ảnh bìa                             | Avatar / cover image                          |
| Múi giờ / định dạng ngày / tiền tệ / ngôn ngữ      | Time zone / date format / currency / language |

## Thao tác chung

| Tiếng Việt             | Tiếng Anh                     |
| ---------------------- | ----------------------------- |
| Lưu / hủy / xóa / sửa  | Save / cancel / delete / edit |
| Thử lại                | Retry                         |
| Đang tải…              | Loading…                      |
| Xem thêm / thu gọn     | Show more / show less         |
| Tìm kiếm               | Search                        |
| Lọc / bỏ lọc           | Filter / clear filters        |
| Tất cả                 | All                           |
| Đóng                   | Close                         |
| Chưa có …              | No … yet                      |
| Chưa tải được …        | … could not be loaded         |
| Chưa xác định, chưa rõ | Unknown                       |
