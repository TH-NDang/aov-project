import type { ReactElement } from "react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import { DropdownMenuShortcut } from "@aov/ui/components/dropdown-menu"
import type { Line } from "@/model/project"
import { useEditor } from "./use-editor"

/** What can be done with a line besides writing and playing it. */
export function LineMenu({
  line,
  children,
  onOpen,
}: {
  line: Line
  children: ReactElement
  onOpen?: (open: boolean) => void
}) {
  const { project, player, split, merge, remove, translate } = useEditor()
  const isLast = project.lines.at(-1)?.id === line.id
  const inside = player.time > line.start + 0.3 && player.time < line.end - 0.3
  return (
    <DropdownMenu onOpenChange={onOpen}>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52" drawerTitle="Câu này">
        <DropdownMenuItem onSelect={() => translate(line.id)}>Dịch lại</DropdownMenuItem>
        <DropdownMenuItem disabled={!inside} onSelect={() => split(line.id)}>
          Tách ở chỗ đang phát
          <DropdownMenuShortcut className="dub-key">S</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem disabled={isLast} onSelect={() => merge(line.id)}>
          Gộp với câu sau
          <DropdownMenuShortcut className="dub-key">M</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => remove(line.id)}>
          Xóa câu
          <DropdownMenuShortcut className="dub-key">Delete</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
