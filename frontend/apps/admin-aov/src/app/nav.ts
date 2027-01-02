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

/** One part of a page, with an address of its own. */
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
        description: "Hồ sơ, trang phục, build và meta",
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
            title: "Trang phục",
            icon: "skins",
            to: "/skins",
            description: "Ngày ra mắt ở Việt Nam, bậc và tên tiếng Anh của mọi trang phục",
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
            title: "Build máy tạo",
            icon: "machineBuilds",
            to: "/machine-builds",
            description: "Build máy tạo cho bản game mới, kèm lý do từng món, duyệt xong mới lên Wiki",
            capability: catalog,
          },
          {
            title: "Meta tướng",
            icon: "ranking",
            to: "/ranking",
            description: "Thống kê tỷ lệ thắng, chọn, cấm và chỉ số mỗi trận đọc từ ảnh game",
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
            title: "Chờ duyệt",
            icon: "videos",
            to: "/videos",
            description: "Duyệt video tìm được cho tướng, kỹ năng và trang phục, nhập dữ liệu thu thập",
            capability: catalog,
          },
          {
            title: "Đang hiện",
            icon: "channelVideos",
            to: "/videos/live",
            description: "Video của Wiki và kênh chính thức mà người xem thấy: ẩn, đổi loại, gắn tướng",
          },
        ],
      }),
      parted({
        title: "Ảnh và tệp",
        icon: "imageLibrary",
        description: "Ảnh của Wiki và tệp nguồn",
        tabs: [
          {
            title: "Ảnh",
            icon: "imageLibrary",
            to: "/files",
            description: "Mọi ảnh đang dùng, nguồn và chủ sở hữu",
            capability: catalog,
          },
          {
            title: "Tệp nguồn",
            icon: "page",
            to: "/files/sources",
            description: "Bộ tệp đã thu thập và ảnh chụp từ game",
            capability: catalog,
          },
        ],
      }),
      parted({
        title: "Ngôn ngữ",
        icon: "glossary",
        description: "Bản dịch còn thiếu, tên tướng theo khu vực và thuật ngữ",
        tabs: [
          {
            title: "Dịch",
            icon: "translations",
            to: "/translations",
            description: "Gõ bản dịch còn thiếu của tướng, trang bị, thuật ngữ",
          },
          {
            title: "Tên tướng",
            icon: "heroes",
            to: "/hero-names",
            description: "Tên ở Đài Loan, Thái Lan, Indonesia và tên gọi khác của từng tướng",
          },
          {
            title: "Thuật ngữ",
            icon: "glossary",
            to: "/terminology",
            description: "Định nghĩa và tên gọi khác của thuật ngữ, tướng, trang bị",
          },
        ],
      }),
    ],
  },
  {
    title: "Giải đấu",
    pages: [
      {
        title: "Giải đấu",
        icon: "tournaments",
        to: "/tournaments",
        description: "Giải đấu, lịch thi đấu, kết quả và thể thức",
        phone: true,
      },
      parted({
        title: "Đội và tuyển thủ",
        icon: "teams",
        description: "Hồ sơ đội, tuyển thủ, huấn luyện viên, tổ chức và hệ thống giải",
        paths: ["/pages"],
        tabs: [
          { title: "Đội", icon: "teams", to: "/teams", description: "Hồ sơ các đội" },
          {
            title: "Người",
            icon: "players",
            to: "/players",
            description: "Tuyển thủ, huấn luyện viên, bình luận viên, nhà sáng tạo",
          },
          {
            title: "Đơn vị",
            icon: "organizations",
            to: "/organizations",
            description: "Tổ chức sở hữu đội và các hệ thống giải",
          },
        ],
      }),
      parted({
        title: "Cộng đồng",
        icon: "posts",
        description: "Việc chờ trả lời, bài viết, lượt xem và chat trên Stream",
        tabs: [
          {
            title: "Chờ trả lời",
            icon: "moderation",
            to: "/community",
            description: "Yêu cầu nhận trang, báo cáo và góp ý",
          },
          {
            title: "Bài viết",
            icon: "posts",
            to: "/community/posts",
            description: "Gắn bài Stream với tướng, đội, giải; ẩn bài; lượt xem và lượt thích",
          },
          {
            title: "Chat trực tiếp",
            icon: "translations",
            to: "/community/chat",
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
        title: "Hệ thống",
        icon: "system",
        to: "/system",
        description: "Người dùng và dung lượng lưu trữ",
        capability: catalog,
        paths: ["/storage"],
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
