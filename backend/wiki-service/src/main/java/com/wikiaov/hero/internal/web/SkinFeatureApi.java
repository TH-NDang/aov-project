package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureCommands.ImportFeaturesCommand;
import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureCommands.SaveFeaturesCommand;
import com.wikiaov.hero.internal.skinfeature.application.SkinFeatureView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.parameters.RequestBody;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "hero admin")
public interface SkinFeatureApi {
    @Operation(operationId = "skinFeatureApi_read", summary = "Read the lines of a hero's skin panels", description = "Each skin of the hero recorded in a market: the lines in the game's order, each with its glyph kind (none for a heading), with the version to send back (ADR-064). An empty list says the game shows no panel for the skin; a skin not recorded yet has no entry. almostNone marks a skin the Wiki says has almost no effects, above its lines. translatedFrom gives the game's words of a line the Wiki translated itself. Requires catalog:read. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    SkinFeatureView.Admin read(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(description = "Market code, default VN.") String region,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "skinFeatureApi_save", summary = "Save the lines of a skin's panel", description = "Replaces every line of the skin in the market at once, without a draft. A correction sends the version it read; a first list sends none. 0-16 lines of 1-200 characters; an empty list records that the game shows no panel for the skin. almostNone makes the Wiki say above the lines that the skin has almost no effects; without it the recorded mark stays. translatedFrom keeps the game's words of a line the Wiki translated itself; a line without it is in the game's own words. Requires hero:write. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    SkinFeatureView.Item save(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(description = "Skin key.") String skinKey,
            @Parameter(description = "Market code, default VN.") String region,
            @RequestBody(description = "The lines in the game's order and the version read.", required = true) @Valid SaveFeaturesCommand body,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "skinFeatureApi_remove", summary = "Remove the lines of a skin's panel", description = "For lines recorded on the wrong skin; the skin is then not recorded again. Requires hero:write. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "204", description = "Successful operation.")
    })
    void remove(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(description = "Skin key.") String skinKey,
            @Parameter(description = "Market code, default VN.") String region,
            @Parameter(description = "Version the client last read.") long expectedVersion,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "skinFeatureApi_import", summary = "Import the lines of many skin panels", description = "Records the lines of up to 500 skins of one market at once. A skin already recorded is rewritten only with replace; one that already says the same is counted as unchanged. A skin without lines is recorded as having no panel in the game. almostNone marks a skin as having almost no effects; without it the recorded mark stays. translatedFrom keeps the game's words of a line the Wiki translated itself. Requires hero:write. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    SkinFeatureView.ImportResult importFeatures(@Parameter(description = "Market code, default VN.") String region,
            @RequestBody(description = "Whether to rewrite recorded lists, and the skins with their lines.", required = true) @Valid ImportFeaturesCommand body,
            @Parameter(hidden = true) HttpServletRequest request);
}
