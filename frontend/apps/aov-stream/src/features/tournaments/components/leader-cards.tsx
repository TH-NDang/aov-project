import type { ReactNode } from "react"
import "./leader-cards.css"

/** The first of a figure: who leads it, and the two after them. */
export type LeaderCard = {
  key: string
  title: string
  first: { who: ReactNode; value: ReactNode }
  rest: { key: string; name: ReactNode; value: ReactNode }[]
}

/** The leaders of a few figures, one card each, the leader large and the next ones under them. */
export function LeaderCards({ cards }: { cards: LeaderCard[] }) {
  return (
    <ul className="tn-pleaders">
      {cards.map(({ key, title, first, rest }) => (
        <li key={key}>
          <h4>{title}</h4>
          <p className="tn-pleaders-first">
            {first.who}
            <b>{first.value}</b>
          </p>
          {rest.length > 0 && (
            <ol className="tn-pleaders-rest" start={2}>
              {rest.map((next) => (
                <li key={next.key}>
                  <span>{next.name}</span>
                  <span>{next.value}</span>
                </li>
              ))}
            </ol>
          )}
        </li>
      ))}
    </ul>
  )
}
