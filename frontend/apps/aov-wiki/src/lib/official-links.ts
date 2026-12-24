/**
 * The game's official pages in each market, for the page of official links. A page is listed only when Garena's own
 * site or channel of that market leads to it, or when it is an account its network has verified;
 * docs/official-links.md says how to add one and which were left out.
 */
import { siteAddress } from "./site-address.ts"

export const LINK_MARKETS = ["VN", "TH", "TW", "ID"] as const
export type LinkMarket = (typeof LINK_MARKETS)[number]

/** What a reader comes for, in the order the page shows it. */
export const LINK_NEEDS = ["download", "topUp", "redeem", "support", "social", "news", "esports", "testServer"] as const
export type LinkNeed = (typeof LINK_NEEDS)[number]

type Words = readonly [vietnamese: string, english: string]

export const NEED_NAMES: Record<LinkNeed, Words> = {
  download: ["Tải game", "Download"],
  topUp: ["Nạp quân huy", "Top up vouchers"],
  redeem: ["Nhập giftcode", "Redeem a code"],
  support: ["Hỗ trợ, khiếu nại", "Support"],
  social: ["Mạng xã hội", "Social media"],
  news: ["Tin tức", "News"],
  esports: ["Giải đấu", "Esports"],
  testServer: ["Máy chủ thử nghiệm", "Test server"],
}

export interface ListedLink {
  url: string
  name: Words
  /** The day an editor last opened the page (yyyy-mm-dd); the daily check of the site takes over from there. */
  openedOn: string
}

const OPENED = "2026-12-23"
/** The day the pages the first round had missed were looked up. */
const ADDED = "2026-12-24"
const link = (url: string, vietnamese: string, english = vietnamese, openedOn = OPENED): ListedLink => ({
  url,
  name: [vietnamese, english],
  openedOn,
})
const stores = (android: string, apple: string) => [
  link(`https://play.google.com/store/apps/details?id=${android}`, "Google Play"),
  link(`https://apps.apple.com/${apple}`, "App Store"),
]

const added = (url: string, vietnamese: string, english = vietnamese) => link(url, vietnamese, english, ADDED)

/** The only test server found is Vietnam's; Garena's Taiwanese test page sends its players there as well. */
const vietnamTestServer = link(
  "https://mctn.lienquan.garena.vn/",
  "Máy chủ thử nghiệm Việt Nam",
  "Vietnam's test server",
)

export const OFFICIAL_LINKS: Record<LinkMarket, Partial<Record<LinkNeed, readonly ListedLink[]>>> = {
  VN: {
    download: stores("com.garena.game.kgvn", "vn/app/id1150288115"),
    topUp: [link("https://napthe.vn/?app=100054", "Trung tâm nạp thẻ Garena", "Garena top-up centre")],
    redeem: [link("https://giftcode.lienquan.garena.vn/", "Trang nhận giftcode", "Giftcode page")],
    support: [link("https://hotro.garena.vn/", "Hỗ trợ Garena", "Garena support")],
    social: [
      link("https://www.facebook.com/LienquanMobile", "Facebook"),
      added("https://www.facebook.com/caothuLQM", "Facebook Cao Thủ Liên Quân", "Facebook esports"),
      added("https://www.facebook.com/sanchoicongdonglienquan", "Facebook cộng đồng", "Facebook community"),
      link("https://www.youtube.com/@GarenaLienQuanMobileVN", "YouTube"),
      added("https://www.youtube.com/@LienQuanMobileSportsGarena", "YouTube giải đấu", "YouTube esports"),
      link("https://www.tiktok.com/@lienquanmobile_garena", "TikTok"),
      added("https://www.tiktok.com/@caothulienquan.official", "TikTok Cao Thủ Liên Quân", "TikTok esports"),
      added("https://www.tiktok.com/@gocnhin.caothulienquan", "TikTok góc nhìn tuyển thủ", "TikTok player view"),
      link("https://www.instagram.com/lienquanmobile", "Instagram"),
      added("https://www.threads.com/@lienquanmobile", "Threads"),
      added("https://www.threads.com/@caothulienquan.official", "Threads Cao Thủ Liên Quân", "Threads esports"),
    ],
    news: [
      link("https://lienquan.garena.vn/", "Trang chủ Liên Quân", "Game website"),
      link("https://lienquan.garena.vn/tin-tuc/", "Tin tức và sự kiện", "News and events"),
      link("https://lienquan.garena.vn/cap-nhat/", "Ghi chú cập nhật", "Patch notes"),
      added("https://hocvien.lienquan.garena.vn/", "Học viện Liên Quân", "Guides by players"),
      added("https://congdong.lienquan.garena.vn/", "Sự kiện cộng đồng", "Community events"),
    ],
    esports: [
      link("https://lienquan.garena.vn/tin-tuc/giai-dau/", "Tin giải đấu", "Esports news"),
      added("https://www.facebook.com/caothuLQM", "Cao Thủ Liên Quân", "Esports news on Facebook"),
      link("https://www.youtube.com/@LienQuanMobileSportsGarena", "Kênh phát trực tiếp giải", "Tournament broadcasts"),
    ],
    testServer: [
      link("https://mctn.lienquan.garena.vn/", "Đăng ký, tải bản thử nghiệm", "Sign up and get the test build"),
    ],
  },
  TH: {
    download: stores("com.garena.game.kgth", "th/app/id1150337432"),
    topUp: [link("https://termgame.com/?app=100055", "Termgame của Garena", "Garena Termgame")],
    support: [
      link("https://cs.agentic.garena.in.th/service/garena-rov", "Hỗ trợ Garena RoV", "Garena RoV support"),
      link("https://cs.agentic.garena.in.th/service/problem-with-top-up/tickets", "Báo lỗi nạp thẻ", "Top-up problem"),
    ],
    social: [
      link("https://www.facebook.com/ROVTH/", "Facebook"),
      added("https://www.facebook.com/ROVTHeSports", "Facebook giải đấu", "Facebook esports"),
      link("https://www.youtube.com/@garenarovthai", "YouTube"),
      added("https://www.tiktok.com/@garenarovthailand", "TikTok"),
      link("https://www.instagram.com/garena_rov_official/", "Instagram"),
      added("https://www.threads.com/@garena_rov_official", "Threads"),
      link("https://x.com/garenarovth", "X"),
    ],
    news: [
      link("https://www.rov.in.th/", "Trang chủ RoV", "Game website"),
      link("https://www.rov.in.th/contents", "Tin tức và sự kiện", "News and events"),
      link("https://www.rov.in.th/patch-notes", "Ghi chú cập nhật", "Patch notes"),
    ],
    esports: [
      link("https://www.rov.in.th/esports-news", "Tin giải đấu", "Esports news"),
      added("https://www.facebook.com/ROVTHeSports", "Facebook giải RoV", "RoV tournaments on Facebook"),
    ],
    testServer: [
      vietnamTestServer,
      // The Thai site keeps the notes of the test server among its patch notes.
      link("https://www.rov.in.th/patch-notes", "Ghi chú từng đợt thử nghiệm", "Notes of each test build"),
    ],
  },
  TW: {
    download: stores("com.garena.game.kgtw", "tw/app/id1089079153"),
    topUp: [link("https://shop.garena.tw/?app=100050", "Trung tâm nạp Garena", "Garena top-up centre")],
    redeem: [
      link("https://tw.support.garena.com/article/aov/game/3", "Cách nhập trong game", "How to redeem in the game"),
    ],
    support: [link("https://tw.support.garena.com/article/aov/game", "Hỗ trợ Garena", "Garena support")],
    social: [
      link("https://www.facebook.com/AoVTW/", "Facebook"),
      added("https://www.facebook.com/AoVGCS", "Facebook giải đấu", "Facebook esports"),
      link("https://www.youtube.com/@garenaaovtw", "YouTube"),
      added("https://www.tiktok.com/@moba.garena.taiwan", "TikTok"),
      added("https://www.instagram.com/moba.garena.tw/", "Instagram"),
      added("https://www.threads.com/@moba.garena.tw", "Threads"),
    ],
    news: [
      link("https://moba.garena.tw/", "Trang chủ 傳說對決", "Game website"),
      link("https://moba.garena.tw/news", "Tin tức và sự kiện", "News and events"),
    ],
    esports: [
      link("https://moba.garena.tw/news/Esports", "Tin giải đấu", "Esports news"),
      link("https://www.facebook.com/AoVGCS", "Facebook giải GCS", "GCS on Facebook"),
      link("https://acsesports.moba.garena.tw/", "Giải sinh viên ACS", "ACS campus league"),
    ],
    testServer: [link("https://exp.moba.garena.tw/", "Đăng ký, ghi chú bản thử nghiệm", "Sign up and test notes")],
  },
  ID: {
    download: stores("com.garena.game.kgid", "id/app/id1222857607"),
    topUp: [link("https://kiosgamer.co.id/?app=100057", "Kiosgamer của Garena", "Garena Kiosgamer")],
    support: [
      link("https://help.garena.co.id/faq/aov", "Hỗ trợ Garena", "Garena support"),
      link("https://help.garena.co.id/ticket/create", "Gửi yêu cầu hỗ trợ", "Open a support ticket"),
    ],
    social: [
      link("https://www.facebook.com/garenaaovid/", "Facebook"),
      added("https://www.facebook.com/aovesportsid", "Facebook giải đấu", "Facebook esports"),
      link("https://www.youtube.com/@garenaaovid", "YouTube"),
      added("https://www.tiktok.com/@garenaaovid", "TikTok"),
      link("https://www.instagram.com/garenaaovid/", "Instagram"),
      added("https://www.instagram.com/aov.esports.id/", "Instagram giải đấu", "Instagram esports"),
      added("https://www.threads.com/@garenaaovid", "Threads"),
    ],
    news: [
      link("https://main.aov.garena.co.id/", "Trang chủ AOV", "Game website"),
      link("https://main.aov.garena.co.id/news/latest", "Tin tức và sự kiện", "News and events"),
      link("https://main.aov.garena.co.id/news/update", "Ghi chú cập nhật", "Patch notes"),
    ],
    esports: [
      link("https://main.aov.garena.co.id/news/esports", "Tin giải đấu", "Esports news"),
      link("https://www.facebook.com/aovesportsid", "Facebook AOV Esports", "AOV Esports on Facebook"),
    ],
    testServer: [vietnamTestServer],
  },
}

/**
 * Where an Android phone in Vietnam gets another market's build: QooApp, a store Garena does not run. These are the only
 * listed pages that are not official, so they stand apart from OFFICIAL_LINKS and the page says whose store it is.
 */
const qooApp = (id: number) => link(`https://m-apps.qoo-app.com/app/${id}`, "QooApp")
export const OUTSIDE_STORE: Partial<Record<LinkMarket, ListedLink>> = {
  TH: qooApp(18590),
  TW: qooApp(5759),
  ID: qooApp(8876),
}

/** Needs every reader has, whose place says so when no official page of the market covers one. */
export const MAIN_NEEDS = ["download", "topUp", "redeem", "support"] as const satisfies readonly LinkNeed[]

/** Every page the check opens, once each: the official ones of every market and need, then the outside store's. */
export function allListedLinks() {
  const official = LINK_MARKETS.flatMap((market) => LINK_NEEDS.flatMap((need) => OFFICIAL_LINKS[market][need] ?? []))
  const links = [...official, ...Object.values(OUTSIDE_STORE)]
  return [...new Map(links.map((listed) => [listed.url, listed])).values()]
}

const marketOf = (value: string | null | undefined) => LINK_MARKETS.find((market) => market === value?.toUpperCase())

/** The market whose links are shown: the one in the address, else the one the reader browses, else Vietnam. */
export const linkMarket = (inAddress: string | undefined, browsing: string): LinkMarket =>
  marketOf(inAddress) ?? marketOf(browsing) ?? "VN"

/** A market's own address of the page, as an internal path. */
export const officialLinksPath = (market?: LinkMarket) =>
  market ? `/official-links/${market.toLowerCase()}` : "/official-links"

/** The file the daily check leaves beside the site's pages (scripts/official-links-check.mts). */
export const OFFICIAL_LINKS_STATUS = "official-links-status.json"

/** What the daily check knows of one page. */
export interface LinkStatus {
  /** The last day it opened. */
  openedOn: string
  /** The first day in a row it did not, and why; `broken` once that is certain. */
  failing?: { since: string; reason: string; broken: boolean }
}

export interface OfficialLinksStatus {
  /** When the pages were last tried. */
  checkedAt: string
  links: Record<string, LinkStatus | undefined>
}

/** A link as the page shows it: the day it last opened, or since when it has not. */
export function linkStanding(official: ListedLink, status: OfficialLinksStatus | undefined) {
  const known = status?.links[official.url]
  if (known?.failing?.broken) return { broken: true, day: known.failing.since } as const
  const openedOn = known && known.openedOn > official.openedOn ? known.openedOn : official.openedOn
  return { broken: false, day: openedOn } as const
}

/** The links of a group that opened on the latest day any of them did: that day is the group's, the others say their own. */
export function lastOpened(links: readonly ListedLink[], status: OfficialLinksStatus | undefined) {
  const opening = links.filter((link) => !linkStanding(link, status).broken)
  const latest = opening
    .map((link) => linkStanding(link, status).day)
    .sort()
    .at(-1)
  return opening.filter((link) => linkStanding(link, status).day === latest)
}

/** The address of a link as readers compare it: on a social network the account, elsewhere the owner's domain. */
export function linkAddress(official: ListedLink, need: LinkNeed) {
  const address = siteAddress(official.url)
  return need === "social" ? { before: "", own: address.path.replace(/^\/|\/$/g, ""), after: "" } : address.parts
}
