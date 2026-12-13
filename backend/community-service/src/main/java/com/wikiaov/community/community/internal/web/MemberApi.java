package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.application.PageViews.FeedPost;
import com.wikiaov.community.community.internal.application.PageViews.Following;
import com.wikiaov.community.community.internal.application.PageViews.MemberCard;
import com.wikiaov.community.community.internal.application.PageViews.MemberComment;
import com.wikiaov.community.community.internal.application.PageViews.MemberSettings;
import com.wikiaov.community.community.internal.application.PageViews.Post;
import com.wikiaov.community.community.internal.application.PageViews.Profile;
import com.wikiaov.community.community.internal.application.PageViews.PublicMember;
import com.wikiaov.community.platform.PageLimits;
import com.wikiaov.community.platform.PageSlice;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Tag(name = "members")
public interface MemberApi {

    /** Whether the reader's own member page is hidden, and the region it shows (null for none). */
    record MemberChange(
            boolean hidden,
            @Nullable String region
    ) {
    }

    /** A post of the reader's own; {@code version} is needed when changing one. */
    record OwnPost(
            @Nullable Long version,
            @Nullable String kind,
            @Nullable String title,
            @Nullable String body,
            @Nullable String videoUrl,
            @Nullable List<String> imageUrls,
            boolean publish,
            @Nullable List<String> subjects
    ) {
    }

    /** Follows a member, or stops following them. */
    record FollowMember(
            boolean following
    ) {
    }

    /** A report on a member's post, or on a comment under it. */
    record OwnPostReport(
            @Nullable UUID commentId,
            String reason
    ) {
    }

    @Operation(operationId = "memberApi_writePost", summary = "Write a post of one's own", description = "The post belongs to no page: it shows on the writer's member page and in the shared feed. `publish` false keeps it a draft only the writer sees. `subjects` name what it is about, as on a page's post (ADR-057).")
    Post writePost(OwnPost body);

    @Operation(operationId = "memberApi_updatePost", summary = "Change a post of one's own", description = "Only its writer changes it; a post hidden after a report cannot be published again. `subjects` null keeps what the post names.")
    Post updatePost(UUID id, OwnPost body);

    @Operation(operationId = "memberApi_reportPost", summary = "Report a member's post or a comment under it", description = "Goes to the administrators' review queue, since a member's post has no page moderators.")
    void reportPost(UUID id, OwnPostReport body);

    @Operation(operationId = "memberApi_member", summary = "A member page", description = "Public. The name the account wrote under last, when it first wrote as itself, and how many of its posts and comments are on show. A hidden page answers `PAGE_NOT_FOUND`.")
    PublicMember member(UUID id);

    @Operation(operationId = "memberApi_posts", summary = "The posts of a member", description = "Public. The member's own posts, newest first, each without a page; posts written for a page are left out. `liked` is always false.")
    PageSlice<FeedPost> posts(UUID id, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "memberApi_myPosts", summary = "The posts of a member with the account's likes", description = "The member reading their own page also sees their drafts.")
    PageSlice<FeedPost> myPosts(UUID id, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "memberApi_myMember", summary = "A member page with whether the reader follows the member")
    PublicMember myMember(UUID id);

    @Operation(operationId = "memberApi_follow", summary = "Follow or stop following a member", description = "Repeats change nothing. Following oneself answers `PAGE_INVALID_CONTENT`. The reader gets a member page of their own, so the member's followers list can name them.")
    Following follow(UUID id, FollowMember body);

    @Operation(operationId = "memberApi_followers", summary = "Who follows a member", description = "Public. The latest first; members who hide their page are left out.")
    PageSlice<MemberCard> followers(UUID id, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "memberApi_myFollowers", summary = "Who follows a member, with whether the reader follows each")
    PageSlice<MemberCard> myFollowers(UUID id, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "memberApi_followingMembers", summary = "The members a member follows", description = "Public. The latest first; members who hide their page are left out.")
    PageSlice<MemberCard> followingMembers(UUID id, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "memberApi_myFollowingMembers", summary = "The members a member follows, with whether the reader follows each")
    PageSlice<MemberCard> myFollowingMembers(UUID id, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "memberApi_followingPages", summary = "The pages a member follows", description = "Public. Published pages by name.")
    PageSlice<Profile> followingPages(UUID id, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "memberApi_comments", summary = "The comments of a member", description = "Public. Comments the member wrote as themselves under published posts, newest first, each with a line about its post. `liked` is always false.")
    PageSlice<MemberComment> comments(UUID id, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "memberApi_reacted", summary = "The posts a member reacted to", description = "Public. Published posts the member gave a reaction to, the latest first, each with its page if any. `liked` is always false.")
    PageSlice<FeedPost> reacted(UUID id, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "memberApi_myReacted", summary = "The posts a member reacted to, with the account's reactions")
    PageSlice<FeedPost> myReacted(UUID id, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "memberApi_own", summary = "The reader's own member page", description = "`id` is null until the account writes as itself or hides its page.")
    MemberSettings own();

    @Operation(operationId = "memberApi_change", summary = "Hide or show the reader's member page and choose its region", description = "While hidden, the page answers `PAGE_NOT_FOUND` and the account's posts and comments carry no `authorId` or `authorRegion`. `region` is an ISO 3166 country code, or null for none; another value answers `PAGE_INVALID_CONTENT`. Gives the account a member page first when it has none.")
    MemberSettings change(MemberChange body);
}
