import type { KeyboardEvent, Ref } from "react"
import { Pencil, Plus } from "lucide-react"
import { Link } from "react-router"
import { Button } from "@aov/ui/components/button"
import { HeroAsset } from "@/features/publishing/components/editing/hero-asset"
import { formatNumber } from "@/lib/text"
import type { BadgeGroup } from "../../api/skin-badge-groups-api"
import type { GroupOfBadges } from "./badge-library"
import "./badge-wall.css"

/** Every badge by its group: a click opens one, the pencil changes the group. */
export function BadgeWall({
  groups,
  open,
  beside,
  linkOf,
  onEditGroup,
  onAdd,
  list,
  onStep,
}: {
  groups: readonly GroupOfBadges[]
  open: string
  /** What is opened stands next to the wall. */
  beside: boolean
  linkOf: (id: string) => string
  /** None while nobody may change them. */
  onEditGroup?: (group: BadgeGroup) => void
  onAdd?: (groupId: string | null) => void
  list: Ref<HTMLDivElement>
  onStep: (event: KeyboardEvent) => void
}) {
  return (
    <div ref={list} onKeyDown={onStep}>
      {groups.map(({ group, name, badges }) => (
        <section key={group?.id ?? ""} aria-label={name} className="bdw-group">
          <header>
            <h2 className="type-label">{name}</h2>
            <span className="type-meta tabular-nums">{formatNumber(badges.length)}</span>
            {group && onEditGroup && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground"
                aria-label={`Sửa nhóm ${name}`}
                title="Sửa nhóm"
                onClick={() => onEditGroup(group)}
              >
                <Pencil />
              </Button>
            )}
            {onAdd && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground"
                aria-label={`Thêm nhãn vào ${name}`}
                title="Thêm nhãn vào nhóm này"
                onClick={() => onAdd(group?.id ?? null)}
              >
                <Plus />
              </Button>
            )}
          </header>
          <ul>
            {badges.map((badge) => (
              <li key={badge.id}>
                <Link
                  to={{ search: linkOf(badge.id) }}
                  replace={beside}
                  state={{ fromList: !beside }}
                  data-entry={badge.id}
                  aria-current={badge.id === open ? "page" : undefined}
                  className="bdw-tile"
                  // Marks of different regions share a name.
                  title={badge.code}
                >
                  <span className="bdw-art">
                    {badge.iconAssetId ? (
                      <HeroAsset id={badge.iconAssetId} alt="" frameAspectRatio={2.5} className="bdw-icon" />
                    ) : (
                      <span className="type-meta">Chưa có hình</span>
                    )}
                  </span>
                  <span className="type-label bdw-name">{badge.displayName || badge.code}</span>
                  <span className="type-meta tabular-nums">{formatNumber(badge.skinCount)} trang phục</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
