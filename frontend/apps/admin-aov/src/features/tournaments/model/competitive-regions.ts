import { COMPETITIVE_REGIONS, type CompetitiveRegion } from "@aov/community-contracts"

/** What Admin calls each region whose league sends teams to international events (ADR-051). */
export const COMPETITIVE_REGION_NAMES: Record<CompetitiveRegion, string> = {
  VN: "Việt Nam",
  TH: "Thái Lan",
  TW: "Đài Loan / Hồng Kông / Ma Cao",
  ID: "Indonesia",
  MSP: "Malaysia / Singapore / Philippines",
  JP: "Nhật Bản",
  KR: "Hàn Quốc",
  CN: "Trung Quốc",
  SAS: "Nam Á",
  EU: "Châu Âu",
  NA: "Bắc Mỹ",
  LATAM: "Mỹ Latinh",
  TR: "Thổ Nhĩ Kỳ",
  MENA: "Trung Đông và Bắc Phi",
}

export const COMPETITIVE_REGION_OPTIONS = COMPETITIVE_REGIONS.map((id) => ({ id, name: COMPETITIVE_REGION_NAMES[id] }))

export function competitiveRegionName(code: string | null | undefined) {
  return code && code in COMPETITIVE_REGION_NAMES ? COMPETITIVE_REGION_NAMES[code as CompetitiveRegion] : ""
}
