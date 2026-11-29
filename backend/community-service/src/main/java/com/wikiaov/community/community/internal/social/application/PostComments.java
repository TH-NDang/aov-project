package com.wikiaov.community.community.internal.social.application;

import com.wikiaov.community.community.internal.application.PageChecks;
import com.wikiaov.community.community.internal.application.PageViews.Comment;
import com.wikiaov.community.community.internal.application.PageViews.Liking;
import com.wikiaov.community.community.internal.application.PageViews.MemberComment;
import com.wikiaov.community.community.internal.application.PageViews.PageCard;
import com.wikiaov.community.community.internal.application.PageViews.PostBrief;
import com.wikiaov.community.community.internal.domain.NotificationKind;
import com.wikiaov.community.community.internal.domain.PageAuditAction;
import com.wikiaov.community.community.internal.domain.PageContent.Role;
import com.wikiaov.community.community.internal.domain.PageRules;
import com.wikiaov.community.community.internal.domain.PostStatus;
import com.wikiaov.community.community.internal.domain.Reaction;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.social.persistence.CommentLikeRepository;
import com.wikiaov.community.community.internal.social.persistence.CommunityComment;
import com.wikiaov.community.community.internal.social.persistence.CommunityCommentRepository;
import com.wikiaov.community.community.internal.social.persistence.CommunityPost;
import com.wikiaov.community.community.internal.social.persistence.CommunityPostRepository;
import com.wikiaov.community.platform.CommunityActor;
import com.wikiaov.community.platform.PageSlice;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The comments of published posts (spec 04): read in the order they were written, with their likes, written as an
 * account or as the page, answered one level deep, and liked once per account. A comment whose comment is hidden is
 * not shown, and cannot be answered or liked.
 */
@Service
@Transactional
public class PostComments {
    private final PageAccess access;
    private final CommunityPostRepository posts;
    private final CommunityCommentRepository comments;
    private final CommentLikeRepository likes;
    private final PageNotifications notifications;
    private final CommunityMembers members;
    private final PageProfiles profiles;

    public PostComments(PageAccess access, CommunityPostRepository posts, CommunityCommentRepository comments,
            CommentLikeRepository likes, PageNotifications notifications, CommunityMembers members,
            PageProfiles profiles) {
        this.profiles = profiles;
        this.access = access;
        this.posts = posts;
        this.comments = comments;
        this.likes = likes;
        this.notifications = notifications;
        this.members = members;
    }

    /** The visible comments of a post, oldest first; {@code personal} reads them as the account, with its likes. */
    @Transactional(readOnly = true)
    public PageSlice<Comment> list(UUID postId, int page, int size, boolean personal) {
        var actor = personal ? CommunityActor.require() : null;
        publishedPost(postId);

        var rows = comments.findVisible(postId, PageProfiles.paging(page, size));
        var ids = rows.map(CommunityComment::getId).toList();
        var authors = members.authors(rows.getContent().stream().filter(row -> !row.getAsPage())
                .map(CommunityComment::getActor).collect(Collectors.toSet()));
        var tally = reactions(ids, actor);

        return PageSlice
                .from(rows.map(row -> view(row, actor, tally, row.getAsPage() ? null : authors.get(row.getActor()))));
    }

    /** The comments a member wrote as themselves under published posts, newest first, each with its post. */
    @Transactional(readOnly = true)
    public PageSlice<MemberComment> writtenBy(UUID memberId, int page, int size) {
        var member = members.shown(memberId);

        var rows = comments.writtenBy(member.getActor(), PageProfiles.paging(page, size));
        var tally = reactions(rows.map(CommunityComment::getId).toList(), null);
        var author = CommunityMembers.Author.of(member);
        var parents = new HashMap<UUID, CommunityPost>();
        posts.findAllById(rows.map(CommunityComment::getPostId).toSet()).forEach(row -> parents.put(row.getId(), row));
        var cards = profiles.cards(parents.values().stream().map(CommunityPost::getPageId).filter(Objects::nonNull)
                .collect(Collectors.toSet()));

        return PageSlice.from(rows.map(row -> new MemberComment(view(row, null, tally, author),
                brief(parents.get(row.getPostId()), cards))));
    }

    private static PostBrief brief(CommunityPost post, Map<UUID, PageCard> cards) {
        var card = post.getPageId() == null ? null : cards.get(post.getPageId());
        return new PostBrief(post.getId(), post.getTitle(), post.getBody() == null ? "" : post.getBody(),
                post.getAuthorName(), post.getPageId(), card == null ? null : card.name());
    }

    /**
     * Adds a comment to a published post, or a reply when {@code parentId} names a visible comment of the same post
     * that answers none. Writing as the page needs a role on it.
     */
    public Comment write(UUID postId, String body, boolean asPage, @Nullable UUID parentId) {
        var actor = CommunityActor.require();
        PageChecks.text(body, PageRules.MAX_MESSAGE, true);

        var post = publishedPost(postId);
        var pageId = post.getPageId();
        if (asPage && pageId == null) {
            throw PageChecks.invalid("Only a page's own post can be answered as the page.");
        }
        if (pageId != null) {
            access.lock(pageId);
        }
        if (asPage) {
            access.require(pageId, actor, Role.OWNER, Role.EDITOR, Role.MODERATOR);
        }
        if (parentId != null) {
            var parent = visible(parentId);
            if (!parent.getPostId().equals(postId)) {
                throw PageAccess.missing();
            }
            if (parent.getParentId() != null) {
                throw PageChecks.invalid("A reply answers a comment on the post itself.");
            }
        }

        var row = new CommunityComment();
        row.setPostId(postId);
        row.setParentId(parentId);
        row.setActor(actor.key());
        row.setBody(body.strip());
        row.setAsPage(asPage);
        row.setCreatedAt(Instant.now());
        row.setAuthorName(asPage ? access.social(pageId).getPublishedContent().name() : actor.name());
        comments.saveAndFlush(row);
        if (!asPage) {
            members.enlist(actor);
        }
        if (!post.getActor().equals(actor.key())) {
            notifications.send(post.getActor(), pageId, NotificationKind.POST_COMMENTED);
        }
        if (pageId != null) {
            access.audit(pageId, actor, PageAuditAction.PAGE_COMMENT_ADDED);
        }

        return view(row, actor, ReactionTally.empty(), asPage ? null : members.author(actor.key()));
    }

    /**
     * Gives the reader's reaction to a visible comment of a published post, {@code LIKE} unless named, or takes it
     * back; giving another kind replaces the first.
     */
    public Liking like(UUID commentId, boolean liked, @Nullable Reaction reaction) {
        var actor = CommunityActor.require();
        var comment = visible(commentId);
        publishedPost(comment.getPostId());

        if (liked) {
            likes.react(UUID.randomUUID(), commentId, actor.key(),
                    (reaction == null ? Reaction.LIKE : reaction).name());
        } else {
            likes.unlike(commentId, actor.key());
        }

        return reactions(List.of(commentId), actor).liking(commentId);
    }

    private CommunityComment visible(UUID commentId) {
        var comment = comments.findById(commentId).orElseThrow(PageAccess::missing);
        var parentHidden = comment.getParentId() != null
                && comments.findById(comment.getParentId()).map(CommunityComment::getHidden).orElse(true);
        if (comment.getHidden() || parentHidden) {
            throw PageAccess.missing();
        }
        return comment;
    }

    private CommunityPost publishedPost(UUID id) {
        var post = posts.findById(id).orElseThrow(PageAccess::missing);
        if (post.getPageId() != null) {
            access.social(post.getPageId());
        }
        if (post.getStatus() != PostStatus.PUBLISHED) {
            throw PageAccess.missing();
        }
        return post;
    }

    private ReactionTally reactions(List<UUID> ids, @Nullable CommunityActor actor) {
        if (ids.isEmpty()) {
            return ReactionTally.empty();
        }
        return ReactionTally.of(likes.countReactions(ids),
                actor == null ? List.of() : likes.reactionsOf(actor.key(), ids));
    }

    private static Comment view(CommunityComment row, @Nullable CommunityActor actor, ReactionTally tally,
            CommunityMembers.@Nullable Author author) {
        var mine = tally.mineOf(row.getId());
        return new Comment(row.getId(), row.getPostId(), row.getAuthorName(), row.getAsPage(), row.getBody(),
                row.getCreatedAt(), actor != null && actor.key().equals(row.getActor()), row.getParentId(),
                tally.total(row.getId()), mine != null, author == null ? null : author.id(), mine,
                tally.countsOf(row.getId()), author == null ? null : author.region(),
                author == null ? null : author.profileKey());
    }
}
