// A team's name in markup goes through `TeamName` (src/components/team-name.tsx), which writes the short name on a
// phone. A name written straight into the markup keeps the whole name on a phone, the slip the owner asked to stop
// (2026-12-15).

/** What a team is held as in the code: a team, a winner, a rival, an opponent, a champion, a runner-up or a club. */
const TEAM = String.raw`\w*(?:[tT]eam|[wW]inner|[rR]ival|[oO]pponent|[cC]hampion|[rR]unnerUp|[cC]lub)`
const PATH = String.raw`(?:[\w$]+(?:\??\.[\w$]+)*\??\.)?`

/** `{team.name}` or `{won.winner?.name}` as a child of an element; an attribute (`name={team.name}`) is left alone. */
const WRITTEN = new RegExp(String.raw`(?<![=$\w])\{\s*${PATH}${TEAM}\??\.name\s*\}`, "g")

/** `const name = team?.name …`: a team's name held in a name of its own, then written as `{name}`. */
const HELD = new RegExp(String.raw`const (\w+) =\s*${PATH}${TEAM}\??\.name\b`, "g")

/** Files that switch to the short name in their own way; the list only shrinks. */
const KNOWN = new Set([
  // Standings: the short name under 560px and in a narrow card beside the side column of a wide page.
  "src/features/tournaments/components/standings-row.tsx",
])

export const TEAM_NAME_HINT =
  "Write the name as <TeamName team={team} /> (src/components/team-name.tsx), which shows the short name on a phone; " +
  "add `whole` only for the title of the team's own page or glance."

/** The team names a file writes straight into its markup, each as the text found. */
export function teamNameOffenders(text: string, path: string): string[] {
  if ([...KNOWN].some((known) => path.replaceAll("\\", "/").endsWith(known))) return []
  const found = [...text.matchAll(WRITTEN)].map(([match]) => ` writes ${match.trim()}`)
  for (const [, held] of text.matchAll(HELD))
    for (const [match] of text.matchAll(new RegExp(String.raw`(?<![=$\w])\{${held}\}`, "g")))
      found.push(` writes ${match} (${held} holds a team's name)`)
  return found
}
