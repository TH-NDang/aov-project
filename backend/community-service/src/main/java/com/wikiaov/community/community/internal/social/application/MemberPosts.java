package com.wikiaov.community.community.internal.social.application;

import com.wikiaov.community.community.internal.application.PageChecks;
import com.wikiaov.community.community.internal.application.PageViews.FeedPost;
import com.wikiaov.community.community.internal.application.PageViews.Post;
import com.wikiaov.community.community.internal.domain.PageRules;
import com.wikiaov.community.community.internal.domain.PostContent;
import com.wikiaov.community.community.internal.domain.PostStatus;
import com.wikiaov.community.community.internal.domain.PostSubject;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.social.persistence.CommunityCommentRepository;
import com.wikiaov.community.community.internal.social.persistence.CommunityPost;
import com.wikiaov.community.community.internal.social.persistence.CommunityPostRepository;
import com.wikiaov.community.community.internal.social.persistence.CommunityReport;
import com.wikiaov.community.community.internal.social.persistence.CommunityReportRepository;
import com.wikiaov.community.platform.CommunityActor;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.tournament.CompetitionAssets;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Posts a member writes as themselves (spec 04, member posts): they belong to no page, show on the member's page and
 * in the shared feed, and only their writer edits them. Reports on them go to the administrators' queue.
 */
@Service
@Transactional
public class MemberPosts {
    private final CommunityPostRepository posts;
    private final CommunityCommentRepository comments;
    private final CommunityReportRepository reports;
    private final CommunityMembers members;
    private final PageCommunity social;
    private final CompetitionAssets assets;

    public MemberPosts(CommunityPostRepository posts, CommunityCommentRepository comments,
            CommunityReportRepository reports, CommunityMembers members, PageCommunity social,
            CompetitionAssets assets) {
        this.posts = posts;
        this.comments = comments;
        this.reports = reports;
        this.members = members;
        this.social = social;
        this.assets = assets;
    }

    /**
     * Writes a new post of the reader's own ({@code id} null) or changes one they wrote; {@code about} null keeps the
     * subjects it names.
     */
    public Post write(@Nullable UUID id, @Nullable Long version, PostContent input, @Nullable List<String> about,
            boolean publish) {
        var actor = CommunityActor.require();
        var content = PageChecks.post(input);
        var named = PageChecks.subjects(about);
        assets.acquire(content.imageUrls().toArray(String[]::new));

        var row = id == null ? new CommunityPost() : posts.findById(id).orElseThrow(PageAccess::missing);
        if (id != null) {
            if (row.getPageId() != null || !row.getActor().equals(actor.key())) {
                throw PageAccess.forbidden();
            }
            PageAccess.version(row.getVersion(), version);
            if (row.getStatus() == PostStatus.HIDDEN) {
                throw PageChecks.invalid("A moderated post cannot be republished by its author.");
            }
        } else {
            row.setActor(actor.key());
            row.setCreatedAt(Instant.now());
            row.setAsPage(false);
            row.setAuthorName(actor.name());
        }

        PageCommunity.fill(row, content, publish);
        posts.saveAndFlush(row);
        social.name(row, named, PostSubject.Origin.AUTHOR);
        members.enlist(actor);

        return social.view(row, actor);
    }

    /**
     * A member's posts, newest first, each without a page. {@code personal} reads them as the account, with its
     * likes; the member reading their own page also sees their drafts.
     */
    @Transactional(readOnly = true)
    public PageSlice<FeedPost> list(UUID memberId, int page, int size, boolean personal) {
        var actor = personal ? CommunityActor.require() : null;
        var member = members.shown(memberId);

        var paging = PageProfiles.paging(page, size);
        var rows = actor != null && actor.key().equals(member.getActor())
                ? posts.ownPosts(member.getActor(), paging)
                : posts.writtenBy(member.getActor(), paging);
        return social.feedView(rows, actor);
    }

    /**
     * The published posts a member reacted to, the latest reaction first; {@code personal} reads them as the account,
     * with its own reactions.
     */
    @Transactional(readOnly = true)
    public PageSlice<FeedPost> reacted(UUID memberId, int page, int size, boolean personal) {
        var actor = personal ? CommunityActor.require() : null;
        var member = members.shown(memberId);

        return social.feedView(posts.reactedBy(member.getActor(), PageProfiles.paging(page, size)), actor);
    }

    /** Reports a member's published post, or a visible comment under it, to the administrators. */
    public void report(UUID postId, @Nullable UUID commentId, String reason) {
        var actor = CommunityActor.require();
        PageChecks.text(reason, PageRules.MAX_NOTE, true);

        var post = posts.findById(postId).orElseThrow(PageAccess::missing);
        if (post.getPageId() != null || post.getStatus() != PostStatus.PUBLISHED) {
            throw PageAccess.missing();
        }
        if (commentId != null) {
            var comment = comments.findById(commentId).orElseThrow(PageAccess::missing);
            if (!comment.getPostId().equals(postId) || comment.getHidden()) {
                throw PageAccess.missing();
            }
        }

        var row = new CommunityReport();
        row.setPostId(postId);
        row.setCommentId(commentId);
        row.setActor(actor.key());
        row.setReason(reason);
        row.setCreatedAt(Instant.now());
        reports.save(row);
    }
}
