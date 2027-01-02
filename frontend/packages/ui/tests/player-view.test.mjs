import assert from "node:assert/strict"
import test from "node:test"
import {
  asVersion,
  channelLanguage,
  holdsVideo,
  inReadersLanguage,
  playedTeams,
  playedTeamsLine,
  playerViewLine,
  playerViewTitle,
} from "../src/lib/player-view.ts"
import { libraryTitle } from "../src/lib/video-library.ts"

const channel = (locale) => ({ id: `UC-${locale}`, title: locale, locale })
const team = (shortName, name = shortName) => ({ id: name, name, shortName, logoUrl: null, logoDarkUrl: null })
const upload = (id, locale) => ({
  id,
  form: "VIDEO",
  title: id,
  publishedAt: "2026-10-26T10:00:00Z",
  durationSeconds: 90,
  heroIds: [],
  games: [],
  channel: channel(locale),
})
const match = {
  seriesId: "s",
  competitionId: "c",
  competitionName: "Cup",
  playedAt: "2026-10-25T05:00:00Z",
  games: [1],
}
const view = (playerMatch, versions = []) => ({
  ...upload("vn", "vi-VN"),
  viewCount: 10,
  category: "PLAYER_VIEW",
  playerView: true,
  playerMatch,
  versions,
})

test("a player's view is named by the player and the teams, in the reader's language", () => {
  const video = view({
    playerId: "p",
    playerName: "BéTrọc",
    match: { ...match, teams: [team("fpl"), team(null, "Team B")] },
  })
  assert.equal(playerViewTitle(video, "vi-VN"), "Góc nhìn BETROC: FPL gặp Team B")
  assert.equal(playerViewTitle(video, "en-US"), "BETROC's POV: FPL vs Team B")
  assert.equal(playerViewTitle(view({ playerId: "p", playerName: "Yuu", match: null }), "vi-VN"), "Góc nhìn YUU")
})

test("a name is cut at the teams, so that each can have its logo right before it", () => {
  const teams = [team("FW", "Flash Wolves"), team("FPL", "FPT Polytechnic")]
  assert.deepEqual(playedTeamsLine({ teams }, "vi-VN"), [teams[0], " gặp ", teams[1]])
  assert.equal(playedTeams({ teams }, "en-US"), "FW vs FPL")
  assert.equal(playedTeams({ teams: teams.slice(0, 1) }, "vi-VN"), null)
  assert.deepEqual(playerViewLine(view({ playerId: "p", playerName: "FPL", match: { ...match, teams } }), "en-US"), [
    "FPL's POV: ",
    teams[0],
    " vs ",
    teams[1],
  ])
})

test("without a player only a title in another language gives way to what kind of video it is", () => {
  assert.equal(playerViewTitle(view(null), "vi-VN"), null)
  assert.equal(playerViewTitle(view(null), "en-US"), "Player POV")
  assert.equal(playerViewTitle({ ...view(null), playerView: false }, "en-US"), null)
})

test("the version of another channel takes the place of the video, which stays among the versions", () => {
  const video = view(null, [upload("tw", "zh-TW"), upload("th", "th-TH")])
  const chosen = asVersion(video, "th")
  assert.equal(chosen.id, "th")
  assert.equal(chosen.channel.locale, "th-TH")
  assert.equal(chosen.viewCount, null)
  assert.deepEqual(
    chosen.versions.map((version) => version.id),
    ["vn", "tw"],
  )
  assert.equal(asVersion(video, "other"), video)
  assert.ok(holdsVideo(video, "tw") && holdsVideo(video, "vn") && !holdsVideo(video, "other"))
  assert.equal(inReadersLanguage(video, "zh-TW").id, "tw")
  assert.equal(inReadersLanguage(video, "en-US").id, "vn")
})

test("a channel's language is named in the reader's words", () => {
  assert.equal(channelLanguage("th-TH", "en-US"), "Thai")
  assert.equal(channelLanguage("", "en-US"), null)
})

test("the tags at the end of a title go, the number of a series stays", () => {
  const title = (words) => libraryTitle({ title: words, channel: { title: "Garena" } })
  assert.equal(title("▎凱撒大帝🔥#GCS2026春 #傳說對決"), "凱撒大帝")
  assert.equal(title("TOP PLAYS #8"), "TOP PLAYS #8")
  assert.equal(title("Góc nhìn Khoa #shorts"), "Góc nhìn Khoa")
  assert.equal(title("#shorts"), "#shorts")
})
