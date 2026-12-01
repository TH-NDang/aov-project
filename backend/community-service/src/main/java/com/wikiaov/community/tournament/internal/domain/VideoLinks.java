package com.wikiaov.community.tournament.internal.domain;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.VideoLink;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import org.jspecify.annotations.Nullable;

/** What the other videos of a match or a game may hold beside its own {@code sourceUrl}. */
public final class VideoLinks {
    public static final int MAX_LINKS = 10;
    public static final int MAX_LABEL = 120;

    private VideoLinks() {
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
