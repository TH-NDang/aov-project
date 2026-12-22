import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import type { HeroSort } from "../../../lib/hero-order"
import { HeroSortMark, sortName } from "./hero-sort-mark"
import "./hero-sort-select.css"

/**
 * The mark of an order before its name. On the pill a price keeps its currency's picture and the word "price" alone, so
 * the pill stays beside the title on a phone.
 */
function SortName({ sort, locale, short = false }: { sort: HeroSort; locale: string; short?: boolean }) {
  const priced = sort === "gold" || sort === "voucher"
  return (
    <>
      <HeroSortMark sort={sort} className="wiki-hero-sort-select-mark" />
      {priced && short ? (
        <>
          <span aria-hidden="true">{wikiText(locale, "Giá", "Price")}</span>
          <span className="sr-only">{sortName(locale, sort)}</span>
        </>
      ) : (
        sortName(locale, sort)
      )}
    </>
  )
}

/**
 * The order of the library: a quiet pill naming the order in force, which opens the Wiki's own menu (a bottom sheet on
 * phones). Only the orders the data can fill are offered, and the control is left out while the name is the only one.
 * `short` keeps the words "sort by" for screen readers only, where the pill shares a phone-wide row.
 */
export function HeroSortSelect({
  sorts,
  sort,
  onChange,
  short = false,
}: {
  sorts: readonly HeroSort[]
  sort: HeroSort
  onChange: (sort: HeroSort) => void
  short?: boolean
}) {
  const { locale } = useWikiContext()
  if (sorts.length < 2) return null

  const title = wikiText(locale, "Xếp theo", "Sort by")
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger className="wiki-hero-sort">
        <span className={short ? "sr-only" : "wiki-hero-sort-label"}>{title}</span>
        <span className="wiki-hero-sort-value">
          <SortName sort={sort} locale={locale} short />
        </span>
        <WikiIcon name="chevron" size={16} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="wiki-hero-sort-menu" drawerTitle={title}>
        {sorts.map((value) => (
          <DropdownMenuItem
            key={value}
            className="wiki-hero-sort-option"
            data-chosen={value === sort ? "" : undefined}
            onSelect={() => onChange(value)}
          >
            <span className="wiki-hero-sort-option-name">
              <SortName sort={value} locale={locale} />
            </span>
            {value === sort && (
              <span className="wiki-hero-sort-check">
                <WikiIcon name="check" size={18} />
                <span className="sr-only">{wikiText(locale, "Đang chọn", "Chosen")}</span>
              </span>
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
