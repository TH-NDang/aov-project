import type { ComponentProps } from "react"
import { Checkbox } from "@aov/ui/components/checkbox"

type ConsentProps = { given: boolean; onChange: (given: boolean) => void } & Omit<ComponentProps<"label">, "onChange">

/** A voice that follows someone is only made with their word. Hidden, it keeps its place. */
export function Consent({ given, onChange, ...label }: ConsentProps) {
  return (
    <label className="mt-1 flex min-h-6 items-center gap-2.5 text-sm aria-hidden:invisible" {...label}>
      <Checkbox checked={given} onCheckedChange={(checked) => onChange(checked === true)} />
      Chủ giọng đã đồng ý cho làm giọng giống họ
    </label>
  )
}
