import { useEffect, useMemo, useState, type ReactNode } from "react"
import type { Fight, Side } from "@aov/community-contracts"
import { Check, ExternalLink, Link2, Play, Star } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { fightPlace, placeName } from "@aov/ui/lib/fight-places"
import { formatClock } from "@/lib/clock"
import { shortUrl } from "../../model/channel-shorts"
import { during, fightRows, fightScore, fightSide, isTrade, scoreAtEnd, type FightRow } from "../../model/fights"
import type { GameView } from "../../model/game-view"
import { OBJECTIVE_NAMES } from "../../model/quick-moment"
import type { ObjectiveEvent, TimelineEvent } from "../../model/timeline"
import { TeamLogo } from "../primitives"
import { ObjectiveIcon } from "./objective-icon"
import { PlaceIcon } from "./place-icon"
import "./fights.css"

export type FightActions = {
  onEdit?: (fight: Fight) => void
  onDelete?: (fight: Fight) => void
  onEditObjective?: (event: ObjectiveEvent) => void
  onDeleteObjective?: (event: ObjectiveEvent) => void
  /** Moves an objective a number of seconds. */
  onMoveObjective?: (event: ObjectiveEvent, seconds: number) => void
  /** The address of the match at a game second, and the same on YouTube; absent outside the video. */
  shareLink?: (gameSecond: number) => string
  youtubeLink?: (gameSecond: number) => string
}

/** Copies the address of the match at a second, and opens it on YouTube. */
function Links({ at, shareLink, youtubeLink }: Pick<FightActions, "shareLink" | "youtubeLink"> & { at: number }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])
  return (
    <>
      {shareLink && (
        <Button
          type="button"
          size="xs"
          variant="ghost"
          onClick={() =>
            void navigator.clipboard
              ?.writeText(shareLink(at))
              .then(() => setCopied(true))
              .catch(() => setCopied(false))
          }
        >
          {copied ? <Check aria-hidden /> : <Link2 aria-hidden />} {copied ? "Đã chép" : "Chép liên kết"}
        </Button>
      )}
      {youtubeLink && (
        <Button asChild size="xs" variant="ghost">
          <a href={youtubeLink(at)} target="_blank" rel="noreferrer">
            <ExternalLink aria-hidden /> Mở trên YouTube
          </a>
        </Button>
      )}
    </>
  )
}

/**
 * The teamfights of a game as cards, newest first, with the objectives no fight took between them. A card tells who came
 * out ahead, by how many lives, where and what it won; a highlight is gold and a Short sits at its side.
 */
export function FightList({
  game,
  fights,
  events,
  now,
  activeId,
  onSelect,
  onSelectObjective,
  children,
  ...actions
}: FightActions & {
  game: GameView
  fights: Fight[]
  events: TimelineEvent[]
  /** Game second of the video; null while it shows something else than this game being played. */
  now: number | null
  activeId: string | null
  onSelect: (fight: Fight) => void
  onSelectObjective: (event: ObjectiveEvent) => void
  /** What stands under the list. */
  children?: ReactNode
}) {
  const [onlyHighlights, setOnlyHighlights] = useState(false)
  const rows = useMemo(() => fightRows(fights, events), [fights, events])
  const highlights = fights.filter((fight) => fight.highlight).length
  const shown = onlyHighlights ? rows.filter((row) => row.kind === "fight" && row.fight.highlight) : rows

  return (
    <section className="esp-fights" aria-label={`Giao tranh ván ${game.number}`}>
      <div className="esp-fights-head">
        <p className="min-w-0 truncate">
          <b>{fights.length} giao tranh</b>
          {highlights > 0 && <span className="type-meta">, {highlights} highlight</span>}
        </p>
        {highlights > 0 && (
          <div className="flex gap-1" role="group" aria-label="Lọc giao tranh">
            <button
              type="button"
              className="esp-fights-filter"
              aria-pressed={!onlyHighlights}
              onClick={() => setOnlyHighlights(false)}
            >
              Tất cả
            </button>
            <button
              type="button"
              className="esp-fights-filter"
              aria-pressed={onlyHighlights}
              onClick={() => setOnlyHighlights(true)}
            >
              <Star aria-hidden className="size-3 text-(--esp-gold-text)" /> Highlight
            </button>
          </div>
        )}
      </div>
      {shown.length > 0 && (
        <ol className="esp-fights-list">
          {shown.map((row) => (
            <li key={row.kind === "fight" ? row.fight.id : row.event.id}>
              {row.kind === "fight" ? (
                <FightCard
                  row={row}
                  game={game}
                  current={now !== null && during(row.fight, now)}
                  active={row.fight.id === activeId}
                  onSelect={() => onSelect(row.fight)}
                  {...actions}
                />
              ) : (
                <ObjectiveLine
                  event={row.event}
                  game={game}
                  active={row.event.id === activeId}
                  onSelect={() => onSelectObjective(row.event)}
                  {...actions}
                />
              )}
            </li>
          ))}
        </ol>
      )}
      {!rows.length && (
        <p className="esp-moments-none">
          Chưa ghi giao tranh nào của ván {game.number}. Mục tiêu ghi ở trên cũng hiện ở đây.
        </p>
      )}
      {children}
    </section>
  )
}

function FightCard({
  row: { fight, number, objectives },
  game,
  current,
  active,
  onSelect,
  onEdit,
  onDelete,
  onEditObjective,
  onDeleteObjective,
  shareLink,
  youtubeLink,
}: FightActions & {
  row: Extract<FightRow, { kind: "fight" }>
  game: GameView
  current: boolean
  active: boolean
  onSelect: () => void
}) {
  const side = fightSide(fight)
  const trade = isTrade(fight, objectives)
  const team = (of: Side) => game.sides[of].team
  const score = fightScore(fight)
  const place = placeName(fight.place)
  const known = fightPlace(fight.place)
  const board = scoreAtEnd(fight)
  const length = fight.toSeconds - fight.fromSeconds
  return (
    <article
      className="esp-fight-card"
      data-side={side === "EVEN" ? undefined : side}
      data-trade={trade || undefined}
      data-highlight={fight.highlight || undefined}
      data-current={current || undefined}
      data-active={active || undefined}
      data-fight={fight.id}
      aria-label={`Giao tranh ${number}`}
    >
      <button type="button" className="esp-fight-card-body" aria-pressed={active} onClick={onSelect}>
        <span className="esp-fight-card-top">
          <span className="esp-fight-number">{number}</span>
          <span className="esp-num">
            {formatClock(fight.fromSeconds)} – {formatClock(fight.toSeconds)}
          </span>
          <span className="type-meta">({length} giây)</span>
          {fight.highlight && (
            <span className="esp-fight-star">
              <Star aria-hidden className="size-3" fill="currentColor" /> Highlight
            </span>
          )}
        </span>
        <span className="esp-fight-card-main">
          {side !== "EVEN" && <TeamLogo team={team(side)} size={22} className="esp-fight-card-logo" />}
          <b className="esp-fight-who">
            {trade ? "Trao đổi chiêu" : side === "EVEN" ? "Cân nhau" : `${team(side).shortName} lợi`}
          </b>
          {trade ? (
            <span className="type-meta">không ai chết</span>
          ) : (
            score && <span className="esp-num">{score} mạng</span>
          )}
          {board && (
            <span className="type-meta esp-num whitespace-nowrap" title="Tỉ số trên màn hình lúc kết thúc">
              (tỉ số {board.blue}–{board.red})
            </span>
          )}
        </span>
        {(place || objectives.length > 0) && (
          <span className="esp-fight-card-sub">
            {place && (
              <span className="esp-fight-chip">
                {known && <PlaceIcon place={known} size={16} />} {place}
              </span>
            )}
            {objectives.map((event) => (
              <span key={event.id} className="esp-fight-chip" data-side={event.side}>
                <ObjectiveIcon objective={event.objective} size={16} /> {OBJECTIVE_NAMES[event.objective]}{" "}
                <b>{team(event.side).shortName}</b>
              </span>
            ))}
          </span>
        )}
        {fight.note && <span className="esp-fight-note">{fight.note}</span>}
      </button>
      {fight.videoId && (
        <a
          className="esp-fight-short"
          href={shortUrl(fight.videoId)}
          target="_blank"
          rel="noreferrer"
          aria-label={`Xem Short của giao tranh ${number} trên YouTube`}
        >
          <img
            src={`https://i.ytimg.com/vi/${encodeURIComponent(fight.videoId)}/hqdefault.jpg`}
            alt=""
            loading="lazy"
          />
          <span className="esp-fight-play" aria-hidden="true">
            <Play className="size-3" fill="currentColor" />
          </span>
        </a>
      )}
      {active && (onEdit || onDelete || shareLink || youtubeLink) && (
        <div className="esp-fight-acts">
          <span>
            <Links at={fight.fromSeconds} shareLink={shareLink} youtubeLink={youtubeLink} />
            {onEdit && (
              <Button type="button" size="xs" variant="ghost" onClick={() => onEdit(fight)}>
                Sửa
              </Button>
            )}
            {onDelete && (
              <Button type="button" size="xs" variant="ghost" onClick={() => onDelete(fight)}>
                Xóa
              </Button>
            )}
          </span>
          {/* What the fight won is recorded on its own; it is corrected here, where it is seen. */}
          {(onEditObjective || onDeleteObjective) &&
            objectives.map((event) => (
              <span key={event.id} data-side={event.side}>
                <ObjectiveIcon objective={event.objective} size={16} />
                <span className="esp-num type-meta">{formatClock(event.at)}</span>
                <span className="min-w-0 flex-1 truncate">
                  {OBJECTIVE_NAMES[event.objective]} <b>{team(event.side).shortName}</b>
                </span>
                {onEditObjective && (
                  <Button type="button" size="xs" variant="ghost" onClick={() => onEditObjective(event)}>
                    Sửa
                  </Button>
                )}
                {onDeleteObjective && (
                  <Button type="button" size="xs" variant="ghost" onClick={() => onDeleteObjective(event)}>
                    Xóa
                  </Button>
                )}
              </span>
            ))}
        </div>
      )}
    </article>
  )
}

function ObjectiveLine({
  event,
  game,
  active,
  onSelect,
  onEditObjective: onEdit,
  onDeleteObjective: onDelete,
  onMoveObjective: onMove,
  shareLink,
  youtubeLink,
}: FightActions & {
  event: ObjectiveEvent
  game: GameView
  active: boolean
  onSelect: () => void
}) {
  return (
    <div className="esp-fight-objective" data-side={event.side} data-active={active || undefined} data-event={event.id}>
      <button type="button" aria-pressed={active} onClick={onSelect}>
        <span className="esp-num">{formatClock(event.at)}</span>
        <ObjectiveIcon objective={event.objective} size={18} />
        <span>
          {OBJECTIVE_NAMES[event.objective]} <b>{game.sides[event.side].team.shortName}</b>
        </span>
      </button>
      {active && (
        <span className="esp-fight-objective-acts">
          {onMove && (
            <>
              <Button type="button" size="xs" variant="ghost" onClick={() => onMove(event, -1)}>
                −1 giây
              </Button>
              <Button type="button" size="xs" variant="ghost" onClick={() => onMove(event, 1)}>
                +1 giây
              </Button>
            </>
          )}
          {onEdit && (
            <Button type="button" size="xs" variant="ghost" onClick={() => onEdit(event)}>
              Sửa
            </Button>
          )}
          {onDelete && (
            <Button type="button" size="xs" variant="ghost" onClick={() => onDelete(event)}>
              Xóa
            </Button>
          )}
          <Links at={event.at} shareLink={shareLink} youtubeLink={youtubeLink} />
        </span>
      )}
    </div>
  )
}
