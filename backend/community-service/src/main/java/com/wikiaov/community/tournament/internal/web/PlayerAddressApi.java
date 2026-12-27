package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.tournament.internal.registry.application.PlayerAddresses.PlayerAddress;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;

@Tag(name = "players")
public interface PlayerAddressApi {
    @Operation(operationId = "playerAddressApi_address", summary = "Tell under which id a player is read, after profiles were merged")
    PlayerAddress address(UUID id, @Parameter(hidden = true) HttpServletRequest request);
}
