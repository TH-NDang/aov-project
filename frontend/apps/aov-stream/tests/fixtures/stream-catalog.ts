import type { CommunityPost, CommunityProfile, CompetitionView, FeedPost, ProfileKind } from "@aov/community-contracts"
import type { StreamCatalog } from "../../src/lib/seo/static-pages.ts"
import { competition } from "./competition.ts"

/*
 * A small public Stream for the static pages: two seasons with a final each, teams a, b and c, players p1 and p2, two
 * casters, the published pages of team b, player p2, caster s2, a circuit and an organizer, and three posts: news of
 * team b with a picture, a video of the circuit, and a member's own words.
 */

type Extra = Partial<CompetitionView["content"]> & { publishedAt: string; tournament: object }

function season(
  id: string,
  teams: [string, string],
  { publishedAt, tournament, ...content }: Extra,
  seriesId?: string,
): CompetitionView {
  const final = {
    key: "F",
    a: teams[0],
    b: teams[1],
    score: [3, 1] as [number, number],
    scheduledAt: "2026-11-10T12:00:00Z",
    seriesId,
  }
  const view = competition([final], { id, tournament })
  return { ...view, publishedAt, content: { ...view.content, ...content } }
}

export function page(
  kind: ProfileKind,
  id: string,
  code: string,
  name: string,
  extra: Partial<CommunityProfile> & { biography?: string } = {},
): CommunityProfile {
  const { biography = "", ...rest } = extra
  return {
    id,
    version: 1,
    code,
    kind,
    content: { name, biography, links: [], sources: [], history: [], achievements: [], roster: [] },
    published: true,
    represented: false,
    followers: 0,
    updatedAt: "2026-12-01T10:00:00Z",
    ...rest,
  }
}

export function streamCatalog(): StreamCatalog {
  const finals = season(
    "c1",
    ["a", "b"],
    {
      publishedAt: "2026-11-11T08:00:00Z",
      tournament: {
        name: "AWC 2026",
        startsOn: "2026-11-01",
        endsOn: "2026-11-10",
        status: "FINISHED",
        tier: "S",
        venueMode: "OFFLINE",
        placements: [
          { place: "1", teamId: "a", teamName: "Đội A" },
          { place: "2", teamId: "b", teamName: "Đội B" },
        ],
        broadcast: [
          { pageId: "s1", role: "CASTER" },
          { pageId: "s2", role: "HOST" },
        ],
        logoUrl: "/media/awc.png",
      },
      players: { p1: { code: "p1", nickname: "BEO", photoUrl: "/media/beo.jpg" }, p2: { code: "p2", nickname: "LAI" } },
      rosters: [
        { tournamentId: "c1", teamId: "a", playerId: "p1", lane: "MID" },
        { tournamentId: "c1", teamId: "b", playerId: "p2", lane: "JUNGLE" },
      ],
      people: {
        s1: { id: "s1", name: "Caster Một", published: false },
        s2: { id: "s2", code: "host", name: "MC Hai", published: true },
      },
      circuit: { id: "circ", code: "apl", name: "APL", published: true },
      organizer: { id: "org", code: "garena", name: "Garena", published: true },
    },
    "series-f",
  )
  const spring = season("c2", ["a", "c"], {
    publishedAt: "2025-04-01T08:00:00Z",
    tournament: { name: "Giải mùa xuân", startsOn: "2025-03-01", endsOn: "2025-03-20", status: "FINISHED" },
    players: { p1: { code: "p1", nickname: "BEO" } },
    rosters: [{ tournamentId: "c2", teamId: "c", playerId: "p1", lane: "MID" }],
  })
  return {
    // As the API orders them: the newest published first.
    competitions: [finals, spring],
    pages: [
      page("TEAM", "page-b", "team-b", "Đội B", { entityId: "b", updatedAt: "2026-12-05T00:00:00Z" }),
      page("PLAYER", "page-p2", "lai", "LAI", { entityId: "p2" }),
      page("PERSON", "s2", "host", "MC Hai", {
        content: {
          name: "MC Hai",
          links: [{ label: "YouTube", url: "https://youtube.com/@mchai", official: true }],
          sources: [],
          history: [],
          achievements: [],
          roster: [],
          personRoles: ["HOST"],
        },
      }),
      page("CIRCUIT", "circ", "apl", "APL", { biography: "Giải chuyên nghiệp." }),
      page("ORGANIZATION", "org", "garena", "Garena", {
        biography: "Nhà phát hành <ref=team:b>Đội B</ref> và $& $1.\n\nĐoạn hai.",
      }),
      page("TEAM", "hidden", "hidden", "Ẩn", { published: false }),
    ],
    posts: [
      feedPost(
        "post-1",
        {
          kind: "NEWS",
          title: "Đội B vào chung kết",
          body: "Đội B thắng <ref=team:a>Đội A</ref> sau năm ván.\n\nChung kết diễn ra tối nay.",
          imageUrls: ["/media/post-1.jpg", "/media/post-1b.jpg"],
        },
        { id: "page-b", code: "team-b", kind: "TEAM", name: "Đội B", avatarUrl: "/media/team-b.png" },
      ),
      feedPost(
        "post-2",
        {
          kind: "VIDEO",
          body: "Xem lại pha giao tranh quyết định.",
          videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        },
        { id: "circ", code: "apl", kind: "CIRCUIT", name: "APL", avatarUrl: "/media/apl.png" },
      ),
      feedPost("post-3", { body: "Chúc mừng cả đội!", authorName: "Người xem", asPage: false }, null),
    ],
  }
}

/** A published post of the public feed, written by its page unless it has none. */
export function feedPost(
  id: string,
  extra: Partial<CommunityPost>,
  card: Pick<NonNullable<FeedPost["page"]>, "id" | "code" | "kind" | "name" | "avatarUrl"> | null,
): FeedPost {
  return {
    post: {
      id,
      version: 1,
      pageId: card?.id ?? null,
      authorName: card?.name ?? "Thành viên",
      asPage: !!card,
      body: "",
      status: "PUBLISHED",
      createdAt: "2026-12-06T09:00:00Z",
      own: false,
      likes: 0,
      liked: false,
      comments: 0,
      kind: "TEXT",
      ...extra,
    },
    page: card ? { ...card, represented: false } : null,
  }
}
