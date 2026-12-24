import type { CSSProperties } from "react"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { favourite, sharePoints } from "../../../lib/forecast-model"
import type { MatchSide } from "../../../lib/match-schedule"
import "./forecast-bar.css"

export type Teams = readonly [a: MatchSide, b: MatchSide]

/**
 * One bar shared by two teams, the part of the likelier one in the accent; `before` marks where it stood before the
 * draft. The numbers stand beside it, so screen readers skip it.
 */
export function ShareBar({ chance, before }: { chance: number; before?: number }) {
  const { text } = useStreamLocale()
  const [share] = sharePoints(chance)
  const mark = before == null ? share : sharePoints(before)[0]
  return (
    <span
      className="tn-chance-bar"
      data-ahead={favourite(chance) ?? undefined}
      style={{ "--share": `${share}%`, "--mark": `${mark}%` } as CSSProperties}
      aria-hidden="true"
    >
      <i data-side="a" />
      <i data-side="b" />
      {mark !== share && (
        <Tip label={text(`Trước cấm chọn: ${mark}% – ${100 - mark}%`, `Before the draft: ${mark}% – ${100 - mark}%`)}>
          <b />
        </Tip>
      )}
    </span>
  )
}

/** The chance of two teams facing each other, each team's own beside its name, over the bar they share. */
export function ChanceBar({
  teams,
  chance,
  before,
  size = "line",
}: {
  teams: Teams
  chance: number
  before?: number
  size?: "head" | "line"
}) {
  const shares = sharePoints(chance)
  const ahead = favourite(chance)
  return (
    <div className="tn-chance" data-size={size}>
      {teams.map((team, index) => (
        <span
          key={team.side}
          className="tn-chance-team"
          data-side={team.side}
          data-ahead={ahead === team.side || undefined}
        >
          <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.name} />
          <Tip label={team.fullName} cut>
            <span className="tn-chance-name">{team.brief}</span>
          </Tip>
          <strong>{shares[index]}%</strong>
        </span>
      ))}
      <ShareBar chance={chance} before={before} />
    </div>
  )
}
