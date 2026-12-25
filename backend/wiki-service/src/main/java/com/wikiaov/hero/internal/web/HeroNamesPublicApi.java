package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.application.response.HeroNamesView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;

@Tag(name = "hero")
public interface HeroNamesPublicApi {
    @Operation(operationId = "heroNamesPublicApi_names", summary = "List every hero's names", description = "What each published hero of a market is called in every language: {heroId, names: [{locale, name, aliases}]}. The Vietnamese and English names are those of the hero's profile; the names of other markets, and the former and short names in aliases, come from the reference settings. A language without a name of its own has no entry. Not paged: one entry per hero of the game at most.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroNamesView names(@Parameter(description = "Market code, default VN.") String region,
            @Parameter(hidden = true) HttpServletRequest request);
}
