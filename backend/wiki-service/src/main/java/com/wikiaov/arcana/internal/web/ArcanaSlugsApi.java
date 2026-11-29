package com.wikiaov.arcana.internal.web;

import com.wikiaov.arcana.internal.slug.application.SetSlugCommand;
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
@Tag(name = "arcana admin")
public interface ArcanaSlugsApi {
    @Operation(operationId = "arcanaSlugsApi_read", summary = "Read the public slugs of an arcana", description = "The public slugs of an arcana, one row for each Wiki locale: the current slug, or none when clients use the code, and the retired slugs that still lead to the entry, oldest first. Requires catalog:read.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "404", description = "ARCANA_NOT_FOUND: no such entry.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    PublicSlugs.View read(@Parameter(description = "Catalog entry identifier.") UUID id,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "arcanaSlugsApi_change", summary = "Set the public slug of an arcana in one locale", description = "Makes the slug current in a Wiki locale and applies at once. The current slug is retired and keeps leading to the entry; a retired slug of the same entry is revived; the current slug again changes nothing. ARCANA_SLUG_INVALID when the slug is not lower-case words joined by hyphens, is longer than 120 characters or looks like a UUID (context.violation). ARCANA_SLUG_TAKEN when another entry holds the slug in that locale, current or retired, or is reached by it as a code (context.takenBy). An unpublished entry or a locale outside the Wiki locales is ARCANA_INVALID_CONTENT. Requires arcana:publish.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "400", description = "ARCANA_SLUG_INVALID: the slug breaks the slug rules.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "404", description = "ARCANA_NOT_FOUND: no such entry.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "409", description = "ARCANA_SLUG_TAKEN: another entry holds the slug.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "422", description = "ARCANA_INVALID_CONTENT: an unpublished entry or a locale without slugs.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    PublicSlugs.View change(@Parameter(description = "Catalog entry identifier.") UUID id,
            @Parameter(description = "Wiki locale of the slug, such as vi-VN or en-US.") String locale,
            @Valid SetSlugCommand body);
}
