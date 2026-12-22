/** The first sentence of a text, for a place with room for one. A point inside a number, as in "1.5", ends nothing. */
export const firstSentence = (text: string) => /^.*?[.!?](?=\s|$)/s.exec(text)?.[0] ?? text
