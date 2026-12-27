package com.wikiaov.community.community.internal.social.application;

import com.wikiaov.community.community.internal.application.PageViews.FeedPost;
import com.wikiaov.community.community.internal.application.PageViews.FigureDay;
import com.wikiaov.community.community.internal.application.PageViews.PostFigures;
import com.wikiaov.community.community.internal.application.PageViews.TopWriter;
import com.wikiaov.community.community.internal.domain.PostMeasure;
import com.wikiaov.community.community.internal.domain.PostStatus;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
import com.wikiaov.community.community.internal.social.persistence.CommunityPostRepository;
import com.wikiaov.community.community.internal.social.persistence.PostLikeRepository;
import com.wikiaov.community.community.internal.social.persistence.PostViewDayRepository;
import com.wikiaov.community.community.internal.social.persistence.PostViewDayRepository.RankedWriter;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.PageImpl;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * What Admin reads about the views and likes of posts (ADR-093): how many there were each day, and whose posts had them.
 * A period is the last {@code days} days, today included. A like is any reaction that still stands, on the day it was
 * given.
 */
@Service
@Transactional(readOnly = true)
@PreAuthorize("hasAuthority('tournament:read')")
public class StaffPostFigures {
    private static final int WRITERS = 6;

    private final PostViewDayRepository views;
    private final PostLikeRepository likes;
    private final CommunityPostRepository posts;
    private final PageCommunity social;

    public StaffPostFigures(PostViewDayRepository views, PostLikeRepository likes, CommunityPostRepository posts,
            PageCommunity social) {
        this.views = views;
        this.likes = likes;
        this.posts = posts;
        this.social = social;
    }

    /** The figures of all posts, day by day. */
    public PostFigures of(int days) {
        return read(null, days);
    }

    /** The figures of one post, day by day; a draft has none and is missing. */
    public PostFigures of(UUID id, int days) {
        var post = posts.findById(id).orElseThrow(PageAccess::missing);
        if (post.getStatus() == PostStatus.DRAFT) {
            throw PageAccess.missing();
        }
        return read(id, days);
    }

    /** The pages and members whose posts were read or liked the most within the period. */
    public List<TopWriter> writers(PostMeasure by, int days) {
        var first = PostReadings.firstOf(days);
        var ranked = views.writers(by.name(), first, PostReadings.startOf(first), WRITERS);
        var shown = shown(ranked);

        return ranked.stream().filter(row -> shown.containsKey(row.getPostId())).map(row -> {
            var item = shown.get(row.getPostId());
            var page = item.post().asPage() ? item.page() : null;
            return new TopWriter(page == null ? item.post().authorName() : page.name(), page, item.post().authorId(),
                    row.getPosts(), row.getAmount());
        }).toList();
    }

    private PostFigures read(@Nullable UUID id, int days) {
        var first = PostReadings.firstOf(days);
        var from = first.minusDays(days);
        var read = byDay(views.daily(from, id));
        var liked = byDay(likes.daily(PostReadings.startOf(from), id));

        return new PostFigures(sum(read, first, days), sum(read, from, days), sum(liked, first, days),
                sum(liked, from, days), views.firstDay().orElse(null),
                first.datesUntil(first.plusDays(days)).map(day -> new FigureDay(day, read.getOrDefault(day, 0L),
                        liked.getOrDefault(day, 0L))).toList());
    }

    private Map<UUID, FeedPost> shown(List<RankedWriter> ranked) {
        var rows = posts.findAllById(ranked.stream().map(RankedWriter::getPostId).toList());
        return social.feedView(new PageImpl<>(rows), null).items().stream()
                .collect(Collectors.toMap(item -> item.post().id(), Function.identity()));
    }

    private static Map<LocalDate, Long> byDay(List<PostViewDayRepository.DayAmount> days) {
        return days.stream().collect(Collectors.toMap(PostViewDayRepository.DayAmount::getDay,
                PostViewDayRepository.DayAmount::getAmount));
    }

    private static long sum(Map<LocalDate, Long> counted, LocalDate from, int days) {
        return from.datesUntil(from.plusDays(days)).mapToLong(day -> counted.getOrDefault(day, 0L)).sum();
    }
}
