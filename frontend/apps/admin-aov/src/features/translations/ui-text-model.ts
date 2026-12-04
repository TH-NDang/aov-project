import type { GameIconName } from "@aov/ui/components/game-icons"
import { matchesQuery } from "@/lib/text"

/** The parts of the frontend whose interface words readers see in their own language. */
export type UiTextPart = "wiki" | "stream" | "shared"

/** One phrase: its part, its file (an index into `files`), its line, its Vietnamese and its English or null. */
export type UiTextRow = [part: UiTextPart, file: number, line: number, vietnamese: string, english: string | null]

/** Every interface phrase of the frontend Admin was built from, read by the same reader as the lint rules. */
export interface UiTextCatalog {
  /** Paths under `frontend/`. */
  files: string[]
  phrases: UiTextRow[]
}

export const UI_TEXT_PARTS: readonly { key: UiTextPart; label: string; icon: GameIconName }[] = [
  { key: "wiki", label: "Wiki", icon: "book-cover" },
  { key: "stream", label: "Stream", icon: "tv" },
  { key: "shared", label: "Dùng chung", icon: "stack" },
]

export interface UiTextPhrase {
  part: UiTextPart
  file: string
  line: number
  vietnamese: string
  english: string | null
}

export const uiTextPhrases = (catalog: UiTextCatalog): UiTextPhrase[] =>
  catalog.phrases.map(([part, file, line, vietnamese, english]) => ({
    part,
    file: catalog.files[file] ?? "",
    line,
    vietnamese,
    english,
  }))

/** How many phrases each part has and how many of them have English. */
export function uiTextSummary(phrases: readonly UiTextPhrase[]) {
  return UI_TEXT_PARTS.map((part) => {
    const own = phrases.filter((phrase) => phrase.part === part.key)
    return { ...part, total: own.length, done: own.filter((phrase) => phrase.english !== null).length }
  })
}

/** Whether the phrase matches a search: its Vietnamese, its English or its file, ignoring case and accents. */
export const matchesPhrase = (phrase: UiTextPhrase, query: string) =>
  matchesQuery(query, phrase.vietnamese, phrase.english, phrase.file)

const REPOSITORY = "https://github.com/TH-NDang/aov-project/blob/main/frontend"

/** The line of the phrase on GitHub, at the main branch. */
export const uiTextSource = (phrase: Pick<UiTextPhrase, "file" | "line">) =>
  `${REPOSITORY}/${phrase.file}#L${phrase.line}`

/** The file without its part's folder, short enough for a row: `features/hero/hero-card.tsx`. */
export const uiTextFileLabel = (file: string) => file.replace(/^(apps\/[^/]+|packages\/[^/]+)\/src\//, "")
