import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@aov/ui/components/public-overlay"
import type { ShopVariantCell } from "@aov/ui/components/warehouse/item-shop-graph"
import { ItemIcon } from "@aov/ui/components/warehouse/item-shop/graph-card"
import { ItemPrice } from "@aov/ui/components/warehouse/item-price"
import { cardChangeKinds, WarehouseBadges } from "@aov/ui/components/warehouse/warehouse-view"
import { warehouseName } from "@aov/ui/lib/warehouse-content"
import { cn } from "@aov/ui/lib/utils"
import { HeroGlyph } from "../../components/hero-glyph"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { sharedItemName, shopRole } from "../../lib/shop-roles"
import "./item-role-folder.css"

/**
 * A cell of the shop that holds one item's versions for several hero roles, such as the season's Light Badge, drawn as
 * one card the size of the others, so its row leaves no gap beside it. Its picture is a folder of the versions, as a
 * phone draws the apps of a folder; a press opens the list of versions with the role each is for, and choosing one
 * opens it as its own card would. Once one is open the card takes its name.
 */
export function ItemRoleFolder({ placements, selectedId, related, dimmed, onChoose }: ShopVariantCell) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const versions = placements
    .map(({ item, position }) => ({ item, name: warehouseName(item, locale), role: shopRole(position.variant) }))
    .sort((a, b) => (a.role?.order ?? Infinity) - (b.role?.order ?? Infinity))
  const chosen = versions.find((version) => version.item.id === selectedId)
  const prices = new Set(versions.map((version) => version.item.content.price))
  // A change the versions share is the cell's; versions that changed apart say so in their own pages.
  const kinds = cardChangeKinds(versions[0]!.item.changeKinds).filter((kind) =>
    versions.every((version) => version.item.changeKinds?.includes(kind)),
  )
  const roles = versions.map((version) =>
    version.role ? text(version.role.label, version.role.english).toLowerCase() : version.name,
  )
  const title = chosen?.name ?? sharedItemName(versions.map((version) => version.name))
  return (
    <div
      data-chosen={chosen ? "" : undefined}
      className={cn(
        "wiki-role-folder group/card relative flex min-h-20 w-full min-w-0 items-center gap-1 rounded-xl border bg-card p-2",
        chosen
          ? "border-primary ring-2 ring-primary/20"
          : versions.some((v) => related.has(v.item.id)) && "border-primary/40",
        dimmed && !chosen && "opacity-35 saturate-50 hover:opacity-100 hover:saturate-100",
      )}
    >
      {/* Every version's recipe lines end at this card. */}
      {versions.map((version) => (
        <span key={version.item.id} className="wiki-role-folder-node" data-item-node={version.item.id} aria-hidden />
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger
          className="shop-item-select group flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-2 focus-visible:outline-ring"
          aria-label={text(
            `${title}: ${versions.length} bản theo vai trò, chọn một bản`,
            `${title}: ${versions.length} versions by role, pick one`,
          )}
        >
          <span className="shop-item-art relative shrink-0">
            <span className="wiki-role-folder-art">
              {versions.slice(0, 4).map((version) => (
                <ItemIcon key={version.item.id} item={version.item} />
              ))}
            </span>
            {prices.size === 1 && <ItemPrice amount={versions[0]!.item.content.price} badge />}
          </span>
          <span className="min-w-0 flex-1 space-y-0.5">
            <span className="line-clamp-2 text-sm leading-tight font-semibold break-words">{title}</span>
            <span className="shop-item-summary line-clamp-3 text-sm leading-tight break-words text-muted-foreground">
              {text(`${versions.length} bản: ${roles.join(", ")}`, `${versions.length} versions: ${roles.join(", ")}`)}
            </span>
            {kinds.length > 0 && <WarehouseBadges kinds={kinds} compact />}
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          sideOffset={6}
          className="wiki-role-folder-menu"
          drawerTitle={text("Mỗi vai trò một bản", "One version for each role")}
        >
          {versions.map((version) => (
            <DropdownMenuItem
              key={version.item.id}
              className="wiki-role-folder-option"
              data-chosen={version === chosen ? "" : undefined}
              onSelect={() => onChoose(version.item.id)}
            >
              <ItemIcon item={version.item} />
              <span className="wiki-role-folder-option-name">{version.name}</span>
              {version.role && (
                <span className="wiki-role-folder-option-role">
                  <HeroGlyph name={version.role.glyph} />
                  {text(version.role.label, version.role.english)}
                </span>
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
