// A competition's name in markup goes through `CompetitionName` (src/components/competition-name.tsx), which writes the
// short name on a phone. A name written straight into the markup keeps the whole name there (owner, 2026-12-22).

const PATH = String.raw`(?:[\w$]+[!?]?(?:\??\.[\w$]+[!?]?|\[\d+\]!?)*\??\.)?`

/** `{tournament.name}` or `{view.content.tournament.name}` as a child of an element; an attribute is left alone. */
const WRITTEN = new RegExp(String.raw`(?<![=$\w])\{\s*${PATH}(?:tournament|competition)\??\.name\s*\}`, "g")

/** Files that write the whole name for a reason of their own; the list only shrinks. */
const KNOWN = new Set([
  // The head of the competition's own page: on a phone the short name is its title and the whole one stands under it.
  "src/features/tournaments/components/competition-head.tsx",
])

export const COMPETITION_NAME_HINT =
  "Write the name as <CompetitionName view={view} /> (src/components/competition-name.tsx), or as " +
  "<RecordedCompetitionName name={name} id={id} /> where only the name is known: both show the short name on a phone."

/** The competition names a file writes straight into its markup, each as the text found. */
export function competitionNameOffenders(text: string, path: string): string[] {
  if ([...KNOWN].some((known) => path.replaceAll("\\", "/").endsWith(known))) return []
  return [...text.matchAll(WRITTEN)].map(([match]) => ` writes ${match.trim()}`)
}
