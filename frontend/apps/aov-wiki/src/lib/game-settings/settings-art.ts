/**
 * The pictures of the settings page, by the name a setting gives them (`SettingPicture.art`): the address of each
 * picture uploaded to Media. Pictures are game screenshots, so they live in Media like every other public image, never
 * in the repository. A name without an address is a picture still to be taken; the page leaves it out.
 */
export const SETTING_ART: Readonly<Record<string, string>> = {}

export const settingArt = (art: string): string | undefined => SETTING_ART[art]
