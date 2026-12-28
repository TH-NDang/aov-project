package com.wikiaov.community.community.internal.feed.application;

import com.wikiaov.community.community.internal.channels.application.ChannelViews.Broadcast;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Video;
import com.wikiaov.community.community.internal.channels.application.port.KeptAnswers;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideos;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.TitleReading;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executor;
import org.jspecify.annotations.Nullable;

/** The newest uploads of every creator's channel, kept in memory and read again behind the readers' backs. */
class CreatorUploads {
    static final Duration KEPT = Duration.ofMinutes(10);

    private final ChannelBook book;
    private final HeroNames heroNames;
    private final KeptReading<FeedVideos> kept;

    CreatorUploads(ChannelBook book, HeroNames heroNames, KeptAnswers stored, Executor behind, Clock clock) {
        this.book = book;
        this.heroNames = heroNames;
        this.kept = new KeptReading<>(new KeptReading.Subject<>("feed/creator-uploads", FeedVideos.class,
                new FeedVideos(List.of()), KEPT), ignored -> read(), stored, behind, clock);
    }

    /** What is kept now, newest first in no promised order; a list grown old is read again behind the answer. */
    List<FeedVideo> videos() {
        return kept.get().items();
    }

    private FeedVideos read() {
        var titles = heroNames.heroes().map(TitleReading::of).orElse(null);
        return new FeedVideos(book.creators().stream()
                .flatMap(listed -> listed.read().videos().stream()
                        .filter(video -> video.broadcast() != Broadcast.UPCOMING)
                        .map(video -> view(video, listed.channel(), titles)))
                .toList());
    }

    /** An upload as the feed shows it, with the heroes its title names. */
    static FeedVideo view(Video video, FeedChannel channel, @Nullable TitleReading titles) {
        List<UUID> heroes = titles == null ? List.of() : titles.heroes(video.title());
        return new FeedVideo(video.id(), video.shortForm() ? VideoForm.SHORT : VideoForm.VIDEO, video.title(),
                video.publishedAt(), video.durationSeconds(), video.viewCount(), video.broadcast(),
                heroes.stream().map(CommunityFeed::hero).toList(), channel);
    }
}
