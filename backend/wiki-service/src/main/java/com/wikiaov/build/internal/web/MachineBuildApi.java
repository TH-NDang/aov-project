package com.wikiaov.build.internal.web;

import com.wikiaov.build.internal.machine.application.MachineBuildCommands.ApproveMachineBuilds;
import com.wikiaov.build.internal.machine.application.MachineBuildCommands.ImportRun;
import com.wikiaov.build.internal.machine.application.MachineBuildCommands.ReviewMachineBuild;
import com.wikiaov.build.internal.machine.application.MachineBuildViews;
import com.wikiaov.platform.PageSlice;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.PositiveOrZero;
import java.util.UUID;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "machine build admin")
public interface MachineBuildApi {
    @Operation(operationId = "machineBuildApi_list", summary = "List runs of machine builds", description = "Runs of the build maker, newest first, with how many of their builds wait, are approved or are rejected. Requires catalog:read.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    PageSlice<MachineBuildViews.Run> list(@Parameter(description = "Zero-based page.") @Min(0) int page,
            @Parameter(description = "Page size, from 1 to 100; default 20.") @Min(1) @Max(100) int size,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "machineBuildApi_import", summary = "Import a run of machine builds", description = "Stores every build of one run with its reasons, all waiting for a review. The patch, heroes and items are named by code. Requires hero:write.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "201", description = "Created.", useReturnTypeSchema = true)
    })
    MachineBuildViews.RunDetail importRun(@Valid ImportRun body);

    @Operation(operationId = "machineBuildApi_detail", summary = "Read a run of machine builds", description = "The run and every build of it with the reasons for each item. Requires catalog:read.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    MachineBuildViews.RunDetail detail(@Parameter(description = "Run identifier.") UUID runId,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "machineBuildApi_review", summary = "Review one machine build", description = "Sets the six items and whether the build waits, is approved or is rejected. An approved build is public at once. Requires hero:publish.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    MachineBuildViews.Reviewed review(@Parameter(description = "Run identifier.") UUID runId,
            @Parameter(description = "Build identifier.") UUID buildId, @Valid ReviewMachineBuild body);

    @Operation(operationId = "machineBuildApi_approve", summary = "Approve several machine builds", description = "Approves the named builds of a run as they stand, all or none. Requires hero:publish.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    MachineBuildViews.Reviewed approve(@Parameter(description = "Run identifier.") UUID runId,
            @Valid ApproveMachineBuilds body);

    @Operation(operationId = "machineBuildApi_delete", summary = "Delete a run of machine builds", description = "Removes the run and every build of it, approved ones included. Requires hero:write.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "204", description = "Successful operation.")
    })
    void delete(@Parameter(description = "Run identifier.") UUID runId,
            @Parameter(description = "Run version the caller saw.") @PositiveOrZero long expectedVersion);
}
