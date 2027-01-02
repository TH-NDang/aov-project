package com.wikiaov.community.community.internal.feed.application;

import com.wikiaov.community.community.internal.channels.application.YouTubeBudget;
import com.wikiaov.community.community.internal.channels.application.port.KeptAnswers;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Unavailable;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Upload;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.VideoFacts;
import com.wikiaov.community.community.internal.channels.domain.UploadForm;
import com.wikiaov.community.community.internal.feed.application.ChannelBook.ListedChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.feed.application.FeedViews.OfficialChannel;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.ChannelScope;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRecord;
import com.wikiaov.community.community.internal.library.persistence.VideoChannelRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.concurrent.Executor;
import java.util.function.Supplier;
import java.util.stream.Collectors;

/**
 * The official channels of every region, and the newest videos and Shorts of those the video library does not hold whole
 * (it has the Vietnamese ones, ADR-047). A channel's own lists are read, so its broadcasts stay out and Shorts are told
 * from long videos. An hourly reading of five channels costs about 16 units, and leaves {@link #KEEP_FREE} for readers.
 */
class OfficialUploads {
    static final Duration KEPT = Duration.ofHours(1);
    /** A channel that put nothing out for this long has stopped and is not shown. */
    static final Duration STOPPED = Duration.ofDays(365);
    static final int LONG_VIDEOS = 40;
    static final int SHORTS = 20;
    static final int KEEP_FREE = 2_000;
    /** The most videos one call of the Data API answers. */
    private static final int CALL = 50;

    private final ChannelBook book;
    private final VideoChannelRepository library;
    private final YouTubeSource source;
    private final YouTubeBudget budget;
    private final HeroNames heroNames;
    private final Clock clock;
    private final KeptReading<Kept> kept;

    OfficialUploads(ChannelBook book, VideoChannelRepository library, YouTubeSource source, YouTubeBudget budget,
            HeroNames heroNames, KeptAnswers stored, Executor behind, Clock clock) {
        this.book = book;
        this.library = library;
        this.source = source;
        this.budget = budget;
        this.heroNames = heroNames;
        this.clock = clock;
        this.kept = new KeptReading<>(new KeptReading.Subject<>("feed/official-uploads", Kept.class,
                new Kept(List.of(), List.of()), KEPT), this::read, stored, behind, clock);
    }

    /** The official channels that still publish, the most subscribed first. */
    List<OfficialChannel> channels() {
        return kept.get().channels();
    }

    /** The newest uploads of the official channels outside the library, in no promised order. */
    List<FeedVideo> videos() {
        return kept.get().videos();
    }

    private Kept read(Kept before) {
        var active = book.official().stream().filter(this::active).toList();
        var channels = active.stream()
                .map(listed -> new OfficialChannel(listed.channel(), listed.read().subscriberCount(), latest(listed),
                        null))
                .sorted(Comparator.comparing(OfficialChannel::subscribers,
                        Comparator.nullsLast(Comparator.<Long>reverseOrder())))
                .toList();

        var held = library.findAllByOrderByDisplayOrderAscTitleAsc().stream()
                .filter(channel -> channel.getScope() == ChannelScope.ALL).map(VideoChannelRecord::getChannelId)
                .collect(Collectors.toSet());
        var outside = active.stream().map(ListedChannel::channel).filter(channel -> !held.contains(channel.id()))
                .toList();
        try {
            return new Kept(channels, source.dataApi() ? uploads(outside, before.videos()) : List.of());
        } catch (Unavailable failure) {
            if (failure.quota()) {
                budget.exhaust();
            }
            // The videos before are still the channels' own; the channels themselves were read.
            return new Kept(channels, before.videos());
        }
    }

    private List<FeedVideo> uploads(List<FeedChannel> channels, List<FeedVideo> before) {
        var listed = new ArrayList<Listed>();
        for (var channel : channels) {
            for (var form : List.of(VideoForm.VIDEO, VideoForm.SHORT)) {
                boolean shorts = form == VideoForm.SHORT;
                var list = (shorts ? UploadForm.SHORT : UploadForm.VIDEO).listOf(channel.id());
                spent(() -> source.playlist(list, null, shorts ? SHORTS : LONG_VIDEOS))
                        .ifPresent(page -> page.uploads()
                                .forEach(upload -> listed.add(new Listed(upload, form, channel))));
            }
        }

        var facts = new HashMap<String, VideoFacts>();
        for (int from = 0; from < listed.size(); from += CALL) {
            var ids = listed.subList(from, Math.min(listed.size(), from + CALL)).stream()
                    .map(one -> one.upload().id()).toList();
            spent(() -> source.videos(ids)).forEach(fact -> facts.putIfAbsent(fact.id(), fact));
        }

        var heroes = new NamedHeroes(heroNames, before);
        return listed.stream().filter(one -> facts.containsKey(one.upload().id()))
                .map(one -> view(one, facts.get(one.upload().id()), heroes)).toList();
    }

    private static FeedVideo view(Listed one, VideoFacts fact, NamedHeroes heroes) {
        return new FeedVideo(fact.id(), one.form(), fact.title().isBlank() ? one.upload().title() : fact.title(),
                one.upload().publishedAt(), fact.durationSeconds(), fact.viewCount(), null,
                heroes.in(fact.id(), fact.title()), one.channel());
    }

    private boolean active(ListedChannel listed) {
        return latest(listed).isAfter(clock.instant().minus(STOPPED));
    }

    /** When a channel last put something out; the epoch when it never did. */
    private static Instant latest(ListedChannel listed) {
        return listed.read().videos().stream().map(video -> video.publishedAt()).max(Comparator.naturalOrder())
                .orElse(Instant.EPOCH);
    }

    private <T> T spent(Supplier<T> call) {
        if (!budget.spend(KEEP_FREE)) {
            throw new Unavailable("Today's share of the YouTube Data API is spent.", false, null);
        }
        return call.get();
    }

    private record Listed(
            Upload upload,
            VideoForm form,
            FeedChannel channel
    ) {
    }

    record Kept(
            List<OfficialChannel> channels,
            List<FeedVideo> videos
    ) {
        Kept {
            channels = List.copyOf(channels);
            videos = List.copyOf(videos);
        }
    }
}
