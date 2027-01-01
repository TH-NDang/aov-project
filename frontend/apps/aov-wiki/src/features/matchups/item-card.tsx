import { HeroGlyph } from "../../components/hero-glyph"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { HERO_ROLES, localizedHeroOptions } from "../../lib/hero-classifications"
import { warehouseStatLabel, warehouseStatValue, warehouseText } from "../../lib/warehouse-types"
import { GuardMark, MatchupFace, MatchupItem } from "./matchup-parts"
import { guards, rolesOf } from "./model/matchup-items"
import { useMatchupsData } from "./use-matchups"

/** What an item gives, the roles it suits and the heroes seen with it most at tournaments. */
export function ItemCard({ code }: { code: string }) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const { model, itemOf, itemName, heroName } = useMatchupsData()
  const item = model.items.get(code)!
  const content = itemOf(code)?.content
  const copy = content && warehouseText(content.translations, locale)
  const roles = rolesOf(item)
  const users = (item.users ?? []).filter(([hero]) => model.heroes.has(hero))
  const options = localizedHeroOptions(HERO_ROLES, locale)
  return (
    <>
      <div className="wiki-matchup-card-item">
        <MatchupItem code={code} />
        <div>
          <strong>{itemName(code)}</strong>
          {copy?.summary && <p>{copy.summary}</p>}
        </div>
      </div>
      {!!content?.stats?.length && (
        <p className="wiki-matchup-card-stats">
          {content.stats.map((stat) => (
            <span key={`${stat.key}|${stat.unit ?? ""}`}>
              {warehouseStatValue(stat, locale)} {warehouseStatLabel(stat.key, copy, locale)}
            </span>
          ))}
        </p>
      )}
      {guards(item) && (
        <section>
          <h4>
            <GuardMark />
            {text("Đồ bảo hộ", "Protective item")}
          </h4>
          <p>
            {roles.length
              ? text(
                  "Tướng vật lý đổi vào lúc giao tranh, pháp sư lên làm trang bị chính.",
                  "Physical heroes swap it in for a fight, mages build it for itself.",
                )
              : text("Đổi vào lúc giao tranh, vai trò nào cũng dùng.", "Swapped in for a fight, by every role.")}
          </p>
        </section>
      )}
      {roles.length > 0 && (
        <section>
          <h4>{text("Hợp với", "Suits")}</h4>
          <ul className="wiki-matchup-card-roles">
            {roles.map(([role, share]) => {
              const option = options.find((entry) => entry.value === role)!
              return (
                <li key={role}>
                  <HeroGlyph name={option.glyph} />
                  {option.label}
                  <span>{share}%</span>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      {users.length > 0 && (
        <section className="wiki-matchup-card-side">
          <h4>{text("Tướng hay lên", "Built most by")}</h4>
          <ul>
            {users.map(([hero, share]) => (
              <li key={hero} data-still="">
                <MatchupFace code={hero} />
                <b>{heroName(hero)}</b>
                <small>{share}%</small>
              </li>
            ))}
          </ul>
        </section>
      )}
      {(roles.length > 0 || users.length > 0) && (
        <p className="wiki-matchup-card-note">
          {text("Phần trăm lượt chơi có món này ở giải.", "Share of tournament games finished with this item.")}
        </p>
      )}
    </>
  )
}
