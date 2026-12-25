/**
 * What the site and its apps call themselves. The header's wordmark, the pictures drawn for shared links and the site's
 * own link card all read these, so a new name is one change here. A name is written the same in every language; only
 * the line after it (what the app is for, with the game's name) is written per language.
 *
 * The keys are the apps' code names, which folders, addresses and OAuth clients keep.
 */
export const SITE_BRAND = "AOV"

export const PRODUCT_WORDS = { wiki: "Wiki", stream: "Stream", admin: "Admin" } as const

export type Product = keyof typeof PRODUCT_WORDS

export const productName = (product: Product) => `${SITE_BRAND} ${PRODUCT_WORDS[product]}`

/** What each public app is for, in one line. The names do not say which game, so this line does. */
export const PRODUCT_ABOUT: Record<Exclude<Product, "admin">, [vietnamese: string, english: string]> = {
  wiki: ["Sổ tay Liên Quân Mobile", "Arena of Valor handbook"],
  stream: ["Giải đấu, cộng đồng người chơi", "Tournaments and the player community"],
}
