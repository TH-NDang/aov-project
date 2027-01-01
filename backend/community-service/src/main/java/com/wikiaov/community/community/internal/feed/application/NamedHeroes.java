package com.wikiaov.community.community.internal.feed.application;

import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.TitleReading;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * The heroes a video's title names, as the feed writes its subjects. The names come from the Wiki; while it cannot be
 * asked, such as when both services start together, a video keeps the heroes it was known to name before.
 */
final class NamedHeroes {
    private final @Nullable TitleReading titles;
    private final Map<String, List<String>> before;

    /** {@code before} is the answer that this reading replaces. */
    NamedHeroes(HeroNames names, Collection<FeedVideo> before) {
        this.titles = names.heroes().map(TitleReading::of).orElse(null);
        this.before = titles != null
                ? Map.of()
                : before.stream()
                        .collect(Collectors.toMap(FeedVideo::id, FeedVideo::subjects, (first, other) -> first));
    }

    List<String> in(String videoId, String title) {
        return titles == null
                ? before.getOrDefault(videoId, List.of())
                : titles.heroes(title).stream().map(CommunityFeed::hero).toList();
    }
}
