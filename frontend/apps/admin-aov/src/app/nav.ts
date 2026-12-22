import type { AovNavIconName } from "@/app/aov-nav-icon"

export type NavBadgeKey = "patchNotes"

/** A place a page can be opened at. */
interface NavPlace {
  title: string
  to: string
  icon: AovNavIconName
  /** Short helper shown in the command menu. */
  description: string
  capability?: string
}

/** One part of a page, with an address of its own. Parts of one address differ in its query. */
export type NavTab = NavPlace

/** An entry of the menu. A page made of parts opens at its first one and has no work of its own beside them. */
export interface NavPage extends NavPlace {
  badge?: NavBadgeKey
  /** Has a place of its own on the phone bar; the others are one tap further, under all pages. */
  phone?: boolean
  tabs?: NavTab[]
  /** Other addresses that belong to the page, for the menu to mark it while they are read. */
  paths?: string[]
}

export interface NavGroup {
  /** The first group goes without a heading. */
  title?: string
  pages: NavPage[]
}

type PartedPage = Omit<NavPage, "to" | "tabs" | "capability"> & { tabs: [NavTab, ...NavTab[]] }

const parted = (page: PartedPage): NavPage => ({ ...page, to: page.tabs[0].to })

const catalog = "catalog:read"

export const NAV_GROUPS: NavGroup[] = [
  {
    pages: [
      {
        title: "Hôm nay",
        icon: "dashboard",
        to: "/",
        description: "Việc đang chờ, làm ngay tại chỗ",
        badge: "patchNotes",
        phone: true,
      },
      {
        title: "Patch",
        icon: "releases",
        to: "/game-configuration",
        description: "Thay đổi của tướng, trang bị, lịch phát hành và thị trường",
        capability: catalog,
        phone: true,
        paths: ["/patch-watch"],
      },
    ],
  },
  {
    title: "Wiki",
    pages: [
      parted({
        title: "Tướng",
        icon: "heroes",
        description: "Hồ sơ, build, đấu hạng và ngày ra mắt",
        phone: true,
        tabs: [
          {
            title: "Danh sách",
            icon: "heroes",
            to: "/hero",
            description: "Bản nháp, xuất bản và lịch sử phiên bản của tướng",
            capability: catalog,
          },
          {
            title: "Build đề cử",
            icon: "builds",
            to: "/builds",
            description: "Bộ đồ game đề cử cho từng tướng, đọc từ ảnh màn Chuẩn bị",
            capability: catalog,
          },
          {
            title: "Đấu hạng",
            icon: "ranking",
            to: "/ranking",
            description: "Thống kê tỷ lệ thắng, chọn, cấm và chỉ số mỗi trận đọc từ ảnh game",
            capability: catalog,
          },
          {
            title: "Ngày ra mắt",
            icon: "skins",
            to: "/release-dates",
            description: "Ngày tướng và trang phục ra mắt ở Việt Nam, nguồn và duyệt",
            capability: catalog,
          },
        ],
      }),
      parted({
        title: "Kho trang bị",
        icon: "items",
        description: "Trang bị, phù hiệu, ngọc và phụ trợ",
        tabs: [
          {
            title: "Trang bị",
            icon: "items",
            to: "/items",
            description: "Cửa hàng, công thức ghép",
            capability: catalog,
          },
          {
            title: "Phù hiệu",
            icon: "enchantments",
            to: "/enchantments",
            description: "Bốn hệ phù hiệu",
            capability: catalog,
          },
          {
            title: "Bảng ngọc",
            icon: "arcana",
            to: "/arcana",
            description: "Màu ngọc, cấp và chỉ số",
            capability: catalog,
          },
          {
            title: "Phụ trợ",
            icon: "spells",
            to: "/spells",
            description: "Kỹ năng phụ trợ của tướng",
            capability: catalog,
          },
        ],
      }),
      {
        title: "Chế độ chơi",
        icon: "gameModes",
        to: "/game-modes",
        description: "Chế độ PVP, giải trí và cẩm nang Cờ Liên Quân",
        capability: catalog,
      },
      parted({
        title: "Video",
        icon: "videos",
        description: "Video của Wiki và của kênh chính thức",
        tabs: [
          {
            title: "Video trên Wiki",
            icon: "videos",
            to: "/videos",
            description: "Video của tướng, kỹ năng, trang phục, duyệt và nhập dữ liệu thu thập",
            capability: catalog,
          },
          {
            title: "Kênh chính thức",
            icon: "channelVideos",
            to: "/channel-videos",
            description: "Video và Shorts của kênh Liên Quân trên Wiki: ẩn, đổi loại, gắn tướng",
          },
        ],
      }),
      parted({
        title: "Ảnh và tệp",
        icon: "imageLibrary",
        description: "Ảnh, tệp nguồn và dung lượng lưu trữ",
        paths: ["/storage"],
        tabs: [
          {
            title: "Ảnh công khai",
            icon: "imageLibrary",
            to: "/files",
            description: "Mọi ảnh đang dùng, nguồn và chủ sở hữu",
            capability: catalog,
          },
          {
            title: "Ảnh tướng",
            icon: "heroMedia",
            to: "/files?tab=heroes",
            description: "Head, portrait, cover của tướng và trang phục",
            capability: catalog,
          },
          {
            title: "Bậc trang phục",
            icon: "badges",
            to: "/files?tab=badges",
            description: "Tên, biểu tượng theo ngôn ngữ và trang phục liên quan",
            capability: catalog,
          },
          {
            title: "Tệp nguồn",
            icon: "page",
            to: "/files?tab=sources",
            description: "Bộ tệp đã thu thập và ảnh chụp từ game",
            capability: catalog,
          },
          {
            title: "Dung lượng R2",
            icon: "system",
            to: "/files?tab=storage",
            description: "Số tệp và dung lượng đang dùng",
            capability: catalog,
          },
        ],
      }),
      parted({
        title: "Ngôn ngữ",
        icon: "glossary",
        description: "Thuật ngữ, tên gọi và phần còn thiếu bản dịch",
        tabs: [
          {
            title: "Thuật ngữ",
            icon: "glossary",
            to: "/terminology",
            description: "Tên gọi khác và cách hiển thị của thuật ngữ",
          },
          {
            title: "Tham chiếu danh mục",
            icon: "page",
            to: "/terminology?tab=references",
            description: "Tên gọi khác của tướng, trang bị, kỹ năng trong mô tả",
          },
          {
            title: "Dịch nội dung",
            icon: "translations",
            to: "/translations",
            description: "Tướng, trang bị, thuật ngữ còn thiếu bản dịch",
          },
          {
            title: "Dịch giao diện",
            icon: "translations",
            to: "/translations?view=ui",
            description: "Chữ trên Wiki và Stream còn thiếu bản dịch",
          },
        ],
      }),
    ],
  },
  {
    title: "Giải đấu",
    pages: [
      parted({
        title: "Giải đấu",
        icon: "tournaments",
        description: "Giải đấu, lịch thi đấu, kết quả và thể thức",
        phone: true,
        tabs: [
          {
            title: "Các giải",
            icon: "tournaments",
            to: "/tournaments",
            description: "Giải đấu, lịch thi đấu và kết quả",
          },
          {
            title: "Thể thức",
            icon: "formats",
            to: "/tournaments/formats",
            description: "Thể thức dùng chung, nhiều giải chép luật",
          },
        ],
      }),
      parted({
        title: "Đội và tuyển thủ",
        icon: "teams",
        description: "Hồ sơ đội, tuyển thủ, ban huấn luyện, tổ chức và hệ thống giải",
        paths: ["/pages"],
        tabs: [
          { title: "Đội tuyển", icon: "teams", to: "/teams", description: "Hồ sơ các đội" },
          { title: "Tuyển thủ", icon: "players", to: "/players", description: "Hồ sơ tuyển thủ" },
          { title: "Ban huấn luyện", icon: "coaches", to: "/coaches", description: "Huấn luyện viên và trợ lý" },
          { title: "Broadcast", icon: "broadcast", to: "/broadcast", description: "Bình luận viên và người dẫn" },
          { title: "Nhà sáng tạo", icon: "creators", to: "/creators", description: "Kênh và người làm nội dung" },
          { title: "Tổ chức", icon: "organizations", to: "/organizations", description: "Tổ chức sở hữu đội" },
          { title: "Hệ thống giải", icon: "circuits", to: "/circuits", description: "Các hệ thống giải qua từng mùa" },
        ],
      }),
      parted({
        title: "Cộng đồng",
        icon: "posts",
        description: "Bài viết, yêu cầu, báo cáo, góp ý và chat",
        tabs: [
          {
            title: "Bài viết",
            icon: "posts",
            to: "/posts",
            description: "Gắn bài Stream với tướng, đội, tuyển thủ, giải; ẩn bài",
          },
          {
            title: "Nhận trang",
            icon: "moderation",
            to: "/page-requests",
            description: "Yêu cầu làm đại diện của một trang",
          },
          {
            title: "Báo cáo",
            icon: "moderation",
            to: "/page-requests?view=reports",
            description: "Nội dung bị cộng đồng báo cáo",
          },
          {
            title: "Góp ý",
            icon: "page",
            to: "/media-contact-requests",
            description: "Góp ý Wiki và liên hệ về hình ảnh",
            capability: "media:write",
          },
          {
            title: "Chat trực tiếp",
            icon: "translations",
            to: "/live-chats",
            description: "Ẩn tin và khóa chat người xem trên Stream",
          },
        ],
      }),
    ],
  },
  {
    title: "Hệ thống",
    pages: [
      {
        title: "Người dùng",
        icon: "users",
        to: "/users",
        description: "Quản lý hồ sơ người dùng",
        capability: "user:read",
      },
    ],
  },
]

/** The account is reached from its own place at the foot of the menu. */
const ACCOUNT_PAGE: NavPage = {
  title: "Tài khoản",
  icon: "profile",
  to: "/account",
  description: "Hồ sơ, ảnh đại diện và cài đặt",
}

const NAV_PAGES: NavPage[] = NAV_GROUPS.flatMap((group) => group.pages)

const allowed = (place: { capability?: string }, capabilities: readonly string[]) =>
  !place.capability || capabilities.includes(place.capability)

/** A page as one reader sees it: opened at the first part they may open, or none when there is no such part. */
export function navPageFor(page: NavPage, capabilities: readonly string[]): NavPage | undefined {
  if (!allowed(page, capabilities)) return undefined
  if (!page.tabs) return page
  const tabs = page.tabs.filter((tab) => allowed(tab, capabilities))
  return tabs[0] && { ...page, to: tabs[0].to, tabs }
}

/** The menu as one reader sees it: pages they may not open are left out, and so is a group left with none. */
export function navFor(capabilities: readonly string[]): NavGroup[] {
  return NAV_GROUPS.flatMap((group) => {
    const pages = group.pages.flatMap((page) => navPageFor(page, capabilities) ?? [])
    return pages.length ? [{ ...group, pages }] : []
  })
}

/** Every place the command menu can open, parts of pages included, named so each is found by its own words. */
export function navPlaces(capabilities: readonly string[]): (NavPlace & { page?: string })[] {
  return [...NAV_PAGES, ACCOUNT_PAGE]
    .flatMap((page) => navPageFor(page, capabilities) ?? [])
    .flatMap((page) => page.tabs?.map((tab) => ({ ...tab, page: page.title })) ?? [page])
}

const parse = (to: string) => new URL(to, "http://local")

const under = (path: string, pathname: string) =>
  path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(path + "/")

/** The page of the menu an address belongs to: the one with the most specific address above it. */
export function activeNavPage(pathname: string): NavPage | undefined {
  let active: NavPage | undefined
  let length = -1
  for (const page of NAV_PAGES)
    for (const path of [page.to, ...(page.tabs?.map((tab) => tab.to) ?? []), ...(page.paths ?? [])].map(
      (to) => parse(to).pathname,
    ))
      if (under(path, pathname) && path.length > length) {
        active = page
        length = path.length
      }
  return active
}

/**
 * The part of a page an address shows, when the address is that of a part and not of something opened from it. Parts of
 * one address are told apart by the query they carry; the one that carries none stands for all other queries.
 */
export function activeNavTab(page: NavPage, pathname: string, search: string): NavTab | undefined {
  const params = new URLSearchParams(search)
  let active: NavTab | undefined
  let matched = -1
  for (const tab of page.tabs ?? []) {
    const { pathname: path, searchParams } = parse(tab.to)
    if (path !== pathname || ![...searchParams].every(([key, value]) => params.get(key) === value)) continue
    if (searchParams.size > matched) {
      active = tab
      matched = searchParams.size
    }
  }
  return active
}
