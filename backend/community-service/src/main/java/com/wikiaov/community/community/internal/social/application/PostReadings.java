package com.wikiaov.community.community.internal.social.application;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.wikiaov.community.community.internal.application.PageViews.PostViews;
import com.wikiaov.community.community.internal.social.persistence.PostViewCount;
import com.wikiaov.community.community.internal.social.persistence.PostViewCountRepository;
import com.wikiaov.community.platform.CommunityActor;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Counts the views of published posts (ADR-093). The page decides when a post was read; here a reader counts once per
 * post within {@link #WINDOW}, and the writer never does. A guest has no name, so their browser remembers what it
 * counted and an address, which many guests can share, only has a ceiling. One service process serves the site, so who
 * counted lives in memory and is never stored.
 */
@Service
@Transactional
public class PostReadings {
    static final Duration WINDOW = Duration.ofDays(1);
    static final int PER_ADDRESS = 20;
    private static final int READERS_KEPT = 200_000;
    /** Whose midnight ends a day of views. */
    private static final ZoneId CALENDAR = ZoneId.of("Asia/Ho_Chi_Minh");

    private final PageCommunity community;
    private final PostViewCountRepository counts;
    private final Cache<Reader, AtomicInteger> counted = Caffeine.newBuilder().expireAfterWrite(WINDOW)
            .maximumSize(READERS_KEPT).build();

    public PostReadings(PageCommunity community, PostViewCountRepository counts) {
        this.community = community;
        this.counts = counts;
    }

    /** A reading by an account: the post's views after it, and whether the account wrote the post itself. */
    public record Reading(
            PostViews views,
            boolean own
    ) {
    }

    public PostViews byGuest(UUID postId, String address) {
        community.publishedPost(postId);
        return count(postId, "address:" + address, PER_ADDRESS);
    }

    public Reading byAccount(UUID postId, CommunityActor actor) {
        boolean own = community.publishedPost(postId).getActor().equals(actor.key());
        return new Reading(own ? current(postId) : count(postId, "account:" + actor.key(), 1), own);
    }

    /** The day a view made now counts for. */
    static LocalDate today() {
        return LocalDate.now(CALENDAR);
    }

    /** The first of the last {@code days} days, today included. */
    static LocalDate firstOf(int days) {
        return today().minusDays(days - 1L);
    }

    static Instant startOf(LocalDate day) {
        return day.atStartOfDay(CALENDAR).toInstant();
    }

    private PostViews count(UUID postId, String reader, int most) {
        if (counted.get(new Reader(postId, reader), ignored -> new AtomicInteger()).incrementAndGet() <= most) {
            counts.add(postId, today());
        }
        return current(postId);
    }

    private PostViews current(UUID postId) {
        return new PostViews(counts.findById(postId).map(PostViewCount::getViews).orElse(0L));
    }

    private record Reader(
            UUID postId,
            String name
    ) {
    }
}
