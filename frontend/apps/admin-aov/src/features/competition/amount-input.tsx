import { useLayoutEffect, useRef, type ComponentProps } from "react"
import { Input } from "@aov/ui/components/input"
import { cn } from "@aov/ui/lib/utils"
import { formatNumber } from "@/lib/text"

/** Digits a whole amount may have and stay exact. */
const MAX_DIGITS = 15

/**
 * A whole amount of money typed the way the reader writes it, grouped as "50.000.000", so a sum of many zeros reads at
 * a glance; any character but a digit is dropped. The caret stays after the digit it followed when the grouping moves.
 */
export function AmountInput({
  value,
  onValue,
  ...props
}: Omit<ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
  value: number
  onValue: (value: number) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  // The digits before the caret after the last keystroke, to put it back once the grouping is redrawn.
  const caret = useRef<number | null>(null)
  useLayoutEffect(() => {
    const element = input.current
    if (!element || caret.current == null || document.activeElement !== element) return
    let digits = caret.current
    let at = 0
    while (at < element.value.length && digits > 0) {
      if (/\d/.test(element.value[at]!)) digits -= 1
      at += 1
    }
    element.setSelectionRange(at, at)
    caret.current = null
  })
  return (
    <Input
      {...props}
      ref={input}
      inputMode="numeric"
      autoComplete="off"
      className={cn("tabular-nums", props.className)}
      value={formatNumber(value)}
      onChange={(event) => {
        const { value: text, selectionStart } = event.target
        caret.current = text.slice(0, selectionStart ?? text.length).replace(/\D/g, "").length
        onValue(Number(text.replace(/\D/g, "").slice(0, MAX_DIGITS)) || 0)
      }}
    />
  )
}
