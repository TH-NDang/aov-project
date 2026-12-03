package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.history.application.HeroHistoryEntryCommand;
import com.wikiaov.hero.internal.history.application.HeroHistoryView;
import com.wikiaov.platform.CreatedId;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.parameters.RequestBody;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "hero history")
public interface HeroHistoryApi {

    @Operation(operationId = "heroHistoryApi_read", summary = "Read - hero history", description = "The hero's memorable moments that patch notes do not hold, with their words in every locale, oldest first (ADR-044). Requires a valid bearer token with catalog:read. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroHistoryView.Admin read(@Parameter(description = "Hero id identifier.") UUID heroId,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroHistoryApi_record", summary = "Record - hero history", description = "Adds a moment to the hero's history; it takes effect at once without publishing the hero. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Unrecognized query parameters are rejected. Direct authorization checks: hasAuthority('hero:write').", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "201", description = "Resource created.", useReturnTypeSchema = true)
    })
    CreatedId record(@Parameter(description = "Hero id identifier.") UUID heroId,
            @RequestBody(description = "JSON request. Field validation and unknown-property rejection follow the existing request type.", required = true) @Valid HeroHistoryEntryCommand body,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroHistoryApi_revise", summary = "Revise - hero history", description = "Replaces what a moment of the hero's history tells, with the version the client read. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Unrecognized query parameters are rejected. Direct authorization checks: hasAuthority('hero:write').", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroHistoryView.Saved revise(@Parameter(description = "Hero id identifier.") UUID heroId,
            @Parameter(description = "History entry identifier.") UUID entryId,
            @RequestBody(description = "JSON request. Field validation and unknown-property rejection follow the existing request type.", required = true) @Valid HeroHistoryEntryCommand body,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroHistoryApi_remove", summary = "Remove - hero history", description = "Takes a moment out of the hero's history; its pictures stay in media. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Unrecognized query parameters are rejected. Direct authorization checks: hasAuthority('hero:write').", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "204", description = "Successful operation.")
    })
    void remove(@Parameter(description = "Hero id identifier.") UUID heroId,
            @Parameter(description = "History entry identifier.") UUID entryId,
            @Parameter(description = "Version the client last read.") long expectedVersion,
            @Parameter(hidden = true) HttpServletRequest request);
}
