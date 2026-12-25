import { useStreamLocale } from "./stream-locale"
import "./page-skeleton.css"

/** The kinds of page a skeleton can take the shape of. */
export type PageShape = "page" | "profile" | "competition" | "match"

const LABELS: Record<PageShape, [string, string]> = {
  page: ["Đang tải trang", "Loading the page"],
  profile: ["Đang tải hồ sơ", "Loading the profile"],
  competition: ["Đang tải giải đấu", "Loading the tournament"],
  match: ["Đang mở trận đấu", "Opening the match"],
}

const bar = (part: string) => <span className={`hub-skeleton hub-sk-${part}`} />

/**
 * A page while its code or its data is on its way, in the shape of what will stand there: the same skeleton while the
 * file comes and while the data does, so the reader sees one swap, from it to the page. It is as tall as the window,
 * so the footer waits under it rather than coming up and jumping away.
 */
export function PageSkeleton({ shape, label }: { shape: PageShape; label?: string }) {
  const { text } = useStreamLocale()
  return (
    <div className="hub-sk" data-shape={shape} role="status" aria-label={label ?? text(...LABELS[shape])}>
      <div className="hub-sk-parts" aria-hidden="true">
        {shape === "profile" && (
          <div className="hub-sk-card">
            {bar("mark")}
            <div className="hub-sk-lines">
              {bar("kicker")}
              {bar("title")}
              {bar("meta")}
            </div>
          </div>
        )}
        {shape === "competition" && (
          <>
            <div className="hub-sk-head">
              {bar("mark")}
              <div className="hub-sk-lines">
                {bar("kicker")}
                {bar("title")}
                {bar("meta")}
              </div>
            </div>
            {bar("meter")}
          </>
        )}
        {shape === "match" && (
          <>
            {bar("line")}
            <div className="hub-sk-duel">
              {bar("name")}
              {bar("mark")}
              {bar("score")}
              {bar("mark")}
              {bar("name")}
            </div>
          </>
        )}
        {shape === "page" && bar("title")}
        {shape !== "match" && bar("tabs")}
        <div className="hub-sk-body">
          <div className="hub-sk-main">
            {bar("heading")}
            {bar("block")}
            {bar("rows")}
          </div>
          {shape === "competition" && <div className="hub-sk-aside">{bar("list")}</div>}
        </div>
      </div>
    </div>
  )
}
