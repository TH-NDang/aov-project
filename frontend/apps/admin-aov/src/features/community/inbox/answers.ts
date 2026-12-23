/** A ready answer: the word on its button and what is written down. */
export interface Reason {
  label: string
  text: string
}

/** One way to settle an entry, with the usual reasons for it. */
export interface Outcome {
  key: "yes" | "no"
  /** What the step is called on the button that takes it. */
  label: string
  reasons: Reason[]
}

const same = (...labels: string[]): Reason[] => labels.map((label) => ({ label, text: label }))

/** The answer to a request for a page; the person who asked reads it on Stream. */
export const CLAIM_OUTCOMES: Outcome[] = [
  {
    key: "yes",
    label: "Cấp quyền",
    reasons: [
      { label: "Đúng kênh chính chủ", text: "Đã đối chiếu với kênh chính chủ của trang." },
      { label: "Đã liên lạc được", text: "Đã liên lạc và xác nhận với người phụ trách trang." },
    ],
  },
  {
    key: "no",
    label: "Từ chối",
    reasons: [
      {
        label: "Thiếu bằng chứng",
        text: "Chưa đủ bằng chứng bạn là đại diện của trang. Hãy gửi lại kèm bài đăng hoặc tin nhắn từ kênh chính chủ.",
      },
      {
        label: "Không liên lạc được",
        text: "AthaHub chưa liên lạc được với bạn qua kênh đã ghi. Hãy kiểm tra rồi gửi lại.",
      },
      { label: "Không phải kênh của trang", text: "Kênh trong yêu cầu không thuộc về trang này." },
    ],
  },
]

/** The page already has an owner, so only that person can let somebody else in. */
export const OWNED_OUTCOMES: Outcome[] = [
  {
    key: "no",
    label: "Từ chối",
    reasons: [
      {
        label: "Trang đã có đại diện",
        text: "Trang đã có người đại diện. Hãy liên hệ họ để được thêm vào nhóm quản lý.",
      },
      ...CLAIM_OUTCOMES[1]!.reasons,
    ],
  },
]

/** The answer to a reported post or comment. Only the staff read it. */
export const CONTENT_OUTCOMES: Outcome[] = [
  {
    key: "yes",
    label: "Ẩn",
    reasons: same("Xúc phạm", "Spam, quảng cáo", "Sai sự thật", "Lộ thông tin riêng", "Không phù hợp"),
  },
  { key: "no", label: "Giữ lại", reasons: same("Không vi phạm", "Đã được sửa") },
]

/** The answer to a report about what a page says; the page itself is changed by hand. */
export const PAGE_OUTCOMES: Outcome[] = [
  { key: "no", label: "Xong", reasons: same("Đã sửa hồ sơ", "Thông tin đang đúng", "Chưa có nguồn") },
]
