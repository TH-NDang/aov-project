import { confirmDiscard } from "@/components/confirm-dialog"
import { formatNumber } from "@/lib/text"
import { leavingPage, useLeaveGuard } from "./use-leave-guard"
import { useUnloadWarning } from "./use-unload-warning"

/** Asks before a page is left with something typed on it that is not saved yet, or while it is being saved. */
export function useTypedGuard({
  count,
  unit,
  saving,
  drop,
}: {
  count: number
  /** What is counted, such as a cell or a translation. */
  unit: string
  saving: boolean
  drop: () => void
}) {
  const held = count > 0 || saving
  const ask = async () => {
    const leave = await confirmDiscard({
      title: `Còn ${formatNumber(count)} ${unit} chưa lưu`,
      description: "Lưu trước khi rời trang, hoặc bỏ phần đã gõ.",
      confirmLabel: "Bỏ và rời trang",
    })
    if (leave) drop()
    return leave
  }
  useLeaveGuard(leavingPage(held), ask)
  useUnloadWarning(held)
}
