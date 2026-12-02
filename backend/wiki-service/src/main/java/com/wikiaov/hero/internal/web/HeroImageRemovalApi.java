package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.application.response.HeroRevisionView;
import com.wikiaov.hero.internal.authoring.application.HeroImageCommands.RemoveImagesCommand;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.UUID;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "hero admin")
public interface HeroImageRemovalApi {
    @Operation(operationId = "heroImageRemovalApi_remove", summary = "Remove image options from a draft", description = "Takes collected HEAD, PORTRAIT or SPLASH options off the hero (no skinKey) or one of its skins. Section updates keep every option a draft has collected, so this is the only way to drop one. A main image and an image the draft does not hold are refused; the images stay in media. Requires hero:write.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroRevisionView remove(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(description = "Draft identifier.") UUID draftId, @Valid RemoveImagesCommand body);
}
