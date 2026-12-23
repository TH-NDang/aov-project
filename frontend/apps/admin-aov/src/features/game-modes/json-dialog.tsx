import { useState } from "react"
import { Download } from "lucide-react"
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

/** The whole content as text, for a change that runs through all of it or to carry it to another mode. */
export function JsonDialog<C>({
  content,
  file,
  read,
  onApply,
  onClose,
}: {
  content: C
  file: string
  read: (text: string) => C
  /** None for someone who may only read. */
  onApply?: (content: C) => void
  onClose: () => void
}) {
  const [text, setText] = useState(() => JSON.stringify(content, null, 2))
  const [error, setError] = useState("")
  const apply = () => {
    try {
      onApply?.(read(text))
      onClose()
    } catch (cause) {
      setError(`JSON không hợp lệ: ${cause instanceof Error ? cause.message : String(cause)}`)
    }
  }
  const download = () => {
    const link = document.createElement("a")
    link.href = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: "application/json" }))
    link.download = `${file}.json`
    link.click()
    URL.revokeObjectURL(link.href)
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Nội dung JSON</DialogTitle>
          <DialogDescription>Áp dụng xong vẫn cần lưu nháp.</DialogDescription>
        </DialogHeader>
        <Textarea
          aria-label="JSON"
          className="field-sizing-fixed min-h-[50dvh] flex-1 font-mono"
          spellCheck={false}
          readOnly={!onApply}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {error && (
          <p role="alert" className="type-body text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={download}>
            <Download /> Tải tệp
          </Button>
          {onApply && (
            <Button type="button" onClick={apply}>
              Áp dụng
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
