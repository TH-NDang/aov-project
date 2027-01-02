import type { WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { createBrowserRouter, createMemoryRouter, Navigate, type RouteObject } from "react-router"
import { LegacyHeroRedirect } from "./legacy-hero-redirect"
import { AppShell } from "./layout/app-shell"
import type { RouteHandle } from "./layout/site-header"
import { AppLoading, RouteError } from "./route-error"
import { LegacyMediaRedirect } from "@/features/media/components/legacy-media-redirect"
import { MovedRedirect } from "./moved-redirect"
import { HeroCrumb, TournamentCrumb } from "./layout/entity-crumbs"
import { setBreadcrumbRoutes } from "./layout/breadcrumb-routes"

const handle = (crumb: RouteHandle["crumb"]): RouteHandle => ({ crumb })
const title = (text: string) => handle(() => text)

/** The four catalogs of the armory are one page, which starts afresh on each of them. */
const armory = async (kind: WarehouseKind) => {
  const { ArmoryPage } = await import("@/features/warehouse/pages/armory-page")
  return { Component: () => <ArmoryPage kind={kind} /> }
}

const community = async (part: "inbox" | "posts" | "chat") => {
  const { CommunityPage } = await import("@/features/community/community-page")
  return { Component: () => <CommunityPage part={part} /> }
}

const videos = async (part: "waiting" | "live") => {
  const { VideosPage } = await import("@/features/videos/videos-page")
  return { Component: () => <VideosPage part={part} /> }
}

const routes: RouteObject[] = [
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <AppLoading />,
    handle: title("AOV Admin"),
    children: [
      {
        path: "terminology",
        handle: title("Thuật ngữ"),
        lazy: async () => ({ Component: (await import("@/features/terminology/terminology-page")).TerminologyPage }),
      },
      {
        path: "translations",
        handle: title("Bản dịch"),
        lazy: async () => ({ Component: (await import("@/features/translations/translations-page")).TranslationsPage }),
      },
      {
        path: "hero-names",
        handle: title("Tên tướng"),
        lazy: async () => ({ Component: (await import("@/features/hero-names/hero-names-page")).HeroNamesPage }),
      },
      {
        path: "skins",
        handle: title("Trang phục"),
        lazy: async () => ({ Component: (await import("@/features/skins/skins-page")).SkinsPage }),
      },
      {
        path: "skins/badges",
        handle: title("Bậc trang phục"),
        lazy: async () => ({
          Component: (await import("@/features/media/pages/badge-library-page")).BadgeLibraryPage,
        }),
      },
      { path: "release-dates", element: <MovedRedirect to="/skins?show=wait" /> },
      {
        path: "videos",
        handle: title("Video"),
        lazy: () => videos("waiting"),
      },
      {
        path: "videos/live",
        handle: title("Video đang hiện"),
        lazy: () => videos("live"),
      },
      // The channels' videos had a page of their own; they are one source of the videos readers see.
      { path: "channel-videos", element: <MovedRedirect to="/videos/live?source=channels" /> },
      {
        path: "patch-watch",
        handle: title("Bài cập nhật"),
        lazy: async () => ({ Component: (await import("@/features/patch-watch/patch-watch-page")).PatchWatchPage }),
      },
      {
        path: "account",
        handle: title("Tài khoản"),
        lazy: async () => ({ Component: (await import("@/features/users/account-page")).AccountPage }),
      },
      // The profile and the settings were two pages until they became the account page.
      { path: "profile", element: <MovedRedirect to="/account" /> },
      { path: "settings", element: <MovedRedirect to="/account" hash="#cai-dat" /> },
      {
        errorElement: <RouteError />,
        children: [
          {
            index: true,
            handle: title("Hôm nay"),
            lazy: async () => ({ Component: (await import("@/features/today/today-page")).TodayPage }),
          },
          {
            path: "game-configuration",
            handle: title("Patch"),
            lazy: async () => ({ Component: (await import("@/features/patch/patch-page")).PatchPage }),
          },
          {
            path: "publishing-media",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <MovedRedirect to="/files" />,
          },
          {
            path: "media-contact-requests",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <MovedRedirect to="/community?kind=feedback" />,
          },
          {
            // The file manager lived at /image-management before it held more than images.
            path: "image-management",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <MovedRedirect to="/files" />,
          },
          {
            path: "files",
            handle: title("Ảnh và tệp"),
            lazy: async () => ({ Component: (await import("@/features/files/files-page")).FilesPage }),
          },
          {
            path: "files/sources",
            handle: title("Tệp nguồn"),
            lazy: async () => ({ Component: (await import("@/features/files/source-files-page")).SourceFilesPage }),
          },
          {
            // The list stays beside the entry, with its search and scroll, while going from one to the next.
            path: "system/:part?/:userId?",
            handle: title("Hệ thống"),
            lazy: async () => ({ Component: (await import("@/features/system/system-page")).SystemPage }),
          },
          // The users and the storage were two pages until they became one.
          { path: "users", element: <MovedRedirect to="/system" /> },
          {
            path: "users/:userId",
            lazy: async () => ({ Component: (await import("@/features/system/system-page")).MovedUser }),
          },
          { path: "storage/usage", element: <MovedRedirect to="/system/storage" /> },
          {
            path: "publishing/*",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <LegacyHeroRedirect />,
          },
          {
            // The list stays beside the hero, with its search and scroll, while going from one hero to the next.
            path: "hero",
            handle: title("Tướng"),
            lazy: async () => ({
              Component: (await import("@/features/publishing/pages/hero-library-page")).HeroLibraryPage,
            }),
            children: [
              { index: true, handle: title("Tướng"), element: null },
              {
                path: ":heroId/translations",
                handle: title("Biên dịch tướng"),
                lazy: async () => {
                  const { PublishingPage } = await import("@/features/publishing/pages/publishing-page")
                  return { Component: () => <PublishingPage translationMode /> }
                },
              },
              {
                path: ":heroId",
                handle: handle((match) => <HeroCrumb heroId={match.params.heroId} fallback="Tướng" />),
                lazy: async () => ({
                  Component: (await import("@/features/publishing/pages/publishing-page")).PublishingPage,
                }),
              },
            ],
          },
          {
            path: "builds",
            handle: title("Build đề cử"),
            lazy: async () => ({ Component: (await import("@/features/builds/builds-page")).BuildsPage }),
          },
          {
            path: "machine-builds",
            handle: title("Build máy tạo"),
            lazy: async () => ({
              Component: (await import("@/features/machine-builds/machine-builds-page")).MachineBuildsPage,
            }),
          },
          {
            path: "ranking",
            handle: title("Meta tướng"),
            lazy: async () => ({ Component: (await import("@/features/ranking/ranking-page")).RankingPage }),
          },
          {
            path: "hero/publish-readiness",
            handle: title("Sẵn sàng xuất bản"),
            lazy: async () => ({
              Component: (await import("@/features/publishing/pages/publish-readiness-page")).PublishReadinessPage,
            }),
          },
          {
            path: "hero/import",
            handle: title("Nhập tướng"),
            element: null,
          },
          {
            path: "hero/new",
            handle: title("Tạo tướng"),
            lazy: async () => ({
              Component: (await import("@/features/publishing/pages/create-hero-page")).CreateHeroPage,
            }),
          },
          {
            path: "heroes/*",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <Navigate to="/hero" replace />,
          },
          {
            path: "reference/skins/*",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <Navigate to="/hero" replace />,
          },
          {
            path: "skins/*",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <Navigate to="/hero" replace />,
          },
          {
            path: "storage",
            handle: title("Lưu trữ"),
            lazy: async () => ({ Component: (await import("@/features/storage/storage-page")).StoragePage }),
          },
          {
            path: "items",
            handle: title("Trang bị"),
            lazy: () => armory("items"),
          },
          {
            path: "enchantments",
            handle: title("Phù hiệu"),
            lazy: () => armory("enchantments"),
          },
          {
            path: "arcana",
            handle: title("Bảng ngọc"),
            lazy: () => armory("arcana"),
          },
          {
            path: "game-modes/:modeId?",
            handle: title("Chế độ chơi"),
            lazy: async () => ({ Component: (await import("@/features/game-modes/game-modes-page")).GameModesPage }),
          },
          {
            path: "game-modes/:modeId/auto-chess",
            handle: title("Cẩm nang Cờ Liên Quân"),
            lazy: async () => ({
              Component: (await import("@/features/game-modes/auto-chess/guide-page")).AutoChessGuidePage,
            }),
          },
          {
            path: "game-modes/:modeId/map",
            handle: title("Bản đồ chiến trường"),
            lazy: async () => ({
              Component: (await import("@/features/game-modes/map/map-page")).BattleMapPage,
            }),
          },
          {
            path: "spells",
            handle: title("Phụ trợ"),
            lazy: () => armory("spells"),
          },
          // The image workspace became the image page and the badges beside the skins; its addresses keep working.
          { path: "hero/media", handle: { pageTab: false } satisfies RouteHandle, element: <LegacyMediaRedirect /> },
          { path: "portraits", handle: { pageTab: false } satisfies RouteHandle, element: <LegacyMediaRedirect /> },
          {
            path: "media/head",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <LegacyMediaRedirect />,
          },
          {
            path: "media/cover",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <LegacyMediaRedirect />,
          },
          {
            path: "media/head-cover",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <LegacyMediaRedirect />,
          },
          {
            path: "media/badges",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <LegacyMediaRedirect tab="badges" />,
          },
          {
            path: "tournaments",
            handle: title("Giải đấu"),
            lazy: async () => ({
              Component: (await import("@/features/tournaments/hub/tournament-hub-page")).TournamentHubPage,
            }),
          },
          {
            path: "tournaments/formats",
            handle: title("Thể thức"),
            lazy: async () => ({
              Component: (await import("@/features/competition/formats/format-library-page")).FormatLibraryPage,
            }),
          },
          {
            path: "tournaments/tiers",
            handle: title("Cách tính hạng giải"),
            lazy: async () => ({
              Component: (await import("@/features/tournaments/tiers/tier-rules-page")).TierRulesPage,
            }),
          },
          {
            path: "tournaments/trash",
            handle: title("Thùng rác giải đấu"),
            lazy: async () => ({
              Component: (await import("@/features/tournaments/pages/trash-page")).TournamentTrashPage,
            }),
          },
          // Names to link became one of the queues of the first page.
          {
            path: "link-review",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <MovedRedirect to="/?queue=names" />,
          },
          {
            path: "tournaments/registry",
            handle: { pageTab: false } satisfies RouteHandle,
            lazy: async () => ({
              Component: (await import("@/features/tournaments/components/legacy-registry-redirect"))
                .LegacyRegistryRedirect,
            }),
          },
          {
            path: "teams",
            handle: title("Đội"),
            lazy: async () => {
              const { ProfilesPage } = await import("@/features/community/profiles/profiles-page")
              return { Component: () => <ProfilesPage key="teams" part="teams" /> }
            },
          },
          {
            path: "players",
            handle: title("Người"),
            lazy: async () => {
              const { ProfilesPage } = await import("@/features/community/profiles/profiles-page")
              return { Component: () => <ProfilesPage key="people" part="people" /> }
            },
          },
          {
            path: "organizations",
            handle: title("Đơn vị"),
            lazy: async () => {
              const { ProfilesPage } = await import("@/features/community/profiles/profiles-page")
              return { Component: () => <ProfilesPage key="units" part="units" /> }
            },
          },
          // Each kind of person and of unit had a list of its own.
          {
            path: "coaches",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <MovedRedirect to="/players?role=COACHING" />,
          },
          {
            path: "broadcast",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <MovedRedirect to="/players?role=BROADCAST" />,
          },
          {
            path: "creators",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <MovedRedirect to="/players?role=CREATOR" />,
          },
          {
            path: "circuits",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <MovedRedirect to="/organizations?kind=CIRCUIT" />,
          },
          {
            path: "pages/:pageId",
            handle: { pageTab: false } satisfies RouteHandle,
            lazy: async () => ({
              Component: (await import("@/features/community/profiles/page-redirect")).PageRedirect,
            }),
          },
          { path: "community", handle: title("Chờ trả lời"), lazy: () => community("inbox") },
          { path: "community/posts", handle: title("Bài viết"), lazy: () => community("posts") },
          { path: "community/chat", handle: title("Chat trực tiếp"), lazy: () => community("chat") },
          {
            path: "page-requests",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <MovedRedirect to="/community" />,
          },
          {
            path: "posts",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <MovedRedirect to="/community/posts" />,
          },
          {
            path: "live-chats",
            handle: { pageTab: false } satisfies RouteHandle,
            element: <MovedRedirect to="/community/chat" />,
          },
          {
            path: "tournaments/:tournamentId",
            handle: handle((match) => (
              <TournamentCrumb tournamentId={match.params.tournamentId} fallback="Chi tiết giải" />
            )),
            lazy: async () => ({
              Component: (await import("@/features/competition/competition-workspace")).CompetitionWorkspace,
            }),
          },
          {
            path: "tournaments/:tournamentId/matches/:seriesId",
            handle: title("Trận đấu"),
            lazy: async () => ({ Component: (await import("@/features/esports/pages/match-page")).MatchPage }),
          },
          {
            path: "tournaments/:tournamentId/matches/:seriesId/games/:gameId",
            handle: title("Diễn biến ván"),
            lazy: async () => ({ Component: (await import("@/features/esports/pages/game-page")).GamePage }),
          },
          // A page that never held more than a note that it was to come.
          { path: "streams", handle: { pageTab: false } satisfies RouteHandle, element: <MovedRedirect to="/" /> },
          {
            path: "*",
            handle: title("Không tìm thấy"),
            lazy: async () => ({ Component: (await import("@/features/placeholders/not-found-page")).NotFoundPage }),
          },
        ],
      },
    ],
  },
]

setBreadcrumbRoutes(routes)

export const router =
  import.meta.env.VITE_ROUTER === "memory"
    ? createMemoryRouter(routes)
    : createBrowserRouter(routes, { basename: import.meta.env.BASE_URL.replace(/\/$/, "") || "/" })
