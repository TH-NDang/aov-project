import type { LibraryChannelKind, LibraryForm, LibraryStatus } from "@aov/ui/lib/video-library"

export const STATUS_NAMES: Record<LibraryStatus, string> = { PUBLISHED: "Đang hiện", HIDDEN: "Đã ẩn", DRAFT: "Nháp" }

export const FORM_NAMES: Record<LibraryForm, string> = { VIDEO: "Video", SHORT: "Shorts", LIVE: "Phát trực tiếp" }

export const KIND_NAMES: Record<LibraryChannelKind, string> = { OFFICIAL: "Chính thức", CREATOR: "Nhà sáng tạo" }

export const CHANNEL_KINDS: LibraryChannelKind[] = ["OFFICIAL", "CREATOR"]

/** The reason a channel's last reading stopped, in the editors' words where the server's is a known one. */
export function readingError(text: string) {
  if (text.startsWith("Today's share of the YouTube Data API"))
    return "Hết lượt YouTube API của hôm nay, sẽ đọc tiếp vào ngày mai."
  if (text.startsWith("The Wiki's heroes could not be read"))
    return "Chưa đọc được danh sách tướng của Wiki, lần sau sẽ đọc tiếp."
  return `Lần đọc trước dừng: ${text}`
}
