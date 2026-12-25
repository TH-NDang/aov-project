import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@aov/ui/components/public-select"
import { PublicDateFormatSelect } from "@aov/ui/components/public-date-format-select"
import { PublicCurrencySelect } from "@aov/ui/components/public-currency-select"
import { PublicTimeZoneSelect } from "@aov/ui/components/public-time-zone-select"
import { WikiIcon } from "../components/wiki-icon"
import { useWikiContext } from "./wiki-context"
import { localeText, marketName } from "@aov/ui/lib/locale-text"
import { WIKI_LOCALES } from "@aov/ui/lib/wiki-routes"

const FLAGS = new Set(["VN", "US", "TH", "TW", "ID"])

export function MarketFlag({ code }: { code: string }) {
  return FLAGS.has(code) ? (
    <img
      className="wiki-preference-flag"
      src={`/icons/flags/${code.toLowerCase()}.svg`}
      alt=""
      width="20"
      height="14"
    />
  ) : (
    <WikiIcon name="globe" size={16} />
  )
}

/** The settings rows of the phone's "more" sheet: language, time, date, currency and the game market. */
export function WikiPreferenceControls() {
  const context = useWikiContext()
  const { region, locale, regions, regionsPending, regionsError, setRegion } = context
  const t = localeText(locale)
  const current = regions.find((market) => market.code === region)

  return (
    <div className="wiki-preferences-mobile">
      <div className="wiki-preference-row">
        <span>
          <WikiIcon name="globe" size={16} />
          {t("Ngôn ngữ", "Language")}
        </span>
        <LanguageSwitch />
      </div>
      <div className="wiki-preference-row">
        <span>
          <WikiIcon name="clock" size={16} />
          {t("Múi giờ", "Time zone")}
        </span>
        <PublicTimeZoneSelect
          locale={locale}
          product="wiki"
          triggerClassName="wiki-preference-mobile-select wiki-preference-time-zone-select"
        />
      </div>
      <div className="wiki-preference-row">
        <span>
          <WikiIcon name="clock" size={16} />
          {t("Định dạng ngày", "Date format")}
        </span>
        <PublicDateFormatSelect
          locale={locale}
          product="wiki"
          triggerClassName="wiki-preference-mobile-select wiki-preference-time-zone-select"
        />
      </div>
      <div className="wiki-preference-row">
        <span>
          <WikiIcon name="coins" size={16} />
          {t("Tiền tệ", "Currency")}
        </span>
        <PublicCurrencySelect
          locale={locale}
          product="wiki"
          triggerClassName="wiki-preference-mobile-select wiki-preference-time-zone-select"
        />
      </div>
      <div className="wiki-preference-row">
        <span>
          <MarketFlag code={region} />
          {t("Thị trường dữ liệu", "Game market")}
        </span>
        <Select value={region} disabled={regionsPending} onValueChange={setRegion}>
          <SelectTrigger className="wiki-preference-mobile-select" aria-label={t("Thị trường dữ liệu", "Game market")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent drawerTitle={t("Thị trường dữ liệu", "Game market")}>
            {!current && <SelectItem value={region}>{region}</SelectItem>}
            {regions.map((market) => (
              <SelectItem key={market.code} value={market.code} disabled={!market.available}>
                {marketName(market.code, locale, market.displayName)}
                {!market.available ? ` (${t("chưa hỗ trợ", "unavailable")})` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {regionsError && (
        <button className="wiki-preference-retry" type="button" onClick={() => void context.retryRegions()}>
          {t("Chưa tải được thị trường.", "Markets could not be loaded.")} {t("Thử lại", "Retry")}
        </button>
      )}
    </div>
  )
}

/** The languages side by side, the current one filled; each is named in itself. */
function LanguageSwitch() {
  const { locale, setLocale } = useWikiContext()
  const t = localeText(locale)
  return (
    <div className="wiki-preference-segment" role="group" aria-label={t("Ngôn ngữ", "Language")}>
      {WIKI_LOCALES.map((language) => (
        <button
          key={language.locale}
          type="button"
          lang={language.locale}
          aria-pressed={language.locale === locale}
          onClick={() => setLocale(language.locale)}
        >
          {language.name}
        </button>
      ))}
    </div>
  )
}
