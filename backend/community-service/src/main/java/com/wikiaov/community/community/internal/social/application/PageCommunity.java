package com.wikiaov.community.community.internal.social.application;

import com.wikiaov.community.community.internal.application.PageChecks;
import com.wikiaov.community.community.internal.application.PageViews.FeedPost;
import com.wikiaov.community.community.internal.application.PageViews.Liking;
import com.wikiaov.community.community.internal.application.PageViews.Post;
import com.wikiaov.community.community.internal.application.PageViews.Report;
import com.wikiaov.community.community.internal.collections.persistence.MemberCollectionRepository;
import com.wikiaov.community.community.internal.domain.NotificationKind;
import com.wikiaov.community.community.internal.domain.PageAuditAction;
import com.wikiaov.community.community.internal.domain.PageContent;
import com.wikiaov.community.community.internal.domain.PageContent.Role;
import com.wikiaov.community.community.internal.domain.PageRules;
import com.wikiaov.community.community.internal.domain.PostContent;
import com.wikiaov.community.community.internal.domain.PostStatus;
import com.wikiaov.community.community.internal.domain.PostSubject;
import com.wikiaov.community.community.internal.domain.Reaction;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.social.persistence.CommunityCommentRepository;
import com.wikiaov.community.community.internal.social.persistence.CommunityPost;
import com.wikiaov.community.community.internal.social.persistence.CommunityPostRepository;
import com.wikiaov.community.community.internal.social.persistence.CommunityReport;
import com.wikiaov.community.community.internal.social.persistence.CommunityReportRepository;
import com.wikiaov.community.community.internal.social.persistence.PageFollow;
import com.wikiaov.community.community.internal.social.persistence.PageFollowRepository;
import com.wikiaov.community.community.internal.social.persistence.PostLikeRepository;
import com.wikiaov.community.community.internal.social.persistence.PostViewCount;
import com.wikiaov.community.community.internal.social.persistence.PostViewCountRepository;
import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.platform.ApiFieldError;
import com.wikiaov.community.platform.CommunityActor;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.platform.PlatformErrorCode;
import com.wikiaov.community.tournament.CompetitionAssets;
import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class PageCommunity {
    /** How long a post of an official page stays above every other post of the feed. */
    static final Duration OFFICIAL_FIRST = Duration.ofDays(1);
    private final PageAccess access;
    private final CommunityPostRepository posts;
    private final CommunityCommentRepository comments;
    private final PageFollowRepository follows;
    private final PostLikeRepository likes;
    private final CommunityReportRepository reports;
    private final PageNotifications notifications;
    private final PageProfiles profiles;
    private final CompetitionAssets assets;
    private final CommunityMembers members;
    private final PostSubjects subjects;
    private final PostViewCountRepository viewCounts;
    private final MemberCollectionRepository collections;

    public PageCommunity(PageAccess access, CommunityPostRepository posts, CommunityCommentRepository comments,
            PageFollowRepository follows, PostLikeRepository likes, CommunityReportRepository reports,
            PageNotifications notifications, PageProfiles profiles, CompetitionAssets assets,
            CommunityMembers members, PostSubjects subjects, PostViewCountRepository viewCounts,
            MemberCollectionRepository collections) {
        this.access = access;
        this.posts = posts;
        this.comments = comments;
        this.follows = follows;
        this.likes = likes;
        this.reports = reports;
        this.notifications = notifications;
        this.profiles = profiles;
        this.assets = assets;
        this.members = members;
        this.subjects = subjects;
        this.viewCounts = viewCounts;
        this.collections = collections;
    }

    @Transactional(readOnly = true)
    public PageSlice<Post> posts(UUID pageId, String kind, int page, int size, boolean manage) {
        var filter = PageChecks.postKindFilter(kind);
        if (manage) {
            access.require(pageId, CommunityActor.require(), Role.OWNER, Role.EDITOR, Role.MODERATOR);
        } else {
            access.social(pageId);
        }
        var result = manage
                ? posts.findByPageIdOrderByCreatedAtDesc(pageId, PageProfiles.paging(page, size))
                : posts.pagePosts(pageId, filter, PageProfiles.paging(page, size));
        var actor = manage ? CommunityActor.require() : null;
        return PageSlice.from(views(result, actor));
    }

    @Transactional(readOnly = true)
    public PageSlice<Post> feed(UUID pageId, int page, int size) {
        var actor = CommunityActor.require();
        access.social(pageId);
        return PageSlice.from(views(posts.visibleTo(pageId, actor.key(), PageProfiles.paging(page, size)), actor));
    }

    /**
     * The public feed across published pages and members; anonymous readers never see their own likes. A post an official
     * page wrote within {@link #OFFICIAL_FIRST} stands first, the rest newest first. A search keeps the posts holding each
     * of its words, the closest first. {@code about} keeps what others wrote about one subject: the posts that name it,
     * except those of the page speaking for it.
     */
    @Transactional(readOnly = true)
    public PageSlice<FeedPost> latest(String kind, String query, @Nullable String about, int page, int size) {
        var filter = PageChecks.postKindFilter(kind);
        var subject = PageChecks.about(about);

        var paging = PageProfiles.paging(page, size);
        Page<CommunityPost> rows;
        var search = PageChecks.searchText(query);
        if (subject != null) {
            rows = posts.about(subject.kind(), subject.id(), subjects.page(subject), filter,
                    PageChecks.searchPattern(query), paging);
        } else if (search != null) {
            rows = posts.search(search, filter, PostStatus.PUBLISHED.name(), PageContent.Kind.CIRCUIT.name(), paging);
        } else {
            rows = posts.feed(null, filter, officialSince(), paging);
        }
        return feedView(rows, null);
    }

    /**
     * The feed as the account reads it, with its own reactions: as in {@link #latest}, and what the account follows
     * stands above the rest of its day. {@code about} keeps the posts about one subject; it does not go with
     * {@code following}, which keeps the posts of followed pages and members.
     */
    @Transactional(readOnly = true)
    public PageSlice<FeedPost> timeline(boolean following, String kind, @Nullable String about, int page, int size) {
        var actor = CommunityActor.require();
        var filter = PageChecks.postKindFilter(kind);
        var subject = PageChecks.about(about);
        if (subject != null && following) {
            throw new ApiException(PlatformErrorCode.INVALID_QUERY_PARAMETER,
                    "Read the posts about a subject from every page, not only those followed.",
                    List.of(new ApiFieldError("about", "INVALID_VALUE", "Invalid value.")));
        }

        var paging = PageProfiles.paging(page, size);
        Page<CommunityPost> rows;
        if (subject != null) {
            rows = posts.about(subject.kind(), subject.id(), subjects.page(subject), filter, null, paging);
        } else if (following) {
            rows = posts.published(actor.key(), filter, paging);
        } else {
            rows = posts.feed(actor.key(), filter, officialSince(), paging);
        }
        return feedView(rows, actor);
    }

    private static Instant officialSince() {
        return Instant.now().minus(OFFICIAL_FIRST);
    }

    /** One published post with its page, if any; {@code personal} reads it as the account, with its reaction. */
    @Transactional(readOnly = true)
    public FeedPost one(UUID id, boolean personal) {
        var actor = personal ? CommunityActor.require() : null;
        var post = publishedPost(id);

        var items = feedView(new PageImpl<>(List.of(post)), actor).items();
        if (items.isEmpty()) {
            throw PageAccess.missing();
        }
        return items.get(0);
    }

    /**
     * Writes a post that speaks for the page; a member writes as themselves through {@link MemberPosts}.
     * {@code about} null keeps the subjects the post names.
     */
    public Post write(UUID pageId, UUID id, Long version, PostContent input, @Nullable List<String> about,
            boolean asPage, boolean publish) {
        var actor = CommunityActor.require();
        if (!asPage) {
            throw PageChecks.invalid("A post on a page speaks for the page; members post on their own.");
        }
        var content = PageChecks.post(input);
        var named = PageChecks.subjects(about);
        assets.acquire(content.imageUrls().toArray(String[]::new));
        access.lock(pageId);
        var profile = access.social(pageId);
        if (asPage) {
            access.require(pageId, actor, Role.OWNER, Role.EDITOR);
        }
        var row = id == null ? new CommunityPost() : posts.findById(id).orElseThrow(PageAccess::missing);
        if (id != null) {
            if (!pageId.equals(row.getPageId())) {
                throw PageAccess.missing();
            }
            if (!row.getAsPage() && !row.getActor().equals(actor.key())) {
                throw PageAccess.forbidden();
            }
            PageAccess.version(row.getVersion(), version);
            if (row.getAsPage() != asPage) {
                throw PageChecks.invalid("A post's author identity cannot change.");
            }
            if (row.getStatus() == PostStatus.HIDDEN) {
                throw PageChecks.invalid("A moderated post cannot be republished by its author.");
            }
        } else {
            row.setPageId(pageId);
            row.setActor(actor.key());
            row.setCreatedAt(Instant.now());
            row.setAsPage(asPage);
            row.setAuthorName(asPage ? profile.getPublishedContent().name() : actor.name());
        }
        boolean newlyPublished = publish && row.getStatus() != PostStatus.PUBLISHED;
        fill(row, content, publish);
        posts.saveAndFlush(row);
        name(row, named, PostSubject.Origin.AUTHOR);
        access.audit(pageId, actor, PageAuditAction.PAGE_POST_SAVED);
        if (newlyPublished && asPage) {
            notifications.followers(pageId, NotificationKind.PAGE_POST_PUBLISHED,
                    Map.of(NotificationKind.PAGE_NAME, profile.getPublishedContent().name()));
        }
        return view(row, actor);
    }

    /** Puts the checked content and the chosen state on a post; a draft is never pinned. */
    static void fill(CommunityPost row, PostContent content, boolean publish) {
        row.setKind(content.kind());
        row.setTitle(content.title());
        row.setBody(content.body());
        row.setVideoUrl(content.videoUrl());
        row.setImageUrls(content.imageUrls());
        row.setStatus(publish ? PostStatus.PUBLISHED : PostStatus.DRAFT);
        if (!publish) {
            row.setPinnedAt(null);
        }
        row.setUpdatedAt(Instant.now());
    }

    /** Makes {@code named} the post's subjects; null keeps them. */
    void name(CommunityPost row, @Nullable List<PostSubject> named, PostSubject.Origin origin) {
        if (named != null) {
            subjects.replace(row.getId(), named, origin);
        }
    }

    /** Any published page can be followed, a circuit's too, although a circuit refuses every other community action. */
    public void follow(UUID pageId, boolean following) {
        var actor = CommunityActor.require();
        access.lock(pageId);
        access.published(pageId);
        var previous = follows.findByPageIdAndActor(pageId, actor.key());
        if (following && previous.isEmpty()) {
            var row = new PageFollow();
            row.setActor(actor.key());
            row.setPageId(pageId);
            follows.save(row);
        } else if (!following) {
            previous.ifPresent(follows::delete);
        }
    }

    /** Pins a published page post; the page's previously pinned post loses its pin. */
    public Post pin(UUID pageId, UUID postId, boolean pinned) {
        var actor = CommunityActor.require();
        access.lock(pageId);
        if (!actor.editor()) {
            access.require(pageId, actor, Role.OWNER, Role.EDITOR);
        }
        var post = posts.findById(postId).orElseThrow(PageAccess::missing);
        if (!pageId.equals(post.getPageId())) {
            throw PageAccess.missing();
        }
        if (pinned && (!post.getAsPage() || post.getStatus() != PostStatus.PUBLISHED)) {
            throw PageChecks.invalid("Only published page posts can be pinned.");
        }

        if (pinned) {
            posts.findByPageIdAndPinnedAtIsNotNull(pageId).filter(other -> !other.getId().equals(postId))
                    .ifPresent(other -> {
                        other.setPinnedAt(null);
                        posts.saveAndFlush(other);
                    });
        }
        post.setPinnedAt(pinned ? Instant.now() : null);
        posts.saveAndFlush(post);
        access.audit(pageId, actor, pinned ? PageAuditAction.PAGE_POST_PINNED : PageAuditAction.PAGE_POST_UNPINNED);

        return view(post, actor);
    }

    /** Gives the reader's reaction to a published post, {@code LIKE} unless named, or takes it back. */
    public Liking like(UUID postId, boolean liked, @Nullable Reaction reaction) {
        var actor = CommunityActor.require();
        publishedPost(postId);

        if (liked) {
            likes.react(UUID.randomUUID(), postId, actor.key(), (reaction == null ? Reaction.LIKE : reaction).name());
        } else {
            likes.unlike(postId, actor.key());
        }

        return reactions(List.of(postId), actor).liking(postId);
    }

    public void report(UUID pageId, UUID postId, UUID commentId, String reason) {
        var actor = CommunityActor.require();
        PageChecks.text(reason, PageRules.MAX_NOTE, true);
        access.published(pageId);
        if (postId != null && !pageId.equals(publishedPost(postId).getPageId())) {
            throw PageAccess.missing();
        }
        if (commentId != null) {
            var comment = comments.findById(commentId).orElseThrow(PageAccess::missing);
            if (!comment.getPostId().equals(postId) || comment.getHidden()) {
                throw PageAccess.missing();
            }
        }
        var row = new CommunityReport();
        row.setPageId(pageId);
        row.setPostId(postId);
        row.setCommentId(commentId);
        row.setActor(actor.key());
        row.setReason(reason);
        row.setCreatedAt(Instant.now());
        reports.save(row);
    }

    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    @Transactional(readOnly = true)
    public PageSlice<Report> reports(int page, int size) {
        return PageSlice.from(reports.findByResolvedFalseOrderByCreatedAtAsc(PageProfiles.paging(page, size))
                .map(this::view));
    }

    private Report view(CommunityReport row) {
        var comment = row.getCommentId() == null ? null : comments.findById(row.getCommentId()).orElse(null);
        var post = comment != null || row.getPostId() == null ? null : posts.findById(row.getPostId()).orElse(null);
        var collection = row.getCollectionId() == null
                ? null
                : collections.findById(row.getCollectionId()).orElse(null);
        String author = comment != null ? comment.getAuthorName() : post != null ? post.getAuthorName() : null;
        String content = comment != null ? comment.getBody() : post != null ? post.getBody() : "";
        if (collection != null) {
            author = members.nameOf(collection.getActor());
            content = collection.words();
        }

        return new Report(row.getId(), row.getPageId(),
                row.getPageId() == null ? null : access.read(row.getPageId()).getContent().name(), row.getPostId(),
                row.getCommentId(), row.getCollectionId(), author, row.getReason(), content, row.getCreatedAt());
    }

    public void hide(UUID pageId, UUID postId, UUID commentId, boolean hidden) {
        var actor = CommunityActor.require();
        access.lock(pageId);
        moderate(pageId, actor);
        if (postId == null) {
            throw PageChecks.invalid("Choose a post.");
        }
        var post = posts.findById(postId).orElseThrow(PageAccess::missing);
        if (!pageId.equals(post.getPageId())) {
            throw PageAccess.missing();
        }
        if (commentId != null) {
            var comment = comments.findById(commentId).orElseThrow(PageAccess::missing);
            if (!comment.getPostId().equals(postId)) {
                throw PageAccess.missing();
            }
            comment.setHidden(hidden);
        } else {
            if (post.getStatus() == PostStatus.DRAFT) {
                throw PageChecks.invalid("Drafts cannot be published by moderation.");
            }
            post.setStatus(hidden ? PostStatus.HIDDEN : PostStatus.PUBLISHED);
            if (hidden) {
                post.setPinnedAt(null);
            }
        }
        access.audit(pageId, actor,
                hidden ? PageAuditAction.PAGE_CONTENT_HIDDEN : PageAuditAction.PAGE_CONTENT_RESTORED);
    }

    @PreAuthorize("hasAuthority('tournament:publish') and hasAuthority('tournament:read')")
    public void resolve(UUID id, String resolution, boolean hide) {
        PageChecks.text(resolution, PageRules.MAX_NOTE, true);
        var row = reports.findById(id).orElseThrow(PageAccess::missing);
        var pageId = row.getPageId();
        if (pageId != null) {
            access.lock(pageId);
        }

        if (hide && row.getPostId() != null) {
            if (pageId != null) {
                hide(pageId, row.getPostId(), row.getCommentId(), true);
            } else {
                hideMemberContent(row.getPostId(), row.getCommentId());
            }
        }
        if (hide && row.getCollectionId() != null) {
            collections.lock(row.getCollectionId()).orElseThrow(PageAccess::missing).hide();
        }
        row.setResolved(true);
        row.setResolution(resolution);
        if (pageId != null) {
            access.audit(pageId, CommunityActor.require(), PageAuditAction.PAGE_REPORT_RESOLVED);
        }
        notifications.send(row.getActor(), pageId, NotificationKind.REPORT_RESOLVED);
    }

    /** Hides a member's post, or a comment under it, after a report; such posts have no page moderators. */
    private void hideMemberContent(UUID postId, @Nullable UUID commentId) {
        var post = posts.findById(postId).orElseThrow(PageAccess::missing);
        if (post.getPageId() != null) {
            throw PageAccess.missing();
        }

        if (commentId != null) {
            var comment = comments.findById(commentId).orElseThrow(PageAccess::missing);
            if (!comment.getPostId().equals(postId)) {
                throw PageAccess.missing();
            }
            comment.setHidden(true);
        } else if (post.getStatus() == PostStatus.PUBLISHED) {
            post.setStatus(PostStatus.HIDDEN);
        }
    }

    private void moderate(UUID pageId, CommunityActor actor) {
        if (!actor.publisher()) {
            access.require(pageId, actor, Role.OWNER, Role.MODERATOR);
        }
    }

    /**
     * The posts of {@code ids} that {@code actor}, null for a guest, still sees, by their ids: the published ones and
     * their own drafts. Hidden ones and those of a withdrawn page are left out.
     */
    @Transactional(readOnly = true)
    public Map<UUID, FeedPost> shown(Collection<UUID> ids, @Nullable CommunityActor actor) {
        if (ids.isEmpty()) {
            return Map.of();
        }
        var rows = posts.findAllById(ids).stream().filter(row -> row.getStatus() == PostStatus.PUBLISHED
                || row.getStatus() == PostStatus.DRAFT && actor != null && actor.key().equals(row.getActor())).toList();
        return feedView(new PageImpl<>(rows), actor).items().stream()
                .collect(Collectors.toMap(item -> item.post().id(), Function.identity()));
    }

    CommunityPost publishedPost(UUID id) {
        var post = posts.findById(id).orElseThrow(PageAccess::missing);
        if (post.getPageId() != null) {
            access.social(post.getPageId());
        }
        if (post.getStatus() != PostStatus.PUBLISHED) {
            throw PageAccess.missing();
        }
        return post;
    }

    /**
     * Counts likes and visible comments for a whole page of posts in batch queries; {@code actor} is null for
     * anonymous readers.
     */
    Page<Post> views(Page<CommunityPost> rows, @Nullable CommunityActor actor) {
        var ids = rows.map(CommunityPost::getId).getContent();
        var commentCounts = new HashMap<UUID, Long>();
        var viewsOf = viewCounts.findAllById(ids).stream()
                .collect(Collectors.toMap(PostViewCount::getPostId, PostViewCount::getViews));
        var authors = members.authors(rows.getContent().stream().filter(row -> !row.getAsPage())
                .map(CommunityPost::getActor).collect(Collectors.toSet()));
        var tally = reactions(ids, actor);
        var named = subjects.keysOf(ids);
        if (!ids.isEmpty()) {
            comments.countByPosts(ids).forEach(count -> commentCounts.put(count.getPostId(), count.getComments()));
        }

        return rows.map(row -> postView(row, actor, tally, commentCounts.getOrDefault(row.getId(), 0L),
                row.getAsPage() ? null : authors.get(row.getActor()), named.getOrDefault(row.getId(), List.of()),
                viewsOf.getOrDefault(row.getId(), 0L)));
    }

    /**
     * Feed rows with their pages; a member's post has none. Rows whose page was withdrawn between the two reads are
     * dropped from the slice.
     */
    PageSlice<FeedPost> feedView(Page<CommunityPost> rows, @Nullable CommunityActor actor) {
        var cards = profiles.cards(rows.map(CommunityPost::getPageId).filter(Objects::nonNull).toSet());
        var items = views(rows, actor).getContent().stream()
                .filter(post -> post.pageId() == null || cards.containsKey(post.pageId()))
                .map(post -> new FeedPost(post, post.pageId() == null ? null : cards.get(post.pageId()))).toList();

        return new PageSlice<>(items, rows.getNumber(), rows.getSize(), rows.getTotalElements());
    }

    private CommunityMembers.@Nullable Author authorOf(CommunityPost row) {
        return row.getAsPage() ? null : members.author(row.getActor());
    }

    /** One post as its writer or reader sees it right after a change. */
    Post view(CommunityPost row, CommunityActor actor) {
        return postView(row, actor, reactions(List.of(row.getId()), actor), comments.countVisible(row.getId()),
                authorOf(row), subjects.keysOf(List.of(row.getId())).getOrDefault(row.getId(), List.of()),
                viewCounts.findById(row.getId()).map(PostViewCount::getViews).orElse(0L));
    }

    /** The reactions of the given posts; {@code actor} null reads no reader's own. */
    private ReactionTally reactions(List<UUID> ids, @Nullable CommunityActor actor) {
        if (ids.isEmpty()) {
            return ReactionTally.empty();
        }
        return ReactionTally.of(likes.countReactions(ids),
                actor == null ? List.of() : likes.reactionsOf(actor.key(), ids));
    }

    private Post postView(CommunityPost row, CommunityActor actor, ReactionTally tally, long commentCount,
            CommunityMembers.@Nullable Author author, List<String> about, long views) {
        var mine = tally.mineOf(row.getId());
        return new Post(row.getId(), row.getVersion(), row.getPageId(), row.getAuthorName(), row.getAsPage(),
                row.getBody(), row.getStatus().name(), row.getCreatedAt(),
                actor != null && actor.key().equals(row.getActor()), tally.total(row.getId()), mine != null,
                commentCount, row.getKind(), row.getTitle(), row.getVideoUrl(), List.copyOf(row.getImageUrls()),
                row.getPinnedAt() != null, author == null ? null : author.id(), mine, tally.countsOf(row.getId()),
                author == null ? null : author.region(), author == null ? null : author.profileKey(), about, views);
    }
}
