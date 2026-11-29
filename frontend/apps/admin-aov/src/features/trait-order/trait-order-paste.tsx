import { useState } from "react"
import { ClipboardList } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@aov/ui/components/dialog"
import { Textarea } from "@aov/ui/components/textarea"
import type { TraitOrderHero } from "./trait-order-api"
import { readPastedOrder } from "./trait-order-model"

/**
 * Takes an order written elsewhere, such as a note or a chat, as a list of hero names. The names it knows become the
 * new order; the heroes it does not name wait for a place, and the names it cannot match are listed before applying.
 */
export function TraitOrderPaste({
  traitName,
  heroes,
  nameOf,
  disabled,
  onApply,
}: {
  traitName: string
  heroes: readonly TraitOrderHero[]
  nameOf: (hero: TraitOrderHero) => string
  disabled: boolean
  onApply: (order: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const read = readPastedOrder(text, heroes, nameOf)
  const left = heroes.length - read.order.length

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        disabled={disabled}
        onClick={() => {
          setText("")
          setOpen(true)
        }}
      >
        <ClipboardList className="size-4" />
        Dán danh sách
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Dán thứ tự · {traitName}</DialogTitle>
            <DialogDescription>
              Mỗi dòng một tướng, mạnh nhất trước. Có thể ngăn bằng dấu phẩy; số thứ tự ở đầu dòng được bỏ qua.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={10}
            aria-label="Danh sách tướng"
            placeholder={"1. Florentino\n2. Nakroth\n3. Murad"}
          />
          {!!text.trim() && (
            <div className="type-meta space-y-1">
              <p>
                Nhận ra {read.order.length} tướng
                {left > 0 && ` · ${left} tướng không có trong danh sách sẽ chờ xếp`}
              </p>
              {!!read.unknown.length && (
                <p className="text-destructive">Không khớp tướng nào có đặc điểm này: {read.unknown.join(", ")}</p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Hủy
            </Button>
            <Button
              disabled={!read.order.length}
              onClick={() => {
                onApply(read.order)
                setOpen(false)
              }}
            >
              Dùng thứ tự này
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
