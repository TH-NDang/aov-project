import { useState } from "react"
import type { PictureKind } from "@aov/community-contracts"
import { Check, ChevronDown, Crop, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Spinner } from "@aov/ui/components/spinner"
import { playerName } from "@aov/ui/lib/player-name"
import { LANE_LABELS } from "@/lib/lanes"
import { arcanaLabel } from "../../model/loadout"
import { PICTURE_KINDS, foundWords, trayLines, type PictureThing } from "../../model/picture-reading"
import { LaneIcon, TeamLogo } from "../primitives"
import { ReferenceIcon } from "./loadout-fields"
import { PICTURE_DRAG_TYPE, usePictureHold } from "./picture-drop"
import "./picture-tray.css"

const ROUND: ReadonlySet<PictureKind> = new Set(["HERO", "SPELL", "ENCHANTMENT", "ARCANA"])

/** A player found in a picture is named in capitals, like everywhere else in the recorder. */
const shownName = ({ kind, reference }: PictureThing) =>
  kind === "ARCANA" ? arcanaLabel(reference.name) : kind === "PLAYER" ? playerName(reference.name) : reference.name

const thingName = (thing: PictureThing) => `${shownName(thing)}${thing.count ? ` ×${thing.count}` : ""}`

/** What a thing is called, with what it may be instead when the reader could not tell. */
function thingTitle(thing: PictureThing) {
  const others = thing.alternatives
    .map((other) => (thing.kind === "PLAYER" ? playerName(other.name) : other.name))
    .join(", ")
  return [
    thingName(thing),
    thing.lane && LANE_LABELS[thing.lane].name,
    thing.grey && "ảnh xám, có thể là tướng cấm",
    !thing.sure && "chưa chắc",
    others && `có thể là ${others}`,
  ]
    .filter(Boolean)
    .join(", ")
}

/** How a thing shows in the tray: an icon, a team's logo, or a player's name beside the mark of their lane. */
function ThingFace({ thing }: { thing: PictureThing }) {
  const { reference } = thing
  if (thing.kind === "TEAM") return <TeamLogo team={thing.team} size={32} />
  if (thing.kind === "PLAYER")
    return (
      <>
        {thing.lane && <LaneIcon lane={thing.lane} size={16} />}
        <span className="esp-tray-name">{playerName(reference.name)}</span>
      </>
    )
  return <ReferenceIcon reference={reference} name={reference.name} size={32} round={ROUND.has(thing.kind)} />
}

function TrayThing({ thing, used }: { thing: PictureThing; used: boolean }) {
  const { holding, hold } = usePictureHold()
  const held = holding?.thing.key === thing.key
  const title = thingTitle(thing)
  return (
    <button
      type="button"
      className="esp-tray-thing"
      draggable
      data-sure={thing.sure || undefined}
      data-used={used || undefined}
      data-grey={thing.grey || undefined}
      data-wide={thing.kind === "PLAYER" || undefined}
      aria-pressed={held}
      aria-label={used ? `${title}, đã ghi` : title}
      title={title}
      onClick={() => hold(held ? null : thing)}
      onDragStart={(event) => {
        event.dataTransfer.setData(PICTURE_DRAG_TYPE, thing.key)
        event.dataTransfer.effectAllowed = "copy"
        // Changing the page while the drag starts would cancel it in Chrome.
        setTimeout(() => hold(thing, "drag"))
      }}
      onDragEnd={() => setTimeout(() => hold(null))}
    >
      <ThingFace thing={thing} />
      {thing.count && <span className="esp-tray-count esp-num">{thing.count}</span>}
      {used && <Check size={14} className="esp-tray-used" aria-hidden />}
    </button>
  )
}

/**
 * What was read in the picture, by kind and in the picture's own rows, ready to be carried to its place in the game:
 * dragged there, or pressed and then put with a press on the place. Players read with their lanes go to their seats all
 * at once with `onSeat`. The picture itself opens again from its thumbnail.
 */
export function PictureTray({
  things,
  used,
  url,
  reading,
  problem,
  missingIcons,
  onOpen,
  onClose,
  onSeat,
}: {
  things: PictureThing[]
  used: ReadonlySet<string>
  /** The picture, for its thumbnail. */
  url: string | null
  reading: boolean
  problem: string | null
  missingIcons: number
  onOpen: () => void
  onClose: () => void
  /** Seats the players read with a lane, each in their lane of their team; absent where nothing can be recorded. */
  onSeat?: (players: PictureThing[]) => void
}) {
  const { holding, hold } = usePictureHold()
  const kinds = PICTURE_KINDS.filter(({ kind }) => things.some((thing) => thing.kind === kind))
  const [chosen, setChosen] = useState<PictureKind | null>(null)
  const [folded, setFolded] = useState(false)
  const kind = kinds.find((entry) => entry.kind === chosen)?.kind ?? kinds[0]?.kind ?? null
  const shown = things.filter((thing) => thing.kind === kind)
  const held = holding?.thing
  const seated = things.filter((thing) => thing.kind === "PLAYER" && thing.lane)
  return (
    <section className="esp-tray" aria-label="Thông tin lấy từ ảnh">
      <div className="esp-tray-head">
        {url && (
          <button type="button" className="esp-tray-picture" title="Mở ảnh để chọn vùng" onClick={onOpen}>
            <img src={url} alt="Ảnh đã lấy" />
          </button>
        )}
        <p className="esp-tray-words type-body" role="status">
          {reading ? (
            <>
              <Spinner className="size-4" /> Đang đọc ảnh…
            </>
          ) : problem ? (
            <span className="text-destructive">{problem}</span>
          ) : held ? (
            <>Chạm chỗ ghi {thingName(held)}</>
          ) : (
            <>
              {foundWords(things)}
              {missingIcons > 0 && <span className="text-muted-foreground"> · {missingIcons} ảnh chưa tải được</span>}
            </>
          )}
        </p>
        {held ? (
          <Button type="button" size="xs" variant="ghost" onClick={() => hold(null)}>
            Bỏ
          </Button>
        ) : (
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Chọn vùng"
            title="Chọn vùng"
            onClick={onOpen}
          >
            <Crop aria-hidden />
          </Button>
        )}
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label={folded ? "Mở khay" : "Gập khay"}
          aria-expanded={!folded}
          title={folded ? "Mở khay" : "Gập khay"}
          onClick={() => setFolded(!folded)}
        >
          <ChevronDown aria-hidden className={folded ? "-rotate-90" : undefined} />
        </Button>
        <Button type="button" size="icon-sm" variant="ghost" aria-label="Bỏ ảnh" title="Bỏ ảnh" onClick={onClose}>
          <X aria-hidden />
        </Button>
      </div>
      {!folded && kinds.length > 0 && (
        <>
          <div className="esp-tray-kinds" role="group" aria-label="Loại">
            {kinds.map((entry) => (
              <button
                key={entry.kind}
                type="button"
                className="esp-tray-kind type-label"
                aria-pressed={entry.kind === kind}
                onClick={() => setChosen(entry.kind)}
              >
                {entry.label}
                <span className="esp-num text-muted-foreground">
                  {things.filter((thing) => thing.kind === entry.kind).length}
                </span>
              </button>
            ))}
            <span className="esp-tray-hint type-meta">Kéo vào chỗ cần ghi, hoặc chạm rồi chạm chỗ đặt</span>
            {onSeat && kind === "PLAYER" && seated.length > 0 && (
              <Button type="button" size="xs" variant="outline" onClick={() => onSeat(seated)}>
                Xếp {seated.length} tuyển thủ vào đội hình
              </Button>
            )}
          </div>
          <div className="esp-tray-rows">
            {trayLines(shown).map((row) => (
              <div key={row[0]!.key} className="esp-tray-row">
                {row.map((thing) => (
                  <TrayThing key={thing.key} thing={thing} used={used.has(thing.key)} />
                ))}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
