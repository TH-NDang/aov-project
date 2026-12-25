import type { ModeContent } from "./game-mode-api"

/** Where a row was put, such as the group a rule was added to: a row that says only this says nothing yet. */
const PLACES = ["group", "section", "tier"]

const blank = (row: object) =>
  Object.entries(row).every(
    ([key, value]) => PLACES.includes(key) || !(typeof value === "string" ? value.trim() : value),
  )

const written = <T extends object>(rows: T[]) => rows.filter((row) => !blank(row))

/** What is sent of a mode: rows that were added and never filled in are left out. */
export const withoutBlanks = (content: ModeContent): ModeContent => ({
  ...content,
  rules: written(content.rules),
  heroes: written(content.heroes),
  specialItems: written(content.specialItems),
  sources: written(content.sources),
})
