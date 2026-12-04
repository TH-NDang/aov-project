import { useState, type ReactNode } from "react"
import { Check } from "lucide-react"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@aov/ui/components/command"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/popover"
import { cn } from "@aov/ui/lib/utils"
import type { PublicHero } from "@/lib/public-heroes"
import { commandFilter } from "@/lib/text"

/** A hero's face, or its initial while the list has no picture for it. */
export function HeroFace({ hero, className }: { hero: PublicHero | undefined; className?: string }) {
  return hero?.head ? (
    <img
      src={hero.head}
      alt=""
      loading="lazy"
      className={cn("size-5 shrink-0 rounded-full bg-muted object-cover", className)}
    />
  ) : (
    <span
      aria-hidden
      className={cn("grid size-5 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold", className)}
    >
      {hero?.name.slice(0, 1) ?? "?"}
    </span>
  )
}

/**
 * Picks heroes from the Wiki's list by name, with or without accents. `selected` heroes carry a tick; choosing one
 * toggles it. A single choice closes the list.
 */
export function HeroPicker({
  heroes,
  selected,
  onToggle,
  single = false,
  disabled,
  children,
}: {
  heroes: readonly PublicHero[]
  selected: readonly string[]
  onToggle: (hero: PublicHero) => void
  single?: boolean
  disabled?: boolean
  /** The trigger, a button. */
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open && !disabled} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        {children}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-0">
        <Command filter={commandFilter}>
          <CommandInput aria-label="Tìm tướng" placeholder="Tìm tướng…" />
          <CommandList className="max-h-72 overscroll-contain">
            <CommandEmpty>Không có tướng này.</CommandEmpty>
            {heroes.map((hero) => {
              const chosen = selected.includes(hero.id)
              return (
                <CommandItem
                  key={hero.id}
                  value={`${hero.name} ${hero.code}`}
                  onSelect={() => {
                    onToggle(hero)
                    if (single) setOpen(false)
                  }}
                >
                  <HeroFace hero={hero} />
                  <span className="min-w-0 flex-1 truncate">{hero.name}</span>
                  <Check className={cn("size-4", chosen ? "opacity-100" : "opacity-0")} />
                </CommandItem>
              )
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
