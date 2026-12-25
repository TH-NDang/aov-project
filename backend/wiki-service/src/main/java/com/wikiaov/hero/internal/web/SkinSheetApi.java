package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.skins.application.SkinSheetView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;

@Tag(name = "skins")
public interface SkinSheetApi {
    @Operation(operationId = "skinSheet_read", summary = "Read every published skin for bulk editing", description = "Returns every skin of the revision readers have now of every hero, with its names in each language, its badge and a small picture, and the badges in use. The hero's own first look is left out. Not paged. Requires catalog:read. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = @ApiResponse(responseCode = "200", description = "Every published skin, by hero code.", useReturnTypeSchema = true))
    SkinSheetView read(@Parameter(hidden = true) HttpServletRequest request);
}
