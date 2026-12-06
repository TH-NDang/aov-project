import { useId, type CSSProperties } from "react"

/** The two currencies of the game a reader sees on the Wiki: gold (vàng) and vouchers (quân huy). */
export type GameCurrency = "gold" | "voucher"

type GameCurrencyIconProps = {
  currency: GameCurrency
  /** Width and height of the square the picture is drawn in. Both currencies share the scale they have in the game. */
  size?: number | string
  /** Shown to screen readers; without it the picture is decoration. */
  title?: string
  className?: string
  style?: CSSProperties
}

/**
 * The game's own pictures of its currencies, redrawn from the lobby top bar and fitted to a screenshot pixel by pixel:
 * the gold coin (silver ring, dark rim, cream face, four-point star) and the quân huy card (slanted pale blue card,
 * dark rune). They keep the game's colours, so they read the same on light and dark pages.
 */
export function GameCurrencyIcon({ currency, size = "1em", title, className, style }: GameCurrencyIconProps) {
  // Gradient ids are per picture: a page shows many prices at once.
  const id = `gc${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  return (
    <svg
      viewBox="0 0 28 28"
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={className}
      style={style}
      data-game-currency={currency}
    >
      {currency === "gold" ? <GoldCoin id={id} /> : <VoucherCard id={id} />}
    </svg>
  )
}

function GoldCoin({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-ring`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cbbab7" />
          <stop offset=".45" stopColor="#bebcc5" />
          <stop offset="1" stopColor="#e5f1f1" />
        </linearGradient>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#452c1e" />
          <stop offset="1" stopColor="#39403c" />
        </linearGradient>
        <linearGradient id={`${id}-face`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2ceb6" />
          <stop offset=".3" stopColor="#e8caa1" />
          <stop offset=".55" stopColor="#f5e4ba" />
          <stop offset=".8" stopColor="#ecedc5" />
          <stop offset="1" stopColor="#ffffff" />
        </linearGradient>
        <linearGradient id={`${id}-edge`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#56342f" />
          <stop offset="1" stopColor="#54605b" />
        </linearGradient>
        <linearGradient id={`${id}-gem`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c3b1b7" />
          <stop offset="1" stopColor="#dbe0df" />
        </linearGradient>
        <clipPath id={`${id}-in`}>
          <circle cx="14" cy="14" r="10.19" />
        </clipPath>
      </defs>
      <circle cx="14" cy="14" r="13.22" fill="#3e425f" />
      <circle cx="14" cy="14" r="11.77" fill={`url(#${id}-ring)`} />
      <circle cx="14" cy="14" r="10.19" fill={`url(#${id}-rim)`} />
      <circle cx="14" cy="14" r="8.71" fill={`url(#${id}-face)`} />
      <g clipPath={`url(#${id}-in)`}>
        <path
          d="M14.16 0.37 Q15.39 11.05 20.02 14 Q15.36 17.04 14 27.96 Q12.79 17.04 8.18 14 Q12.83 11.05 14.16 0.37Z"
          fill={`url(#${id}-edge)`}
        />
        <path
          d="M14.16 7.2 Q15.01 12.03 17.19 14 Q14.91 15.87 14 20.88 Q13.23 15.87 11 14 Q13.22 12.03 14.16 7.2Z"
          fill={`url(#${id}-gem)`}
        />
      </g>
      <path d="M14.1 11.54L15.53 14.02L14.1 16.5L12.66 14.02Z" fill="#45403f" />
    </>
  )
}

function VoucherCard({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-line`} gradientUnits="userSpaceOnUse" x1="8.65" y1="1.19" x2="21.24" y2="27.31">
          <stop offset="0.22" stopColor="#1c345c" />
          <stop offset="1" stopColor="#6c719b" />
        </linearGradient>
        <linearGradient id={`${id}-card`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bce6fb" />
          <stop offset=".5" stopColor="#c7e7f3" />
          <stop offset="1" stopColor="#edffff" />
        </linearGradient>
        <linearGradient id={`${id}-rune`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#122a4c" />
          <stop offset="1" stopColor="#16303f" />
        </linearGradient>
        <clipPath id={`${id}-in`}>
          <path d="M7.3 5.24 Q8.65 1.19 12.9 1.43 L22.38 1.96 Q26.64 2.2 25.74 6.37 L22.14 23.14 Q21.25 27.31 17.05 26.55 L5.34 24.43 Q1.15 23.67 2.5 19.62Z" />
        </clipPath>
      </defs>
      <path
        d="M7.3 5.24 Q8.65 1.19 12.9 1.43 L22.38 1.96 Q26.64 2.2 25.74 6.37 L22.14 23.14 Q21.25 27.31 17.05 26.55 L5.34 24.43 Q1.15 23.67 2.5 19.62Z"
        fill={`url(#${id}-card)`}
        stroke={`url(#${id}-line)`}
        strokeWidth="1.49"
      />
      <g clipPath={`url(#${id}-in)`} fill={`url(#${id}-rune)`}>
        <path d="M15.89 3.15 L17.74 12.62 L13.04 18.85 L14.37 19.94 L20.26 13.21 L17.56 2.77Z" />
        <path d="M13.29 6.45 L8.41 12.2 L10.06 23.69 L11.91 23.45 L10.6 12.82 L14.72 7.63Z" />
        <path d="M14.49 10.27 L12.94 12.18 L12.63 14.62 L13.71 15.08 L15.26 13.17 L15.57 10.73Z" />
      </g>
    </>
  )
}
