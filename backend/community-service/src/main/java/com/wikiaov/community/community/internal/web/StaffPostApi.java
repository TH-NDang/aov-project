package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.application.PageViews.FeedPost;
import com.wikiaov.community.community.internal.application.PageViews.PostCounts;
import com.wikiaov.community.platform.PageLimits;
import com.wikiaov.community.platform.PageSlice;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

@Tag(name = "staff-posts")
public interface StaffPostApi {

    /**
     * What a post is about, each written {@code kind:id}; an empty list clears it. {@code settled} false says that
     * staff have yet to decide, so a post with no subject waits for one.
     */
    record SubjectsWrite(
            List<String> subjects,
            @Nullable Boolean settled
    ) {
    }

    /** Hides the post, or puts it back on show. */
    record Visibility(
            boolean hidden
    ) {
    }

    @Operation(operationId = "staffPostApi_list", summary = "Go through the posts of pages and members", description = "Requires `tournament:read`. Newest first, never a draft. `state` is `ALL` (default: on show and hidden), `UNTAGGED` (on show, naming no subject and not settled by staff) or `HIDDEN`; `q` looks in titles, texts and writers' names. A post of a withdrawn page is left out.")
    PageSlice<FeedPost> list(String state, String q, @Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);

    @Operation(operationId = "staffPostApi_counts", summary = "Count the posts of each state", description = "Requires `tournament:read`. The same search as the list.")
    PostCounts counts(String q);

    @Operation(operationId = "staffPostApi_subjects", summary = "Set what a post is about", description = "Requires `tournament:read` and `tournament:write`. Replaces the post's subjects (ADR-058); a subject the writer chose and staff keep stays the writer's. The post's version does not change, so its writer can still save. A post left with no subject counts as settled and leaves `UNTAGGED`; send `settled` false to put it back there.")
    FeedPost subjects(UUID id, SubjectsWrite body);

    @Operation(operationId = "staffPostApi_visibility", summary = "Hide a post or put it back on show", description = "Requires `tournament:read` and `tournament:publish`. A draft is `PAGE_NOT_FOUND`.")
    FeedPost visibility(UUID id, Visibility body);
}
