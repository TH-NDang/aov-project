import type { AovNavIconName } from "@/app/aov-nav-icon"

export type NavBadgeKey = "patchNotes"

export interface NavItem {
  title: string
  to: string
  icon: AovNavIconName
  /** Short helper shown in the command menu. */
  description: string
  badge?: NavBadgeKey
  soon?: boolean
  activePaths?: string[]
  capability?: string
}

/** The five places of Admin. Each lists its pages in short groups. */
export type NavAreaKey = "home" | "wiki" | "game" | "competition" | "system"

export interface NavGroup {
  /** A short heading; a group that is the only one of its area goes without. */
  title?: string
  items: NavItem[]
}

export interface NavArea {
  key: NavAreaKey
  title: string
  /** The name under the area's mark on the rail and the phone bar, where the full title does not fit. */
  short?: string
  icon: AovNavIconName
  groups: NavGroup[]
}

export const NAV_AREAS: NavArea[] = [
  {
    key: "home",
    title: "Tổng quan",
    icon: "home",
    groups: [
      {
        items: [
          {
            title: "Bảng điều khiển",
            icon: "dashboard",
            to: "/",
            description: "Số liệu và việc cần xử lý",
          },
        ],
      },
    ],
  },
  {
    key: "wiki",
    title: "Wiki",
    icon: "wiki",
    groups: [
      {
        title: "Sổ nhân vật",
        items: [
          {
            title: "Tướng",
            icon: "heroes",
            to: "/hero",
            description: "Bản nháp, xuất bản và lịch sử phiên bản của tướng",
            capability: "catalog:read",
          },
          {
            title: "Ngày ra mắt",
            icon: "skins",
            to: "/release-dates",
            description: "Ngày tướng và trang phục ra mắt ở Việt Nam, nguồn và duyệt",
            capability: "catalog:read",
          },
          {
            title: "Build đề cử",
            icon: "builds",
            to: "/builds",
            description: "Bộ đồ game đề cử cho từng tướng, đọc từ ảnh màn Chuẩn bị",
            capability: "catalog:read",
          },
          {
            title: "Thống kê đấu hạng",
            icon: "ranking",
            to: "/ranking",
            description: "Tỷ lệ thắng, chọn, cấm và chỉ số mỗi trận đọc từ ảnh game",
            capability: "catalog:read",
          },
        ],
      },
      {
        title: "Kho trang bị",
        items: [
          {
            title: "Trang bị",
            icon: "items",
            to: "/items",
            description: "Cửa hàng, công thức ghép",
            capability: "catalog:read",
          },
          {
            title: "Phù hiệu",
            icon: "enchantments",
            to: "/enchantments",
            description: "Bốn hệ phù hiệu",
            capability: "catalog:read",
          },
          {
            title: "Bảng ngọc",
            icon: "arcana",
            to: "/arcana",
            description: "Màu ngọc, cấp và chỉ số",
            capability: "catalog:read",
          },
          {
            title: "Phụ trợ",
            icon: "spells",
            to: "/spells",
            description: "Kỹ năng phụ trợ của tướng",
            capability: "catalog:read",
          },
        ],
      },
      {
        title: "Lối chơi",
        items: [
          {
            title: "Chế độ chơi",
            icon: "gameModes",
            to: "/game-modes",
            description: "Chế độ PVP, giải trí và cẩm nang Cờ Liên Quân",
            capability: "catalog:read",
          },
        ],
      },
    ],
  },
  {
    key: "game",
    title: "Quản lý game",
    short: "Game",
    icon: "game",
    groups: [
      {
        items: [
          {
            title: "Phiên bản và thị trường",
            icon: "releases",
            to: "/game-configuration",
            description: "Mùa, patch và lịch phát hành",
            capability: "catalog:read",
          },
          {
            title: "Theo dõi cập nhật",
            icon: "patchWatch",
            to: "/patch-watch",
            description: "Bài cập nhật mới từ trang chính thức và máy chủ thử nghiệm",
            badge: "patchNotes",
            capability: "catalog:read",
          },
          {
            title: "Video",
            icon: "videos",
            to: "/videos",
            description: "Video của tướng, kỹ năng, trang phục, duyệt và nhập dữ liệu thu thập",
            capability: "catalog:read",
          },
          {
            title: "Kênh video",
            icon: "channelVideos",
            to: "/channel-videos",
            description:
              "Video kênh chính thức và mẹo tướng của nhà sáng tạo trên Wiki: duyệt, ẩn, đổi loại, gắn tướng",
          },
          {
            title: "Thuật ngữ & tham chiếu",
            to: "/terminology",
            icon: "glossary",
            description: "Tên gọi khác, cách hiển thị và xem trước tham chiếu",
          },
          {
            title: "Bản dịch",
            to: "/translations",
            icon: "translations",
            description: "Phần nội dung và giao diện còn thiếu bản dịch theo từng ngôn ngữ",
            capability: "catalog:read",
          },
        ],
      },
    ],
  },
  {
    key: "competition",
    title: "Giải đấu",
    icon: "competition",
    groups: [
      {
        title: "Thi đấu",
        items: [
          {
            title: "Giải đấu",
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
          {
            title: "Hồ sơ thi đấu",
            icon: "competitionProfile",
            to: "/organizations",
            description: "Tổ chức, đội tuyển và tuyển thủ",
            activePaths: [
              "/organizations",
              "/circuits",
              "/teams",
              "/players",
              "/coaches",
              "/broadcast",
              "/creators",
              "/pages",
            ],
          },
        ],
      },
      {
        title: "Kiểm duyệt",
        items: [
          {
            title: "Liên kết cần xem",
            icon: "page",
            to: "/link-review",
            description: "MVP, bình luận viên và người nhận giải còn ghi bằng chữ",
          },
          {
            title: "Yêu cầu & kiểm duyệt",
            icon: "moderation",
            to: "/page-requests",
            description: "Đại diện trang và báo cáo cộng đồng",
          },
          {
            title: "Bài viết",
            icon: "posts",
            to: "/posts",
            description: "Gắn bài Stream với tướng, đội, tuyển thủ, giải; ẩn bài",
          },
        ],
      },
      {
        title: "Trực tiếp",
        items: [
          {
            title: "Chat trực tiếp",
            icon: "moderation",
            to: "/live-chats",
            description: "Ẩn tin và khóa chat người xem trên Stream",
          },
          {
            title: "Livestream",
            icon: "streams",
            to: "/streams",
            description: "Kênh và trạng thái phát trực tiếp",
            soon: true,
          },
        ],
      },
    ],
  },
  {
    key: "system",
    title: "Hệ thống",
    icon: "system",
    groups: [
      {
        items: [
          {
            title: "Quản lý tệp",
            icon: "imageLibrary",
            to: "/files",
            description: "Ảnh, ảnh tướng, bậc trang phục, tệp nguồn và R2",
            capability: "catalog:read",
          },
          {
            title: "Người dùng",
            icon: "users",
            to: "/users",
            description: "Quản lý hồ sơ người dùng",
            capability: "user:read",
          },
        ],
      },
    ],
  },
]

/** Parts of file management that used to be pages of their own, so the command menu still finds them by name. */
export const FILE_NAV: NavItem[] = [
  {
    title: "Ảnh tướng",
    to: "/files?tab=heroes",
    icon: "heroMedia",
    description: "Head, portrait, cover của tướng và trang phục",
    capability: "catalog:read",
  },
  {
    title: "Bậc trang phục",
    to: "/files?tab=badges",
    icon: "badges",
    description: "Tên, biểu tượng theo ngôn ngữ và trang phục liên quan",
    capability: "catalog:read",
  },
]

export const NAV_ITEMS: NavItem[] = [
  ...NAV_AREAS.flatMap((area) => area.groups.flatMap((group) => group.items)),
  {
    title: "Tài khoản",
    icon: "profile",
    to: "/account",
    description: "Hồ sơ, ảnh đại diện và cài đặt",
  },
]

function navPathMatches(path: string, pathname: string) {
  return path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(path + "/")
}

export function isNavActive(item: Pick<NavItem, "to" | "activePaths">, pathname: string) {
  return (item.activePaths ?? [item.to]).some((path) => navPathMatches(path, pathname))
}

/** Only the most specific match is highlighted, so "/tournaments/formats" does not also light up "/tournaments". */
export function activeNavItem(pathname: string, items: NavItem[] = NAV_ITEMS) {
  let active: NavItem | undefined
  let length = -1
  for (const item of items)
    for (const path of item.activePaths ?? [item.to])
      if (navPathMatches(path, pathname) && path.length > length) {
        active = item
        length = path.length
      }
  return active
}

/** The area that lists the page being read, if the navigation lists it. */
export function activeNavArea(pathname: string): NavArea | undefined {
  const item = activeNavItem(pathname)
  return item && NAV_AREAS.find((area) => area.groups.some((group) => group.items.includes(item)))
}

const profilePageIcons: Record<string, AovNavIconName> = {
  "/organizations": "organizations",
  "/circuits": "circuits",
  "/teams": "teams",
  "/players": "players",
  "/coaches": "coaches",
  "/broadcast": "broadcast",
  "/creators": "creators",
}

export function pageNavIcon(location: string): AovNavIconName {
  const { pathname, searchParams } = new URL(location, "http://local")
  if (pathname === "/files") {
    const part = FILE_NAV.find(
      (item) => new URL(item.to, "http://local").searchParams.get("tab") === searchParams.get("tab"),
    )
    if (part) return part.icon
  }
  return profilePageIcons[pathname] ?? activeNavItem(pathname)?.icon ?? "page"
}
