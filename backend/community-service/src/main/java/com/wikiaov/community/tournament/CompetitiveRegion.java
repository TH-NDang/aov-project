package com.wikiaov.community.tournament;

import java.util.Locale;
import org.jspecify.annotations.Nullable;

/**
 * The region whose domestic league a team plays in, and that it represents at international events. A region may span
 * several countries: {@link #TW} is the league of Taiwan, Hong Kong and Macao, {@link #MSP} that of Malaysia, Singapore
 * and the Philippines. A circuit page names its region by its country.
 */
public enum CompetitiveRegion {
    VN,
    TH,
    TW,
    ID,
    MSP,
    JP,
    KR,
    CN,
    /** South Asia. */
    SAS,
    EU,
    NA,
    LATAM,
    TR,
    MENA;

    /**
     * The region a country or region code belongs to, such as {@link #TW} for HK or {@link #MSP} for PH; absent for
     * an empty code or one no region covers.
     */
    public static @Nullable CompetitiveRegion ofCountry(@Nullable String code) {
        if (code == null || code.isBlank()) {
            return null;
        }

        var key = code.strip().toUpperCase(Locale.ROOT);
        return switch (key) {
            case "HK", "MO", "TW/HK/MO" -> TW;
            case "MY", "SG", "PH" -> MSP;
            case "IN", "BD", "PK", "LK", "NP" -> SAS;
            case "US", "CA" -> NA;
            case "BR", "MX", "AR", "CL", "PE", "CO" -> LATAM;
            default -> named(key);
        };
    }

    private static @Nullable CompetitiveRegion named(String key) {
        for (var region : values()) {
            if (region.name().equals(key)) {
                return region;
            }
        }

        return null;
    }
}
