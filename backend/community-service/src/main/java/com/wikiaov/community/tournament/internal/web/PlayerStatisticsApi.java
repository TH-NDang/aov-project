package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.tournament.internal.statistics.application.PlayerStatisticsViews.PlayerStatistics;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.context.request.WebRequest;

@Tag(name = "players")
public interface PlayerStatisticsApi {
    @Operation(operationId = "playerStatisticsApi_statistics", summary = "Add up the published games a player sat in")
    ResponseEntity<PlayerStatistics> statistics(UUID id, @Parameter(hidden = true) HttpServletRequest request,
            @Parameter(hidden = true) WebRequest web);
}
