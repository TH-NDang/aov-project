package com.wikiaov.media.internal.web;

import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.media.internal.application.response.MediaCreditResult;
import com.wikiaov.media.internal.application.response.MediaTypeCounts;
import com.wikiaov.media.internal.application.response.RecordedMediaSource;
import com.wikiaov.media.internal.web.request.CreditImagesRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.parameters.RequestBody;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;

/** Crediting many images at once: which kinds lack a credit, the sources used so far, and one credit for a group. */
@Tag(name = "media credit admin")
public interface MediaCreditAdminApi {

    @Operation(operationId = "mediaCreditAdminApi_counts", summary = "Images per kind", description = "How many images there are of each kind and how many of them lack a complete source and owner. Requires a valid bearer token with catalog:read. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    MediaTypeCounts counts(@Parameter(hidden = true) HttpServletRequest http);

    @Operation(operationId = "mediaCreditAdminApi_recordedSources", summary = "Sources already used", description = "Complete sources already given to images, those last given to an image of the asked kind first, without their links. Requires a valid bearer token with catalog:read. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    List<RecordedMediaSource> recordedSources(@Parameter(hidden = true) HttpServletRequest http,
            @Parameter(description = "Kind of image whose sources come first.") MediaSemanticType semanticType,
            @Parameter(description = "Maximum number of sources.") @Min(1) @Max(20) int size);

    @Operation(operationId = "mediaCreditAdminApi_credit", summary = "Credit many images", description = "Gives up to 200 images one source with its owner. An image that already names where it came from keeps that and only gets the owner. An image whose current version is no longer the given one, or that is not active, is left alone and answered under changed. Requires a valid bearer token with catalog:read and media:write.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Which images were credited.", useReturnTypeSchema = true)
    })
    MediaCreditResult credit(
            @RequestBody(description = "The images with the versions the editor saw, and the source with its owner.", required = true) @Valid CreditImagesRequest request);
}
