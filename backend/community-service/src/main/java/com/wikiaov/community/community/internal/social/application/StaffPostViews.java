package com.wikiaov.community.community.internal.social.application;

import com.wikiaov.community.community.internal.application.PageViews.FeedPost;
import com.wikiaov.community.community.internal.application.PageViews.ViewDay;
import com.wikiaov.community.community.internal.application.PageViews.ViewReport;
import com.wikiaov.community.community.internal.application.PageViews.ViewedPost;
import com.wikiaov.community.community.internal.application.PageViews.ViewedWriter;
import com.wikiaov.community.community.internal.domain.PostStatus;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.social.persistence.CommunityPost;
import com.wikiaov.community.community.internal.social.persistence.CommunityPostRepository;
import com.wikiaov.community.community.internal.social.persistence.PostViewDayRepository;
import com.wikiaov.community.community.internal.social.persistence.PostViewDayRepository.DayViews;
import com.wikiaov.community.platform.PageSlice;
import java.time.LocalDate;
import java.util.Collection;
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
 * What Admin reads about the views of posts (ADR-093): how many there were each day, and which posts and writers had
 * them. A period is the last {@code days} days, today included.
 */
@Service
@Transactional(readOnly = true)
@PreAuthorize("hasAuthority('tournament:read')")
public class StaffPostViews {
    private static final int WRITERS = 6;

    private final PostViewDayRepository views;
    private final CommunityPostRepository posts;
    private final PageCommunity social;

    public StaffPostViews(PostViewDayRepository views, CommunityPostRepository posts, PageCommunity social) {
        this.views = views;
        this.posts = posts;
        this.social = social;
    }

    /** The views of all posts, day by day. */
    public ViewReport report(int days) {
        return reportOf(null, days);
    }

    /** The views of one post, day by day; a draft has none and is missing. */
    public ViewReport report(UUID id, int days) {
        var post = posts.findById(id).orElseThrow(PageAccess::missing);
        if (post.getStatus() == PostStatus.DRAFT) {
            throw PageAccess.missing();
        }
        return reportOf(id, days);
    }

    /** The posts read within the period, the most read first. */
    public PageSlice<ViewedPost> posts(int days, int page, int size) {
        var ranked = views.ranked(firstOf(days), PageProfiles.paging(page, size));
        var shown = shown(ranked.map(PostViewDayRepository.RankedPost::getPostId).getContent());

        return new PageSlice<>(ranked.stream().filter(row -> shown.containsKey(row.getPostId())).map(row -> {
            var item = shown.get(row.getPostId());
            return new ViewedPost(item.post(), item.page(), row.getViews());
        }).toList(), page, size, ranked.getTotalElements());
    }

    /** The pages and members whose posts were read the most within the period. */
    public List<ViewedWriter> writers(int days) {
        var ranked = views.writers(firstOf(days), WRITERS);
        var shown = shown(ranked.stream().map(PostViewDayRepository.RankedWriter::getPostId).toList());

        return ranked.stream().filter(row -> shown.containsKey(row.getPostId())).map(row -> {
            var item = shown.get(row.getPostId());
            var page = item.post().asPage() ? item.page() : null;
            return new ViewedWriter(page == null ? item.post().authorName() : page.name(), page, item.post().authorId(),
                    row.getPosts(), row.getViews());
        }).toList();
    }

    private ViewReport reportOf(@Nullable UUID id, int days) {
        var first = firstOf(days);
        var counted = views.daily(first.minusDays(days), id).stream()
                .collect(Collectors.toMap(DayViews::getDay, DayViews::getViews));
        var period = first.datesUntil(first.plusDays(days))
                .map(day -> new ViewDay(day, counted.getOrDefault(day, 0L))).toList();
        long before = counted.entrySet().stream().filter(entry -> entry.getKey().isBefore(first))
                .mapToLong(Map.Entry::getValue).sum();

        return new ViewReport(period.stream().mapToLong(ViewDay::views).sum(), before, views.firstDay().orElse(null),
                period);
    }

    private Map<UUID, FeedPost> shown(Collection<UUID> ids) {
        List<CommunityPost> rows = posts.findAllById(ids);
        return social.feedView(new PageImpl<>(rows), null).items().stream()
                .collect(Collectors.toMap(item -> item.post().id(), Function.identity()));
    }

    private static LocalDate firstOf(int days) {
        return PostReadings.today().minusDays(days - 1L);
    }
}
