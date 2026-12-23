# Trang đăng nhập AOV

Theme `aov-public` dành cho hai public client `aov-wiki` và `aov-stream`, tương thích Keycloak 26.4.0
trong Compose. Mỗi client dùng mascot và bảng màu của ứng dụng. Template chỉ thay khung giao diện;
form đăng nhập, đăng ký, xác minh, MFA và khôi phục mật khẩu kế thừa Keycloak để giữ validation,
action URL và các bước xác thực. Các tính năng chỉ hiện khi realm đã bật/cấu hình tương ứng.
Riêng `delete-credential.ftl` chép form gốc của Keycloak 26.4, chỉ đổi tên hiển thị khi credential chưa đặt tên
(`otp` thành "Ứng dụng xác thực"). Bản dịch tiếng Việt có đủ các trang thiết lập ứng dụng xác thực, mã khôi phục,
nhập mã khi đăng nhập và xác nhận xóa dùng cho trang Cài đặt tài khoản (ADR-028).

Trên desktop, cột thương hiệu bám theo màn hình khi cuộn form đăng nhập/đăng ký; nội dung tự thu gọn
theo chiều cao cửa sổ. Mobile dùng một cột, giữ ô nhập và nút thao tác cao tối thiểu 44px. Form đăng ký
đặt tên/họ cùng hàng khi đủ chỗ, giữ nguyên thứ tự bàn phím và validation của Keycloak.

## Local

Compose mount theme ở chế độ chỉ đọc. Với realm đã tồn tại, chạy từ `backend/wiki-service`:

```powershell
docker compose --profile identity up -d --no-deps keycloak
$credential = Get-Credential -UserName admin
./scripts/sync-community-client.ps1 -Credential $credential
./scripts/sync-community-client.ps1 -ClientId aov-wiki -Credential $credential
```

Script đồng bộ đúng redirect URI, S256, audience, theme riêng từng client và ngôn ngữ vi/en.
Không cấp role, không bật password grant của public client và không xóa dữ liệu. Thêm
`-EnableRegistration` khi cần bật đăng ký. Realm import mới đã có cùng cấu hình.

## Triển khai

Đưa thư mục `aov-public` vào `/opt/keycloak/themes/` trong image hoặc volume của máy chủ xác thực.
Giữ ID hai public client như trên; đặt thuộc tính `login_theme=aov-public` và origin/callback/logout
chính xác theo tên miền triển khai. Dùng HTTPS. Không đặt theme này làm mặc định cho client admin.
Frontend dùng `VITE_AUTH_ISSUER`, `VITE_AUTH_CLIENT_ID` tương ứng trước khi build. Không có client
secret trong frontend. Token chỉ nằm trong bộ nhớ, giao dịch PKCE tạm trong sessionStorage.

## Theme `aov-admin`

Client `admin-aov-backend` dùng theme `aov-admin` (`login_theme=aov-admin`). Admin chỉ mở Keycloak khi đăng nhập
Google (`kc_idp_hint=google`, `ui_locales=vi`), nên người dùng chỉ gặp trang Keycloak ở vài bước sau Google: nhập mã xác
thực 2 bước, mã khôi phục, chọn cách xác minh, liên kết tài khoản. `template.ftl` vẽ các trang đó giống hộp đăng nhập của
Admin (logo AthaHub Admin, nền tối, nút vàng, font Be Vietnam Pro); form vẫn là form gốc của Keycloak. Trang nhập mã có tiêu
đề và lời dẫn riêng theo `pageId`. Bản dịch tiếng Việt nằm trong `messages_vi.properties`.

Trang lỗi (`error.ftl`) không hiện màn hình riêng mà trả một mã (`REJECTED`, `ACCOUNT_DISABLED`, `EXPIRED`, `UNKNOWN`)
về Admin, nơi hiện câu tiếng Việt:

- Đăng nhập trong popup: trang gửi mã cho cửa sổ Admin rồi tự đóng. Admin chỉ nhận mã từ đúng popup của nó, ở origin
  của Keycloak.
- Trình duyệt chặn popup: Admin chuyển cả trang sang Keycloak. Trang lỗi quay về base URL của client
  (`<PUBLIC_ORIGIN>/admin/`, dev là `http://localhost:5175/`) kèm `#google-error=<mã>`. Admin chỉ hiện lỗi khi chính
  tab đó đã bắt đầu lượt đăng nhập (`sessionStorage`), rồi xóa mã khỏi địa chỉ. Lượt thành công đi qua
  `google-complete.html`, trang này đưa người dùng về đúng trang Admin đang mở.

Realm import mới đã có hai thuộc tính này. Với realm đã tồn tại, đặt chúng một lần bằng tài khoản quản trị master, ví
dụ trong container Keycloak:

```bash
kcadm.sh update clients/<id của admin-aov-backend> -r wikiaov -s attributes.login_theme=aov-admin -s baseUrl=<PUBLIC_ORIGIN>/admin/
```

Ảnh mascot được sao chép từ asset frontend; khi đổi logo cần cập nhật bản trong `resources/img` của theme.
Màu và phông của cả hai theme lấy từ khối token ở đầu `aov-public/.../css/aov-login.css` và
`aov-admin/.../css/aov-admin.css`, chép nguyên từ `frontend/packages/ui/src/styles/tokens.css`. Không sửa tay khối
này: sau khi đổi token, chạy
`node --experimental-strip-types lint/login-theme-tokens.ts --write` trong `frontend/packages/ui`.
Sau khi sửa theme trên môi trường bật cache, triển khai lại/restart Keycloak theo quy trình vận hành.
Khi nâng Keycloak cần kiểm tra lại template kế thừa, script password visibility, đăng ký và MFA.

## Kiểm tra

`scripts/dev/test-community-setup.ps1` kiểm tra cấu hình client; `pnpm --filter @aov/ui test:auth`
từ `frontend` kiểm tra PKCE, callback lặp, state, thời hạn, đường dẫn quay lại, refresh và logout.
Kiểm tra thêm trang login/register ở vi/en, trên desktop/điện thoại và các provider thực tế đã cấu hình.
