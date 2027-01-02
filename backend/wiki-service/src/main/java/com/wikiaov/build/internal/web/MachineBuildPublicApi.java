package com.wikiaov.build.internal.web;

import com.wikiaov.build.internal.machine.application.MachineBuildViews;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.ResponseEntity;

@Tag(name = "build")
public interface MachineBuildPublicApi {
    @Operation(operationId = "machineBuildPublicApi_heroBuilds", summary = "Machine builds of a hero", description = "The approved builds the machine made for the latest version the reader has reached, with the reasons for each item. Empty once the market has confirmed real builds of the hero from that version on. Without a season or patch, the version in force. Unrecognized query parameters are rejected.", responses = {
            @ApiResponse(responseCode = "200", description = "Machine builds.", useReturnTypeSchema = true)
    })
    ResponseEntity<MachineBuildViews.HeroMachineBuilds> heroBuilds(
            @Parameter(description = "Hero or hero form code; a legacy code resolves to the current hero.") String hero,
            @Parameter(description = "Market code, e.g. VN.") String region,
            @Parameter(description = "Season to read at.") @Nullable UUID seasonId,
            @Parameter(description = "Patch to read at; a build of the test server is answered when it is named here.") @Nullable UUID patchVariantId,
            @Parameter(hidden = true) HttpServletRequest request);
}
