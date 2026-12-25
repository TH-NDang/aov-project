package com.wikiaov.community.community.internal.feed.application;

import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.feed.domain.VideoSeries;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

/** The order the feed lists videos in, and what comes after a video someone is watching. */
final class VideoOrder {
    /** A channel's long videos stand at least this far apart in the feed, so one busy channel does not fill it. */
    static final Duration APART = Duration.ofDays(1);
    private static final int SAME_SERIES = 6;
    private static final int SAME_HERO = 4;
    private static final int SAME_CHANNEL = 1;
    /** What a video published now adds over an old one; half of it is gone after a week. */
    private static final double FRESH = 3;
    private static final Comparator<FeedVideo> NEWEST = Comparator.comparing(FeedVideo::publishedAt).reversed()
            .thenComparing(FeedVideo::id);

    private VideoOrder() {
    }

    /** Both lists as one, newest first, each video once; {@code first} wins where both hold it. */
    static List<FeedVideo> merged(List<FeedVideo> first, List<FeedVideo> second) {
        var byId = new LinkedHashMap<String, FeedVideo>();
        Stream.concat(first.stream(), second.stream()).forEach(video -> byId.putIfAbsent(video.id(), video));
        return byId.values().stream().sorted(NEWEST).toList();
    }

    /** Leaves out the videos of a channel that came less than {@link #APART} before the one kept above them. */
    static List<FeedVideo> spaced(List<FeedVideo> newestFirst) {
        var kept = new ArrayList<FeedVideo>();
        var last = new HashMap<String, Instant>();
        for (var video : newestFirst) {
            var above = last.get(video.channel().id());
            if (above == null || !video.publishedAt().isAfter(above.minus(APART))) {
                kept.add(video);
                last.put(video.channel().id(), video.publishedAt());
            }
        }
        return kept;
    }

    /**
     * What to watch after {@code watched}: episodes of its show, then videos of its heroes, then its channel's, the
     * newer first; no channel fills more than half of the list while others have something to show.
     */
    static List<FeedVideo> next(FeedVideo watched, List<FeedVideo> candidates, Instant now, int size) {
        var series = VideoSeries.of(watched.title());
        var scores = new HashMap<String, Double>();
        for (var video : candidates) {
            scores.put(video.id(), score(watched, series, video, now));
        }
        var ranked = candidates.stream().filter(video -> !video.id().equals(watched.id()))
                .sorted(Comparator.comparingDouble((FeedVideo video) -> scores.get(video.id())).reversed()
                        .thenComparing(NEWEST))
                .toList();

        var chosen = new ArrayList<FeedVideo>();
        var waiting = new ArrayList<FeedVideo>();
        Map<String, Integer> perChannel = new HashMap<>();
        for (var video : ranked) {
            if (chosen.size() == size) {
                return chosen;
            }
            if (perChannel.merge(video.channel().id(), 1, Integer::sum) <= Math.max(1, size / 2)) {
                chosen.add(video);
            } else {
                waiting.add(video);
            }
        }
        waiting.stream().limit(size - chosen.size()).forEach(chosen::add);
        return chosen;
    }

    private static double score(FeedVideo watched, VideoSeries series, FeedVideo video, Instant now) {
        boolean sameChannel = watched.channel().id().equals(video.channel().id());
        double score = sameChannel ? SAME_CHANNEL : 0;
        if (sameChannel && series.sameAs(VideoSeries.of(video.title()))) {
            score += SAME_SERIES;
        }
        if (video.subjects().stream().anyMatch(watched.subjects()::contains)) {
            score += SAME_HERO;
        }
        double weeks = Math.max(0, Duration.between(video.publishedAt(), now).toHours()) / (24.0 * 7);
        return score + FRESH / (1 + weeks);
    }
}
