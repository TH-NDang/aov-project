package com.wikiaov.item.internal.web;

import com.wikiaov.item.internal.oldicon.application.ItemOldIconsView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "item admin")
public interface ItemOldIconsApi {
    @Operation(operationId = "itemOldIconsApi_read", summary = "Read the old icons of an item", description = "The media assets of the icons the item had before the one in play, in the order they were added (ADR-085). Requires catalog:read. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "404", description = "ITEM_NOT_FOUND: no such entry.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    ItemOldIconsView.Admin read(@Parameter(description = "Catalog entry identifier.") UUID id,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "itemOldIconsApi_add", summary = "Keep a picture as an old icon of an item", description = "Adds an uploaded ITEM_ICON asset to the item's old icons and answers with all of them. It takes effect at once, without publishing the item; an asset the item already has changes nothing. Any other asset is ITEM_INVALID_CONTENT. Requires item:publish. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "404", description = "ITEM_NOT_FOUND: no such entry.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "422", description = "ITEM_INVALID_CONTENT: the asset is not an uploaded item icon.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    ItemOldIconsView.Admin add(@Parameter(description = "Catalog entry identifier.") UUID id,
            @Parameter(description = "Media asset of the old icon.") UUID assetId,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "itemOldIconsApi_remove", summary = "Take an old icon off an item", description = "Removes the asset from the item's old icons and answers with the ones left. It takes effect at once; the picture stays in media, and an asset the item does not have changes nothing. Requires item:publish. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "404", description = "ITEM_NOT_FOUND: no such entry.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    ItemOldIconsView.Admin remove(@Parameter(description = "Catalog entry identifier.") UUID id,
            @Parameter(description = "Media asset of the old icon.") UUID assetId,
            @Parameter(hidden = true) HttpServletRequest request);
}
