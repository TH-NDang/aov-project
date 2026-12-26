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
import { ChangeKindMark, ChangeTag, ChangeTally } from "../../components/change-tag"
import { HeroGlyph } from "../../components/hero-glyph"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { changeShortWord } from "../../lib/change-short-word"
import { roleVersionChanges, sharedItemName, shopRole } from "../../lib/shop-roles"
import "./item-role-folder.css"

/**
 * A cell of the shop that holds one item's versions for several hero roles, such as the season's Light Badge, drawn as
 * one card the size of the others, so its row leaves no gap beside it. Its picture is a folder of the versions, as a
 * phone draws the apps of a folder; a press opens the list of versions with the role each is for, and choosing one
 * opens it as its own card would. Once one is open the card takes its name.
 *
 * Versions may change apart, one made stronger and another weaker. The card then marks each small picture with its own
 * change, as a phone marks the apps of a folder, counts the kinds under the name, and the list gives each version its
 * tag, so no change is hidden behind the card.
 */
export function ItemRoleFolder({ placements, selectedId, related, dimmed, onChoose }: ShopVariantCell) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const versions = placements
    .map(({ item, position }) => ({
      item,
      name: warehouseName(item, locale),
      role: shopRole(position.variant),
      kinds: cardChangeKinds(item.changeKinds),
    }))
    .sort((a, b) => (a.role?.order ?? Infinity) - (b.role?.order ?? Infinity))
  const chosen = versions.find((version) => version.item.id === selectedId)
  const prices = new Set(versions.map((version) => version.item.content.price))
  const changes = roleVersionChanges(versions.map((version) => version.kinds))
  const changed = changes.counts.size > 0
  const roles = versions.map((version) =>
    version.role ? text(version.role.label, version.role.english).toLowerCase() : version.name,
  )
  // Read aloud, each role says what changed in it when the versions went different ways.
  const spokenRoles = versions.map((version, index) =>
    changes.apart && version.kinds[0] ? `${roles[index]} ${changeShortWord(version.kinds[0], locale)}` : roles[index],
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
            `${title}: ${versions.length} bản theo vai trò (${spokenRoles.join(", ")}), chọn một bản`,
            `${title}: ${versions.length} versions by role (${spokenRoles.join(", ")}), pick one`,
          )}
        >
          <span className="shop-item-art relative shrink-0">
            <span className="wiki-role-folder-art" data-pair={versions.length === 2 ? "" : undefined}>
              {versions.slice(0, 4).map((version) => (
                <span key={version.item.id} className="wiki-role-folder-version">
                  <ItemIcon item={version.item} />
                  {changes.apart && version.kinds[0] && (
                    <span className="wiki-role-folder-badge">
                      <ChangeKindMark kind={version.kinds[0]} size={12} />
                    </span>
                  )}
                </span>
              ))}
            </span>
            {prices.size === 1 && <ItemPrice amount={versions[0]!.item.content.price} badge />}
          </span>
          <span className="min-w-0 flex-1 space-y-0.5">
            <span className="line-clamp-2 text-sm leading-tight font-semibold break-words">{title}</span>
            <span className="shop-item-summary line-clamp-3 text-sm leading-tight break-words text-muted-foreground">
              {text(`${versions.length} bản: ${roles.join(", ")}`, `${versions.length} versions: ${roles.join(", ")}`)}
            </span>
            {changes.apart ? (
              <ChangeTally kinds={changes.counts} />
            ) : (
              changes.shared.length > 0 && <WarehouseBadges kinds={changes.shared} compact />
            )}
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
              <span className="wiki-role-folder-option-text">
                <span className="wiki-role-folder-option-name">{version.name}</span>
                {version.kinds[0] ? (
                  <ChangeTag kind={version.kinds[0]} explain={false} />
                ) : (
                  changed && <span className="wiki-role-folder-option-same">{text("Không đổi", "Unchanged")}</span>
                )}
              </span>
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
