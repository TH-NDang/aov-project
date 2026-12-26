import { z } from "zod"
import {
  isMissing,
  TRANSLATION_AREAS,
  type CoverageEntry,
  type TranslationArea,
  type TranslationCoverage,
} from "./translation-model"
import { isTypedHere, textKey, type TypedText, type TypedTexts } from "./typed-texts"

const areas = TRANSLATION_AREAS.map(({ key }) => key) as [TranslationArea, ...TranslationArea[]]

const fileText = z.object({
  /** The text the translation was made from. */
  source: z.string(),
  text: z.string().default(""),
  /** Only for the name of a skin the site translated itself: the name it was made from. */
  translatedFrom: z.string().optional(),
})
const translationFile = z.object({
  locale: z.string(),
  entries: z.array(
    z.object({
      area: z.enum(areas),
      code: z.string(),
      part: z.string().nullable().default(null),
      name: z.string().optional(),
      texts: z.record(z.string(), fileText),
    }),
  ),
})

/** The texts of one language as they leave the page to be translated and come back. */
export type TranslationFile = z.infer<typeof translationFile>

/** Everything the language still lacks, with what is typed for it so far; the empty texts are to be filled in. */
export function fileOfMissing(
  entries: readonly CoverageEntry[],
  locale: string,
  typed: TypedTexts = new Map(),
): TranslationFile {
  return {
    locale,
    entries: entries.flatMap((entry) => {
      const missing = entry.fields.filter((field) => isMissing(field, locale) && isTypedHere(field.key))
      if (!missing.length) return []
      const { area, ownerCode: code, partKey: part, name } = entry
      const texts = missing.map(({ key, source }) => {
        const now = typed.get(textKey(entry, locale, key))
        return [key, { source, text: now?.text ?? "", translatedFrom: now?.translatedFrom }] as const
      })
      return [{ area, code, part, name, texts: Object.fromEntries(texts) }]
    }),
  }
}

export function readTranslationFile(content: string): TranslationFile {
  let json: unknown
  try {
    json = JSON.parse(content)
  } catch {
    throw new Error("Tệp này không phải JSON.")
  }
  const read = translationFile.safeParse(json)
  if (!read.success) throw new Error("Tệp này không phải tệp bản dịch xuất từ trang này.")
  return read.data
}

/** What a file gives to the page, and how many of its texts it does not, by the reason. */
export interface FileTexts {
  texts: TypedText[]
  /** The text on the site is no longer the one translated. */
  changed: number
  /** The language has a text by now, here or on the site. */
  written: number
  /** The site has no such entry or field. */
  unknown: number
}

const entryKey = (area: TranslationArea, code: string, part: string | null) => [area, code, part ?? ""].join("|")

/** Finds the boxes the texts of a file belong in. A box with a text keeps it. */
export function textsOfFile(file: TranslationFile, coverage: TranslationCoverage, typed: TypedTexts): FileTexts {
  const known = new Map(
    coverage.entries.map((entry) => [entryKey(entry.area, entry.ownerCode, entry.partKey), entry] as const),
  )
  const found: FileTexts = { texts: [], changed: 0, written: 0, unknown: 0 }
  for (const { area, code, part, texts } of file.entries) {
    const entry = known.get(entryKey(area, code, part))
    for (const [key, { source, text, translatedFrom }] of Object.entries(texts)) {
      if (!text.trim()) continue
      const field = entry?.fields.find((candidate) => candidate.key === key)
      if (!entry || !field || !isTypedHere(key)) found.unknown++
      else if (!isMissing(field, file.locale) || typed.has(textKey(entry, file.locale, key))) found.written++
      else if (field.source !== source) found.changed++
      else found.texts.push({ entry, locale: file.locale, field: key, text, translatedFrom })
    }
  }
  return found
}
