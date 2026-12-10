package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.ImportReleasesCommand;
import com.wikiaov.hero.internal.release.application.HeroReleaseCommands.SaveReleaseCommand;
import com.wikiaov.hero.internal.release.application.HeroReleaseView;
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
public interface HeroReleaseApi {
    @Operation(operationId = "heroReleaseApi_read", summary = "Read a hero's release dates", description = "When the hero and each of its skins came out in a market, with how much of each date is known and where it was read (ADR-053). Requires catalog:read. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroReleaseView.Admin read(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(description = "Market code, default VN.") String region,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroReleaseApi_saveHero", summary = "Save when a hero came out", description = "Applies at once without a draft. A correction sends the version it read; a first release sends none. A month or year precision stores the first day of it. Requires hero:write. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroReleaseView.Item saveHero(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(description = "Market code, default VN.") String region,
            @RequestBody(description = "The date, its precision, an optional http(s) source and an internal note.", required = true) @Valid SaveReleaseCommand body,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroReleaseApi_saveSkin", summary = "Save when a skin came out", description = "Applies at once without a draft, as for the hero. Requires hero:write. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroReleaseView.Item saveSkin(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(description = "Skin key.") String skinKey,
            @Parameter(description = "Market code, default VN.") String region,
            @RequestBody(description = "The date, its precision, an optional http(s) source and an internal note.", required = true) @Valid SaveReleaseCommand body,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroReleaseApi_removeHero", summary = "Remove a hero's release date", description = "For a date recorded by mistake. Requires hero:write. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "204", description = "Successful operation.")
    })
    void removeHero(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(description = "Market code, default VN.") String region,
            @Parameter(description = "Version the client last read.") long expectedVersion,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroReleaseApi_removeSkin", summary = "Remove a skin's release date", description = "For a date recorded by mistake. Requires hero:write. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "204", description = "Successful operation.")
    })
    void removeSkin(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(description = "Skin key.") String skinKey,
            @Parameter(description = "Market code, default VN.") String region,
            @Parameter(description = "Version the client last read.") long expectedVersion,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroReleaseApi_import", summary = "Import release dates", description = "Records up to 500 releases of heroes and skins of one market in one transaction. A release already recorded is corrected only when replace is true; one that already says the same counts as unchanged. Requires hero:write. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroReleaseView.ImportResult importReleases(@Parameter(description = "Market code, default VN.") String region,
            @RequestBody(description = "The releases and whether recorded ones are replaced.", required = true) @Valid ImportReleasesCommand body,
            @Parameter(hidden = true) HttpServletRequest request);
}
