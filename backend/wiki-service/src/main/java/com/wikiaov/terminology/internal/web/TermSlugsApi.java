package com.wikiaov.terminology.internal.web;

import com.wikiaov.platform.PublicSlugs;
import com.wikiaov.terminology.internal.slug.application.SetSlugCommand;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "reference")
public interface TermSlugsApi {
    @Operation(operationId = "termSlugsApi_read", summary = "Read the public slugs of a glossary term", description = "The public slugs of a glossary term, one row for each Wiki locale: the current slug, or none when clients use the reference key, and the retired slugs that still lead to the term, oldest first. A term is named by its reference key, which outlives the settings entry. Requires catalog:read.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "404", description = "REFERENCE_TERM_NOT_FOUND: no glossary term has this reference key.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    PublicSlugs.View read(@Parameter(description = "Reference key of the term.") String referenceKey,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "termSlugsApi_change", summary = "Set the public slug of a glossary term in one locale", description = "Makes the slug current in a Wiki locale and applies at once. The current slug is retired and keeps leading to the term; a retired slug of the same term is revived; the current slug again changes nothing. REFERENCE_SLUG_INVALID when the slug is not lower-case words joined by hyphens, is longer than 120 characters or looks like a UUID (context.violation). REFERENCE_SLUG_TAKEN when another term holds the slug in that locale, current or retired, or is reached by it as a reference key (context.takenBy). A locale outside the Wiki locales is REFERENCE_INVALID_LOCALE; a term the Wiki glossary leaves out is REFERENCE_INVALID_SETTINGS. Requires hero:write, like saving the reference settings.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "400", description = "REFERENCE_SLUG_INVALID: the slug breaks the slug rules.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "404", description = "REFERENCE_TERM_NOT_FOUND: no glossary term has this reference key.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "409", description = "REFERENCE_SLUG_TAKEN: another term holds the slug.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "422", description = "REFERENCE_INVALID_LOCALE or REFERENCE_INVALID_SETTINGS: a locale without slugs, or a term the glossary leaves out.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    PublicSlugs.View change(@Parameter(description = "Reference key of the term.") String referenceKey,
            @Parameter(description = "Wiki locale of the slug, such as vi-VN or en-US.") String locale,
            @Valid SetSlugCommand body);
}
