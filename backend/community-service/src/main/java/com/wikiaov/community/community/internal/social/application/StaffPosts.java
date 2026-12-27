package com.wikiaov.community.community.internal.social.application;

import com.wikiaov.community.community.internal.application.PageChecks;
import com.wikiaov.community.community.internal.application.PageViews.DeskPost;
import com.wikiaov.community.community.internal.application.PageViews.FeedPost;
import com.wikiaov.community.community.internal.application.PageViews.PostCounts;
import com.wikiaov.community.community.internal.domain.PageAuditAction;
import com.wikiaov.community.community.internal.domain.PostMeasure;
import com.wikiaov.community.community.internal.domain.PostShelf;
import com.wikiaov.community.community.internal.domain.PostStatus;
import com.wikiaov.community.community.internal.domain.PostSubject;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.social.persistence.CommunityPost;
import com.wikiaov.community.community.internal.social.persistence.CommunityPostRepository;
import com.wikiaov.community.community.internal.social.persistence.CommunityPostRepository.RankedPost;
import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.platform.ApiFieldError;
import com.wikiaov.community.platform.CommunityActor;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.platform.PlatformErrorCode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Admin's desk for posts (spec 04, post subjects, ADR-058): staff go through the posts of pages and members, set what a
 * post is about and hide or restore it. Drafts stay with their writers.
 */
@Service
@Transactional
public class StaffPosts {
    private final CommunityPostRepository posts;
    private final PageCommunity social;
    private final PageAccess access;

    public StaffPosts(CommunityPostRepository posts, PageCommunity social, PageAccess access) {
        this.posts = posts;
        this.social = social;
        this.access = access;
    }

    /**
     * The posts on one shelf; {@code query} looks in titles, texts and writers' names. They come newest first, or by
     * their views or likes within the last {@code days} days, each then with that amount (ADR-093).
     */
    @PreAuthorize("hasAuthority('tournament:read')")
    @Transactional(readOnly = true)
    public PageSlice<DeskPost> list(@Nullable String shelf, @Nullable String query, @Nullable PostMeasure by, int days,
            int page, int size) {
        var chosen = shelf(shelf);
        var pattern = PageChecks.searchPattern(query);
        var paging = PageProfiles.paging(page, size);
        if (by == null) {
            return desk(shelved(chosen, pattern, paging), Map.of());
        }

        var ranked = ranked(chosen, pattern, by, PostReadings.firstOf(days), paging);
        return desk(ranked.map(RankedPost::getPost), ranked.stream()
                .collect(Collectors.toMap(row -> row.getPost().getId(), RankedPost::getAmount)));
    }

    /** How many posts each shelf holds for the same search. */
    @PreAuthorize("hasAuthority('tournament:read')")
    @Transactional(readOnly = true)
    public PostCounts counts(@Nullable String query) {
        var pattern = PageChecks.searchPattern(query);
        var one = PageRequest.of(0, 1);

        return new PostCounts(shelved(PostShelf.ALL, pattern, one).getTotalElements(),
                shelved(PostShelf.UNTAGGED, pattern, one).getTotalElements(),
                shelved(PostShelf.HIDDEN, pattern, one).getTotalElements());
    }

    /**
     * Sets what a post is about; a subject the writer chose and staff keep stays the writer's. A post {@code settled}
     * with none no longer waits for one.
     */
    @PreAuthorize("hasAuthority('tournament:write') and hasAuthority('tournament:read')")
    public FeedPost subjects(UUID id, List<String> keys, boolean settled) {
        var actor = CommunityActor.require();
        var named = PageChecks.subjects(keys);
        if (named == null) {
            throw PageChecks.invalid("Send the list of subjects, empty to clear it.");
        }

        var post = staffed(id);
        social.name(post, named, PostSubject.Origin.STAFF);
        posts.settleSubjects(id, settled ? Instant.now() : null);
        if (post.getPageId() != null) {
            access.audit(post.getPageId(), actor, PageAuditAction.PAGE_POST_SUBJECTS_SET);
        }

        return one(post);
    }

    /** Hides a post or puts it back on show; a page's post goes through the page's moderation. */
    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    public FeedPost visibility(UUID id, boolean hidden) {
        var post = staffed(id);

        if (post.getPageId() != null) {
            social.hide(post.getPageId(), id, null, hidden);
        } else {
            post.setStatus(hidden ? PostStatus.HIDDEN : PostStatus.PUBLISHED);
            posts.saveAndFlush(post);
        }

        return one(post);
    }

    /**
     * A post staff may handle, published or hidden, never a draft. Its page is locked before the post, in the order the
     * page's own writes take.
     */
    private CommunityPost staffed(UUID id) {
        var pageId = posts.findById(id).orElseThrow(PageAccess::missing).getPageId();
        if (pageId != null) {
            access.lock(pageId);
        }

        var post = posts.lock(id).orElseThrow(PageAccess::missing);
        if (post.getStatus() == PostStatus.DRAFT) {
            throw PageAccess.missing();
        }
        return post;
    }

    private FeedPost one(CommunityPost post) {
        var items = social.feedView(new PageImpl<>(List.of(post)), null).items();
        if (items.isEmpty()) {
            throw PageAccess.missing();
        }
        return items.get(0);
    }

    private PageSlice<DeskPost> desk(Page<CommunityPost> rows, Map<UUID, Long> amounts) {
        var shown = social.feedView(rows, null);
        return new PageSlice<>(shown.items().stream()
                .map(item -> new DeskPost(item.post(), item.page(), amounts.get(item.post().id()))).toList(),
                shown.page(), shown.size(), shown.totalElements());
    }

    private Page<CommunityPost> shelved(PostShelf shelf, @Nullable String pattern, PageRequest paging) {
        return posts.forStaff(statusOf(shelf), shelf == PostShelf.UNTAGGED, pattern, paging);
    }

    private Page<RankedPost> ranked(PostShelf shelf, @Nullable String pattern, PostMeasure by, LocalDate first,
            PageRequest paging) {
        boolean untagged = shelf == PostShelf.UNTAGGED;
        return switch (by) {
            case VIEWS -> posts.forStaffByViews(statusOf(shelf), untagged, pattern, first, paging);
            case LIKES ->
                posts.forStaffByLikes(statusOf(shelf), untagged, pattern, PostReadings.startOf(first), paging);
        };
    }

    private static @Nullable PostStatus statusOf(PostShelf shelf) {
        return switch (shelf) {
            case ALL -> null;
            case UNTAGGED -> PostStatus.PUBLISHED;
            case HIDDEN -> PostStatus.HIDDEN;
        };
    }

    private static PostShelf shelf(@Nullable String value) {
        if (value == null || value.isBlank()) {
            return PostShelf.ALL;
        }

        try {
            return PostShelf.valueOf(value.strip().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException unknown) {
            throw new ApiException(PlatformErrorCode.INVALID_QUERY_PARAMETER, "Use ALL, UNTAGGED or HIDDEN.",
                    List.of(new ApiFieldError("state", "INVALID_VALUE", "Invalid value.")));
        }
    }
}
