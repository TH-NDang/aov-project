package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.application.PageViews.FollowState;
import com.wikiaov.community.community.internal.application.PageViews.FollowedEntity;
import com.wikiaov.community.platform.PageLimits;
import com.wikiaov.community.platform.PageSlice;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.UUID;

@Tag(name = "follows")
public interface FollowApi {

    /** Follows the target, or stops following it. */
    record FollowTarget(
            boolean following
    ) {
    }

    @Operation(operationId = "followApi_state", summary = "How many accounts follow a competition, team, player, person or hero", description = "Public. `kind` is `competitions`, `teams`, `players`, `people` or `heroes`; the id is the competition, the team or player of the registry, the person's page, or the hero of the Wiki. `following` is null. A target that is not on show answers `PAGE_NOT_FOUND`.")
    FollowState state(String kind, UUID id);

    @Operation(operationId = "followApi_myState", summary = "Whether the reader follows a competition, team, player, person or hero", description = "As the public answer, with `following` for the reader.")
    FollowState myState(String kind, UUID id);

    @Operation(operationId = "followApi_follow", summary = "Follow a competition, team, player, person or hero, or stop", description = "Repeats change nothing. A follow of a team, player or person becomes a follow of the page standing for it once that page is published.")
    FollowState follow(String kind, UUID id, FollowTarget body);

    @Operation(operationId = "followApi_mine", summary = "What the reader follows without a page", description = "The latest first, each with its kind, name and picture; one no longer on show has no name. Pages the reader follows are listed by `GET /me/follows`.")
    PageSlice<FollowedEntity> mine(@Min(0) int page, @Min(1) @Max(PageLimits.MAX_SIZE) int size);
}
