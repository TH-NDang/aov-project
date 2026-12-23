/** Second-level names under which countries sell domains, such as the "co" of kiosgamer.co.id. */
const COUNTRY_SECOND_LEVELS = new Set(["ac", "co", "com", "go", "in", "net", "or", "org"])

/** The part of a host that someone registered, which is what tells a real site from a look-alike. */
export function registeredDomain(host: string) {
  const labels = host.toLowerCase().split(".")
  const underCountry = labels.at(-1)?.length === 2 && COUNTRY_SECOND_LEVELS.has(labels.at(-2) ?? "")
  return labels.slice(underCountry ? -3 : -2).join(".")
}

/**
 * An address split around the registered domain, as browsers draw it: `giftcode.lienquan.` `garena.vn` and what comes
 * after. "www." and the query are left out; the last slash too.
 */
export function siteAddress(url: string) {
  const { hostname, pathname } = new URL(url)
  const host = hostname.replace(/^www\./, "")
  const own = registeredDomain(host)
  return {
    path: pathname,
    parts: { before: host.slice(0, host.length - own.length), own, after: pathname.replace(/\/$/, "") },
  }
}
