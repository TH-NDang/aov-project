const languageNames = new Intl.DisplayNames(["vi"], { type: "language" })

/** The Vietnamese name of a language alone, without the country of the tag ("Thai" rather than "Thai (Thailand)"). */
export function catalogLanguageName(code: string) {
  const base = code.split("-")[0] ?? code
  try {
    return languageNames.of(base) || code
  } catch {
    return code
  }
}

/** The Vietnamese name of a language as the middle of a sentence writes it, with a lower-case first letter. */
export function catalogLanguageWord(code: string) {
  const name = catalogLanguageName(code)
  return name.charAt(0).toLowerCase() + name.slice(1)
}
