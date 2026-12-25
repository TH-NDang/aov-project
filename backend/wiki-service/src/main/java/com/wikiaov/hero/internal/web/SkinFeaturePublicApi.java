package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;

@Tag(name = "hero")
public interface SkinFeaturePublicApi {
    @Operation(operationId = "skinFeaturePublicApi_read", summary = "List the lines of a hero's skin panels", description = "Each skin of the hero recorded in a market, as {skinKey, lines: [{kind, text, translatedFrom}], almostNone}, lines in the game's order. kind is the glyph in front of the line and is left out for a heading (ADR-064). An empty list says the game shows no panel for the skin; a skin not recorded yet has no entry. almostNone says the skin has almost no effects, so a page shows that above the lines. translatedFrom gives the game's words of a line the Wiki translated itself, so a page says it may be wrong.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    SkinFeatureView.Public read(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(description = "Market code, default VN.") String region,
            @Parameter(hidden = true) HttpServletRequest request);
}
