package com.wikiaov.gamemode.internal.web;

import com.wikiaov.gamemode.internal.application.response.GameModeViews.CardList;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.Insights;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.PublicGuide;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.PublicLineup;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.PublicMap;
import com.wikiaov.gamemode.internal.application.response.GameModeViews.PublicMode;
import com.wikiaov.gamemode.internal.lineup.application.LineupInteractions;
import com.wikiaov.platform.CatalogCodes;
import com.wikiaov.platform.PageSlice;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import java.util.UUID;
import org.springframework.http.ResponseEntity;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "game mode public")
public interface GameModePublicApi {

    @Operation(operationId = "gameModePublicApi_list", summary = "List - game mode public", description = "List for game mode public. Public read endpoint. Unrecognized query parameters are rejected.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    CardList list(
            @Parameter(description = "Language to read in, default vi-VN; a text it lacks is given in English, else in Vietnamese.") String locale,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "gameModePublicApi_read", summary = "Read - game mode public", description = "Read for game mode public. Public read endpoint. Unrecognized query parameters are rejected.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    PublicMode read(@Parameter(description = "Game mode code.") String code,
            @Parameter(description = "Language to read in, default vi-VN; a text it lacks is given in English, else in Vietnamese.") String locale,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "gameModePublicApi_guide", summary = "Guide - game mode public", description = "Guide for game mode public. Public read endpoint. Unrecognized query parameters are rejected.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    PublicGuide guide(@Parameter(description = "Game mode code.") String code,
            @Parameter(description = "Language to read in, default vi-VN; a text it lacks is given in English, else in Vietnamese.") String locale,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "gameModePublicApi_map", summary = "Map - game mode public", description = "Map for game mode public. Public read endpoint. Unrecognized query parameters are rejected.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    PublicMap map(@Parameter(description = "Game mode code.") String code,
            @Parameter(description = "Language to read in, default vi-VN; a text it lacks is given in English, else in Vietnamese.") String locale,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "gameModePublicApi_reliefPicture", summary = "Relief picture - game mode public", description = "The bytes of a picture the published map lays over its ground, from the site's own address so that a page may draw it into WebGL. Public read endpoint. Unrecognized query parameters are rejected.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", content = @Content(mediaType = "image/*", schema = @Schema(type = "string", format = "binary")))
    })
    ResponseEntity<byte[]> reliefPicture(@Parameter(description = "Game mode code.") String code,
            @Parameter(description = "Asset id of a picture in the map's relief.") UUID assetId,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "gameModePublicApi_lineups", summary = "Lineups - game mode public", description = "Lineups for game mode public. Public read endpoint. Unrecognized query parameters are rejected.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    PageSlice<PublicLineup> lineups(@Parameter(description = "Game mode code.") String code,
            @Parameter(description = "Ranking: popular, trending or recent.") @Pattern(regexp = "popular|trending|recent") String sort,
            @Parameter(description = "Optional unit code the lineup must contain.") @Pattern(regexp = CatalogCodes.PATTERN) String unit,
            @Parameter(description = "Zero-based page index.") @Min(0) int page,
            @Parameter(description = "Maximum number of entries in a page.") @Min(1) @Max(LineupInteractions.MAX_PAGE_SIZE) int size,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "gameModePublicApi_insights", summary = "Insights - game mode public", description = "Insights for game mode public. Public read endpoint. Unrecognized query parameters are rejected.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    Insights insights(@Parameter(description = "Game mode code.") String code,
            @Parameter(hidden = true) HttpServletRequest request);
}
