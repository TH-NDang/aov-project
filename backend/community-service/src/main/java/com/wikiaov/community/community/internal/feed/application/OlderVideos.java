package com.wikiaov.community.community.internal.feed.application;

import com.github.benmanes.caffeine.cache.AsyncLoadingCache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.wikiaov.community.community.internal.channels.application.YouTubeBudget;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.Unavailable;
import com.wikiaov.community.community.internal.channels.application.port.YouTubeSource.VideoFacts;
import com.wikiaov.community.community.internal.channels.domain.UploadForm;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletionException;
import java.util.concurrent.Executor;
import java.util.function.Supplier;
import java.util.regex.Pattern;

/**
 * Videos of the site's channels that no list of the feed holds any more: one from further down its channel's page, or
 * one somebody shared. YouTube is asked whose it is, and a video of any other channel stays unknown. A video costs one
 * unit, or two where only the channel's list of Shorts tells its shape, and {@link #KEEP_FREE} are left for the lists.
 */
class OlderVideos {
    static final int KEEP_FREE = 3_000;
    static final Duration KEPT = Duration.ofHours(6);
    /** The longest a Short can be. */
    static final int SHORT_SECONDS = 180;
    private static final int MOST = 5_000;
    private static final Pattern YOUTUBE_ID = Pattern.compile("[\\w-]{11}");

    private final YouTubeSource source;
    private final YouTubeBudget budget;
    private final HeroNames heroNames;
    private final AsyncLoadingCache<String, Optional<Found>> kept;

    OlderVideos(YouTubeSource source, YouTubeBudget budget, HeroNames heroNames, Executor reads) {
        this.source = source;
        this.budget = budget;
        this.heroNames = heroNames;
        this.kept = Caffeine.newBuilder().maximumSize(MOST).expireAfterWrite(KEPT).executor(reads)
                .buildAsync(this::read);
    }

    /** The video if one of {@code channels}, by their YouTube ids, published it; empty too while YouTube is silent. */
    Optional<FeedVideo> find(String youtubeId, Supplier<Map<String, FeedChannel>> channels) {
        if (!source.dataApi() || !YOUTUBE_ID.matcher(youtubeId).matches()) {
            return Optional.empty();
        }
        Optional<Found> found;
        try {
            found = kept.get(youtubeId).join();
        } catch (CompletionException failure) {
            if (failure.getCause() instanceof Unavailable unavailable) {
                if (unavailable.quota()) {
                    budget.exhaust();
                }
                return Optional.empty();
            }
            throw failure;
        }
        return found.flatMap(video -> Optional.ofNullable(channels.get().get(video.facts().channelId()))
                .map(channel -> view(video.facts(), video.form(), video.subjects(), channel)));
    }

    private Optional<Found> read(String youtubeId) {
        return spent(() -> source.videos(List.of(youtubeId))).stream().findFirst()
                .filter(facts -> facts.channelId() != null)
                .map(facts -> new Found(facts, isShort(facts) ? VideoForm.SHORT : VideoForm.VIDEO,
                        new NamedHeroes(heroNames, List.of()).in(facts.id(), facts.title())));
    }

    private boolean isShort(VideoFacts facts) {
        return !facts.streamed() && facts.durationSeconds() != null && facts.durationSeconds() <= SHORT_SECONDS
                && spent(() -> source.holds(UploadForm.SHORT.listOf(facts.channelId()), facts.id()));
    }

    private static FeedVideo view(VideoFacts facts, VideoForm form, List<String> subjects, FeedChannel channel) {
        return new FeedVideo(facts.id(), form, facts.title(), facts.publishedAt(), facts.durationSeconds(),
                facts.viewCount(), facts.broadcast(), subjects, channel);
    }

    private <T> T spent(Supplier<T> call) {
        if (!budget.spend(KEEP_FREE)) {
            throw new Unavailable("Today's share of the YouTube Data API is spent.", false, null);
        }
        return call.get();
    }

    private record Found(
            VideoFacts facts,
            VideoForm form,
            List<String> subjects
    ) {
    }
}
