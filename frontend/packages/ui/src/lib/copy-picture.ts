/** Whether the browser takes a picture on the clipboard. */
export const canCopyPictures = () =>
  typeof ClipboardItem === "function" && typeof navigator.clipboard?.write === "function"

/**
 * Puts a picture of the site on the clipboard, to paste into a chat. PNG is the one kind every browser takes there. The
 * item is written within the press and gets its picture once that is ready: Safari refuses one written any later.
 */
export const copyPicture = (address: string) =>
  navigator.clipboard.write([new ClipboardItem({ "image/png": readAsPng(address) })])

async function readAsPng(address: string) {
  const image = new Image()
  image.src = address
  await image.decode()
  const canvas = document.createElement("canvas")
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  canvas.getContext("2d")!.drawImage(image, 0, 0)
  // Not toBlob: Chromium puts that off until the page is idle, which right after a press takes a second or more.
  const [, data = ""] = canvas.toDataURL("image/png").split(",")
  return new Blob([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))], { type: "image/png" })
}
