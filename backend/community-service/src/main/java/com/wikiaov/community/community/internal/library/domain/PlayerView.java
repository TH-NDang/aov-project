package com.wikiaov.community.community.internal.library.domain;

import java.util.List;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/**
 * Tells an upload that follows one player through a game, which the official channels of each region publish under a name
 * of their own: "player's point of view" in Vietnam, 【選手視角】 in Taiwan, "ส่องจอ" in Thailand (ADR-111).
 */
public final class PlayerView {
    private static final List<String> SERIES = List.of("góc nhìn", "選手視角", "第一視角", "ส่องจอ", "เปิดจอ", "ส่องช็อต",
            "ส่องสเต็ป", "สเต็ปจอ");
    /** The tags the channels put on these videos: #POVh, #POVv, #RoVPOV and #POV. */
    private static final Pattern TAG = Pattern.compile("#(?:rov|aov)?pov[hv]?(?![\\p{L}\\p{N}])",
            Pattern.CASE_INSENSITIVE);

    private PlayerView() {
    }

    public static boolean is(String title, @Nullable String description) {
        return named(title) || TAG.matcher(title).find() || description != null && TAG.matcher(description).find();
    }

    static boolean named(String title) {
        var text = TitleReading.lower(title);
        return SERIES.stream().anyMatch(text::contains);
    }
}
