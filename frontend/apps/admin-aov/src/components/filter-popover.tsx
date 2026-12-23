import type { ReactNode } from "react"
import { SlidersHorizontal } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"

/** The filters a list needs now and then, behind one button that shows when some are on. */
export function FilterPopover({
  label = "Lọc",
  count,
  onClear,
  align = "start",
  children,
}: {
  label?: string
  /** How many filters are on. */
  count: number
  onClear: () => void
  align?: "start" | "end"
  children: ReactNode
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="icon"
          variant={count ? "secondary" : "ghost"}
          className="relative shrink-0"
          aria-label={count ? `${label}, đang chọn ${count}` : label}
          title={label}
        >
          <SlidersHorizontal aria-hidden />
          {count > 0 && <span aria-hidden className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align={align}
        collisionPadding={16}
        className="max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-2rem)] space-y-4 overflow-y-auto"
        aria-label={`Bộ ${label.toLowerCase()}`}
      >
        {children}
        <Button type="button" size="sm" variant="ghost" disabled={!count} onClick={onClear}>
          Xóa bộ lọc
        </Button>
      </PopoverContent>
    </Popover>
  )
}

/** One filter with a few choices drawn as buttons; choosing the active one again takes the filter off. */
export function FilterChoices<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly (readonly [T, ReactNode])[]
  value: string
  onChange: (value: T | "") => void
}) {
  return (
    <fieldset>
      <legend className="type-label mb-2">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([option, name]) => (
          <Button
            key={option}
            type="button"
            size="sm"
            variant={option === value ? "secondary" : "outline"}
            aria-pressed={option === value}
            onClick={() => onChange(option === value ? "" : option)}
          >
            {name}
          </Button>
        ))}
      </div>
    </fieldset>
  )
}
