import { useId } from "react"
import { useQuery } from "@tanstack/react-query"
import { formerLogoPeriod, sourceSite } from "../lib/former-logos"
import { teamFormerLogosQuery } from "../lib/tournament-api"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import "./former-logos.css"

/**
 * The logos a team used before, oldest first, each with the name it went by under it, when it was in use and where
 * that comes from. Nothing while the team has none or they cannot be read: the rest of the page does not wait on them.
 */
export function FormerLogos({ teamId, name }: { teamId: string; name: string }) {
  const { text, languageTag } = useStreamLocale()
  const heading = useId()
  const logos = useQuery({ ...teamFormerLogosQuery(teamId), enabled: !!teamId }).data ?? []
  if (!logos.length) return null
  return (
    <section className="former-logos" aria-labelledby={heading}>
      <div className="tn-heading" data-flush="">
        <h2 id={heading}>
          {text("Logo cũ", "Former logos")} <small>{logos.length.toLocaleString(languageTag)}</small>
        </h2>
      </div>
      <ul className="former-logos-list">
        {logos.map((logo) => {
          const label = logo.label || name
          const period = formerLogoPeriod(logo, text, languageTag)
          const site = sourceSite(logo.sourceUrl)
          return (
            <li key={logo.url} className="former-logo">
              <StreamImage
                src={logo.url}
                logo
                drawn={76}
                name={text(`Logo cũ của ${label}`, `Former logo of ${label}`)}
              />
              <span className="former-logo-name">{label}</span>
              {period && <span className="former-logo-period">{period}</span>}
              {site && (
                <a className="former-logo-source" href={logo.sourceUrl!} target="_blank" rel="noopener noreferrer">
                  {text(`Nguồn: ${site}`, `Source: ${site}`)}
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
