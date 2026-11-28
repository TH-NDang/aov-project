package com.wikiaov.community.community.internal.social.application;

import com.wikiaov.community.community.internal.application.PageChecks;
import com.wikiaov.community.community.internal.application.PageViews.Comment;
import com.wikiaov.community.community.internal.application.PageViews.Liking;
import com.wikiaov.community.community.internal.domain.NotificationKind;
import com.wikiaov.community.community.internal.domain.PageAuditAction;
import com.wikiaov.community.community.internal.domain.PageContent.Role;
import com.wikiaov.community.community.internal.domain.PageRules;
import com.wikiaov.community.community.internal.domain.PostStatus;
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
import java.util.HashSet;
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

    public PostComments(PageAccess access, CommunityPostRepository posts, CommunityCommentRepository comments,
            CommentLikeRepository likes, PageNotifications notifications, CommunityMembers members) {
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
        var likeCounts = new HashMap<UUID, Long>();
        var liked = new HashSet<UUID>();
        if (!ids.isEmpty()) {
            likes.countByComments(ids).forEach(count -> likeCounts.put(count.getCommentId(), count.getLikes()));
            if (actor != null) {
                liked.addAll(likes.likedBy(actor.key(), ids));
            }
        }

        return PageSlice.from(rows.map(row -> view(row, actor, likeCounts.getOrDefault(row.getId(), 0L),
                liked.contains(row.getId()), row.getAsPage() ? null : authors.get(row.getActor()))));
    }

    /**
     * Adds a comment to a published post, or a reply when {@code parentId} names a visible comment of the same post
     * that answers none. Writing as the page needs a role on it.
     */
    public Comment write(UUID postId, String body, boolean asPage, @Nullable UUID parentId) {
        var actor = CommunityActor.require();
        PageChecks.text(body, PageRules.MAX_MESSAGE, true);

        var post = publishedPost(postId);
        access.lock(post.getPageId());
        if (asPage) {
            access.require(post.getPageId(), actor, Role.OWNER, Role.EDITOR, Role.MODERATOR);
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
        row.setAuthorName(asPage ? access.social(post.getPageId()).getPublishedContent().name() : actor.name());
        comments.saveAndFlush(row);
        if (!asPage) {
            members.enlist(actor);
        }
        if (!post.getActor().equals(actor.key())) {
            notifications.send(post.getActor(), post.getPageId(), NotificationKind.POST_COMMENTED);
        }
        access.audit(post.getPageId(), actor, PageAuditAction.PAGE_COMMENT_ADDED);

        return view(row, actor, 0, false, asPage ? null : members.author(actor.key()));
    }

    /** Likes or unlikes a visible comment of a published post; repeats change nothing. */
    public Liking like(UUID commentId, boolean liked) {
        var actor = CommunityActor.require();
        var comment = visible(commentId);
        publishedPost(comment.getPostId());

        if (liked) {
            likes.like(UUID.randomUUID(), commentId, actor.key());
        } else {
            likes.unlike(commentId, actor.key());
        }
        return new Liking(liked, likes.countByCommentId(commentId));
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
        access.social(post.getPageId());
        if (post.getStatus() != PostStatus.PUBLISHED) {
            throw PageAccess.missing();
        }
        return post;
    }

    private static Comment view(CommunityComment row, @Nullable CommunityActor actor, long likeCount, boolean liked,
            @Nullable UUID authorId) {
        return new Comment(row.getId(), row.getPostId(), row.getAuthorName(), row.getAsPage(), row.getBody(),
                row.getCreatedAt(), actor != null && actor.key().equals(row.getActor()), row.getParentId(), likeCount,
                liked, authorId);
    }
}
