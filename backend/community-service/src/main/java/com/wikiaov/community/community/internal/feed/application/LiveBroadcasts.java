package com.wikiaov.community.community.internal.feed.application;

import com.wikiaov.community.community.internal.channels.application.ChannelViews.Broadcast;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Video;
import com.wikiaov.community.community.internal.channels.application.YouTubeBudget;
import com.wikiaov.community.community.internal.channels.application.port.KeptAnswers;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Unavailable;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.VideoFacts;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.feed.application.FeedViews.LiveNow;
import com.wikiaov.community.community.internal.feed.application.FeedViews.LiveVideo;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executor;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/**
 * What the site's channels broadcast now, are about to, and just finished. Which videos are broadcasts is known from
 * the channels' newest uploads ({@link ChannelBook}, up to half an hour old), those about another game left out;
 * whether each is on is asked again every {@link #KEPT}, which costs one unit for up to 50 of them.
 */
class LiveBroadcasts {
    static final Duration KEPT = Duration.ofMinutes(5);
    /** Broadcasts announced further ahead are mostly a channel's standing chat room. */
    static final Duration AHEAD = Duration.ofDays(7);
    /** How late an announced broadcast may be before it counts as one that never came. */
    static final Duration LATE = Duration.ofHours(1);
    static final Duration ENDED = Duration.ofDays(3);
    /** Shorter recordings are premieres of finished videos. */
    static final int SHORTEST_SECONDS = 30 * 60;
    static final int MAX_UPCOMING = 12;
    /** Three evenings of the players' streams, so that one region's do not push another's out. */
    static final int MAX_ENDED = 36;
    private static final int CALL = 50;
    private static final LiveNow NOT_READ = new LiveNow(List.of(), List.of(), List.of(), null);

    private final ChannelBook book;
    private final YouTubeSource source;
    private final YouTubeBudget budget;
    private final HeroNames heroNames;
    private final Clock clock;
    private final KeptReading<LiveNow> kept;

    LiveBroadcasts(ChannelBook book, YouTubeSource source, YouTubeBudget budget, HeroNames heroNames,
            KeptAnswers stored, Executor behind, Clock clock) {
        this.book = book;
        this.source = source;
        this.budget = budget;
        this.heroNames = heroNames;
        this.clock = clock;
        this.kept = new KeptReading<>(new KeptReading.Subject<>("feed/live-broadcasts", LiveNow.class, NOT_READ, KEPT),
                this::read, stored, behind, clock);
    }

    /** What is kept now; {@code checkedAt} says how old it is, and is absent until a first reading is done. */
    LiveNow now() {
        return kept.get();
    }

    private LiveNow read(LiveNow before) {
        var broadcasts = new LinkedHashMap<String, Known>();
        var recordings = new ArrayList<FeedVideo>();
        var heroes = new NamedHeroes(heroNames, before.ended());
        var now = clock.instant();
        Stream.concat(book.official().stream(), book.people().stream())
                .forEach(listed -> listed.read().videos().forEach(video -> {
                    if (video.otherGame()) {
                        return;
                    }
                    if (video.broadcast() != null) {
                        broadcasts.putIfAbsent(video.id(), new Known(video, listed.channel()));
                    } else if (recording(video, now)) {
                        recordings.add(CreatorUploads.view(video, listed.channel(), heroes));
                    }
                }));

        var facts = facts(List.copyOf(broadcasts.keySet()));
        var live = new ArrayList<LiveVideo>();
        var upcoming = new ArrayList<LiveVideo>();
        for (var known : broadcasts.values()) {
            var id = known.video().id();
            var fact = facts.get(id);
            if (fact == null && facts.containsKey(id)) {
                continue;
            }
            var broadcast = fact == null ? known.video().broadcast() : fact.broadcast();
            var view = view(known, fact);
            if (broadcast == Broadcast.LIVE) {
                live.add(view);
            } else if (broadcast == Broadcast.UPCOMING && soon(view.startsAt(), now)) {
                upcoming.add(view);
            } else if (fact != null && broadcast == null && recording(recorded(fact), now)) {
                recordings.add(CreatorUploads.view(recorded(fact), known.channel(), heroes));
            }
        }

        live.sort(Comparator.comparing(LiveVideo::viewers, Comparator.nullsLast(Comparator.<Long>reverseOrder())));
        upcoming.sort(Comparator.comparing(LiveVideo::startsAt));
        recordings.sort(Comparator.comparing(FeedVideo::publishedAt).reversed());
        return new LiveNow(live, upcoming.stream().limit(MAX_UPCOMING).toList(),
                recordings.stream().limit(MAX_ENDED).toList(), now);
    }

    /**
     * What YouTube says of each now, null for one that is private or gone. One it could not be asked about is left out
     * and stays as its channel's list said.
     */
    private Map<String, @Nullable VideoFacts> facts(List<String> ids) {
        var facts = new HashMap<String, @Nullable VideoFacts>();
        for (int from = 0; from < ids.size() && source.dataApi() && budget.spend(); from += CALL) {
            var asked = ids.subList(from, Math.min(ids.size(), from + CALL));
            try {
                var answered = source.videos(asked);
                asked.forEach(id -> facts.put(id, null));
                answered.forEach(fact -> facts.put(fact.id(), fact));
            } catch (Unavailable failure) {
                if (failure.quota()) {
                    budget.exhaust();
                }
                break;
            }
        }
        return facts;
    }

    private static LiveVideo view(Known known, @Nullable VideoFacts fact) {
        var video = known.video();
        var title = fact == null || fact.title().isBlank() ? video.title() : fact.title();
        return new LiveVideo(video.id(), title, fact == null ? null : fact.startedAt(),
                fact == null ? null : fact.watching(), known.channel());
    }

    /** A broadcast that has ended since its channel's list was read, as that list will have it. */
    private static Video recorded(VideoFacts fact) {
        return new Video(fact.id(), fact.title(), fact.publishedAt(), fact.durationSeconds(), fact.viewCount(), null,
                false, true);
    }

    private static boolean recording(Video video, Instant now) {
        return video.streamed() && video.durationSeconds() != null && video.durationSeconds() >= SHORTEST_SECONDS
                && video.publishedAt().isAfter(now.minus(ENDED));
    }

    private static boolean soon(@Nullable Instant startsAt, Instant now) {
        return startsAt != null && startsAt.isAfter(now.minus(LATE)) && startsAt.isBefore(now.plus(AHEAD));
    }

    private record Known(
            Video video,
            FeedChannel channel
    ) {
    }
}
