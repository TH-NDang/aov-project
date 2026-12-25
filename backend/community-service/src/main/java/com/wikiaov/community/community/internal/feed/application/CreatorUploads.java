package com.wikiaov.community.community.internal.feed.application;

import com.wikiaov.community.community.internal.channels.application.ChannelViews.Broadcast;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.PageChannel;
import com.wikiaov.community.community.internal.channels.application.ChannelViews.Video;
import com.wikiaov.community.community.internal.channels.application.PageChannels;
import com.wikiaov.community.community.internal.domain.PageContent.Kind;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedChannel;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.library.application.port.HeroNames;
import com.wikiaov.community.community.internal.library.domain.TitleReading;
import com.wikiaov.community.community.internal.library.domain.VideoForm;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.pages.persistence.PageRecord;
import com.wikiaov.community.community.internal.pages.persistence.PageRepository;
import com.wikiaov.community.platform.ApiException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executor;
import java.util.concurrent.atomic.AtomicBoolean;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.data.domain.PageRequest;

/**
 * The newest uploads of every creator's channel, kept in memory. YouTube is read behind the readers' backs: a reader
 * gets what is kept at once, nothing right after a start, and asking for a list older than {@link #KEPT} has it read
 * again. The channels themselves are kept by {@link PageChannels}, so this costs no more of the quota than readers
 * opening the creators' page.
 */
class CreatorUploads {
    static final Duration KEPT = Duration.ofMinutes(10);
    /** Creators read at most, as many as two requests for channels may name. */
    static final int MAX_CREATORS = 200;
    private static final int CHUNK = 100;
    private static final String CREATOR = "CREATOR";
    private static final Logger LOG = LoggerFactory.getLogger(CreatorUploads.class);

    private final PageRepository pages;
    private final PageProfiles profiles;
    private final PageChannels channels;
    private final HeroNames heroNames;
    private final Executor behind;
    private final Clock clock;
    private final AtomicBoolean reading = new AtomicBoolean();
    private volatile List<FeedVideo> videos = List.of();
    private volatile Instant readAt = Instant.EPOCH;

    CreatorUploads(PageRepository pages, PageProfiles profiles, PageChannels channels, HeroNames heroNames,
            Executor behind, Clock clock) {
        this.pages = pages;
        this.profiles = profiles;
        this.channels = channels;
        this.heroNames = heroNames;
        this.behind = behind;
        this.clock = clock;
    }

    /** What is kept now, newest first in no promised order; a list grown old is read again behind the answer. */
    List<FeedVideo> videos() {
        if (clock.instant().isAfter(readAt.plus(KEPT)) && reading.compareAndSet(false, true)) {
            behind.execute(() -> {
                try {
                    videos = read();
                } catch (ApiException | DataAccessException failure) {
                    LOG.warn("The creators' uploads could not be read for the feed: {}", failure.getMessage());
                } finally {
                    readAt = clock.instant();
                    reading.set(false);
                }
            });
        }
        return videos;
    }

    private List<FeedVideo> read() {
        var creators = pages.search(Kind.PERSON.name(), List.of(Kind.PERSON.name()), "", CREATOR, "", true,
                PageRequest.of(0, MAX_CREATORS)).map(PageRecord::getId).getContent();
        var cards = profiles.cards(creators);
        var titles = heroNames.heroes().map(TitleReading::of).orElse(null);

        var found = new ArrayList<FeedVideo>();
        for (int from = 0; from < creators.size(); from += CHUNK) {
            var ids = creators.subList(from, Math.min(creators.size(), from + CHUNK));
            for (var read : channels.channels(ids)) {
                var card = cards.get(read.pageId());
                if (read.channel() == null || card == null) {
                    continue;
                }
                var avatar = card.avatarUrl() == null || card.avatarUrl().isBlank()
                        ? read.channel().avatarUrl()
                        : card.avatarUrl();
                found.addAll(uploads(read, card.name(), avatar, card.code(), titles));
            }
        }
        return List.copyOf(found);
    }

    private static List<FeedVideo> uploads(PageChannel read, String name, @Nullable String avatar, String code,
            @Nullable TitleReading titles) {
        var channel = new FeedChannel(read.channel().id(), name, avatar, read.channel().url(), false, read.pageId(),
                code);
        return read.channel().videos().stream().filter(video -> video.broadcast() != Broadcast.UPCOMING)
                .map(video -> view(video, channel, titles == null ? List.of() : titles.heroes(video.title())))
                .toList();
    }

    private static FeedVideo view(Video video, FeedChannel channel, List<UUID> heroes) {
        return new FeedVideo(video.id(), video.shortForm() ? VideoForm.SHORT : VideoForm.VIDEO, video.title(),
                video.publishedAt(), video.durationSeconds(), video.viewCount(), video.broadcast(),
                heroes.stream().map(CommunityFeed::hero).toList(), channel);
    }
}
