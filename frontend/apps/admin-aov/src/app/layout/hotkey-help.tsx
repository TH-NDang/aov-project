import { useEffect, type RefObject } from "react"
import { useLocation } from "react-router"
import { Switch } from "@aov/ui/components/switch"
import { useHotkeys } from "../hotkeys"
import { Kbd, KbdGroup } from "@aov/ui/components/kbd"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@aov/ui/components/dialog"

interface Hotkey {
  keys: string[]
  action: string
  context?: string
}

const COMMON_KEYS: Hotkey[] = [
  { keys: ["Ctrl / ⌘", "/"], action: "Mở / đóng bảng phím tắt", context: "Khi không đang nhập nội dung." },
  { keys: ["Ctrl / ⌘", "K"], action: "Tìm trang và dữ liệu" },
  { keys: ["/"], action: "Tìm trong trang đang xem", context: "Trang có ô tìm kiếm; Esc để xóa." },
  { keys: ["Ctrl / ⌘", "B"], action: "Thu gọn / mở rộng menu" },
  { keys: ["Esc"], action: "Đóng popup hoặc drawer" },
]

function HotkeyList({ items }: { items: Hotkey[] }) {
  return (
    <dl className="space-y-3">
      {items.map((item) => (
        <div key={item.action} className="flex items-start justify-between gap-4">
          <dt className="min-w-0 text-sm">
            {item.action}
            {item.context && <p className="mt-0.5 text-xs text-muted-foreground">{item.context}</p>}
          </dt>
          <dd className="shrink-0">
            <KbdGroup>
              {item.keys.map((key) => (
                <Kbd key={key}>{key}</Kbd>
              ))}
            </KbdGroup>
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function HotkeyHelp({
  open,
  onOpenChange,
  triggerRef,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  triggerRef: RefObject<HTMLButtonElement | null>
}) {
  const { enabled, setEnabled } = useHotkeys()
  const { pathname } = useLocation()
  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== "/" ||
        !(event.ctrlKey || event.metaKey) ||
        event.shiftKey ||
        event.altKey ||
        event.repeat ||
        event.isComposing ||
        event.defaultPrevented
      )
        return
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]')
      )
        return
      if (document.body.style.pointerEvents === "none" && !open) return
      event.preventDefault()
      onOpenChange(!open)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [enabled, open, onOpenChange])
  const pageKeys: Hotkey[] = []
  if (["/", "/videos", "/videos/live"].includes(pathname))
    pageKeys.push(
      { keys: ["↑", "↓"], action: "Mở việc trước / việc sau" },
      { keys: ["Enter"], action: "Làm xong việc đang mở", context: "Nút chính ở cuối khung bên phải." },
      { keys: ["X"], action: "Bỏ qua hoặc để sau" },
      { keys: ["Space"], action: "Chọn nhiều việc", context: "Ở Video và Ngày ra mắt." },
      { keys: ["Ctrl / ⌘", "Z"], action: "Hoàn tác việc vừa làm" },
    )
  if (pathname === "/game-configuration")
    pageKeys.push(
      { keys: ["Ctrl / ⌘", "Enter"], action: "Lưu tướng đang mở, sang tướng sau", context: "Cả khi đang gõ." },
      { keys: ["↑", "↓"], action: "Mở tướng trước / tướng sau", context: "Khi không đang nhập nội dung." },
    )
  if (["/items", "/enchantments", "/arcana", "/spells"].includes(pathname))
    pageKeys.push(
      { keys: ["↑", "↓"], action: "Mở mục trên / mục dưới", context: "Khi đang ở trong danh sách." },
      { keys: ["Ctrl / ⌘", "Enter"], action: "Xuất bản mục đang mở", context: "Cả khi đang gõ." },
    )
  if (["/skins", "/translations"].includes(pathname))
    pageKeys.push(
      { keys: ["Enter"], action: "Xuống ô kế tiếp", context: "Shift Enter để lên ô trước." },
      { keys: ["Ctrl / ⌘", "Enter"], action: "Lưu mọi ô đã gõ", context: "Cả khi đang gõ." },
    )
  if (pathname.startsWith("/hero/"))
    pageKeys.push(
      { keys: ["Ctrl / ⌘", "Enter"], action: "Xuất bản tướng đang mở", context: "Cả khi đang gõ." },
      { keys: ["↑", "↓"], action: "Mở tướng trên / tướng dưới", context: "Khi đang ở trong danh sách tướng." },
      { keys: ["←", "→"], action: "Ảnh trước / ảnh tiếp theo", context: "Khi đang mở ảnh lớn." },
    )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="block max-h-[80svh] overflow-y-auto sm:max-w-lg"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          triggerRef.current?.focus()
        }}
      >
        <DialogTitle className="mb-2">Phím tắt</DialogTitle>
        <DialogDescription className="mb-4 text-xs">Ctrl trên Windows/Linux, ⌘ trên macOS.</DialogDescription>
        <div className="mb-4 rounded-lg border p-3">
          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm font-medium">
            Dùng phím tắt của ứng dụng
            <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Dùng phím tắt của ứng dụng" />
          </label>
          <p className="mt-2 text-xs text-muted-foreground">
            Lựa chọn được nhớ trên trình duyệt này. Các phím mặc định như Tab và Esc vẫn hoạt động.
          </p>
        </div>
        <p className="mb-4 rounded-md bg-muted p-3 text-xs text-muted-foreground">
          Trình duyệt có thể giữ Ctrl + số và Ctrl + W để điều khiển tab của trình duyệt. Khi đó dùng tổ hợp Alt thay
          thế cho tab trong admin.
        </p>
        <h3 className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">Dùng chung</h3>
        <HotkeyList items={COMMON_KEYS} />
        <div className="my-4 border-t" />
        <h3 className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">Trang đang xem</h3>
        {pageKeys.length ? (
          <HotkeyList items={pageKeys} />
        ) : (
          <p className="text-sm text-muted-foreground">Trang này chưa có phím tắt riêng.</p>
        )}
        <div className="my-4 border-t" />
        <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Sắp xếp tab</h3>
        <p className="text-sm leading-relaxed">
          Đưa focus đến tab cần di chuyển, nhấn <Kbd>Space</Kbd>, dùng <Kbd>←</Kbd> / <Kbd>→</Kbd>, rồi nhấn{" "}
          <Kbd>Space</Kbd> để thả. <Kbd>Esc</Kbd> để hủy.
        </p>
      </DialogContent>
    </Dialog>
  )
}
