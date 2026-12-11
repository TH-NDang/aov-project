package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.release.application.HeroReleaseView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;

@Tag(name = "hero")
public interface HeroReleasePublicApi {
    @Operation(operationId = "heroReleasePublicApi_heroes", summary = "List every hero's release date", description = "When each hero came out in a market, as {heroId, releasedOn, datePrecision, sourceUrl}. A hero with forms has one entry per form, keyed by the form's id; a hero with no recorded date has no entry. sourceUrl is the first source the date rests on, never a cross-check. Not paged: one entry per hero of the game at most.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroReleaseView.Heroes heroes(@Parameter(description = "Market code, default VN.") String region,
            @Parameter(hidden = true) HttpServletRequest request);
}
