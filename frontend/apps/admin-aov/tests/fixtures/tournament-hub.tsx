/** The hub of the tournaments on answers a test changes, with what its tests press and read. */
import { act } from "react"
import { afterEach, beforeEach } from "node:test"
import { createMemoryRouter, RouterProvider } from "react-router"
import type {
  CommunityProfile,
  DocumentView,
  GameContent,
  SeriesContent,
  TournamentContent,
  TournamentPart,
  TournamentRecording,
  TournamentStats,
} from "@aov/community-contracts"
import type { PlanIndexEntry } from "../../src/features/competition/competition-api"
import { competition, stage } from "./competition-plan"
import { answerMediaQueries, QuietResizeObserver, render, waitFor, withDom } from "./dom"
import { intersectionHarness } from "./intersection-observer"
import { onePage, tournamentRow } from "./tournament-list-data"

export type HubState = {
  capabilities: string[]
  rows: DocumentView<TournamentContent>[]
  plans: PlanIndexEntry[]
  recorded: TournamentRecording[]
  parts: TournamentPart[]
  /** Matches with a score, of all the matches of a tournament. */
  played: TournamentStats[]
  circuitPages: CommunityProfile[]
  /** The matches and games of the tournament that is on. */
  series: DocumentView<SeriesContent>[]
  games: DocumentView<GameContent>[]
  /** Every save, as the tournament and the status it was given. */
  saved: [string, string | null | undefined][]
}

export async function tournamentHub() {
  const { window } = withDom({
    url: "http://localhost:5175/tournaments",
    globals: () => ({ ResizeObserver: QuietResizeObserver, IntersectionObserver: intersectionHarness().Observer }),
  })
  const { tournamentApi } = await import("../../src/features/tournaments/api/tournament-api")
  const { competitionApi } = await import("../../src/features/competition/competition-api")
  const { directoryApi } = await import("../../src/features/community/directory/directory-api")
  const { TournamentHubPage } = await import("../../src/features/tournaments/hub/tournament-hub-page")
  const originals = [tournamentApi, competitionApi, directoryApi].map((api) => ({ api, methods: { ...api } }))

  const state = {} as HubState
  let router: ReturnType<typeof createMemoryRouter> | undefined

  beforeEach(() => {
    Object.assign(state, {
      capabilities: ["tournament:read", "tournament:write"],
      rows: ["A", "B", "C", "D"].map((letter) => tournamentRow(letter.toLowerCase(), `Cup ${letter}`)),
      plans: [{ id: "c", entrants: 8, matches: 4, publishedAt: "2026-11-01T00:00:00Z" }],
      recorded: [],
      parts: [],
      played: [],
      circuitPages: [],
      series: [],
      games: [],
      saved: [],
    } satisfies HubState)
    answerMediaQueries(window)
    Object.assign(tournamentApi, {
      me: async () => ({ capabilities: state.capabilities }),
      list: async (kind: string) =>
        kind === "tournaments" ? state.rows : kind === "series" ? state.series : kind === "games" ? state.games : [],
      tournamentParts: async () => state.parts,
      tournamentStats: async () => state.played,
      tournamentRecording: async () => state.recorded,
      save: async (_kind: string, entry: DocumentView<TournamentContent>, content: TournamentContent) => {
        state.saved.push([entry.id, content.status])
        const saved = { ...entry, version: entry.version + 1, content }
        state.rows = state.rows.map((row) => (row.id === entry.id ? saved : row))
        return saved
      },
    })
    Object.assign(competitionApi, {
      summaries: async () => state.plans,
      verificationSummaries: async () => [],
      read: async () => ({
        content: {
          ...competition([stage("FINAL", "SINGLE_ELIMINATION", ["F 1: a - b"])]),
          tournament: {},
          rosters: [],
          teams: { a: { name: "Azure", shortName: "AZU" }, b: { name: "Crimson", shortName: "CRI" } },
        },
      }),
    })
    Object.assign(directoryApi, { profiles: async () => onePage(state.circuitPages) })
  })
  afterEach(() => {
    for (const { api, methods } of originals) Object.assign(api, methods)
    router?.dispose()
  })

  /** Opens the hub at an address once its tournaments are read. */
  async function open(url = "/tournaments") {
    router = createMemoryRouter(
      [
        { path: "/tournaments", element: <TournamentHubPage /> },
        { path: "*", element: <p>Another page</p> },
      ],
      { initialEntries: [url] },
    )
    await render(<RouterProvider router={router} />)
    await waitFor(() => document.querySelector('[aria-label="Đang xem"]'), "The tournaments load")
  }
  const place = () => router!.state.location

  return {
    window,
    state,
    tournamentApi,
    open,
    /** Where the hub is now: its address with what follows it. */
    address: () => `${place().pathname}${place().search}`,
    historyAction: () => router!.state.historyAction,
    search: () => document.querySelector<HTMLInputElement>('[aria-label="Tìm giải đấu"]')!,
    view: () => document.querySelector<HTMLSelectElement>('[aria-label="Đang xem"]')!,
    /** What the page says at its top about what is on or wants to be set right. */
    strips: () => [...document.querySelectorAll<HTMLElement>(".tac-now, .tac-strip")],
    /** A season among the years. */
    season: (name: string) =>
      [...document.querySelectorAll<HTMLElement>(".smx-season")].find((item) =>
        `${item.getAttribute("aria-label")},`.startsWith(`${name},`),
      ),
    /** The line of a tournament among what a search found. */
    result: (name: string) =>
      [...document.querySelectorAll<HTMLElement>(".tre-row")].find(
        (row) => row.querySelector(".tre-name a")?.textContent === name,
      ),
    press: (target: Element, init: MouseEventInit = {}) =>
      act(async () => {
        target.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, ...init }))
      }),
    openMenu: async (trigger: Element) => {
      await act(async () => {
        trigger.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }))
      })
      await waitFor(() => document.querySelector('[role="menu"]'), "The menu opens")
    },
    menuItem: (label: string) =>
      [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) =>
        item.textContent?.includes(label),
      ),
  }
}
