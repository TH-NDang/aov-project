import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react"
import { useNavigate } from "react-router"
import { PublicDrawer, PublicDrawerContent } from "@aov/ui/components/public-overlay"
import { HeroFilterChips } from "../../components/hero-filter-chips"
import { HeroGlyph } from "../../components/hero-glyph"
import { scrollFade } from "../../components/scroll-fade"
import { ViewSwitch } from "../../components/view-switch"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { heroOptionShort } from "../../lib/hero-classifications"
import { matchupsPath } from "../../lib/matchup-address"
import { useMediaQuery } from "../../lib/use-media-query"
import { MatchupFace, useLanes } from "./matchup-parts"
import { boardRacks, type BoardOrder, type BoardRack } from "./model/hero-racks"
import { LANES } from "./model/matchup-tiers"
import { useMatchupChoices, useMatchupsData } from "./use-matchups"
import "./hero-board.css"

/** What the board is narrowed and ordered by. The name typed is kept only while the board is open. */
function useBoard(current: string) {
  const { locale, href } = useWikiContext()
  const data = useMatchupsData()
  const { params, set } = useMatchupChoices()
  const navigate = useNavigate()
  const [word, setWord] = useState("")
  const order: BoardOrder = params.get("order") === "name" ? "name" : "tier"
  const lane = LANES.find((value) => value === params.get("lane")) ?? null
  const racks = boardRacks(data.model, { order, lane, word, locale, nameOf: data.heroName })
  /** Another hero in the same place is no step of its own, and what was chosen stays. */
  const take = (code: string) => {
    if (code === current) return
    void navigate(`${href(matchupsPath(code))}${params.size ? `?${params}` : ""}`, { replace: true })
  }
  return { current, racks, order, lane, word, setWord, set, take }
}
type Board = ReturnType<typeof useBoard>

/** What the board is looked through with: a name, its order, one lane. */
function BoardControls({ board, searchRef }: { board: Board; searchRef?: RefObject<HTMLInputElement | null> }) {
  const text = useWikiText()
  const { lanes } = useLanes()
  const { racks, order, lane, word, setWord, set, take } = board
  return (
    <div className="wiki-matchups-board-controls">
      <label className="wiki-matchups-search">
        <WikiIcon name="search" size={18} />
        <input
          ref={searchRef}
          type="search"
          enterKeyHint="go"
          autoComplete="off"
          spellCheck={false}
          maxLength={60}
          placeholder={text("Tìm tên tướng…", "Search hero names…")}
          aria-label={text("Tìm tướng", "Find a hero")}
          value={word}
          onChange={(event) => setWord(event.target.value)}
          onKeyDown={(event) => {
            const first = racks[0]?.heroes[0]
            if (event.key !== "Enter" || !word.trim() || !first) return
            event.preventDefault()
            take(first)
          }}
        />
      </label>
      <ViewSwitch
        label={text("Xếp theo", "Order by")}
        options={[
          { value: "tier", label: text("Thứ hạng", "Tier list") },
          { value: "name", label: text("Tên A–Z", "Name A–Z") },
        ]}
        value={order}
        onChange={(value) => set({ order: value === "tier" ? null : value })}
      />
      <HeroFilterChips
        label={text("Vị trí", "Lane")}
        options={lanes}
        selected={lane ? [lane] : []}
        onToggle={(value) => set({ lane: value === lane ? null : value })}
        layout="icons"
        quiet
      />
    </div>
  )
}

/** The arrow keys walk along the heroes; Tab stops at one of them alone. */
function walk(event: KeyboardEvent<HTMLElement>) {
  const from = (event.target as Element).closest<HTMLElement>("[data-hero]")
  const way = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[event.key]
  if (!from || !way) return
  const keys = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-hero]")]
  const own = from.getBoundingClientRect()
  const upright = event.key === "ArrowUp" || event.key === "ArrowDown"
  const away = (key: HTMLElement) => {
    const place = key.getBoundingClientRect()
    return Math.abs(place.left - own.left) * 9 + Math.abs(place.top - own.top)
  }
  const next = upright
    ? keys
        .filter((key) => (key.getBoundingClientRect().top - own.top) * way > own.height / 2)
        .sort((a, b) => away(a) - away(b))[0]
    : keys[keys.indexOf(from) + way]
  if (!next) return
  event.preventDefault()
  next.focus()
}

function BoardHero({ code, board, stop, named }: { code: string; board: Board; stop: boolean; named: boolean }) {
  const { heroName } = useMatchupsData()
  return (
    <button
      type="button"
      className="wiki-matchups-key"
      data-hero={code}
      aria-current={code === board.current || undefined}
      aria-label={heroName(code)}
      tabIndex={stop ? undefined : -1}
      onClick={() => board.take(code)}
    >
      <MatchupFace code={code} />
      {named && <b>{heroName(code)}</b>}
    </button>
  )
}

/** The heroes of the board: by tier under the name of each, or by name with a tile to open each letter. */
function BoardHeroes({ board, named = true }: { board: Board; named?: boolean }) {
  const text = useWikiText()
  const { racks, order, word, current } = board
  const id = useId()
  if (!racks.length)
    return (
      <p className="wiki-matchups-board-none" role="status">
        {text("Không có tướng nào hợp.", "No hero fits.")}
      </p>
    )
  const stop = racks.some((rack) => rack.heroes.includes(current)) ? current : racks[0]!.heroes[0]
  const hero = (code: string) => <BoardHero key={code} code={code} board={board} stop={code === stop} named={named} />
  if (order === "name" && !word.trim())
    return (
      <div className="wiki-matchups-rack">
        {racks.map((rack) => (
          <LetterRun key={rack.name} rack={rack} hero={hero} />
        ))}
      </div>
    )
  return racks.map((rack) => (
    <section
      key={rack.name}
      className="wiki-matchups-rack"
      aria-labelledby={rack.name ? `${id}${rack.name}` : undefined}
    >
      {rack.name && <h3 id={`${id}${rack.name}`}>{rack.name}</h3>}
      {rack.heroes.map(hero)}
    </section>
  ))
}

function LetterRun({ rack, hero }: { rack: BoardRack; hero: (code: string) => ReactNode }) {
  const text = useWikiText()
  const count = rack.heroes.length
  return (
    <>
      <span className="wiki-matchups-letter" aria-hidden="true">
        <b>{rack.name}</b>
        <small>{text(`${count} tướng`, `${count} ${count === 1 ? "hero" : "heroes"}`)}</small>
      </span>
      {rack.heroes.map(hero)}
    </>
  )
}

/** Keeps the hero being read in view on its board, without moving the page. */
function useCurrentInView(box: RefObject<HTMLElement | null>, board: Board) {
  const { current, order, lane } = board
  useLayoutEffect(() => {
    const list = box.current
    const key = list?.querySelector('[aria-current="true"]')
    if (!list || !key) return
    const frame = list.getBoundingClientRect()
    const place = key.getBoundingClientRect()
    if (list.scrollWidth > list.clientWidth + 4)
      list.scrollBy({ left: place.left + place.width / 2 - frame.left - frame.width / 2 })
    else if (place.top < frame.top + 40 || place.bottom > frame.bottom - 40)
      list.scrollBy({ top: place.top + place.height / 2 - frame.top - frame.height / 2 })
  }, [box, current, order, lane])
}

/** Room enough for the whole board beside the hero (matchups-page.css). */
const BOARD_BESIDE = "(min-width: 1180px)"

/** With less room, as on a phone, the board is one row of faces pulled sideways; its first button opens the whole of it as a sheet. */
function BoardStrip({ board }: { board: Board }) {
  const text = useWikiText()
  const { lane } = useLanes()
  const [open, setOpen] = useState(false)
  const row = useRef<HTMLDivElement>(null)
  useCurrentInView(row, board)
  const chosen = board.lane && lane(board.lane)
  const sheet: Board = {
    ...board,
    take: (code) => {
      setOpen(false)
      board.take(code)
    },
  }
  // A name typed in the sheet narrows the sheet alone.
  useEffect(() => {
    if (!open) board.setWord("")
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only closing the sheet forgets the name
  }, [open])
  return (
    <div className="wiki-matchups-strip">
      <button
        type="button"
        className="wiki-matchups-strip-all"
        data-on={chosen ? "" : undefined}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {chosen ? <HeroGlyph name={chosen.glyph} /> : <WikiIcon name="all" size={20} />}
        <b>{chosen ? heroOptionShort(chosen) : text("Tất cả", "All")}</b>
      </button>
      <div ref={row} className="wiki-matchups-strip-row" onKeyDown={walk}>
        <BoardHeroes board={open ? { ...board, word: "" } : board} named={false} />
      </div>
      <PublicDrawer open={open} onOpenChange={setOpen}>
        <PublicDrawerContent
          className="wiki-matchups-board-sheet"
          title={text("Chọn tướng", "Choose a hero")}
          aria-describedby={undefined}
        >
          <BoardControls board={sheet} />
          <div onKeyDown={walk}>
            <BoardHeroes board={sheet} />
          </div>
        </PublicDrawerContent>
      </PublicDrawer>
    </div>
  )
}

function WideBoard({ board }: { board: Board }) {
  const list = useRef<HTMLDivElement>(null)
  useCurrentInView(list, board)
  useEffect(() => scrollFade(list.current), [])
  return (
    <aside className="wiki-matchups-board">
      <BoardControls board={board} />
      <div ref={list} className="wiki-matchups-board-list wiki-scroll-fade" onKeyDown={walk}>
        <BoardHeroes board={board} />
      </div>
    </aside>
  )
}

/** Every hero beside the one being read, to go from one to another without leaving the page. */
export function HeroBoard({ current }: { current: string }) {
  const beside = useMediaQuery(BOARD_BESIDE)
  const board = useBoard(current)
  return beside ? <WideBoard board={board} /> : <BoardStrip board={board} />
}
