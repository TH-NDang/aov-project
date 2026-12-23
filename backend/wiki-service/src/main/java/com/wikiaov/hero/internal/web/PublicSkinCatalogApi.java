package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.application.response.PublicSkinCatalogView;
import com.wikiaov.hero.internal.skins.application.PublicSkinCatalog;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.UUID;
import org.springframework.http.ResponseEntity;

@Tag(name = "hero")
public interface PublicSkinCatalogApi {
    @Operation(operationId = "publicSkinCatalogApi_list", summary = "Browse published hero skins", description = "Reads skins from the currently effective published hero snapshots for a market. Hero and rarity filters describe the same visible catalog; groups name the badge groups in use. Each entry carries its badge group and how it is obtained in the market today, and names the markets known to have the skin and those known not to; a market in neither list is unknown. Image metadata and acquisitions are batched for the selected page only. Unrecognized query parameters are rejected.", responses = {
            @ApiResponse(responseCode = "200", description = "Localized page, available hero/rarity filters and badge groups.", useReturnTypeSchema = true)
    })
    ResponseEntity<PublicSkinCatalogView> list(
            @Parameter(description = "Market code, default VN.") String region,
            @Parameter(description = "Canonical BCP 47 locale, default vi-VN.") String locale,
            @Parameter(description = "Accent-insensitive hero or skin text, at most 120 characters.") String q,
            @Parameter(description = "Exact hero code.") String hero,
            @Parameter(description = "Exact skin badge code.") String rarity,
            @Parameter(description = "Zero-based page.") @Min(0) int page,
            @Parameter(description = "Page size, from 1 to 60; default 24.") @Min(1) @Max(PublicSkinCatalog.MAX_PAGE_SIZE) int size,
            @Parameter(description = "Optional season; selects its latest eligible published patch.") UUID seasonId,
            @Parameter(description = "Optional patch variant the market has reached, or one on its test server; consistent with the season.") UUID patchVariantId,
            @Parameter(description = "Include unscoped baseline observations in a historical view.") boolean includeUnscoped,
            @Parameter(hidden = true) HttpServletRequest request);
}
