import { Link } from "react-router"
import { WikiImage } from "../../components/wiki-image"
import { useWikiContext } from "../../context/wiki-context"
import type { HeroRule } from "../../lib/stat-limits/hero-rules"
import { LimitWords, useLimitCatalog } from "./limit-words"
import "./hero-rule-list.css"

/** The heroes whose kit changes what a stat does, each with its face, its name and the rule. */
export function HeroRuleList({ rules }: { rules: readonly HeroRule[] }) {
  const { href } = useWikiContext()
  const { heroes } = useLimitCatalog()
  return (
    <ul className="wiki-limit-heroes">
      {rules.map(({ hero: code, line }) => {
        const hero = heroes.get(code)
        if (!hero) return null
        const head = hero.head?.currentVersion
        return (
          <li key={code}>
            <Link to={href(`/hero/${code}`)} tabIndex={-1} aria-hidden="true">
              {head ? (
                <WikiImage src={head.url} focus={head.focalPoint} frameWidth={96} alt="" width="48" height="48" />
              ) : (
                hero.name.charAt(0)
              )}
            </Link>
            <div>
              <h3>
                <Link to={href(`/hero/${code}`)}>{hero.name}</Link>
              </h3>
              <p>
                <LimitWords line={line} />
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
