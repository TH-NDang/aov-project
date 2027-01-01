# AthaHub

[English](README.en.md)

Trang của người chơi Liên Quân Mobile (Arena of Valor): cẩm nang tướng, trang phục, trang bị, bản cập nhật, cùng lịch đấu,
kết quả và thống kê các giải. Bản beta dự kiến mở ngày 12/01/2027 tại [athahub.com](https://athahub.com).

> AthaHub do người hâm mộ làm, **không thuộc và không được Garena, Tencent hay ban tổ chức giải nào bảo trợ**. Tên, hình
> ảnh và nội dung của game thuộc về chủ sở hữu tương ứng.

## Trong kho có gì

| Thư mục | Nội dung |
|---|---|
| [`frontend/`](frontend/README.md) | Ba trang React + TypeScript: `aov-wiki` (cẩm nang), `aov-stream` (giải đấu, cộng đồng), `admin-aov` (biên tập) |
| [`backend/`](backend/README.md) | Hai dịch vụ Java 21 + Spring Boot: `wiki-service` (dữ liệu game), `community-service` (giải đấu, cộng đồng) |
| [`infra/`](infra/README.md) | Docker Compose chạy cả hệ thống trên một máy |
| [`research/`](research) | Công cụ Python và Node để nhập và đối chiếu dữ liệu |

Kho chỉ chứa mã. Ảnh, video và dữ liệu của trang không nằm ở đây, nên bản bạn tự chạy sẽ gần như trống.

## Chạy thử

Chỉ xem giao diện thì cần Node.js 22.12 trở lên và pnpm 11:

```sh
cd frontend
pnpm install
pnpm dev:wiki      # http://localhost:5173
pnpm dev:stream    # http://localhost:5174
```

Trang mở được khi chưa có backend, nhưng các danh sách sẽ báo lỗi tải. Muốn có dữ liệu thì chạy thêm
[wiki-service](backend/wiki-service/README.md#chạy-local) và [community-service](backend/community-service/README.md),
cần Docker và JDK 21. Muốn chạy trọn hệ thống thì xem [`infra/`](infra/README.md).

## Góp sức

Báo số liệu sai, báo lỗi hay gửi mã đều quý. Cách làm nằm trong [CONTRIBUTING.md](CONTRIBUTING.md). Thấy lỗ hổng bảo mật
thì đừng mở issue công khai, hãy theo [SECURITY.md](SECURITY.md).

## Giấy phép

Mã nguồn theo [GNU AGPL-3.0](LICENSE). Bạn được dùng, sửa và chia sẻ, kể cả để kiếm tiền. Đổi lại, nếu bạn phát hành bản
đã sửa hoặc mở nó thành trang web cho người khác dùng, bạn phải cho họ mã nguồn của bản đó theo cùng giấy phép.

Giấy phép này **không** bao gồm hình ảnh, tên và chữ của game, logo đội và giải, dữ liệu lấy từ Liquipedia, cũng như tên và
logo AthaHub. [NOTICE.md](NOTICE.md) ghi rõ từng phần thuộc về ai và theo giấy phép nào.
