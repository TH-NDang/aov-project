package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.domain.HeroContent.TraitCode;
import com.wikiaov.hero.internal.traits.application.HeroTraitOrders.Board;
import com.wikiaov.hero.internal.traits.application.HeroTraitOrders.SetOrder;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;

@Tag(name = "hero trait orders")
public interface HeroTraitOrdersApi {
    @Operation(operationId = "heroTraitOrders_board", summary = "Read the hero order of every trait", description = "Lists, for each trait, the heroes readers see with it in a market: the placed heroes in the editor's order with their rank, then the others as their kits suggest, with what each kit says and the revision of the saved order.", security = @SecurityRequirement(name = "bearerAuth"), responses = @ApiResponse(responseCode = "200", description = "Trait orders", useReturnTypeSchema = true))
    Board board(String region, @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroTraitOrders_set", summary = "Set the hero order of a trait", description = "Replaces the order of one trait with the heroes sent, strongest first; heroes left out have no place. The revision the editor read must still be the saved one. Requires hero:write.", security = @SecurityRequirement(name = "bearerAuth"), responses = @ApiResponse(responseCode = "204", description = "Order saved"))
    void set(TraitCode code, SetOrder input);
}
