import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { gamesText } from "../../../lib/feed-words"
import { findOffers, offersNamed, type FindOffer } from "../../../lib/find-offers"
import type { Finder } from "./find-question"
import { HeroPortrait } from "./hero-portrait"
import "./find-search.css"

/** How many of each kind the search shows at most. */
const SHOWN = { teams: 4, heroes: 6, players: 4 }

type Row = { offer: FindOffer; name: string; picture: ReactNode; note?: string }
type Group = { key: keyof typeof SHOWN; title: string; rows: Row[] }

/** What the search offers for the words typed, by kind; nothing typed offers those that leave most games. */
function useGroups({ data, question, names }: Finder, search: string): Group[] {
  const { text } = useStreamLocale()
  const { teams } = data.view.content
  const offers = useMemo(() => findOffers(data.feed, question), [data.feed, question])
  const crest = (id: string | undefined) => (
    <StreamImage
      src={id ? teams[id]?.logoUrl : undefined}
      darkSrc={id ? teams[id]?.logoDarkUrl : undefined}
      logo
      name={id ? names.team(id) : ""}
    />
  )
  const groups: Group[] = [
    {
      key: "teams",
      title: offers.opponent ? text("Gặp đội", "Against a team") : text("Đội", "Teams"),
      rows: offers.teams.map((offer) => ({ offer, name: names.team(offer.key), picture: crest(offer.key) })),
    },
    {
      key: "heroes",
      title: text("Tướng", "Heroes"),
      rows: offers.heroes.map((offer) => ({
        offer,
        name: offer.hero!.name,
        picture: <HeroPortrait hero={offer.hero!} banned={offer.banned} />,
        note: offer.banned ? text("bị cấm", "banned") : undefined,
      })),
    },
    {
      key: "players",
      title: text("Tuyển thủ", "Players"),
      rows: offers.players.map((offer) => ({
        offer,
        name: names.player(offer.key),
        picture: crest(offer.teamId),
        note: offer.teamId && !question.team ? names.team(offer.teamId) : undefined,
      })),
    },
  ]
  return groups.flatMap((group) => {
    // Another player would take the place of the one asked about: offered only to a reader who names one.
    if (group.key === "players" && question.player && !search.trim()) return []
    const named = new Set(
      offersNamed(
        group.rows.map(({ offer }) => offer),
        search,
      ),
    )
    const rows = group.rows.filter(({ offer }) => named.has(offer)).slice(0, SHOWN[group.key])
    return rows.length ? [{ ...group, rows }] : []
  })
}

/**
 * The one field the finder asks with: a hero, a team or a player typed by name joins the question, each offered with
 * the games it would leave. Before any word it offers those that leave most. Arrow keys move through the offers,
 * Enter takes the one marked, Escape clears the words, then closes. A press or a word opens the offers. On wide screens the offers drop over the page; on
 * phones they push it down, so nothing scrolls inside anything.
 */
export function FindSearch({ finder }: { finder: Finder }) {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const [value, setValue] = useState("")
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const input = useRef<HTMLInputElement>(null)
  const listId = useId()
  const groups = useGroups(finder, value)
  const rows = groups.flatMap((group) => group.rows)
  const typed = value.trim()
  const shown = open && (rows.length > 0 || !!typed)
  const marked = typed && rows.length ? Math.min(Math.max(active, 0), rows.length - 1) : active
  const drafted = finder.data.whole.heroes.length > 0
  const choose = ({ offer }: Row) => {
    setValue("")
    setActive(-1)
    setOpen(false)
    // On a phone the keyboard goes away, so the answer can be read.
    if (compact) input.current?.blur()
    finder.ask(offer.next, compact ? "answer" : undefined)
  }
  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault()
      setOpen(true)
      if (!rows.length) return
      const step = event.key === "ArrowDown" ? 1 : -1
      setActive((at) =>
        at < 0 ? (step > 0 ? 0 : rows.length - 1) : (Math.min(at, rows.length - 1) + step + rows.length) % rows.length,
      )
    } else if (event.key === "Enter") {
      const row = rows[marked]
      if (!shown || !row) return
      event.preventDefault()
      choose(row)
    } else if (event.key === "Escape" && (value || open)) {
      event.preventDefault()
      if (value) setValue("")
      else setOpen(false)
      setActive(-1)
    }
  }
  let index = -1
  return (
    <div className="tn-find-search" data-open={shown || undefined}>
      <label className="tn-find-field">
        <StreamIcon name="search" size={18} />
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-expanded={shown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={shown && marked >= 0 ? `${listId}-${marked}` : undefined}
          enterKeyHint="search"
          autoComplete="off"
          maxLength={40}
          data-spot="search"
          aria-label={text("Tìm ván theo tướng, đội hoặc tuyển thủ", "Find games by hero, team or player")}
          placeholder={
            drafted
              ? text("Tìm tướng, đội, tuyển thủ…", "A hero, team or player…")
              : text("Tìm đội, tuyển thủ…", "A team or player…")
          }
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            setActive(-1)
            setOpen(true)
          }}
          // Not on focus: the focus comes back here after a condition is let go, and the answer must stay in view.
          onClick={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={keys}
        />
        {value && (
          <button
            type="button"
            aria-label={text("Xóa chữ đã gõ", "Clear what was typed")}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setValue("")
              setActive(-1)
              input.current?.focus()
            }}
          >
            <StreamIcon name="close" size={16} />
          </button>
        )}
      </label>
      {shown && (
        // Keeps the focus in the field while an offer is pressed, so the offers do not close before the click lands.
        <div className="tn-find-offers" onMouseDown={(event) => event.preventDefault()}>
          {rows.length ? (
            <>
              <p className="tn-find-offers-key">
                {text("Số bên phải là số ván còn lại.", "The number is the games left.")}
              </p>
              <div id={listId} role="listbox" aria-label={text("Gợi ý", "Suggestions")}>
                {groups.map((group) => (
                  <div key={group.key} role="group" aria-label={group.title}>
                    <p className="tn-find-offers-head" aria-hidden="true">
                      {group.title}
                    </p>
                    {group.rows.map((row) => {
                      index += 1
                      const at = index
                      return (
                        <div
                          key={row.offer.key}
                          id={`${listId}-${at}`}
                          role="option"
                          aria-selected={at === marked}
                          aria-label={`${row.name}${row.note ? `, ${row.note}` : ""}, ${gamesText(row.offer.games, text, languageTag)}`}
                          className="tn-find-offer"
                          data-marked={at === marked || undefined}
                          onMouseEnter={() => setActive(at)}
                          onClick={() => choose(row)}
                        >
                          {row.picture}
                          <span>
                            <b>{row.name}</b>
                            {row.note && <small>{row.note}</small>}
                          </span>
                          <em>{row.offer.games.toLocaleString(languageTag)}</em>
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="tn-find-offers-none" id={listId} role="status">
              {text(`Không ai tên “${typed}” ở các ván này.`, `Nobody named “${typed}” in these games.`)}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
