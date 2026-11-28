package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.domain.HeroContent.TraitCode;
import com.wikiaov.hero.internal.traits.application.HeroTraitTiers.Board;
import com.wikiaov.hero.internal.traits.application.HeroTraitTiers.SetTiers;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;

@Tag(name = "hero trait tiers")
public interface HeroTraitTiersApi {
    @Operation(operationId = "heroTraitTiers_board", summary = "Read the trait tiers of every hero", description = "Lists, for each trait, the heroes readers see with it in a market, with the tier an editor gave, the tier the kit suggests, the rank readers see and what the kit says.", security = @SecurityRequirement(name = "bearerAuth"), responses = @ApiResponse(responseCode = "200", description = "Trait tiers", useReturnTypeSchema = true))
    Board board(String region, @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroTraitTiers_set", summary = "Set the tiers of a trait", description = "Gives, changes or clears the tier of heroes for one trait. Each change names the tier the editor read; a tier changed meanwhile is refused. Requires hero:write.", security = @SecurityRequirement(name = "bearerAuth"), responses = @ApiResponse(responseCode = "204", description = "Tiers saved"))
    void set(TraitCode code, SetTiers input);
}
