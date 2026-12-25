/**
/**
 * What the site and its apps call themselves. The header's wordmark, the pictures drawn for shared links and the site's
 * own link card all read these, so a new name is one change here. A name is written the same in every language; only the
 * line after it (what the app is for, with the game's name) is written per language, because the game goes by another
 * name in each market.
 *
 * The keys are the apps' code names, which folders, addresses and OAuth clients keep: `stream` is the app readers know
 * as Live.
 */
export const SITE_BRAND = "AthaHub"

export const PRODUCT_WORDS = { wiki: "Wiki", stream: "Live", admin: "Admin" } as const

export type Product = keyof typeof PRODUCT_WORDS

export const productName = (product: Product) => `${SITE_BRAND} ${PRODUCT_WORDS[product]}`

/** What each public app is for, in one line. The names do not say which game, so this line does. */
export const PRODUCT_ABOUT: Record<Exclude<Product, "admin">, [vietnamese: string, english: string]> = {
  wiki: ["Cẩm nang Liên Quân Mobile", "Arena of Valor handbook"],
  stream: ["Giải đấu, cộng đồng Liên Quân", "Arena of Valor esports and community"],
}

/**
 * What Arena of Valor is called in Vietnam, Thailand and Taiwan. The Wiki has no Thai or Chinese pages, so its English
 * home page carries these names for the readers who know the game only by them.
 */
export const GAME_LOCAL_NAMES = ["Liên Quân Mobile", "RoV", "傳說對決"] as const
