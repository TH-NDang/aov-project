package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.slug.application.SetSlugCommand;
import com.wikiaov.platform.PublicSlugs;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "hero admin")
public interface HeroSlugsApi {
    @Operation(operationId = "heroSlugsApi_read", summary = "Read a hero's public slugs", description = "The public slugs of a hero, one row for each Wiki locale: the current slug, or none when clients use the code, and the retired slugs that still lead to the hero, oldest first. A hero form has no slug of its own. Requires catalog:read.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "404", description = "HERO_NOT_FOUND: no such hero.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    PublicSlugs.View read(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroSlugsApi_change", summary = "Set a hero's public slug in one locale", description = "Makes the slug current in a Wiki locale and applies at once. The current slug is retired and keeps leading to the hero; a retired slug of the same hero is revived; the current slug again changes nothing. HERO_SLUG_INVALID when the slug is not lower-case words joined by hyphens, is longer than 120 characters or looks like a UUID (context.violation). HERO_SLUG_TAKEN when another hero holds the slug in that locale, current or retired, or is reached by it as a code or legacy code (context.takenBy). A hero form, an unpublished hero or a locale outside the Wiki locales is HERO_INVALID_CONTENT. Requires hero:publish.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "400", description = "HERO_SLUG_INVALID: the slug breaks the slug rules.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "404", description = "HERO_NOT_FOUND: no such hero.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "409", description = "HERO_SLUG_TAKEN: another hero holds the slug.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "422", description = "HERO_INVALID_CONTENT: a form, an unpublished hero or a locale without slugs.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    PublicSlugs.View change(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(description = "Wiki locale of the slug, such as vi-VN or en-US.") String locale,
            @Valid SetSlugCommand body);
}
