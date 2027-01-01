# Góp sức cho AthaHub

[English below](#english)

## Báo số liệu sai hoặc báo lỗi

Mở một [issue](https://github.com/TH-NDang/aov-project/issues/new/choose) và chọn mẫu phù hợp. Với số liệu sai, hãy kèm nguồn:
ảnh chụp trong game, bài của Garena hoặc video trận đấu. Lỗ hổng bảo mật thì theo [SECURITY.md](SECURITY.md).

## Gửi mã

1. Với thay đổi lớn, mở issue trao đổi trước để bạn không mất công làm phần sẽ không được gộp.
2. Fork kho, tạo nhánh từ `main`, rồi bật hook một lần cho mỗi bản clone: `git config core.hooksPath .githooks`.
3. Đọc [AGENTS.md](AGENTS.md). Đó là quy ước chung cho cả người lẫn máy: cách chia thư mục, đặt tên, viết test.
4. Chạy phần kiểm tra của nơi bạn sửa:

   | Nơi sửa | Lệnh |
   |---|---|
   | `frontend/` | `pnpm format:check && pnpm typecheck && pnpm lint && pnpm test` |
   | `backend/wiki-service/`, `backend/community-service/` | `./mvnw verify` trong thư mục của dịch vụ, cần Docker |
   | `research/` | `python -m unittest discover --pattern "test_*.py"` trong thư mục của công cụ |

5. Mở pull request vào `main`. Tiêu đề và commit viết bằng tiếng Anh theo Conventional Commits, ví dụ
   `fix(fe/aov-wiki): ...`. Phần mô tả viết tiếng Việt hay tiếng Anh đều được. Sửa giao diện thì kèm ảnh trước và sau, cả
   trên điện thoại.

## Những thứ không đưa vào kho

- Hình, video, âm thanh của game, ảnh chụp người thật, logo đội. Ảnh của trang nằm ở kho ảnh riêng, không nằm trong git.
- Khóa, mật khẩu, tệp `.env`, dữ liệu người dùng.
- Mã, hình hoặc chữ của người khác khi chưa rõ giấy phép. Nếu được phép dùng, ghi thêm một dòng vào [NOTICE.md](NOTICE.md).

## Giấy phép của phần bạn góp

Khi gửi pull request, bạn xác nhận mình có quyền gửi phần đó và đồng ý phát hành nó theo [AGPL-3.0](LICENSE), cùng giấy phép và
phần cho phép thêm trong [NOTICE.md](NOTICE.md) như cả dự án. Bạn vẫn giữ bản quyền phần mình viết.

## Cư xử

Nói về mã và số liệu, không công kích người viết. Bình luận xúc phạm, quấy rối hoặc quảng cáo sẽ bị xóa, người tái phạm sẽ bị
chặn.

---

## English

**Wrong data or a bug.** Open an [issue](https://github.com/TH-NDang/aov-project/issues/new/choose) with the form that fits. For
wrong data, add the source: a screenshot of the game, a post of the publisher or a video of the match. For a security problem,
follow [SECURITY.md](SECURITY.md).

**Code.** Talk about a large change in an issue first. Fork, branch from `main`, turn the hooks on once per clone
(`git config core.hooksPath .githooks`), read [AGENTS.md](AGENTS.md), run the checks from the table above for the part you
changed, then open a pull request into `main`. Titles and commits are in English and follow Conventional Commits, such as
`fix(fe/aov-wiki): ...`. A change of the interface needs pictures from before and after, on a phone too.

**Keep out of the repository:** artwork, video or sound of the game, photos of people, team logos, keys, passwords, `.env` files,
data of users, and work of others whose licence is not clear. Work you may use gets a line in [NOTICE.md](NOTICE.md).

**Licence of what you send.** By opening a pull request you confirm that you have the right to send it, and you agree to
release it under the [AGPL-3.0](LICENSE) with the additional permission in [NOTICE.md](NOTICE.md), like the rest of the
project. You keep the copyright of what you wrote.

**Conduct.** Talk about the code and the data, not about the person. Insults, harassment and advertising are removed, and people
who repeat them are blocked.
