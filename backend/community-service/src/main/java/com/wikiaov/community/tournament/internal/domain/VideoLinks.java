package com.wikiaov.community.tournament.internal.domain;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.VideoLink;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.regex.Pattern;
import org.jspecify.annotations.Nullable;

/** The videos of a match or a game: its own {@code sourceUrl}, and the others it may hold beside it. */
public final class VideoLinks {
    public static final int MAX_LINKS = 10;
    public static final int MAX_LABEL = 120;

    /** The hosts match videos are on. The {@code sourceUrl} of a match without a video names a page about it. */
    private static final Pattern VIDEO_HOST = Pattern.compile(
            "https?://(?:[\\w-]+\\.)*(?:youtube\\.com|youtu\\.be|facebook\\.com|fb\\.watch|twitch\\.tv|tiktok\\.com)(?:[/?#].*)?",
            Pattern.CASE_INSENSITIVE);

    private VideoLinks() {
    }

    /** Whether a link leads to a video rather than to a page that only tells of the match. */
    public static boolean playable(@Nullable String url) {
        return url != null && VIDEO_HOST.matcher(url.strip()).matches();
    }

    /**
     * Field errors under {@code otherVideos}; empty when the links can be kept. A link is an absolute web address, at
     * most once in the list and never the video the time marks refer to.
     */
    public static List<String> problems(@Nullable String sourceUrl, List<VideoLink> links) {
        var errors = new LinkedHashSet<String>();
        if (links.size() > MAX_LINKS) {
            errors.add("otherVideos.maximum");
        }

        var seen = new HashSet<String>();
        if (sourceUrl != null && !sourceUrl.isBlank()) {
            seen.add(sourceUrl.strip());
        }
        for (var link : links) {
            if (link.url() == null || link.url().isBlank() || !SourceUrls.valid(link.url())) {
                errors.add("otherVideos.url");
                continue;
            }
            if (link.label() != null && link.label().length() > MAX_LABEL) {
                errors.add("otherVideos.label");
            }
            if (!seen.add(link.url())) {
                errors.add("otherVideos.duplicate");
            }
        }
        return List.copyOf(errors);
    }
}
