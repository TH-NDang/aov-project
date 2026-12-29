package com.wikiaov.community.community.internal.history.application;

import com.wikiaov.community.community.internal.application.PageViews.PostViews;
import com.wikiaov.community.community.internal.feed.application.CommunityFeed;
import com.wikiaov.community.community.internal.feed.application.FeedViews.FeedVideo;
import com.wikiaov.community.community.internal.feed.application.WatchPage;
import com.wikiaov.community.community.internal.history.application.HistoryViews.SeenItem;
import com.wikiaov.community.community.internal.history.application.HistoryViews.WatchedVideo;
import com.wikiaov.community.community.internal.history.application.HistoryViews.WatchedVideos;
import com.wikiaov.community.community.internal.history.domain.HistoryKind;
import com.wikiaov.community.community.internal.history.persistence.HistoryEntry;
import com.wikiaov.community.community.internal.history.persistence.HistoryEntryRepository;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.social.application.PageCommunity;
import com.wikiaov.community.community.internal.social.application.PostReadings;
import com.wikiaov.community.platform.CommunityActor;
import com.wikiaov.community.platform.PageSlice;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * What an account read and watched (ADR-093), for its own eyes only. A post enters it at the moment its reading counts
 * as a view, a video once the page says it was watched rather than looked at; both can be taken out again.
 */
@Service
@Transactional
public class ViewingHistory {
    /** Entries an account keeps, those seen last. */
    static final int KEPT = 1_000;
    /** Videos whose place a browser is told, those watched last. */
    static final int PLACES = 300;

    private final HistoryEntryRepository entries;
    private final PostReadings readings;
    private final PageCommunity community;
    private final CommunityFeed feed;
    private final WatchPage watch;

    public ViewingHistory(HistoryEntryRepository entries, PostReadings readings, PageCommunity community,
            CommunityFeed feed, WatchPage watch) {
        this.entries = entries;
        this.readings = readings;
        this.community = community;
        this.feed = feed;
        this.watch = watch;
    }

    /** The account read the post: it counts as a view and goes to the history, except for who wrote it. */
    public PostViews read(UUID postId) {
        var actor = CommunityActor.require();
        var reading = readings.byAccount(postId, actor);
        if (!reading.own()) {
            see(actor, HistoryKind.POST, postId.toString());
        }

        return reading.views();
    }

    /**
     * The account watched a video of the feed up to {@code second}; {@code live} says it was still on, so the time of
     * day stands for its place. A video the feed does not know has no page to come back to and is refused.
     */
    public void watch(String youtubeId, int second, boolean live, boolean done) {
        var actor = CommunityActor.require();
        var video = watch.one(youtubeId);

        see(actor, HistoryKind.VIDEO, youtubeId);
        entries.findByActorAndKindAndSubject(actor.key(), HistoryKind.VIDEO, youtubeId)
                .ifPresent(entry -> entry.watched(video, second, live ? Instant.now() : null, done));
    }

    /**
     * What the account saw, the latest first. A post that was hidden since, or whose page was withdrawn, is left out of
     * its slice.
     */
    @Transactional(readOnly = true)
    public PageSlice<SeenItem> list(@Nullable HistoryKind kind, int page, int size) {
        var actor = CommunityActor.require();
        var rows = entries.seen(actor.key(), kind, PageProfiles.paging(page, size));

        var posts = community.shown(rows.stream().filter(entry -> entry.getKind() == HistoryKind.POST)
                .map(entry -> UUID.fromString(entry.getSubject())).toList(), actor);
        var videos = feed.held(rows.stream().filter(entry -> entry.getKind() == HistoryKind.VIDEO)
                .map(HistoryEntry::getSubject).toList());
        var items = rows.stream().map(entry -> switch (entry.getKind()) {
            case POST -> {
                var post = posts.get(UUID.fromString(entry.getSubject()));
                yield post == null ? null : new SeenItem(entry.getSeenAt(), post, null);
            }
            case VIDEO -> {
                var video = videos.getOrDefault(entry.getSubject(), kept(entry.getVideo()));
                yield video == null ? null : new SeenItem(entry.getSeenAt(), null, video);
            }
        }).filter(Objects::nonNull).toList();

        return new PageSlice<>(items, rows.getNumber(), rows.getSize(), rows.getTotalElements());
    }

    /** How far the account watched each of its latest videos, so every browser goes on from there. */
    @Transactional(readOnly = true)
    public WatchedVideos places() {
        var actor = CommunityActor.require();
        return new WatchedVideos(entries.findByActorAndKindOrderBySeenAtDescIdAsc(actor.key(), HistoryKind.VIDEO,
                PageRequest.of(0, PLACES)).stream().map(ViewingHistory::place).toList());
    }

    /** Takes one post or video out of the history; the post keeps its count of views. */
    public void forget(HistoryKind kind, String subject) {
        entries.forget(CommunityActor.require().key(), kind, subject);
    }

    public void forgetAll() {
        entries.forgetAll(CommunityActor.require().key());
    }

    private void see(CommunityActor actor, HistoryKind kind, String subject) {
        entries.see(UUID.randomUUID(), actor.key(), kind.name(), subject);
        entries.trim(actor.key(), KEPT);
    }

    /** A video as it was when last watched; a broadcast the feed no longer holds is over, and its audience gone. */
    private static @Nullable FeedVideo kept(@Nullable FeedVideo video) {
        return video == null || video.broadcast() == null
                ? video
                : new FeedVideo(video.id(), video.form(), video.title(), video.publishedAt(), null, null, null,
                        video.subjects(), video.channel());
    }

    private static WatchedVideo place(HistoryEntry entry) {
        return new WatchedVideo(entry.getSubject(), entry.getSecond() == null ? 0 : entry.getSecond(),
                entry.getLeftAt(), entry.getDone(), entry.getSeenAt());
    }
}
