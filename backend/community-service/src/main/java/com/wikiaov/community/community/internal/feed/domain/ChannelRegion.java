package com.wikiaov.community.community.internal.feed.domain;

import java.util.Locale;
import java.util.Map;
import org.jspecify.annotations.Nullable;

/**
 * The region a channel speaks to, from the country its page names. Editors write a two-letter code or the country's
 * name in Vietnamese; both count as the same region.
 */
public final class ChannelRegion {
    /** What a list is asked for with to keep the channels of no single region. */
    public static final String GLOBAL = "GLOBAL";
    private static final Map<String, String> BY_NAME = Map.ofEntries(Map.entry("việt nam", "VN"),
            Map.entry("thái lan", "TH"), Map.entry("đài loan", "TW"), Map.entry("hồng kông", "HK"),
            Map.entry("ma cao", "MO"), Map.entry("indonesia", "ID"), Map.entry("singapore", "SG"),
            Map.entry("malaysia", "MY"), Map.entry("philippines", "PH"), Map.entry("nhật bản", "JP"),
            Map.entry("hàn quốc", "KR"), Map.entry("trung quốc", "CN"), Map.entry("lào", "LA"),
            Map.entry("campuchia", "KH"), Map.entry("myanmar", "MM"), Map.entry("ấn độ", "IN"),
            Map.entry("pakistan", "PK"), Map.entry("hoa kỳ", "US"));

    private ChannelRegion() {
    }

    /** The two-letter code of a country as a page writes it; null when it names none this service knows. */
    public static @Nullable String of(@Nullable String country) {
        if (country == null || country.isBlank()) {
            return null;
        }
        var written = country.strip();
        return written.matches("[A-Z]{2}") ? written : BY_NAME.get(written.toLowerCase(Locale.ROOT));
    }

    /** Whether a channel of {@code region} belongs to the list asked for; no {@code wanted} keeps every region. */
    public static boolean matches(@Nullable String wanted, @Nullable String region) {
        return wanted == null || (region == null ? GLOBAL : region).equals(wanted);
    }
}
