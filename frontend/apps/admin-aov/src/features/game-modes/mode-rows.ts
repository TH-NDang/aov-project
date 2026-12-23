import type { ModeContent } from "./game-mode-api"

/** Whether a row says nothing at all yet; the group a rule was added to does not count. */
const blank = (row: object) =>
  Object.entries(row).every(([key, value]) => key === "group" || !(typeof value === "string" ? value.trim() : value))

const written = <T extends object>(rows: T[]) => rows.filter((row) => !blank(row))

/** What is sent of a mode: rows that were added and never filled in are left out. */
export const withoutBlanks = (content: ModeContent): ModeContent => ({
  ...content,
  rules: written(content.rules),
  heroes: written(content.heroes),
  specialItems: written(content.specialItems),
  sources: written(content.sources),
})
