import { CheckCircle2, ChevronDown, ChevronUp, CircleAlert } from "lucide-react"
import { cn } from "@aov/ui/lib/utils"
import type { MediaRole } from "@/lib/hero-types"
import type { Request } from "@/lib/api/publishing-api"
import type { CharacterImageEntry } from "../../api/character-image-api"
import type { HeroImageRow, OwnerImages } from "../../model/hero-image-rows"
import { imageRoles } from "../../model/character-image-viewer-data"
import { SkinBadgeLabel } from "../badges/skin-badge-label"
import { MediaCode } from "../library/media-code"
import { imageRoleLabels } from "./character-image-detail"
import { HeroAsset } from "@/features/publishing/components/editing/hero-asset"
import { ImageSlotButton, roleRatios } from "./image-slot"

export type OpenHeroImage = (row: HeroImageRow, entry: CharacterImageEntry, role: MediaRole) => void

function GapMark({ missing }: { missing: number }) {
  return missing ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-(--aov-warning-soft) px-2 py-0.5 text-xs font-medium text-(--aov-warning)">
      <CircleAlert aria-hidden className="size-3.5" />
      Thiếu {missing} ảnh
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-(--aov-success)">
      <CheckCircle2 aria-hidden className="size-3.5" />
      Đủ ảnh
    </span>
  )
}

/** A skin's portrait in the closed card's row, a dashed frame when it has none. */
function SkinPeek({ skin }: { skin: OwnerImages }) {
  const portrait = skin.slots.PORTRAIT!.main.assetId
  return portrait ? (
    <HeroAsset id={portrait} frameAspectRatio={roleRatios.PORTRAIT} className="h-16 shrink-0 rounded-md" />
  ) : (
    <span
      className="h-16 shrink-0 rounded-md border border-dashed border-(--aov-warning)/60 bg-(--aov-warning-soft)"
      style={{ aspectRatio: roleRatios.PORTRAIT }}
    />
  )
}

/** A skin as a small card: its cover on top, the portrait set into the cover's lower corner. */
function SkinCard({
  row,
  skin,
  locale,
  request,
  onOpen,
}: {
  row: HeroImageRow
  skin: OwnerImages
  locale: string
  request: Request
  onOpen: OpenHeroImage
}) {
  const cover = skin.slots.SPLASH!
  const portrait = skin.slots.PORTRAIT!
  const missing = [portrait, cover].filter((slot) => !slot.main.assetId).length
  return (
    <li className="relative min-w-0 overflow-hidden rounded-lg border bg-card">
      <ImageSlotButton
        slot={cover}
        ownerName={skin.name}
        inset
        className="w-full rounded-none focus-visible:ring-inset"
        onOpen={() => onOpen(row, cover.main, "SPLASH")}
      />
      <div className="relative min-h-16 py-2 pr-2 pl-[3.75rem] sm:pl-[4.25rem]">
        <ImageSlotButton
          slot={portrait}
          ownerName={skin.name}
          className="absolute -top-7 left-2 w-11 ring-2 ring-card sm:w-[3.25rem]"
          onOpen={() => onOpen(row, portrait.main, "PORTRAIT")}
        />
        <p className="line-clamp-2 text-sm leading-5 font-medium break-words" title={skin.name}>
          {skin.name}
        </p>
        <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          {skin.rarityCode && (
            <span className="min-w-0 max-w-full [&_div]:text-xs">
              <SkinBadgeLabel code={skin.rarityCode} locale={locale} request={request} artOnly />
            </span>
          )}
          {missing > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-(--aov-warning)">
              <CircleAlert aria-hidden className="size-3.5" />
              Thiếu {missing}
            </span>
          )}
        </div>
      </div>
    </li>
  )
}

/**
 * One hero with all its images: head, portrait and cover of the hero side by side, then its skins as cards when
 * opened. Every image opens the viewer, where the main image is chosen, added or taken out of the draft.
 */
export function HeroImageCard({
  row,
  expanded,
  locale,
  request,
  onToggle,
  onOpen,
}: {
  row: HeroImageRow
  expanded: boolean
  locale: string
  request: Request
  onToggle: (header: HTMLElement) => void
  onOpen: OpenHeroImage
}) {
  const { group, hero } = row
  const panelId = `hero-images-${group.heroId}`
  return (
    <li className="min-w-0 rounded-xl border bg-card" aria-label={`Ảnh ${group.name}`}>
      <div
        data-hero-identity={group.code}
        className={cn(
          "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 rounded-xl p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:px-4 lg:grid-cols-[minmax(10rem,15rem)_auto_minmax(0,1fr)] lg:gap-x-5",
          // Phones keep the header in the flow: the three images make it too tall to pin.
          expanded && row.skins.length > 0 && "rounded-b-none border-b bg-card sm:sticky sm:top-0 sm:z-10",
        )}
      >
        <div className="min-w-0 space-y-1">
          <h2 className="type-section-title truncate">{group.name}</h2>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 type-meta">
            <MediaCode value={group.code} label="Mã tướng" plain />
            <span>
              Bản {group.revision.revisionNo} ({group.revision.state === "DRAFT" ? "nháp" : "đã xuất bản"})
            </span>
          </div>
          <GapMark missing={row.missing} />
        </div>
        {row.skins.length === 0 ? (
          <span className="flex min-h-11 items-center self-start px-2 text-sm whitespace-nowrap text-muted-foreground sm:order-last sm:self-center">
            Chưa có trang phục
          </span>
        ) : (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={panelId}
            aria-label={`${expanded ? "Thu gọn" : "Mở"} trang phục của ${group.name}`}
            onClick={(event) => onToggle(event.currentTarget.parentElement!)}
            className="group/toggle flex min-h-11 min-w-0 items-center justify-end gap-1.5 self-start rounded-lg px-2 text-sm whitespace-nowrap text-muted-foreground hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring sm:order-last sm:self-center lg:self-stretch lg:border-l lg:pl-4"
          >
            {/* Wide screens fill the row with the skins' portraits, so a gap shows before the card is opened. */}
            <span
              aria-hidden
              className="mr-auto hidden min-w-0 flex-1 gap-1.5 overflow-hidden [mask-image:linear-gradient(to_right,black_calc(100%-3rem),transparent)] lg:flex"
            >
              {row.skins.map((skin) => (
                <SkinPeek key={skin.skinKey} skin={skin} />
              ))}
            </span>
            <span className="tabular-nums">{row.skins.length} trang phục</span>
            <ChevronDown aria-hidden className={cn("size-4 transition-transform", expanded && "rotate-180")} />
          </button>
        )}
        <div
          role="group"
          aria-label={`Ảnh chính của ${group.name}`}
          className="col-span-2 flex items-start gap-3 sm:col-span-1"
        >
          {imageRoles.map((role) => (
            <figure key={role} className="m-0 grid justify-items-center gap-1">
              <ImageSlotButton
                slot={hero.slots[role]!}
                ownerName={group.name}
                className="h-20 sm:h-[5.5rem]"
                onOpen={() => onOpen(row, hero.slots[role]!.main, role)}
              />
              <figcaption className="type-meta">{imageRoleLabels[role]}</figcaption>
            </figure>
          ))}
        </div>
      </div>
      {expanded && row.skins.length > 0 && (
        <div id={panelId} className="p-3 sm:px-4">
          <ul
            aria-label={`Trang phục của ${group.name}`}
            className="grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-[repeat(auto-fill,minmax(12.5rem,1fr))] sm:gap-3"
          >
            {row.skins.map((skin) => (
              <SkinCard key={skin.skinKey} row={row} skin={skin} locale={locale} request={request} onOpen={onOpen} />
            ))}
          </ul>
          {/* The header does not stay on screen on phones, so the end of the list closes the card too. */}
          <button
            type="button"
            aria-controls={panelId}
            onClick={(event) => {
              const card = event.currentTarget.closest("li")!
              onToggle((card.nextElementSibling as HTMLElement | null) ?? card)
            }}
            className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border text-sm text-muted-foreground hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring sm:hidden"
          >
            <ChevronUp aria-hidden className="size-4" />
            Thu gọn
          </button>
        </div>
      )}
    </li>
  )
}
