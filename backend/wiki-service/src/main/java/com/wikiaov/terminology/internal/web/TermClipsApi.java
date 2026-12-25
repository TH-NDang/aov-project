package com.wikiaov.terminology.internal.web;

import com.wikiaov.terminology.internal.clip.application.SaveTermClipCommand;
import com.wikiaov.terminology.internal.clip.application.TermClipView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.context.request.WebRequest;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "reference")
public interface TermClipsApi {
    @Operation(operationId = "termClipsApi_glossary", summary = "Read the clips of the glossary", description = "The short clips that show what glossary terms mean, in the editors' order of the terms the Wiki glossary lists; a term without a clip is left out. Each clip names its video and the still to show before it plays, how fast it runs against the game, and its captions in every language: one side for a single picture, two for a comparison whose left picture comes first. Public; answers carry an entity tag.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "304", description = "The caller already holds this answer.", content = @Content)
    })
    ResponseEntity<TermClipView.Glossary> glossary(@Parameter(hidden = true) HttpServletRequest request,
            @Parameter(hidden = true) WebRequest web);

    @Operation(operationId = "termClipsApi_save", summary = "Set the clip of a glossary term", description = "Gives a term its clip or replaces everything the clip shows and says; readers see it at once. Both files are media assets of type TERM_CLIP with bytes: the video an MP4, the still a picture. expectedVersion is the version read, left out for a term without a clip. Requires hero:write, like saving the reference settings.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "404", description = "REFERENCE_TERM_NOT_FOUND: no glossary term has this reference key.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "409", description = "REFERENCE_VERSION_CONFLICT: the clip changed since it was read.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "422", description = "REFERENCE_CLIP_INVALID: a file cannot be used, or the captions repeat a locale or describe different numbers of pictures.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    TermClipView save(@Parameter(description = "Reference key of the term.") String referenceKey,
            @Valid SaveTermClipCommand body);

    @Operation(operationId = "termClipsApi_remove", summary = "Take the clip off a glossary term", description = "The term loses its clip at once. The two files stay in the media library, no longer in use. Requires hero:write.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "204", description = "The term has no clip any more.", content = @Content),
            @ApiResponse(responseCode = "404", description = "REFERENCE_CLIP_NOT_FOUND: the term has no clip.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "409", description = "REFERENCE_VERSION_CONFLICT: the clip changed since it was read.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    void remove(@Parameter(description = "Reference key of the term.") String referenceKey,
            @Parameter(description = "Version of the clip the caller read.") long expectedVersion);
}
