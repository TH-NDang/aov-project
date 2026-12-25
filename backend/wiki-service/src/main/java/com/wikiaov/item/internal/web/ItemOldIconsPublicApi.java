package com.wikiaov.item.internal.web;

import com.wikiaov.item.internal.oldicon.application.ItemOldIconsView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;

@Tag(name = "item public")
public interface ItemOldIconsPublicApi {
    @Operation(operationId = "itemOldIconsPublicApi_list", summary = "List the old icons of items", description = "The icons items had before the ones in play, as {itemId, images} for each published item with at least one that can be shown, in the order they were added (ADR-085). Not paged: few items have one. Public read endpoint. Unrecognized query parameters are rejected.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    ItemOldIconsView list(@Parameter(hidden = true) HttpServletRequest request);
}
