package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.application.PageViews.FeedPost;
import com.wikiaov.community.community.internal.application.PageViews.MemberSettings;
import com.wikiaov.community.community.internal.application.PageViews.PublicMember;
import com.wikiaov.community.platform.PageLimits;
import com.wikiaov.community.platform.PageSlice;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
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

    @Operation(operationId = "memberApi_member", summary = "A member page", description = "Public. The name the account wrote under last, when it first wrote as itself, and how many of its posts and comments are on show. A hidden page answers `PAGE_NOT_FOUND`.")
    PublicMember member(UUID id);

    @Operation(operationId = "memberApi_posts", summary = "The posts of a member", description = "Public. Posts the member published as themselves on published pages, newest first, each with its page; posts written for a page are left out. `liked` is always false.")
    PageSlice<FeedPost> posts(UUID id, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "memberApi_myPosts", summary = "The posts of a member with the account's likes")
    PageSlice<FeedPost> myPosts(UUID id, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "memberApi_own", summary = "The reader's own member page", description = "`id` is null until the account writes as itself or hides its page.")
    MemberSettings own();

    @Operation(operationId = "memberApi_change", summary = "Hide or show the reader's member page and choose its region", description = "While hidden, the page answers `PAGE_NOT_FOUND` and the account's posts and comments carry no `authorId` or `authorRegion`. `region` is an ISO 3166 country code, or null for none; another value answers `PAGE_INVALID_CONTENT`. Gives the account a member page first when it has none.")
    MemberSettings change(MemberChange body);
}
