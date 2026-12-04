package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.tournament.internal.broadcasts.application.BroadcastUpdates.Settings;
import com.wikiaov.community.tournament.internal.broadcasts.application.BroadcastUpdates.View;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;

/**
 * Following a tournament's broadcasts (ADR-049): what the last runs found and did, the switch and the words that name
 * the tournament in titles, and a run on demand. Admin only.
 */
@Tag(name = "broadcast follow")
public interface BroadcastFollowApi {
    @Operation(operationId = "broadcastFollowApi_view", summary = "Show what following the tournament's broadcasts found")
    View view(UUID id, @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "broadcastFollowApi_settle", summary = "Turn following on or off and set the words that name the tournament")
    View settle(UUID id, Settings body);

    @Operation(operationId = "broadcastFollowApi_run", summary = "Read the tournament's broadcasts now and write what they show")
    View run(UUID id);
}
